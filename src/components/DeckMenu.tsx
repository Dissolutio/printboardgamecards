import { useEffect, useRef, useState } from 'react'
import { createTranslator } from '../i18n/messages.ts'
import { en } from '../i18n/en.ts'

const translate = createTranslator(en, 'en')

type DeckMenuProps = {
  disabled: boolean
  canRedo: boolean
  historyDisabled: boolean
  onNewDeck: () => void
  onStarterDeck: () => void
  onOpenProject: () => void
  onSaveProject: () => void
  onRedo: () => void
  onAlignPrinter: () => void
  onAdjustPdf: () => void
  onHelp: () => void
}

export default function DeckMenu({
  disabled,
  canRedo,
  historyDisabled,
  onNewDeck,
  onStarterDeck,
  onOpenProject,
  onSaveProject,
  onRedo,
  onAlignPrinter,
  onAdjustPdf,
  onHelp,
}: DeckMenuProps) {
  const [open, setOpen] = useState(false)
  const menuButtonRef = useRef<HTMLButtonElement>(null)
  const closeButtonRef = useRef<HTMLButtonElement>(null)

  useEffect(() => {
    if (!open) return

    closeButtonRef.current?.focus()
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key !== 'Escape') return
      event.preventDefault()
      setOpen(false)
      menuButtonRef.current?.focus()
    }
    document.addEventListener('keydown', handleKeyDown)
    return () => document.removeEventListener('keydown', handleKeyDown)
  }, [open])

  function closeFromOutside() {
    setOpen(false)
    menuButtonRef.current?.focus()
  }

  function run(action: () => void) {
    setOpen(false)
    action()
  }

  return (
    <>
      <button
        ref={menuButtonRef}
        aria-label={translate('deck.header.menu')}
        aria-expanded={open}
        aria-controls="deck-menu"
        className="btn btn-ghost h-11 min-h-11 w-11 shrink-0 p-0"
        type="button"
        disabled={disabled}
        onClick={() => setOpen((current) => !current)}
      >
        <svg aria-hidden="true" viewBox="0 0 24 24" className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth="2">
          <path d="M4 6h16M4 12h16M4 18h16" />
        </svg>
      </button>
      {open && (
        <div
          className="fixed inset-0 z-40 bg-black/65"
          onClick={closeFromOutside}
        >
          <nav
            id="deck-menu"
            aria-label={translate('deck.menu.title')}
            aria-modal="true"
            className="flex h-full w-[300px] max-w-[85vw] flex-col border-r border-[#2c3547] bg-[#181e29] p-2"
            role="dialog"
            onClick={(event) => event.stopPropagation()}
          >
            <div className="flex items-center justify-between pb-2 pl-3">
              <span className="text-[17px] font-semibold">
                {translate('deck.menu.title')}
              </span>
              <button
                ref={closeButtonRef}
                aria-label={translate('deck.menu.close')}
                className="btn btn-ghost h-11 min-h-11 w-11 p-0 text-2xl"
                type="button"
                onClick={() => setOpen(false)}
              >
                ×
              </button>
            </div>
            <button className="btn btn-ghost min-h-12 justify-start text-base" type="button" onClick={() => run(onNewDeck)}>
              {translate('deck.menu.newDeck')}
            </button>
            <button className="btn btn-ghost min-h-12 justify-start text-base" type="button" disabled={disabled} onClick={() => run(onStarterDeck)}>
              {translate('deck.menu.starterDeck')}
            </button>
            <button className="btn btn-ghost min-h-12 justify-start text-base" type="button" disabled={disabled} onClick={() => run(onOpenProject)}>
              {translate('deck.menu.openProject')}
            </button>
            <button className="btn btn-ghost min-h-12 justify-start text-base" type="button" disabled={disabled} onClick={() => run(onSaveProject)}>
              {translate('deck.menu.saveProject')}
            </button>
            <button
              className="btn btn-ghost min-h-12 justify-start text-base min-[700px]:hidden"
              type="button"
              disabled={historyDisabled || !canRedo}
              onClick={() => run(onRedo)}
            >
              {translate('redo.button')}
            </button>
            <div className="mx-3 my-2 border-t border-[#2c3547]" />
            <span className="px-3 py-2 font-semibold">
              {translate('deck.menu.printerTools')}
            </span>
            <button className="btn btn-ghost min-h-12 justify-start text-base" type="button" disabled={disabled} onClick={() => run(onAlignPrinter)}>
              {translate('deck.menu.alignPrinter')}
            </button>
            <button className="btn btn-ghost min-h-12 justify-start text-base" type="button" onClick={() => run(onAdjustPdf)}>
              {translate('deck.menu.adjustPdf')}
            </button>
            <button className="btn btn-ghost min-h-12 justify-start text-base" type="button" onClick={() => run(onHelp)}>
              {translate('deck.menu.help')}
            </button>
            <span className="mt-auto px-3 py-4 text-sm text-[#a3adc2]">
              {translate('deck.menu.localPictures')}
            </span>
          </nav>
        </div>
      )}
    </>
  )
}
