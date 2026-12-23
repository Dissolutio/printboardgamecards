import {
  useEffect,
  useId,
  useMemo,
  useRef,
  useState,
  type CSSProperties,
  type DragEvent,
  type ReactNode,
  type TouchEvent,
} from 'react'
import type { KeyboardEvent } from 'react'
import Cropper, { type Area, type MediaSize, type Point } from 'react-easy-crop'
import CardFace from './CardFace.tsx'
import type { Size } from '../lib/geometry.ts'
import { isLowRes, sameCropRect } from '../lib/crop.ts'
import { effectiveDpiForSource } from '../lib/vectorSource.ts'
import { backgroundFor, hasBackground } from '../lib/piece.ts'
import { centeredMaximumCrop } from '../lib/cropConvert.ts'
import {
  cropForMode,
  framingForCrop,
  matchingMode,
  type FramingMode,
} from '../lib/cropFraming.ts'
import {
  endGesture,
  framingChanged,
  startGesture,
  type Framing,
  type Gesture,
  type GestureSource,
} from '../lib/cropGesture.ts'
import { renderCrop } from '../lib/renderCrop.ts'
import type { BleedMode, Card, CardBackground, CardSide, PixelCropRect } from '../types.ts'
import { createTranslator } from '../i18n/messages.ts'
import { en } from '../i18n/en.ts'
import {
  clampZoom,
  COARSE_ZOOM_STEP,
  FINE_ZOOM_STEP,
  MAX_ZOOM,
  MIN_ZOOM,
  parseZoomInput,
} from '../lib/zoom.ts'

const translate = createTranslator(en, 'en')
const zoomControls = [
  { label: 'cardEditor.zoom.outCoarse', text: '−', step: -COARSE_ZOOM_STEP },
  { label: 'cardEditor.zoom.outFine', text: '▼', step: -FINE_ZOOM_STEP },
  { label: 'cardEditor.zoom.inFine', text: '▲', step: FINE_ZOOM_STEP },
  { label: 'cardEditor.zoom.inCoarse', text: '+', step: COARSE_ZOOM_STEP },
] as const

export type CropTool = 'size' | 'background' | 'bleed' | 'picture'

const toolLabels = {
  size: 'cardEditor.tools.size',
  background: 'cardEditor.tools.background',
  bleed: 'cardEditor.tools.bleed',
  picture: 'cardEditor.tools.picture',
} as const

export type SideCropProps = {
  card: Card
  side: CardSide
  source: string
  isVector: boolean
  processedSource?: string
  crop?: PixelCropRect
  cardSize: Size
  areaWidth: number
  areaHeight: number
  bleedMode: BleedMode
  bleed: number
  background: CardBackground
  error?: string
  onImageSelect: (side: CardSide, file: File) => void
  onImageRemove: (side: CardSide) => void
  onCropChange: (side: CardSide, crop: PixelCropRect) => void
  onProcessedImage: (
    cardId: string,
    side: CardSide,
    blob: Blob,
    crop: PixelCropRect,
    source: string,
  ) => void
  onError: (side: CardSide, message: string | undefined) => void
  onBackgroundToggle: (side: CardSide, enabled: boolean) => void
  onBackgroundChange: (side: CardSide, color: string) => void
  showImageActions?: boolean
  seedMissingCrop?: boolean
  bleedControls?: ReactNode
  /** Fill the available height. The picture takes the space the tools leave. */
  fill?: boolean
  /** The open toolset. Null means all are closed. Omit to use the default. */
  openTool?: CropTool | null
  onOpenToolChange?: (tool: CropTool | null) => void
  /** A new non-zero value draws attention to the picture. */
  pulse?: number
}

function asCrop(area: Area): PixelCropRect {
  return { x: area.x, y: area.y, width: area.width, height: area.height }
}

function cropKey(crop: PixelCropRect | undefined): string {
  return crop ? `${crop.x}:${crop.y}:${crop.width}:${crop.height}` : ''
}

