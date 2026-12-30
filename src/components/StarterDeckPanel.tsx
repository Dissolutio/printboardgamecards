import { useEffect, useMemo, useRef, useState } from 'react'
import type { Size } from '../lib/geometry.ts'
import { DEFAULT_BLEED } from '../lib/geometry.ts'
import { cropAreaSize } from '../lib/crop.ts'
import {
  BACK_DESIGNS,
  BACK_PALETTES,
  backSvgToDataUrl,
  generateBackSvg,
  type BackDesignId,
} from '../lib/backDesigns.ts'
import { backSvgSize } from '../lib/starterDeckBuild.ts'
import { isSvgFile } from '../lib/vectorSource.ts'
import { IMAGE_ACCEPT, imageMotion } from '../lib/movingImage.ts'
import { getImageType } from '../lib/imageType.ts'
import type { Card, CardSide, PixelCropRect } from '../types.ts'
import { createTranslator } from '../i18n/messages.ts'
import { en } from '../i18n/en.ts'
import { SideCrop } from './SideCrop.tsx'
import CardFace from './CardFace.tsx'

const numberFormat = new Intl.NumberFormat()
const translate = createTranslator(en, 'en')

type PaletteId = (typeof BACK_PALETTES)[number]['id']

export type StarterBackChoice =
  | {
      type: 'design'
      design: BackDesignId
      paletteId: PaletteId
      border: boolean
    }
  | {
      type: 'image'
      file: File
      draftCard: Card
      processedBlob: Blob
    }

type StarterDeckPanelProps = {
  cardSize: Size
  paperName: string
  disabled: boolean
  isLoadingManifest: boolean
  isProcessing: boolean
  progress?: { done: number; total: number }
  error?: string
  includeJokers: boolean
  onIncludeJokersChange: (include: boolean) => void
  onCreate: (options: {
    includeJokers: boolean
    back: StarterBackChoice
  }) => Promise<boolean>
}

