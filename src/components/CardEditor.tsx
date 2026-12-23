import { SideCrop, type CropTool } from './SideCrop.tsx'
import type { Size } from '../lib/geometry.ts'
import { DEFAULT_BLEED } from '../lib/geometry.ts'
import { cropAreaSize } from '../lib/crop.ts'
import { withBackgroundEnabled } from '../lib/piece.ts'
import type { BleedMode, Card, CardSide, PixelCropRect } from '../types.ts'
import { createTranslator } from '../i18n/messages.ts'
import { en } from '../i18n/en.ts'

const translate = createTranslator(en, 'en')

type CardEditorProps = {
  card: Card
  side: CardSide
  openTool?: CropTool | null
  onOpenToolChange: (tool: CropTool | null) => void
  pulse: number
  cardSize: Size
  errors: Record<CardSide, string | undefined>
  onCardChange: (card: Card) => void
  onBleedModeChange: (cardId: string, mode: BleedMode) => void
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
}

export default function CardEditor({
  card,
  side,
  openTool,
  onOpenToolChange,
  pulse,
  cardSize,
  errors,
  onCardChange,
  onBleedModeChange,
  onImageSelect,
  onImageRemove,
  onCropChange,
  onProcessedImage,
  onError,
}: CardEditorProps) {
  const area = cropAreaSize(cardSize, DEFAULT_BLEED, card.bleedMode)
  const source = side === 'front' ? card.frontSrc : card.backSrc
  const isVector = side === 'front' ? card.frontIsVector : card.backIsVector
  const processedSource =
    side === 'front' ? card.frontProcessedSrc : card.backProcessedSrc
  const crop = side === 'front' ? card.frontCrop : card.backCrop
  const backgroundKey = side === 'front' ? 'frontBackground' : 'backBackground'
  const sideBackground = card[backgroundKey]
  const bleedControls = (
    <>
      <fieldset className="shrink-0">
        <legend className="sr-only">{translate('cardEditor.bleed.mode')}</legend>
        <div className="flex gap-2">
          {(['IMAGE', 'COLOR'] as const).map((mode) => (
            <button
              key={mode}
              className={`btn min-h-11 min-w-0 flex-1 px-2 ${card.bleedMode === mode ? 'btn-primary' : 'btn-outline'}`}
              type="button"
              aria-pressed={card.bleedMode === mode}
              onClick={() => onBleedModeChange(card.id, mode)}
            >
              {translate(
                mode === 'IMAGE'
                  ? 'cardEditor.bleed.extendImage'
                  : 'cardEditor.bleed.solidColor',
              )}
            </button>
          ))}
          {card.bleedMode === 'COLOR' && (
            <input
              className="input input-bordered h-11 w-14 shrink-0 p-1"
              type="color"
              aria-label={translate('cardEditor.bleed.color')}
              value={card.bleedColor}
              onChange={(event) =>
                onCardChange({ ...card, bleedColor: event.currentTarget.value })
              }
            />
          )}
        </div>
      </fieldset>
      <p className="text-sm text-[#a3adc2]">{translate('cardEditor.bleed.explain')}</p>
      <p className="text-sm text-[#a3adc2]">{translate('cardEditor.cutLineHint')}</p>
    </>
  )

  return (
    <div className="flex min-h-0 min-w-0 flex-1 flex-col">
      <SideCrop
        key={`${side}-${source ?? 'empty'}`}
        card={card}
        side={side}
        source={source ?? ''}
        isVector={isVector ?? false}
        processedSource={processedSource}
        crop={crop}
        cardSize={cardSize}
        areaWidth={area.width}
        areaHeight={area.height}
        bleedMode={card.bleedMode}
        bleed={DEFAULT_BLEED}
        background={sideBackground}
        error={errors[side]}
        fill
        openTool={openTool}
        onOpenToolChange={onOpenToolChange}
        pulse={pulse}
        bleedControls={bleedControls}
        onImageSelect={onImageSelect}
        onImageRemove={onImageRemove}
        onCropChange={onCropChange}
        onProcessedImage={onProcessedImage}
        onError={onError}
        onBackgroundToggle={(selectedSide, enabled) => {
          const key = selectedSide === 'front' ? 'frontBackground' : 'backBackground'
          onCardChange({
            ...card,
            [key]: withBackgroundEnabled(card[key], enabled),
          })
        }}
        onBackgroundChange={(selectedSide, color) => {
          const key = selectedSide === 'front' ? 'frontBackground' : 'backBackground'
          // Choosing a color also turns the background on.
          onCardChange({ ...card, [key]: { enabled: true, color } })
        }}
      />
    </div>
  )
}
