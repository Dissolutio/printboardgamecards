import { createTranslator } from '../i18n/messages.ts'
import { en } from '../i18n/en.ts'
import { formatNumber } from '../i18n/numbers.ts'
import type { PaperName, PresetName } from '../hooks/useSettings.ts'
import { CARD_PRESETS } from '../lib/geometry.ts'
import { Dialog } from './Dialog.tsx'

const translate = createTranslator(en, 'en')

const presetLabelKeys: Record<PresetName, string> = {
  POKER: 'adjustPdf.cardSize.poker',
  BRIDGE: 'adjustPdf.cardSize.bridge',
  MINI: 'adjustPdf.cardSize.mini',
  TAROT: 'adjustPdf.cardSize.tarot',
}

export default function DeckSettingsDialog({
  open,
  onClose,
  presetName,
  paperName,
  disabled,
  onPresetChange,
  onPaperChange,
}: {
  open: boolean
  onClose: () => void
  presetName: PresetName
  paperName: PaperName
  disabled: boolean
  onPresetChange: (value: PresetName) => void
  onPaperChange: (value: PaperName) => void
}) {
  const locale = new Intl.NumberFormat().resolvedOptions().locale
  const size = CARD_PRESETS[presetName]
  const width = formatNumber((size.width * 25.4) / 72, locale, {
    maximumFractionDigits: 1,
  })
  const height = formatNumber((size.height * 25.4) / 72, locale, {
    maximumFractionDigits: 1,
  })

  return (
    <Dialog
      open={open}
      onClose={onClose}
      title={translate('deck.settings.title')}
      closeButtonLabel={translate('deck.settings.close')}
      bottomSheetOnPhone
      footer={
        <button
          className="btn btn-primary min-h-[52px] w-full rounded-[10px] text-base"
          type="button"
          onClick={onClose}
        >
          {translate('deck.settings.done')}
        </button>
      }
    >
      <div className="space-y-5">
        <fieldset className="space-y-2 border-0 p-0">
          <legend className="font-semibold">{translate('deck.settings.cardSize')}</legend>
          <div className="grid grid-cols-4 gap-2">
            {(Object.keys(CARD_PRESETS) as PresetName[]).map((name) => {
              const preset = CARD_PRESETS[name]
              const thumbnailScale = 50 / CARD_PRESETS.POKER.height
              const thumbnailHeight = preset.height * thumbnailScale
              const thumbnailWidth = preset.width * thumbnailScale
              return (
                <button
                  key={name}
                  aria-pressed={presetName === name}
                  className={`flex min-h-[112px] flex-col items-center justify-end gap-1.5 rounded-[10px] border-2 bg-[#1f2633] p-2 text-sm ${
                    presetName === name ? 'border-[#8f7bff]' : 'border-[#2c3547]'
                  }`}
                  type="button"
                  disabled={disabled}
                  onClick={() => onPresetChange(name)}
                >
                  <span
                    aria-hidden="true"
                    className="rounded-[3px] bg-[#f6f4ee]"
                    style={{ width: `${thumbnailWidth}px`, height: `${thumbnailHeight}px` }}
                  />
                  <span className="font-semibold">
                    {translate(presetLabelKeys[name])}
                  </span>
                </button>
              )
            })}
          </div>
          <p className="m-0 text-[13px] text-[#a3adc2]">
            {translate('deck.settings.sizeDescription', { width, height })}
          </p>
        </fieldset>
        <fieldset className="space-y-2 border-0 p-0">
          <legend className="font-semibold">{translate('deck.settings.paper')}</legend>
          <div className="grid grid-cols-2 gap-2">
            {(['LETTER', 'A4'] as const).map((name) => (
              <button
                key={name}
                aria-pressed={paperName === name}
                className={`min-h-12 rounded-[10px] border-2 bg-[#1f2633] font-semibold ${
                  paperName === name ? 'border-[#8f7bff]' : 'border-[#2c3547]'
                }`}
                type="button"
                disabled={disabled}
                onClick={() => onPaperChange(name)}
              >
                {translate(`printSummary.paper.${name}`)}
              </button>
            ))}
          </div>
        </fieldset>
      </div>
    </Dialog>
  )
}
