import { createTranslator } from '../i18n/messages.ts'
import { en } from '../i18n/en.ts'

const translate = createTranslator(en, 'en')

/** Holds the screen until the app knows whether a saved deck is coming. */
export default function DeckPlaceholder({ show }: { show: boolean }) {
  return (
    <main className="flex h-[100dvh] items-center justify-center bg-[#10141c] text-[#a3adc2]">
      {show && (
        <p role="status" className="motion-safe:animate-pulse">
          {translate('autosave.loading')}
        </p>
      )}
    </main>
  )
}
