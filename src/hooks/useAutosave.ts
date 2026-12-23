import { useEffect, useLayoutEffect, useState } from 'react'
import { createAutosaver } from '../lib/autosave.ts'
import { cropAreaSize } from '../lib/crop.ts'
import { CARD_PRESETS, DEFAULT_BLEED } from '../lib/geometry.ts'
import { renderCrop } from '../lib/renderCrop.ts'
import { mapWithConcurrency } from '../lib/starterDeckBuild.ts'
import {
  clearProject,
  forgetSavedImages,
  loadProject,
  readSavedAt,
  requestPersistence,
  saveProject,
} from '../lib/projectStore.ts'
import {
  cropRenders,
  isNewEmptyDeck,
  sameDeckContent,
  toProjectFile,
  type CropRender,
  type DeckSnapshot,
} from '../lib/savedDeck.ts'
import type { ProjectFile } from '../lib/project.ts'

const LOCK_NAME = 'printboardgamecards-autosave'
/** A short wait shows nothing, so that a fast restore does not flicker. */
const PLACEHOLDER_DELAY_MS = 100
/** The app must open even when storage never answers. */
const LOAD_TIMEOUT_MS = 4000
/** The old page can still hold the lock for a moment during a reload. */
const OTHER_TAB_DELAY_MS = 600
const BUSY_RETRY_MS = 300

/** Makes one processed picture again, exactly from the saved crop. */
function renderPicture(render: CropRender, deck: DeckSnapshot): Promise<Blob> {
  const card = CARD_PRESETS[deck.settings.presetName]
  return renderCrop(
    render.source,
    render.crop,
    cropAreaSize(card, DEFAULT_BLEED, render.bleedMode),
  )
}

async function readImage(source: string): Promise<Blob> {
  const response = await fetch(source)
  if (!response.ok) throw new Error('Could not read image data.')
  return response.blob()
}

type SavedDeck = { project: ProjectFile; savedAt: number } | null

export type UseAutosaveOptions = {
  snapshot: DeckSnapshot
  /** True while a project load, deck build, or size change is half done. */
  isBusy: () => boolean
  /**
   * Puts a saved deck on screen and returns what the app now shows. Null means
   * that another tab removed the saved deck, so the app shows an empty deck.
   */
  onRestore: (project: ProjectFile | null) => DeckSnapshot
  onPicture: (render: CropRender, picture: Blob) => void
  onRestoringChange: (restoring: boolean) => void
}

type Setters = {
  setLoading: (value: boolean) => void
  setShowPlaceholder: (value: boolean) => void
  setRestoring: (value: boolean) => void
  setSaved: (value: boolean) => void
  setSaveFailed: (value: boolean) => void
  setOtherTab: (value: boolean) => void
}