// eslint-disable-next-line react-refresh/only-export-components
export function seededMissingCrop(
  crop: PixelCropRect | undefined,
  mediaSize: Pick<MediaSize, 'naturalWidth' | 'naturalHeight'>,
  areaSize: Size,
): PixelCropRect | undefined {
  if (crop) return undefined
  return centeredMaximumCrop(
    { width: mediaSize.naturalWidth, height: mediaSize.naturalHeight },
    areaSize,
  )
}

function ModeIcon({ mode }: { mode: FramingMode }) {
  return (
    <svg aria-hidden="true" viewBox="0 0 20 28" className="h-6 w-4 shrink-0">
      <rect x="1" y="1" width="18" height="26" rx="2" fill="none" stroke="currentColor" strokeWidth="1.5" />
      {mode === 'FIT' ? (
        <rect x="3" y="9" width="14" height="10" fill="currentColor" />
      ) : (
        <rect x="2" y="2" width="16" height="24" fill="currentColor" />
      )}
    </svg>
  )
}

export function SideCrop({
  card,
  side,
  source,
  isVector,
  processedSource,
  crop,
  cardSize,
  areaWidth,
  areaHeight,
  bleedMode,
  bleed,
  background,
  error,
  onImageSelect,
  onCropChange,
  onProcessedImage,
  onError,
  onImageRemove,
  onBackgroundToggle,
  onBackgroundChange,
  showImageActions = true,
  seedMissingCrop = false,
  bleedControls,
  fill = false,
  openTool,
  onOpenToolChange,
  pulse = 0,
}: SideCropProps) {
  const workspaceRef = useRef<HTMLDivElement>(null)
  const sliderRef = useRef<HTMLInputElement>(null)
  const imageInputRef = useRef<HTMLInputElement>(null)
  const renderId = useRef(0)
  const mounted = useRef(true)
  const latestCrop = useRef<PixelCropRect | undefined>(undefined)
  const seededCrop = useRef(false)
  const gesture = useRef<Gesture | undefined>(undefined)
  const commitFrame = useRef<number | undefined>(undefined)
  const framing = useRef<Framing>({ x: 0, y: 0, zoom: 1 })
  // The crop and layout that the screen shows now.
  const shown = useRef({ crop: '', layout: '' })
  const [workspaceSize, setWorkspaceSize] = useState({ width: 0, height: 0 })
  const [cropPosition, setCropPosition] = useState<Point>({ x: 0, y: 0 })
  const [zoom, setZoom] = useState(1)
  const [zoomDraft, setZoomDraft] = useState<string>()
  const [mediaSize, setMediaSize] = useState<MediaSize | undefined>(undefined)
  const [ownTool, setOwnTool] = useState<CropTool | null | undefined>(undefined)
  const panelId = useId()
  const aspect = areaWidth / areaHeight
  const visibleBackground = backgroundFor(card, side)
  const sideHasBackground = hasBackground(card, side)
  const frameSize = useMemo(() => {
    if (workspaceSize.width <= 0 || workspaceSize.height <= 0) return undefined

    const ringFactor =
      bleedMode === 'COLOR' ? (2 * bleed) / cardSize.width : 0
    const frameWidth = Math.min(
      (workspaceSize.width - 24) / (1 + ringFactor),
      (workspaceSize.height - 24) / (1 / aspect + ringFactor),
    )
    if (frameWidth <= 0) return undefined

    return { width: frameWidth, height: frameWidth / aspect }
  }, [
    aspect,
    bleed,
    bleedMode,
    cardSize.width,
    workspaceSize.height,
    workspaceSize.width,
  ])

  useEffect(() => {
    const workspace = workspaceRef.current
    if (!workspace) return

    const observer = new ResizeObserver(([entry]) => {
      setWorkspaceSize({
        width: entry.contentRect.width,
        height: entry.contentRect.height,
      })
    })
    observer.observe(workspace)
    return () => observer.disconnect()
  }, [source])

  function showPosition(position: Point) {
    framing.current = { ...framing.current, ...position }
    setCropPosition(position)
  }

  function showZoom(value: number) {
    framing.current = { ...framing.current, zoom: value }
    setZoom(value)
  }

  // Show the stored crop again when something other than a gesture changes it
  // (undo, redo, Fit, Fill, bleed) or when the picture area changes size.
  const storedKey = cropKey(crop)
  const layoutKey =
    frameSize && mediaSize
      ? `${frameSize.width}:${frameSize.height}:${mediaSize.width}:${mediaSize.height}`
      : ''
  useEffect(() => {
    if (!crop || !frameSize || !mediaSize) return
    if (shown.current.crop === storedKey && shown.current.layout === layoutKey) {
      return
    }
    // The cropper adjusts its own position after a resize. Apply ours later.
    const frame = window.requestAnimationFrame(() => {
      if (gesture.current?.sources.length) return
      shown.current = { crop: storedKey, layout: layoutKey }
      const next = framingForCrop(crop, mediaSize, frameSize)
      showPosition({ x: next.x, y: next.y })
      showZoom(next.zoom)
    })
    return () => window.cancelAnimationFrame(frame)
    // The keys stand for the crop, frame, and media values.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [storedKey, layoutKey])

  function renderImage(nextCrop: PixelCropRect) {
    const currentRenderId = ++renderId.current
    void renderCrop(source, nextCrop, { width: areaWidth, height: areaHeight })
      .then((blob) => {
        if (currentRenderId !== renderId.current) return
        if (mounted.current) onError(side, undefined)
        onProcessedImage(card.id, side, blob, nextCrop, source)
      })
      .catch((renderError: unknown) => {
        if (currentRenderId !== renderId.current || !mounted.current) return
        onError(
          side,
          renderError instanceof Error
            ? renderError.message
            : 'Could not create the crop preview.',
        )
      })
  }

  function commitCrop(nextCrop: PixelCropRect) {
    if (sameCropRect(crop, nextCrop)) return
    latestCrop.current = nextCrop
    onCropChange(side, nextCrop)
    renderImage(nextCrop)
  }

  function cancelPendingCommit() {
    if (commitFrame.current !== undefined) {
      window.cancelAnimationFrame(commitFrame.current)
      commitFrame.current = undefined
    }
  }

  function beginGesture(origin: GestureSource) {
    cancelPendingCommit()
    gesture.current = startGesture(gesture.current, origin, framing.current)
  }

  function saveGesture() {
    cancelPendingCommit()
    const finished = gesture.current
    gesture.current = undefined
    const nextCrop = latestCrop.current
    if (!finished || !nextCrop || !framingChanged(finished.start, framing.current)) {
      return
    }
    // The screen already shows this crop.
    shown.current = { ...shown.current, crop: cropKey(nextCrop) }
    commitCrop(nextCrop)
  }

  function finishGesture(origin: GestureSource) {
    const result = endGesture(gesture.current, origin)
    gesture.current = result.gesture
    if (!result.finished) return
    cancelPendingCommit()
    // Wait two frames. The cropper applies the last movement in a frame.
    commitFrame.current = window.requestAnimationFrame(() => {
      commitFrame.current = window.requestAnimationFrame(() => saveRef.current())
    })
  }

  // Always call the newest closure from timers and global listeners.
  const saveRef = useRef(saveGesture)
  const finishRef = useRef(finishGesture)
  useEffect(() => {
    saveRef.current = saveGesture
    finishRef.current = finishGesture
  })

  useEffect(() => {
    mounted.current = true
    return () => {
      // Do not lose a change when the editor closes during a gesture.
      saveRef.current()
      mounted.current = false
    }
  }, [])

  // A crop without an image happens when undo or redo interrupts a render.
  useEffect(() => {
    if (source && crop && !processedSource) renderImage(crop)
    // Run only when this side is first shown.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  useEffect(() => {
    const endMouse = () => finishRef.current('picture')
    window.addEventListener('mouseup', endMouse)
    return () => window.removeEventListener('mouseup', endMouse)
  }, [])

  // The native change event reports the end of a slider movement.
  useEffect(() => {
    const slider = sliderRef.current
    if (!slider) return
    const end = () => finishRef.current('slider')
    slider.addEventListener('change', end)
    return () => slider.removeEventListener('change', end)
  })

  function handleTouchEnd(event: TouchEvent<HTMLDivElement>) {
    const stillDown = Array.from(event.touches).some((touch) =>
      workspaceRef.current?.contains(touch.target as Node),
    )
    // One finger of a pinch can lift before the other.
    if (!stillDown) finishGesture('picture')
  }

  function handleMediaLoaded(size: MediaSize) {
    setMediaSize(size)
    if (seedMissingCrop && !seededCrop.current) {
      seededCrop.current = true
      const nextCrop = seededMissingCrop(crop, size, {
        width: areaWidth,
        height: areaHeight,
      })
      if (nextCrop) commitCrop(nextCrop)
    }
  }

  function selectImage(file: File | undefined) {
    if (!file) return
    onImageSelect(side, file)
    if (imageInputRef.current) imageInputRef.current.value = ''
  }

  function handleImageDrop(event: DragEvent<HTMLButtonElement>) {
    event.preventDefault()
    selectImage(event.dataTransfer.files[0])
  }

  function handleSliderChange(value: number) {
    if (!gesture.current?.sources.includes('keys')) beginGesture('slider')
    showZoom(clampZoom(value))
  }

  function stepZoom(value: number) {
    beginGesture('tap')
    showZoom(clampZoom(value))
    finishGesture('tap')
  }

  function commitZoomDraft() {
    if (zoomDraft === undefined) return
    const parsed = parseZoomInput(zoomDraft)
    setZoomDraft(undefined)
    if (parsed !== undefined && parsed !== clampZoom(zoom)) stepZoom(parsed)
  }

  function handleWorkspaceKeyDown(event: KeyboardEvent<HTMLDivElement>) {
    if (event.key.startsWith('Arrow')) {
      event.preventDefault()
      const step = event.shiftKey ? 10 : 1
      beginGesture('keys')
      showPosition({
        x: framing.current.x + (event.key === 'ArrowLeft' ? -step : event.key === 'ArrowRight' ? step : 0),
        y: framing.current.y + (event.key === 'ArrowUp' ? -step : event.key === 'ArrowDown' ? step : 0),
      })
      return
    }

    const zoomOut = event.key === '-' || event.key === '_' || event.code === 'NumpadSubtract'
    const zoomIn = event.key === '+' || event.key === '=' || event.code === 'NumpadAdd'
    if (zoomIn || zoomOut) {
      event.preventDefault()
      const step = event.shiftKey ? FINE_ZOOM_STEP : COARSE_ZOOM_STEP
      beginGesture('keys')
      showZoom(clampZoom(framing.current.zoom + (zoomOut ? -step : step)))
    }
  }

  function setFraming(mode: FramingMode) {
    if (!mediaSize) return
    cancelPendingCommit()
    gesture.current = undefined
    const nextCrop = cropForMode(
      mode,
      { width: mediaSize.naturalWidth, height: mediaSize.naturalHeight },
      { width: areaWidth, height: areaHeight },
    )
    // Force the screen to move, also when the stored crop is already this one.
    shown.current = { crop: '', layout: '' }
    if (sameCropRect(crop, nextCrop)) {
      if (frameSize) {
        const next = framingForCrop(nextCrop, mediaSize, frameSize)
        showPosition({ x: next.x, y: next.y })
        showZoom(next.zoom)
      }
      return
    }
    commitCrop(nextCrop)
  }

  const dpi = crop
    ? effectiveDpiForSource({
        cropPixelWidth: crop.width,
        areaWidthPt: areaWidth,
        isVector,
      })
    : undefined
  const lowQuality = !isVector && dpi !== undefined && isLowRes(dpi)
  const qualityLabel = isVector
    ? translate('cardEditor.dpi.vector')
    : dpi === undefined
      ? undefined
      : translate(lowQuality ? 'cardEditor.dpi.low' : 'cardEditor.dpi.good')
  const qualityText = qualityLabel && (
    <p className={`text-sm ${lowQuality ? 'text-[#ffd978]' : 'text-[#7ee2a8]'}`}>
      {qualityLabel}
    </p>
  )
  const activeMode = mediaSize
    ? matchingMode(
        crop,
        { width: mediaSize.naturalWidth, height: mediaSize.naturalHeight },
        { width: areaWidth, height: areaHeight },
      )
    : undefined
  const replaceImageKey =
    side === 'front' ? 'cardEditor.replace.front' : 'cardEditor.replace.back'
  const chooseImageKey =
    side === 'front' ? 'cardEditor.choose.front' : 'cardEditor.choose.back'
  const bleedInsetX = frameSize ? (bleed / areaWidth) * frameSize.width : 0
  const bleedInsetY = frameSize ? (bleed / areaHeight) * frameSize.height : 0
  const ringWidth = frameSize ? (bleed / cardSize.width) * frameSize.width : 0

  const tools: CropTool[] = source
    ? [
        'size',
        'background',
        ...(bleedControls ? (['bleed'] as const) : []),
        ...(showImageActions ? (['picture'] as const) : []),
      ]
    : sideHasBackground
      ? ['background', ...(bleedControls ? (['bleed'] as const) : [])]
      : []
  const requested = openTool !== undefined ? openTool : ownTool
  const activeTool =
    requested === null
      ? null
      : requested !== undefined && tools.includes(requested)
        ? requested
        : (tools[0] ?? null)

  function toggleTool(tool: CropTool) {
    const next = activeTool === tool ? null : tool
    setOwnTool(next)
    onOpenToolChange?.(next)
  }

  const colorInput = (label: 'cardEditor.background.color' | 'cardEditor.backgroundColor') => (
    <input
      className="input input-bordered h-11 w-14 shrink-0 p-1"
      type="color"
      aria-label={translate(label)}
      value={background.color}
      onChange={(event) => onBackgroundChange(side, event.currentTarget.value)}
    />
  )

  const sizePanel = (
    <>
      <label className="flex min-h-11 items-center gap-2 text-sm">
        <span>{translate('cardEditor.zoom')}</span>
        <input
          ref={sliderRef}
          className="card-editor-zoom-slider min-h-11 min-w-0 flex-1"
          type="range"
          min={MIN_ZOOM}
          max={MAX_ZOOM}
          step={FINE_ZOOM_STEP}
          value={zoom}
          onChange={(event) => handleSliderChange(Number(event.currentTarget.value))}
          onPointerUp={() => finishGesture('slider')}
          onPointerCancel={() => finishGesture('slider')}
          onLostPointerCapture={() => finishGesture('slider')}
          onTouchEnd={() => finishGesture('slider')}
          onTouchCancel={() => finishGesture('slider')}
          onKeyDown={(event) => {
            if (/^(Arrow|Page|Home|End)/.test(event.key)) beginGesture('keys')
          }}
          onKeyUp={() => finishGesture('keys')}
          onBlur={() => {
            finishGesture('keys')
            finishGesture('slider')
          }}
          title={translate('cardEditor.zoom.slider')}
          aria-label={translate('cardEditor.zoom.slider')}
          style={{
            '--range-progress': `${((zoom - MIN_ZOOM) / (MAX_ZOOM - MIN_ZOOM)) * 100}%`,
          } as CSSProperties}
        />
      </label>
      <div className="grid grid-cols-2 gap-2">
        {(['FIT', 'FILL'] as const).map((mode) => (
          <button
            key={mode}
            className={`flex min-h-14 min-w-0 items-center gap-1.5 rounded-lg border px-1.5 py-1 text-left ${
              activeMode === mode
                ? 'border-[#8f7bff] bg-[#30374f]'
                : 'border-[#2c3547] bg-[#1f2633]'
            }`}
            type="button"
            aria-pressed={activeMode === mode}
            disabled={!mediaSize}
            onClick={() => setFraming(mode)}
          >
            <ModeIcon mode={mode} />
            <span className="min-w-0">
              <span className="block text-sm font-semibold">
                {translate(mode === 'FIT' ? 'cardEditor.fit' : 'cardEditor.fill')}
              </span>
              <span className="block text-[11px] leading-tight text-[#a3adc2]">
                {translate(mode === 'FIT' ? 'cardEditor.fit.caption' : 'cardEditor.fill.caption')}
              </span>
            </span>
          </button>
        ))}
      </div>
      <div className="flex min-w-0 items-center gap-1">
        {zoomControls.map(({ label, text, step }, index) => (
          <button
            key={label}
            className={`btn h-11 min-h-11 w-11 shrink-0 p-0 ${index < 2 ? 'order-1' : 'order-3'}`}
            type="button"
            aria-label={translate(label)}
            title={translate(label)}
            onClick={() => stepZoom(framing.current.zoom + step)}
          >
            {text}
          </button>
        ))}
        <input
          className="input input-bordered zoom-number-input order-2 h-11 w-full min-w-0 flex-1 text-center"
          type="number"
          min={MIN_ZOOM}
          max={MAX_ZOOM}
          step={FINE_ZOOM_STEP}
          aria-label={translate('cardEditor.zoom.exact')}
          title={translate('cardEditor.zoom.exact')}
          value={zoomDraft ?? zoom.toFixed(2)}
          onChange={(event) => setZoomDraft(event.currentTarget.value)}
          onBlur={commitZoomDraft}
          onKeyDown={(event) => {
            if (event.key === 'ArrowUp' || event.key === 'ArrowDown') {
              event.preventDefault()
              setZoomDraft(undefined)
              const step = event.shiftKey ? COARSE_ZOOM_STEP : FINE_ZOOM_STEP
              beginGesture('keys')
              showZoom(
                clampZoom(framing.current.zoom + (event.key === 'ArrowDown' ? -step : step)),
              )
            } else if (event.key === 'Enter') {
              event.preventDefault()
              commitZoomDraft()
            }
          }}
          onKeyUp={() => finishGesture('keys')}
        />
      </div>
      {!showImageActions && qualityText}
    </>
  )

  const backgroundPanel = source ? (
    <>
      <div className="flex min-h-11 items-center gap-3">
        <label className="flex min-h-11 flex-1 items-center gap-3 text-sm">
          <input
            className="checkbox"
            type="checkbox"
            checked={background.enabled}
            onChange={(event) => onBackgroundToggle(side, event.currentTarget.checked)}
          />
          <span>{translate('cardEditor.background')}</span>
        </label>
        {colorInput('cardEditor.backgroundColor')}
      </div>
      <p className="text-sm text-[#a3adc2]">{translate('cardEditor.background.explain')}</p>
    </>
  ) : (
    <>
      <label className="flex min-h-11 items-center justify-between gap-3 text-sm">
        <span>{translate('cardEditor.background.color')}</span>
        {colorInput('cardEditor.background.color')}
      </label>
      <button
        className="btn btn-outline min-h-11 w-full shrink-0"
        type="button"
        onClick={() => imageInputRef.current?.click()}
      >
        {translate('cardEditor.background.choosePicture')}
      </button>
      <button
        className="btn btn-outline min-h-11 w-full shrink-0"
        type="button"
        onClick={() => onBackgroundToggle(side, false)}
      >
        {translate('cardEditor.background.remove')}
      </button>
    </>
  )

  const picturePanel = (
    <>
      {qualityText}
      <button
        className="btn btn-outline min-h-11 w-full shrink-0"
        type="button"
        onClick={() => imageInputRef.current?.click()}
      >
        {translate('cardEditor.replace')}
      </button>
      <button
        className="btn btn-outline min-h-11 w-full shrink-0"
        type="button"
        onClick={() => {
          cancelPendingCommit()
          gesture.current = undefined
          if (imageInputRef.current) imageInputRef.current.value = ''
          onImageRemove(side)
        }}
      >
        {translate('cardEditor.removeImage')}
      </button>
    </>
  )

  return (
    <section className={`flex min-w-0 flex-col ${fill ? 'min-h-0 flex-1' : ''}`}>
      <input
        ref={imageInputRef}
        className="sr-only"
        type="file"
        tabIndex={-1}
        accept=".png,.jpg,.jpeg,.webp,.gif,.bmp,.avif,.svg,image/*"
        aria-label={translate(replaceImageKey)}
        onChange={(event) => selectImage(event.currentTarget.files?.[0])}
      />
      <div
        className={`grid min-w-0 gap-3 ${
          fill ? 'card-editor-layout min-h-0 flex-1' : 'grid-cols-1'
        }`}
      >
        <div className={`relative min-w-0 ${fill ? 'card-editor-picture' : ''}`}>
          {source ? (
            <div
              ref={workspaceRef}
              className={`cropper-workspace overflow-hidden rounded-xl border border-[#2c3547] focus:outline focus:outline-2 focus:outline-primary focus:outline-offset-2 ${
                side === 'back' ? 'cropper-workspace-back' : ''
              } ${fill ? 'absolute inset-0' : 'relative h-[min(36vh,320px)] min-h-[220px] w-full'}`}
              tabIndex={0}
              onPointerDownCapture={() => workspaceRef.current?.focus({ preventScroll: true })}
              onTouchStart={() => beginGesture('picture')}
              onTouchEnd={handleTouchEnd}
              onTouchCancel={handleTouchEnd}
              onMouseDown={() => beginGesture('picture')}
              onKeyDown={handleWorkspaceKeyDown}
              onKeyUp={() => finishGesture('keys')}
              onBlur={() => finishGesture('keys')}
              style={{ backgroundColor: visibleBackground }}
              aria-label={translate(
                side === 'front'
                  ? 'cardEditor.workspace.label.front'
                  : 'cardEditor.workspace.label.back',
              )}
            >
              {frameSize && (
                <Cropper
                  image={source}
                  crop={cropPosition}
                  zoom={zoom}
                  minZoom={MIN_ZOOM}
                  maxZoom={MAX_ZOOM}
                  zoomWithScroll={false}
                  aspect={aspect}
                  cropSize={frameSize}
                  cropShape="rect"
                  objectFit="contain"
                  restrictPosition={false}
                  showGrid={false}
                  cropperProps={{ tabIndex: -1 }}
                  mediaProps={{
                    alt: translate(
                      side === 'front'
                        ? 'cardEditor.source.alt.front'
                        : 'cardEditor.source.alt.back',
                    ),
                    onError: () => onError(side, translate('cardEditor.image.error')),
                  }}
                  style={{ containerStyle: { width: '100%', height: '100%' } }}
                  onCropChange={showPosition}
                  onZoomChange={showZoom}
                  onCropAreaChange={(_area, areaPixels) => {
                    latestCrop.current = asCrop(areaPixels)
                  }}
                  onCropComplete={(_area, areaPixels) => {
                    latestCrop.current = asCrop(areaPixels)
                  }}
                  setMediaSize={setMediaSize}
                  onMediaLoaded={handleMediaLoaded}
                />
              )}
              {frameSize && bleedMode === 'COLOR' && (
                <div
                  aria-hidden="true"
                  className="crop-bleed-ring pointer-events-none absolute left-1/2 top-1/2 z-10"
                  style={{
                    width: frameSize.width,
                    height: frameSize.height,
                    boxSizing: 'border-box',
                    boxShadow: `0 0 0 ${ringWidth}px ${card.bleedColor}`,
                    transform: 'translate(-50%, -50%)',
                  }}
                />
              )}
              {frameSize && (
                <div
                  aria-hidden="true"
                  className="trim-line pointer-events-none absolute left-1/2 top-1/2 z-10"
                  style={{
                    width: frameSize.width - 2 * bleedInsetX,
                    height: frameSize.height - 2 * bleedInsetY,
                    transform: 'translate(-50%, -50%)',
                  }}
                />
              )}
            </div>
          ) : (
            <div className="card-editor-empty flex items-center justify-center gap-4">
              <button
                className="block shrink-0 rounded-xl focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#8f7bff]"
                type="button"
                style={{
                  width: `min(250px, 100cqw, calc(100cqh * ${cardSize.width / cardSize.height}))`,
                }}
                aria-label={translate(chooseImageKey)}
                onClick={() => imageInputRef.current?.click()}
                onDragOver={(event) => event.preventDefault()}
                onDrop={handleImageDrop}
              >
                <CardFace
                  card={card}
                  side={side}
                  cardSize={cardSize}
                  showBleedRing={bleedMode === 'COLOR'}
                />
              </button>
            </div>
          )}
          {pulse > 0 && <span key={pulse} aria-hidden="true" className="edit-pulse" />}
        </div>

        <div className={`flex min-w-0 flex-col gap-2 ${fill ? 'card-editor-tools' : ''}`}>
          {error && (
            <p role="alert" className="text-sm text-error">
              {error}
            </p>
          )}
          {!source && !sideHasBackground && (
            <>
              <button
                className="btn btn-primary min-h-11 w-full"
                type="button"
                onClick={() => imageInputRef.current?.click()}
              >
                {translate(chooseImageKey)}
              </button>
              <button
                className="btn btn-outline min-h-11 w-full"
                type="button"
                onClick={() => onBackgroundToggle(side, true)}
              >
                {translate('cardEditor.background.plain')}
              </button>
            </>
          )}
          {tools.length > 0 && (
            <>
              <div
                className="flex shrink-0 gap-1"
                role="group"
                aria-label={translate('cardEditor.tools.label')}
              >
                {tools.map((tool) => (
                  <button
                    key={tool}
                    className={`min-h-11 min-w-0 flex-1 rounded-lg border px-0.5 text-[13px] ${
                      activeTool === tool
                        ? 'border-[#8f7bff] bg-[#30374f] font-semibold text-[#e8ecf4]'
                        : 'border-[#2c3547] bg-[#10141c] text-[#a3adc2]'
                    }`}
                    type="button"
                    aria-expanded={activeTool === tool}
                    aria-controls={panelId}
                    onClick={() => toggleTool(tool)}
                  >
                    {translate(toolLabels[tool])}
                    {tool === 'picture' && lowQuality && (
                      <>
                        <span aria-hidden="true" className="ml-1 inline-block h-2 w-2 rounded-full bg-[#ffd978]" />
                        <span className="sr-only">
                          {translate('cardEditor.picture.lowWarning')}
                        </span>
                      </>
                    )}
                  </button>
                ))}
              </div>
              <div id={panelId}>
                {activeTool && (
                  <div key={activeTool} className="crop-toolset">
                    {activeTool === 'size' && sizePanel}
                    {activeTool === 'background' && backgroundPanel}
                    {activeTool === 'bleed' && bleedControls}
                    {activeTool === 'picture' && picturePanel}
                  </div>
                )}
              </div>
            </>
          )}
        </div>
      </div>
    </section>
  )
}
