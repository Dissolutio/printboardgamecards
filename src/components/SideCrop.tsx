import {
  useEffect,
  useMemo,
  useRef,
  useState,
  type CSSProperties,
  type DragEvent,
  type ReactNode,
} from 'react'
import type { KeyboardEvent } from 'react'
import Cropper, { type Area, type MediaSize, type Point } from 'react-easy-crop'
import CardFace from './CardFace.tsx'
import type { Size } from '../lib/geometry.ts'
import { isLowRes } from '../lib/crop.ts'
import { effectiveDpiForSource } from '../lib/vectorSource.ts'
import { backgroundFor, hasBackground } from '../lib/piece.ts'
import { centeredMaximumCrop } from '../lib/cropConvert.ts'
import { renderCrop } from '../lib/renderCrop.ts'
import { shouldCommitCropEvent } from '../lib/cropEvents.ts'
import type { BleedMode, Card, CardBackground, CardSide, PixelCropRect } from '../types.ts'
import { createTranslator } from '../i18n/messages.ts'
import { en } from '../i18n/en.ts'
import { formatNumber } from '../i18n/numbers.ts'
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
  showHeading?: boolean
  compact?: boolean
  singleColumn?: boolean
  seedMissingCrop?: boolean
  extraControls?: ReactNode
  advancedControls?: ReactNode
}