/** The save and restore steps. */
function createSession(
  firstOptions: UseAutosaveOptions,
  {
    setLoading,
    setShowPlaceholder,
    setRestoring,
    setSaved,
    setSaveFailed,
    setOtherTab,
  }: Setters,
) {
  // The options of the newest render.
  const latest = { current: firstOptions }
  // What storage holds, as far as this tab knows.
  let stored = latest.current.snapshot
  let loadedSavedAt: number | null = null
  let newEmptyDeck: DeckSnapshot | undefined
  let writer = false
  let loaded = false
  let failed = false
  /** True when storage holds the deck in `stored`. */
  let inStorage = false
  let askedToPersist = false
  let restoreGeneration = 0
  let retry: number | undefined
  const knownSources = new Set<string>()

  async function save() {
    if (!writer || !loaded) return
    if (latest.current.isBusy()) {
      window.clearTimeout(retry)
      retry = window.setTimeout(() => autosaver.schedule(), BUSY_RETRY_MS)
      return
    }
    const snapshot = latest.current.snapshot
    if (!failed && sameDeckContent(snapshot, stored)) {
      setSaved(inStorage)
      return
    }
    try {
      if (newEmptyDeck && sameDeckContent(snapshot, newEmptyDeck)) {
        await clearProject()
        loadedSavedAt = null
      } else {
        loadedSavedAt = (await saveProject(toProjectFile(snapshot), readImage)).savedAt
      }
      stored = snapshot
      inStorage = true
      failed = false
      setSaveFailed(false)
      setSaved(true)
    } catch {
      failed = true
      inStorage = false
      setSaveFailed(true)
      setSaved(false)
    }
  }

  const autosaver = createAutosaver({ save })

  function addSources(deck: DeckSnapshot): boolean {
    let added = false
    for (const card of deck.cards) {
      for (const source of [card.frontSrc, card.backSrc]) {
        if (source && !knownSources.has(source)) {
          knownSources.add(source)
          added = true
        }
      }
    }
    return added
  }

  async function renderPictures(deck: DeckSnapshot) {
    const generation = ++restoreGeneration
    const renders = cropRenders(deck.cards)
    setRestoring(true)
    latest.current.onRestoringChange(true)
    await mapWithConcurrency(renders, 3, async (render) => {
      try {
        const picture = await renderPicture(render, deck)
        if (generation === restoreGeneration) latest.current.onPicture(render, picture)
      } catch {
        // The editor makes this picture again when the card opens.
      }
    })
    if (generation !== restoreGeneration) return
    setRestoring(false)
    latest.current.onRestoringChange(false)
  }

  function apply(result: SavedDeck) {
    let deck: DeckSnapshot
    try {
      deck = latest.current.onRestore(result?.project ?? null)
    } catch {
      return
    }
    stored = deck
    inStorage = result !== null
    latest.current = { ...latest.current, snapshot: deck }
    addSources(deck)
    setSaved(inStorage)
    void renderPictures(deck)
  }

  let loading: Promise<{ result: SavedDeck; savedAt: number | null }> | undefined
  function load() {
    loading ??= (async () => {
      const savedAt = await readSavedAt()
      return { result: await loadProject(), savedAt }
    })()
    return loading
  }

  let markRestored = () => {}
  const restored = new Promise<void>((resolve) => {
    markRestored = resolve
  })

  function start() {
    let active = true
    const placeholder = window.setTimeout(() => setShowPlaceholder(true), PLACEHOLDER_DELAY_MS)
    const timeout = window.setTimeout(() => {
      setLoading(false)
      setSaveFailed(true)
    }, LOAD_TIMEOUT_MS)
    const untouched = latest.current.snapshot

    void load().then(({ result, savedAt }) => {
      if (!active || loaded) return
      loadedSavedAt = savedAt
      // After a timeout the user can have edited. That edit then wins.
      if (result && sameDeckContent(latest.current.snapshot, untouched)) apply(result)
      loaded = true
      window.clearTimeout(timeout)
      setLoading(false)
      setSaveFailed(false)
      markRestored()
    })

    return () => {
      active = false
      window.clearTimeout(placeholder)
      window.clearTimeout(timeout)
    }
  }

  /** Saving starts here, after another tab can have saved newer work. */
  async function becomeWriter(signal: AbortSignal) {
    await restored
    const savedAt = await readSavedAt()
    if (signal.aborted) return
    if (savedAt !== loadedSavedAt) {
      forgetSavedImages()
      if (sameDeckContent(latest.current.snapshot, stored)) {
        const result = await loadProject()
        loadedSavedAt = savedAt
        // A saved deck that cannot be read stays until the user edits.
        if (result || savedAt === null) apply(result)
      } else {
        // This tab has the later edits, so its deck wins.
        failed = true
      }
    }
    writer = true
    setOtherTab(false)
    autosaver.schedule()
  }

  function lock() {
    const controller = new AbortController()
    if (!navigator.locks) {
      writer = true
      return () => {}
    }
    let release: (() => void) | undefined
    const notice = window.setTimeout(() => setOtherTab(true), OTHER_TAB_DELAY_MS)
    navigator.locks
      .request(LOCK_NAME, { signal: controller.signal }, async () => {
        window.clearTimeout(notice)
        if (controller.signal.aborted) return
        const held = new Promise<void>((resolve) => {
          release = resolve
        })
        await becomeWriter(controller.signal)
        await held
      })
      .catch(() => {
        // An aborted request is normal. Any other failure must not stop saves.
        if (controller.signal.aborted) return
        window.clearTimeout(notice)
        writer = true
      })
    return () => {
      window.clearTimeout(notice)
      writer = false
      controller.abort()
      release?.()
    }
  }

  function changed() {
    if (!loaded) return
    const snapshot = latest.current.snapshot
    const newPicture = addSources(snapshot)
    if (!failed && sameDeckContent(snapshot, stored)) {
      setSaved(inStorage)
      return
    }
    if (!askedToPersist) {
      askedToPersist = true
      void requestPersistence()
    }
    if (!writer) return
    setSaved(false)
    autosaver.schedule()
    // A new picture takes longer to save, so do not wait to start.
    if (newPicture) void autosaver.flush()
  }

  return {
    update(options: UseAutosaveOptions) {
      latest.current = options
    },
    start,
    lock,
    changed,
    flush: () => void autosaver.flush(),
    markNewEmptyDeck(deck: DeckSnapshot) {
      newEmptyDeck = isNewEmptyDeck(deck) ? deck : undefined
    },
    cancel() {
      window.clearTimeout(retry)
      autosaver.cancel()
    },
  }
}

export function useAutosave(options: UseAutosaveOptions) {
  // Without IndexedDB there is nothing to wait for.
  const [loading, setLoading] = useState(() => typeof indexedDB !== 'undefined')
  const [showPlaceholder, setShowPlaceholder] = useState(false)
  const [restoring, setRestoring] = useState(false)
  const [saved, setSaved] = useState(false)
  const [saveFailed, setSaveFailed] = useState(false)
  const [otherTab, setOtherTab] = useState(false)
  const [store] = useState(() =>
    createSession(options, {
      setLoading,
      setShowPlaceholder,
      setRestoring,
      setSaved,
      setSaveFailed,
      setOtherTab,
    }),
  )
  useLayoutEffect(() => {
    store.update(options)
  })

  useEffect(() => {
    const stop = store.start()
    const unlock = store.lock()
    function handleHidden() {
      if (document.visibilityState === 'hidden') store.flush()
    }
    document.addEventListener('visibilitychange', handleHidden)
    window.addEventListener('pagehide', store.flush)
    return () => {
      document.removeEventListener('visibilitychange', handleHidden)
      window.removeEventListener('pagehide', store.flush)
      store.cancel()
      unlock()
      stop()
    }
  }, [store])

  const { cards, settings, deckName } = options.snapshot
  useEffect(() => {
    store.changed()
  }, [
    store,
    cards,
    deckName,
    settings.presetName,
    settings.paperName,
    settings.printMode,
    settings.pieceOrientation,
  ])

  return {
    loading,
    showPlaceholder,
    restoring,
    saved: saved && !otherTab,
    saveFailed: saveFailed && !otherTab,
    otherTab,
    markNewEmptyDeck: store.markNewEmptyDeck,
  }
}
