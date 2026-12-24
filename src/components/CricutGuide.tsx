import {
  cricutBlockSize,
  cricutSetupFileName,
  cricutSetupSvg,
  DESIGN_SPACE_PRINTED_BUTTON,
  type CricutTemplate,
} from '../lib/cricut.ts'
import { downloadBlob } from '../lib/cardOps.ts'
import { createTranslator } from '../i18n/messages.ts'
import { formatNumber } from '../i18n/numbers.ts'
import { en } from '../i18n/en.ts'
import { Dialog } from './Dialog.tsx'

const translate = createTranslator(en, 'en')

export type CricutGuideView = 'setup' | 'deck'

const VIEWS: CricutGuideView[] = ['setup', 'deck']

type CricutGuideProps = {
  view: CricutGuideView
  template: CricutTemplate
  onViewChange: (view: CricutGuideView) => void
  onClose: () => void
}

/** The steps in Design Space. One list for one time, one for each deck. */
export default function CricutGuide({
  view,
  template,
  onViewChange,
  onClose,
}: CricutGuideProps) {
  const locale = new Intl.NumberFormat().resolvedOptions().locale
  const size = cricutBlockSize(template)

  function downloadSetup() {
    downloadBlob(
      new Blob([cricutSetupSvg(template)], { type: 'image/svg+xml' }),
      cricutSetupFileName(template),
    )
  }

  return (
    <Dialog
      open
      onClose={onClose}
      title={translate('cricut.title')}
      closeButtonLabel={translate('cricut.close')}
      size="sm"
    >
      <div
        className="mb-3 grid grid-cols-2 gap-2"
        role="group"
        aria-label={translate('cricut.lists')}
      >
        {VIEWS.map((option) => (
          <button
            key={option}
            className={`min-h-11 rounded-[10px] border-2 px-2 font-semibold ${
              view === option ? 'border-[#8f7bff] bg-[#1f2633]' : 'border-base-300'
            }`}
            type="button"
            aria-pressed={view === option}
            onClick={() => onViewChange(option)}
          >
            {translate(`cricut.${option}.tab`)}
          </button>
        ))}
      </div>

      {view === 'setup' ? (
        <>
          <button
            className="btn btn-primary mb-3 min-h-11 w-full"
            type="button"
            onClick={downloadSetup}
          >
            {translate('cricut.setup.download')}
          </button>
          <ol className="m-0 list-decimal space-y-2 pl-5 text-sm leading-6">
            <li>{translate('cricut.setup.upload')}</li>
            <li>{translate('cricut.setup.type')}</li>
            <li>
              {translate('cricut.setup.size', {
                width: formatNumber(size.width / 72, locale),
                height: formatNumber(size.height / 72, locale),
              })}
            </li>
            <li>
              {translate('cricut.setup.save', {
                name: translate(`cricut.project.${template.id}`),
              })}
            </li>
          </ol>
        </>
      ) : (
        <>
          <ol className="m-0 list-decimal space-y-2 pl-5 text-sm leading-6">
            <li>{translate('cricut.deck.print')}</li>
            <li>{translate('cricut.deck.open')}</li>
            <li>
              {translate('cricut.deck.printed', {
                button: DESIGN_SPACE_PRINTED_BUTTON,
              })}
            </li>
            <li>{translate('cricut.deck.mat')}</li>
            <li>{translate('cricut.deck.cut')}</li>
          </ol>
          <ul className="mt-3 list-disc space-y-1 pl-5 text-sm text-base-content/70">
            <li>{translate('cricut.deck.paper')}</li>
            <li>{translate('cricut.deck.bleed')}</li>
            <li>{translate('cricut.deck.last')}</li>
          </ul>
        </>
      )}
    </Dialog>
  )
}