export default function StarterDeckPanel({
  cardSize,
  paperName,
  disabled,
  isLoadingManifest,
  isProcessing,
  progress,
  error,
  includeJokers,
  onIncludeJokersChange,
  onCreate,
}: StarterDeckPanelProps) {
  const [backType, setBackType] = useState<'design' | 'image'>('design')
  const [design, setDesign] = useState<BackDesignId>(BACK_DESIGNS[1].id)
  const [paletteId, setPaletteId] = useState<PaletteId>(BACK_PALETTES[0].id)
  const [border, setBorder] = useState(true)
  const [imageFile, setImageFile] = useState<File>()
  const [draftCard, setDraftCard] = useState<Card>()
  const [processedBlob, setProcessedBlob] = useState<Blob>()
  const imageRequest = useRef(0)
  const [cropError, setCropError] = useState<string | undefined>(undefined)
  const [cropResetMessage, setCropResetMessage] = useState<string | undefined>(undefined)
  const [cropResetRevision, setCropResetRevision] = useState(0)
  const imageInputRef = useRef<HTMLInputElement>(null)
  const draftSourceUrl = useRef<string | undefined>(undefined)
  const draftProcessedUrl = useRef<string | undefined>(undefined)
  const previousGeometry = useRef({ cardSize, paperName })
  const palette = BACK_PALETTES.find((option) => option.id === paletteId) ?? BACK_PALETTES[0]
  const cropArea = cropAreaSize(cardSize, DEFAULT_BLEED, 'COLOR')
  const designPreviews = useMemo(() => {
    const size = backSvgSize(cardSize)
    return BACK_DESIGNS.filter(({ id }) =>
      ['LATTICE', 'STRIPES', 'DOTS'].includes(id),
    ).map((option) => ({
      ...option,
      src: backSvgToDataUrl(
        generateBackSvg({
          design: option.id,
          width: size.width,
          height: size.height,
          primary: palette.primary,
          secondary: palette.secondary,
          border,
        }),
      ),
    }))
  }, [border, cardSize, palette])
  const selectedDesignPreview =
    designPreviews.find((option) => option.id === design) ?? designPreviews[0]
  const generatedBackPreview = selectedDesignPreview?.src ?? ''
  const backPreview = draftCard?.backProcessedSrc ?? draftCard?.backSrc ?? generatedBackPreview
  const previewCard: Card = {
    id: 'starter-preview',
    bleedMode: 'COLOR',
    frontSrc: `${import.meta.env.BASE_URL}decks/classic/AS.svg`,
    backSrc: backPreview,
    frontIsVector: true,
    backIsVector: true,
    frontBackground: { enabled: false, color: '#ffffff' },
    backBackground: { enabled: false, color: '#ffffff' },
    bleedColor: '#ffffff',
    quantity: 1,
  }
  useEffect(
    () => () => {
      if (draftSourceUrl.current) URL.revokeObjectURL(draftSourceUrl.current)
      if (draftProcessedUrl.current) URL.revokeObjectURL(draftProcessedUrl.current)
    },
    [],
  )

  function revokeDraftUrls() {
    if (draftSourceUrl.current) URL.revokeObjectURL(draftSourceUrl.current)
    if (draftProcessedUrl.current) URL.revokeObjectURL(draftProcessedUrl.current)
    draftSourceUrl.current = undefined
    draftProcessedUrl.current = undefined
  }

  function clearDraft() {
    imageRequest.current += 1
    revokeDraftUrls()
    setImageFile(undefined)
    setDraftCard(undefined)
    setProcessedBlob(undefined)
    setCropError(undefined)
    setCropResetMessage(undefined)
  }

  async function replaceDraft(file: File) {
    const request = ++imageRequest.current
    const motion = await imageMotion(file)
    if (request !== imageRequest.current) return
    if (motion !== 'still') {
      setCropError(translate(`cardEditor.image.${motion}`))
      return
    }
    const type = getImageType(file)
    const sourceFile =
      (!file.type || file.type.toLowerCase() === 'application/octet-stream') && type
        ? new Blob([file], { type })
        : file
    const source = URL.createObjectURL(sourceFile)
    revokeDraftUrls()
    draftSourceUrl.current = source
    setBackType('image')
    setImageFile(file)
    setDraftCard({
      id: 'starter-back-draft',
      bleedMode: 'COLOR',
      backSrc: source,
      backIsVector: isSvgFile(file),
      frontBackground: { enabled: false, color: '#ffffff' },
      backBackground: { enabled: false, color: '#ffffff' },
      bleedColor: '#ffffff',
      quantity: 1,
    })
    setProcessedBlob(undefined)
    setCropError(undefined)
    setCropResetMessage(undefined)
  }

  function handleCropChange(side: CardSide, crop: PixelCropRect) {
    if (side !== 'back') return
    if (draftProcessedUrl.current) URL.revokeObjectURL(draftProcessedUrl.current)
    draftProcessedUrl.current = undefined
    setProcessedBlob(undefined)
    setDraftCard((current) =>
      current ? { ...current, backCrop: crop, backProcessedSrc: undefined } : current,
    )
  }

  function handleProcessedImage(
    ...args: [string, CardSide, Blob, PixelCropRect, string]
  ) {
    const [, side, blob] = args
    if (side !== 'back') return
    if (draftProcessedUrl.current) URL.revokeObjectURL(draftProcessedUrl.current)
    const processedSource = URL.createObjectURL(blob)
    draftProcessedUrl.current = processedSource
    setProcessedBlob(blob)
    setDraftCard((current) =>
      current ? { ...current, backProcessedSrc: processedSource } : current,
    )
  }

  useEffect(() => {
    const previous = previousGeometry.current
    const geometryChanged =
      previous.cardSize.width !== cardSize.width ||
      previous.cardSize.height !== cardSize.height ||
      previous.paperName !== paperName
    previousGeometry.current = { cardSize, paperName }
    if (!geometryChanged || !draftCard?.backCrop) return

    if (draftProcessedUrl.current) URL.revokeObjectURL(draftProcessedUrl.current)
    draftProcessedUrl.current = undefined
    setDraftCard((current) =>
      current ? { ...current, backCrop: undefined, backProcessedSrc: undefined } : current,
    )
    setProcessedBlob(undefined)
    setCropError(undefined)
    setCropResetMessage(translate('starterDeck.cropReset'))
    setCropResetRevision((current) => current + 1)
  }, [cardSize, draftCard, paperName])

  async function handleCreate() {
    if (backType === 'image') {
      if (imageFile && draftCard?.backCrop && processedBlob) {
        const created = await onCreate({
          includeJokers,
          back: { type: 'image', file: imageFile, draftCard, processedBlob },
        })
        if (created) clearDraft()
      }
      return
    }
    await onCreate({
      includeJokers,
      back: { type: 'design', design, paletteId, border },
    })
  }

  const busy = disabled || isLoadingManifest || isProcessing
  const missingImage =
    backType === 'image' &&
    (!imageFile || !draftCard?.backCrop || !processedBlob)

  return (
    <section className={`starter-panel ${backType === 'image' ? 'is-cropping' : ''}`}>
      <input
        ref={imageInputRef}
        className="hidden"
        type="file"
        accept={IMAGE_ACCEPT}
        disabled={busy}
        aria-label={translate('starterDeck.image.choose')}
        onChange={(event) => {
          const file = event.currentTarget.files?.[0]
          if (file) void replaceDraft(file)
          event.currentTarget.value = ''
        }}
      />
      {backType === 'design' && (
        <div className="starter-preview" role="group" aria-label={translate('starterDeck.preview.label')}>
          <CardFace
            card={previewCard}
            side="front"
            cardSize={cardSize}
            showBleedRing
            aspectIncludesBleed={false}
            source={previewCard.frontSrc}
            alt={translate('starterDeck.preview.front')}
          />
          <CardFace
            card={previewCard}
            side="back"
            cardSize={cardSize}
            showBleedRing
            aspectIncludesBleed={false}
            source={backPreview}
            alt={translate('starterDeck.preview.back')}
          />
        </div>
      )}

      <div className="starter-controls">
        {backType === 'design' ? (
          <>
            <h3>{translate('starterDeck.back.title')}</h3>
            <div className="back-design-grid">
              {designPreviews.map((option) => (
                <button
                  key={option.id}
                  className={`back-design-tile ${design === option.id ? 'is-selected' : ''}`}
                  type="button"
                  aria-pressed={design === option.id}
                  disabled={busy}
                  onClick={() => {
                    clearDraft()
                    setDesign(option.id)
                  }}
                >
                  <img
                    src={option.src}
                    alt=""
                    style={{ aspectRatio: `${cardSize.width} / ${cardSize.height}` }}
                  />
                  {translate(`starterDeck.back.${option.id.toLowerCase()}`)}
                </button>
              ))}
              <button
                className="back-design-tile image-tile"
                type="button"
                aria-pressed={false}
                disabled={busy}
                onClick={() => imageInputRef.current?.click()}
              >
                <span className="image-tile-icon" aria-hidden="true">+</span>
                {translate('starterDeck.back.myPicture')}
              </button>
            </div>

            <div className="back-options">
              <span className="sr-only">{translate('starterDeck.colors.title')}</span>
              <div className="color-swatches" role="group" aria-label={translate('starterDeck.colors.title')}>
                {BACK_PALETTES.map((option) => {
                  const colorName = translate(`starterDeck.colors.${option.id.toLowerCase()}`)
                  return (
                    <button
                      key={option.id}
                      className={`color-swatch ${paletteId === option.id ? 'is-selected' : ''}`}
                      type="button"
                      aria-label={translate('starterDeck.colors.use', { colors: colorName })}
                      aria-pressed={paletteId === option.id}
                      disabled={busy}
                      style={{
                        background: `linear-gradient(135deg, ${option.primary} 50%, ${option.secondary} 50%)`,
                      }}
                      onClick={() => setPaletteId(option.id)}
                    />
                  )
                })}
              </div>
            </div>

            <div className="starter-toggles">
              <button
                className={`starter-toggle ${border ? 'is-selected' : ''}`}
                type="button"
                aria-pressed={border}
                disabled={busy}
                onClick={() => setBorder((current) => !current)}
              >
                {translate('starterDeck.border')}
              </button>
              <button
                className={`starter-toggle ${includeJokers ? 'is-selected' : ''}`}
                type="button"
                aria-pressed={includeJokers}
                disabled={busy}
                onClick={() => onIncludeJokersChange(!includeJokers)}
              >
                {translate('starterDeck.jokers')}
              </button>
            </div>
          </>
        ) : (
          <div className="starter-image-flow">
            <button
              className="btn btn-ghost min-h-11 self-start px-2"
              type="button"
              disabled={busy}
              onClick={() => {
                clearDraft()
                setBackType('design')
              }}
            >
              {translate('starterDeck.back.toChoices')}
            </button>
            {!draftCard?.backSrc ? (
              <>
                <p>{translate('starterDeck.image.prompt')}</p>
                <button
                  className="btn btn-outline min-h-11"
                  type="button"
                  disabled={busy}
                  onClick={() => imageInputRef.current?.click()}
                >
                  {translate('starterDeck.image.choose')}
                </button>
              </>
            ) : (
              <>
                <button
                  className="btn btn-outline min-h-11 self-start"
                  type="button"
                  disabled={busy}
                  onClick={() => imageInputRef.current?.click()}
                >
                  {translate('starterDeck.image.replace')}
                </button>
                <SideCrop
                  key={`${draftCard.backSrc}:${cardSize.width}:${cardSize.height}:${paperName}:${cropResetRevision}`}
                  card={draftCard}
                  side="back"
                  source={draftCard.backSrc}
                  isVector={draftCard.backIsVector ?? false}
                  processedSource={draftCard.backProcessedSrc}
                  crop={draftCard.backCrop}
                  cardSize={cardSize}
                  areaWidth={cropArea.width}
                  areaHeight={cropArea.height}
                  bleedMode="COLOR"
                  bleed={DEFAULT_BLEED}
                  seedMissingCrop
                  background={draftCard.backBackground}
                  error={cropError}
                  onImageSelect={(_side, file) => replaceDraft(file)}
                  onImageRemove={clearDraft}
                  onCropChange={handleCropChange}
                  onProcessedImage={handleProcessedImage}
                  onError={(_side, message) => setCropError(message)}
                  onBackgroundToggle={(_side, enabled) =>
                    setDraftCard((current) =>
                      current
                        ? {
                            ...current,
                            backBackground: { ...current.backBackground, enabled },
                          }
                        : current,
                    )
                  }
                  onBackgroundChange={(_side, color) =>
                    setDraftCard((current) =>
                      current
                        ? {
                            ...current,
                            backBackground: { ...current.backBackground, color },
                          }
                        : current,
                    )
                  }
                  showImageActions={false}
                />
              </>
            )}
          </div>
        )}
      </div>

      <div className="starter-status">
        {missingImage && (
          <p className="text-sm text-base-content/70">{translate('starterDeck.image.missing')}</p>
        )}
        {cropResetMessage && <p className="text-sm text-warning" role="status">{cropResetMessage}</p>}
        {cropError && <p className="text-sm text-error" role="alert">{cropError}</p>}
        {backType === 'image' && imageFile && imageFile.size > 1_000_000 && (
          <p className="text-sm text-warning">{translate('starterDeck.image.large')}</p>
        )}
        {isLoadingManifest && (
          <p className="text-sm" role="status">{translate('starterDeck.loading')}</p>
        )}
        {isProcessing && progress && (
          <p className="text-sm" role="status" aria-live="polite">
            {translate('starterDeck.processing', {
              done: numberFormat.format(progress.done),
              total: numberFormat.format(progress.total),
            })}
          </p>
        )}
        {error && <p className="text-sm text-error" role="alert">{error}</p>}
      </div>
      <div className="starter-create-row">
        <button
          className="btn btn-primary min-h-[52px] w-full rounded-lg px-7 text-base font-semibold"
          type="button"
          disabled={busy || missingImage}
          onClick={() => void handleCreate()}
        >
          {translate(includeJokers ? 'starterDeck.make54' : 'starterDeck.make52')}
        </button>
      </div>
    </section>
  )
}