function asCrop(area: Area): PixelCropRect {
  return { x: area.x, y: area.y, width: area.width, height: area.height }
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
  showHeading = true,
  compact = false,
  singleColumn = false,
  seedMissingCrop = false,
  extraControls,
  advancedControls,
}: SideCropProps) {
  const workspaceRef = useRef<HTMLDivElement>(null)
  const morePanelRef = useRef<HTMLDetailsElement>(null)
  const moreSummaryRef = useRef<HTMLElement>(null)
  const imageInputRef = useRef<HTMLInputElement>(null)
  const renderId = useRef(0)
  const latestCrop = useRef<PixelCropRect | undefined>(undefined)
  const seededCrop = useRef(false)
  const sliderChanging = useRef(false)
  const userActionInProgress = useRef(false)
  const zoomCommitFrame = useRef<number | undefined>(undefined)
  const [workspaceSize, setWorkspaceSize] = useState({ width: 0, height: 0 })
  const [cropPosition, setCropPosition] = useState<Point>({ x: 0, y: 0 })
  const [zoom, setZoom] = useState(1)
  const [zoomInput, setZoomInput] = useState('1.00')
  const [mediaSize, setMediaSize] = useState<MediaSize | undefined>(undefined)
  const [moreOpen, setMoreOpen] = useState(false)
  const aspect = areaWidth / areaHeight
  const visibleBackground = backgroundFor(card, side)
  const sideHasBackground = hasBackground(card, side)
  const frameSize = useMemo(() => {
    if (workspaceSize.width <= 0 || workspaceSize.height <= 0) return undefined

    const ringFactor =
      bleedMode === 'COLOR' ? (2 * bleed) / cardSize.width : 0
    const frameWidth = Math.min(
      (workspaceSize.width - 32) / (1 + ringFactor),
      (workspaceSize.height - 32) / (1 / aspect + ringFactor),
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
  const initialAreaKey = crop
    ? `${crop.x}:${crop.y}:${crop.width}:${crop.height}`
    : 'fill'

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
  }, [])

  useEffect(() => {
    if (!moreOpen) return

    function closeMoreOutside(event: PointerEvent) {
      if (
        morePanelRef.current &&
        !morePanelRef.current.contains(event.target as Node)
      ) {
        setMoreOpen(false)
      }
    }

    document.addEventListener('pointerdown', closeMoreOutside)
    return () => document.removeEventListener('pointerdown', closeMoreOutside)
  }, [moreOpen])

  function closeMore() {
    setMoreOpen(false)
    window.requestAnimationFrame(() => moreSummaryRef.current?.focus())
  }

  useEffect(
    () => () => {
      renderId.current += 1
      if (zoomCommitFrame.current !== undefined) {
        window.cancelAnimationFrame(zoomCommitFrame.current)
      }
    },
    [],
  )

  function commitCrop(nextCrop: PixelCropRect) {
    latestCrop.current = nextCrop
    onCropChange(side, nextCrop)

    const currentRenderId = ++renderId.current
    void renderCrop(source, nextCrop, { width: areaWidth, height: areaHeight })
      .then((blob) => {
        if (currentRenderId !== renderId.current) return
        onError(side, undefined)
        onProcessedImage(card.id, side, blob, nextCrop, source)
      })
      .catch((renderError: unknown) => {
        if (currentRenderId !== renderId.current) return
        onError(
          side,
          renderError instanceof Error
            ? renderError.message
            : 'Could not create the crop preview.',
        )
      })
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

  function renderMorePanel(content: ReactNode) {
    return (
      <details
        ref={morePanelRef}
        open={moreOpen}
        className="relative z-20"
        onKeyDownCapture={(event) => {
          if (event.key !== 'Escape') return
          event.preventDefault()
          event.stopPropagation()
          closeMore()
        }}
      >
        <summary
          ref={moreSummaryRef}
          className="btn btn-outline min-h-11 cursor-pointer px-3"
          aria-expanded={moreOpen}
          onClick={(event) => {
            event.preventDefault()
            setMoreOpen((current) => !current)
          }}
        >
          {translate('cardEditor.more')}
        </summary>
        <button
          className={`fixed inset-0 z-[59] bg-black/40 ${moreOpen ? '' : 'hidden'}`}
          type="button"
          aria-label={translate('cardEditor.more.close')}
          tabIndex={moreOpen ? 0 : -1}
          onClick={closeMore}
        />
        <section
          className={`card-editor-more-sheet fixed inset-x-0 bottom-0 z-[60] mx-auto flex max-h-[75dvh] w-[min(calc(100vw-2rem),57.5rem)] flex-col overflow-hidden rounded-t-2xl border border-[#2c3547] bg-[#1f2633] p-4 shadow-2xl min-[700px]:bottom-[5vh] min-[700px]:max-h-[80vh] min-[700px]:rounded-2xl ${
            moreOpen ? '' : 'hidden'
          }`}
          aria-label={translate('cardEditor.more')}
        >
          <div className="mb-3 flex shrink-0 items-center justify-between border-b border-[#2c3547] pb-2">
            <h3 className="text-base font-semibold">
              {translate('cardEditor.more')}
            </h3>
            <button
              className="btn btn-ghost min-h-11 px-3"
              aria-label={translate('cardEditor.more.close')}
              type="button"
              onClick={closeMore}
            >
              ×
            </button>
          </div>
          <div className="min-h-0 flex-1 space-y-3 overflow-y-auto">
            {content}
          </div>
        </section>
      </details>
    )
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

  function handleCropComplete(_area: Area, areaPixels: Area) {
    const nextCrop = asCrop(areaPixels)
    latestCrop.current = nextCrop
    if (
      shouldCommitCropEvent(
        userActionInProgress.current,
        sliderChanging.current,
      )
    ) {
      commitCrop(nextCrop)
    }
  }

  function finishZoomInteraction() {
    if (zoomCommitFrame.current !== undefined) {
      window.cancelAnimationFrame(zoomCommitFrame.current)
    }
    zoomCommitFrame.current = window.requestAnimationFrame(() => {
      sliderChanging.current = false
      if (latestCrop.current) commitCrop(latestCrop.current)
      userActionInProgress.current = false
    })
  }

  function handleZoomChange(value: number) {
    const nextZoom = clampZoom(value)
    userActionInProgress.current = true
    sliderChanging.current = true
    setZoom(nextZoom)
    setZoomInput(nextZoom.toFixed(2))
  }

  function commitZoomInput() {
    const parsed = parseZoomInput(zoomInput)
    if (parsed === undefined) {
      setZoomInput(zoom.toFixed(2))
      return
    }

    handleZoomChange(parsed)
    finishZoomInteraction()
  }

  function handleWorkspaceKeyDown(event: KeyboardEvent<HTMLDivElement>) {
    if (event.key.startsWith('Arrow')) {
      event.preventDefault()
      const step = event.shiftKey ? 10 : 1
      setCropPosition((position) => ({
        x: position.x + (event.key === 'ArrowLeft' ? -step : event.key === 'ArrowRight' ? step : 0),
        y: position.y + (event.key === 'ArrowUp' ? -step : event.key === 'ArrowDown' ? step : 0),
      }))
      userActionInProgress.current = true
      sliderChanging.current = true
      return
    }

    const zoomOut = event.key === '-' || event.key === '_' || event.code === 'NumpadSubtract'
    const zoomIn = event.key === '+' || event.key === '=' || event.code === 'NumpadAdd'
    if (zoomIn || zoomOut) {
      event.preventDefault()
      const step = event.shiftKey ? FINE_ZOOM_STEP : COARSE_ZOOM_STEP
      handleZoomChange(zoom + (zoomOut ? -step : step))
    }
  }

  function handleWorkspaceKeyUp(event: KeyboardEvent<HTMLDivElement>) {
    const zoomKey =
      event.key === '+' ||
      event.key === '=' ||
      event.key === '-' ||
      event.key === '_' ||
      event.code === 'NumpadAdd' ||
      event.code === 'NumpadSubtract'
    if (
      event.key.startsWith('Arrow') ||
      zoomKey
    ) {
      finishZoomInteraction()
    }
  }

  function setFraming(mode: 'FILL' | 'FIT') {
    if (!mediaSize) return

    const imageSize = {
      width: mediaSize.naturalWidth,
      height: mediaSize.naturalHeight,
    }
    const targetArea = { width: areaWidth, height: areaHeight }
    let nextCrop: PixelCropRect
    if (mode === 'FILL') {
      nextCrop = centeredMaximumCrop(imageSize, targetArea)
    } else {
      const scale = Math.max(
        imageSize.width / targetArea.width,
        imageSize.height / targetArea.height,
      )
      const width = targetArea.width * scale
      const height = targetArea.height * scale
      nextCrop = {
        x: (imageSize.width - width) / 2,
        y: (imageSize.height - height) / 2,
        width,
        height,
      }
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
  const qualityLabel = isVector
      ? translate('cardEditor.dpi.vector')
      : dpi === undefined
        ? undefined
        : translate(
            isLowRes(dpi) ? 'cardEditor.dpi.low' : 'cardEditor.dpi.good',
          )
  const locale = new Intl.NumberFormat().resolvedOptions().locale
  const replaceImageKey =
    side === 'front' ? 'cardEditor.replace.front' : 'cardEditor.replace.back'
  const chooseImageKey =
    side === 'front' ? 'cardEditor.choose.front' : 'cardEditor.choose.back'
  const bleedInsetX = frameSize ? (bleed / areaWidth) * frameSize.width : 0
  const bleedInsetY = frameSize ? (bleed / areaHeight) * frameSize.height : 0
  const ringWidth = frameSize ? (bleed / cardSize.width) * frameSize.width : 0

  return (
    <section
      className={
        compact
          ? 'flex min-h-0 flex-1 flex-col'
          : 'rounded-xl border border-[#2c3547] bg-[#10141c] p-4'
      }
    >
      {showHeading && (
        <h3 className="mb-3 text-lg font-semibold capitalize">{side}</h3>
      )}
      {showImageActions && (
        <input
          ref={imageInputRef}
          className="sr-only"
          type="file"
          accept=".png,.jpg,.jpeg,.webp,.gif,.bmp,.avif,.svg,image/*"
          aria-label={translate(replaceImageKey)}
          onChange={(event) => selectImage(event.currentTarget.files?.[0])}
        />
      )}
      <div
        className={`grid min-w-0 gap-3 ${
          compact
            ? singleColumn
              ? 'grid-cols-1'
              : 'min-[700px]:grid-cols-[minmax(0,1fr)_minmax(220px,280px)]'
            : 'lg:grid-cols-[minmax(0,1fr)_minmax(280px,380px)]'
        } ${
          compact ? 'min-h-0 flex-1' : ''
        } ${
          compact && !source
            ? 'grid-rows-[1fr_auto] min-[700px]:grid-rows-1'
            : ''
        }`}
      >
        <div className="min-w-0">
          {source ? (
            <>
              <div
                ref={workspaceRef}
                className={`cropper-workspace ${side === 'back' ? 'cropper-workspace-back' : ''} relative w-full overflow-hidden rounded-xl border border-[#2c3547] focus:outline focus:outline-2 focus:outline-primary focus:outline-offset-2 ${
                  extraControls ? 'cropper-workspace-with-extra-controls' : ''
                }`}
                tabIndex={0}
                onPointerDownCapture={() => workspaceRef.current?.focus({ preventScroll: true })}
                onKeyDown={handleWorkspaceKeyDown}
                onKeyUp={handleWorkspaceKeyUp}
                style={{
                  height: compact
                    ? showHeading
                      ? 'min(60vh, 520px)'
                      : 'min(32vh, 320px)'
                    : showHeading
                      ? 'min(70vh, 520px)'
                      : 'min(70vh, 420px)',
                  maxHeight: compact ? (showHeading ? '60vh' : '32vh') : '70vh',
                  backgroundColor: visibleBackground,
                }}
                aria-label={translate(
                  side === 'front'
                    ? 'cardEditor.workspace.label.front'
                    : 'cardEditor.workspace.label.back',
                )}
              >
                {frameSize && (
                  <Cropper
                    key={`${source}:${areaWidth}:${areaHeight}:${initialAreaKey}`}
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
                    initialCroppedAreaPixels={crop}
                    mediaProps={{
                      alt: translate(
                        side === 'front'
                          ? 'cardEditor.source.alt.front'
                          : 'cardEditor.source.alt.back',
                      ),
                      onError: () => onError(side, translate('cardEditor.image.error')),
                    }}
                    style={{
                      containerStyle: { width: '100%', height: '100%' },
                    }}
                    onCropChange={setCropPosition}
                    onZoomChange={(value) => {
                      setZoom(value)
                      setZoomInput(clampZoom(value).toFixed(2))
                    }}
                    onCropAreaChange={(_area, areaPixels) => {
                      latestCrop.current = asCrop(areaPixels)
                    }}
                    onCropComplete={handleCropComplete}
                    onMediaLoaded={handleMediaLoaded}
                    onInteractionStart={() => {
                      userActionInProgress.current = true
                    }}
                    onInteractionEnd={() => {
                      userActionInProgress.current = false
                    }}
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
            </>
          ) : (
            <div className="flex h-full min-h-0 items-center justify-center gap-4">
              <button
                className="block w-full max-w-[250px] rounded-xl focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#8f7bff] min-[700px]:max-w-[200px]"
                type="button"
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
              <div className="hidden w-full max-w-[100px] min-[700px]:block">
                <CardFace
                  card={card}
                  side={side === 'front' ? 'back' : 'front'}
                  cardSize={cardSize}
                  showBleedRing={bleedMode === 'COLOR'}
                />
              </div>
            </div>
          )}
        </div>

        <div
          className={`min-w-0 ${
            compact && !source ? 'flex flex-col' : 'space-y-4'
          }`}
        >
          {!source && (
            <div className="space-y-2">
              {sideHasBackground ? (
                <>
                  <label className="flex min-h-11 items-center gap-3 text-sm">
                    <span>{translate('cardEditor.background.color')}</span>
                    <input
                      className="input input-bordered ml-auto h-11 w-14 p-1"
                      type="color"
                      aria-label={translate('cardEditor.background.color')}
                      value={background.color}
                      onChange={(event) =>
                        onBackgroundChange(side, event.currentTarget.value)
                      }
                    />
                  </label>
                  <button
                    className="btn btn-outline min-h-11 w-full"
                    type="button"
                    onClick={() => imageInputRef.current?.click()}
                  >
                    {translate('cardEditor.background.choosePicture')}
                  </button>
                  <button
                    className="btn btn-outline min-h-11 w-full"
                    type="button"
                    onClick={() => onBackgroundToggle(side, false)}
                  >
                    {translate('cardEditor.background.remove')}
                  </button>
                </>
              ) : (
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
            </div>
          )}
          {source && (
            <>
          <div className="flex flex-col gap-1">
            <div className="flex min-h-6 min-w-0 items-center">
              {!compact && dpi !== undefined && !isVector && (
                <span
                  className={`badge ${isLowRes(dpi) ? 'badge-warning' : 'badge-success'}`}
                >
                  {formatNumber(dpi, locale, { maximumFractionDigits: 0 })} DPI
                </span>
              )}
              {qualityLabel && (
                <span
                  className={`text-sm ${
                    !isVector && dpi !== undefined && isLowRes(dpi)
                      ? 'text-[#ffd978]'
                      : 'text-[#7ee2a8]'
                  }`}
                >
                  {qualityLabel}
                </span>
              )}
            </div>
            <div className="flex min-h-11 items-center justify-between gap-2">
              <span className="text-sm text-[#a3adc2]">
                {translate('cardEditor.cutLineHint')}
              </span>
              {renderMorePanel(
                <>
                <button
                  className="btn min-h-11 w-full border border-[#2c3547] bg-[#10141c]"
                  type="button"
                  onClick={() => setFraming('FIT')}
                  disabled={!mediaSize}
                >
                  {translate('cardEditor.fit')}
                </button>
                <div className="flex min-w-0 flex-wrap items-center gap-2">
                  {zoomControls.map(({ label, text, step }) => (
                    <button
                      key={label}
                      className="btn h-11 min-h-11 w-11"
                      type="button"
                      aria-label={translate(label)}
                      title={translate(label)}
                      onClick={() => {
                        handleZoomChange(zoom + step)
                        finishZoomInteraction()
                      }}
                    >
                      {text}
                    </button>
                  ))}
                  <input
                    className="input input-bordered zoom-number-input h-11 min-w-0 flex-1 text-center"
                    type="number"
                    min={MIN_ZOOM}
                    max={MAX_ZOOM}
                    step={FINE_ZOOM_STEP}
                    aria-label={translate('cardEditor.zoom.exact')}
                    title={translate('cardEditor.zoom.exact')}
                    value={zoomInput}
                    onChange={(event) => setZoomInput(event.currentTarget.value)}
                    onBlur={commitZoomInput}
                    onKeyDown={(event) => {
                      if (event.key === 'ArrowUp' || event.key === 'ArrowDown') {
                        event.preventDefault()
                        const step = event.shiftKey
                          ? COARSE_ZOOM_STEP
                          : FINE_ZOOM_STEP
                        handleZoomChange(
                          zoom + (event.key === 'ArrowDown' ? -step : step),
                        )
                      } else if (event.key === 'Enter') {
                        event.preventDefault()
                        event.currentTarget.blur()
                      }
                    }}
                    onKeyUp={(event) => {
                      if (event.key === 'ArrowUp' || event.key === 'ArrowDown') {
                        finishZoomInteraction()
                      }
                    }}
                  />
                </div>
                <p className="text-xs text-[#a3adc2]">
                  {translate('cardEditor.zoom.steps')}
                </p>
                <label className="flex min-h-11 items-center gap-3 text-sm">
                  <input
                    className="checkbox checkbox-sm"
                    type="checkbox"
                    checked={background.enabled}
                    onChange={(event) => onBackgroundToggle(side, event.currentTarget.checked)}
                  />
                  <span>{translate('cardEditor.background')}</span>
                  <input
                    className="input input-bordered ml-auto h-11 w-12 p-1"
                    type="color"
                    aria-label={translate('cardEditor.backgroundColor')}
                    value={background.color}
                    onChange={(event) => onBackgroundChange(side, event.currentTarget.value)}
                  />
                </label>
                {showImageActions && (
                  <button
                    className="btn btn-outline min-h-11 w-full"
                    type="button"
                    disabled={!source}
                    onClick={() => {
                      if (imageInputRef.current) imageInputRef.current.value = ''
                      onImageRemove(side)
                    }}
                  >
                    {translate('cardEditor.removeImage')}
                  </button>
                )}
                {advancedControls}
                <div className="max-w-[220px]">
                  <p className="mb-2 text-sm font-medium">
                    {translate('cardEditor.liveResult')}
                  </p>
                  <CardFace
                    card={card}
                    side={side}
                    cardSize={cardSize}
                    showBleedRing={bleedMode === 'COLOR'}
                    aspectIncludesBleed={bleedMode === 'IMAGE'}
                    source={processedSource}
                    alt={`${side} live crop result`}
                  />
                </div>
                {error && (
                  <p role="alert" className="text-sm text-error">
                    {error}
                  </p>
                )}
                </>,
              )}
            </div>
          </div>
          <label className="flex min-h-11 items-center gap-2 text-sm">
            <span>{translate('cardEditor.zoom')}</span>
            <input
              className="card-editor-zoom-slider min-h-11 flex-1"
              type="range"
              min={MIN_ZOOM}
              max={MAX_ZOOM}
              step={FINE_ZOOM_STEP}
              value={zoom}
              onChange={(event) => handleZoomChange(Number(event.currentTarget.value))}
              onPointerUp={finishZoomInteraction}
              onKeyUp={finishZoomInteraction}
              onBlur={finishZoomInteraction}
              title={translate('cardEditor.zoom.slider')}
              aria-label={translate('cardEditor.zoom.slider')}
              style={{
                '--range-progress': `${((zoom - MIN_ZOOM) / (MAX_ZOOM - MIN_ZOOM)) * 100}%`,
              } as CSSProperties}
            />
          </label>
          <div className="grid grid-cols-3 gap-2">
            <button
              className="btn min-h-11 border border-[#2c3547] bg-[#1f2633]"
              type="button"
              onClick={() => setFraming('FILL')}
              disabled={!mediaSize}
            >
              {translate('cardEditor.fill')}
            </button>
            <label className="btn min-h-11 cursor-pointer gap-2 border border-[#2c3547] bg-[#1f2633] px-2">
              <span>{translate('cardEditor.edgeColor')}</span>
              <input
                className="h-7 w-7 cursor-pointer"
                type="color"
                aria-label={translate('cardEditor.edgeColor')}
                value={background.color}
                onChange={(event) => {
                  if (!background.enabled) onBackgroundToggle(side, true)
                  onBackgroundChange(side, event.currentTarget.value)
                }}
              />
            </label>
            {showImageActions && (
              <button
                className="btn min-h-11 border border-[#2c3547] bg-[#1f2633]"
                type="button"
                onClick={() => imageInputRef.current?.click()}
              >
                {translate('cardEditor.replace')}
              </button>
            )}
          </div>
          {extraControls}
            </>
          )}
          {!source && sideHasBackground && (
            <>
              {extraControls}
              {renderMorePanel(
                <>
                  <label className="flex min-h-11 items-center gap-3 text-sm">
                    <input
                      className="checkbox checkbox-sm"
                      type="checkbox"
                      checked={background.enabled}
                      onChange={(event) =>
                        onBackgroundToggle(side, event.currentTarget.checked)
                      }
                    />
                    <span>{translate('cardEditor.background')}</span>
                    <input
                      className="input input-bordered ml-auto h-11 w-12 p-1"
                      type="color"
                      aria-label={translate('cardEditor.backgroundColor')}
                      value={background.color}
                      onChange={(event) =>
                        onBackgroundChange(side, event.currentTarget.value)
                      }
                    />
                  </label>
                  {advancedControls}
                </>,
              )}
            </>
          )}
        </div>
      </div>
    </section>
  )
}
