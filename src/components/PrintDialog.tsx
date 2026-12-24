import {
  useDeferredValue,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ComponentProps,
  type RefObject,
} from 'react'
import type { PaperName, PresetName } from '../hooks/useSettings.ts'
import type { usePrinterProfiles } from '../hooks/usePrinterProfiles.ts'
import { CARD_PRESETS, type PieceOrientation, type Size } from '../lib/geometry.ts'
import type { PrinterProfile, PrinterProfiles, ExportKind } from '../lib/printerProfiles.ts'
import {
  previewPages,
  type ModeSummary,
  type PrintMode,
  type PreviewPage,
} from '../lib/printSummary.ts'
import { isCalibrated } from '../lib/printerProfiles.ts'
import type { Card, CardSide } from '../types.ts'
import { formatNumber } from '../i18n/numbers.ts'
import { createTranslator } from '../i18n/messages.ts'
import { en } from '../i18n/en.ts'
import {
  missingCardsWarning,
  printableCopies,
  restoreAlignButtonFocus,
  showCardOrientation,
  twoSidedWindowSetting,
} from '../hooks/printDialogUtils.ts'
import { Dialog } from './Dialog.tsx'
import CalibrationPanel from './CalibrationPanel.tsx'
import CalibrationWizard from './CalibrationWizard.tsx'
import ExportPanel from './ExportPanel.tsx'
import CalibratePrompt from './CalibratePrompt.tsx'
import CricutGuide, { type CricutGuideView } from './CricutGuide.tsx'
import { cricutTemplate } from '../lib/cricut.ts'
import PageDrawing from './PageDrawing.tsx'
import PageGallery from './PageGallery.tsx'
import CopiesReadout, { type QuantityUpdate } from './CopiesReadout.tsx'
import NotPrintingRow from './NotPrintingRow.tsx'
import { notPrintingCards } from '../lib/deck.ts'
import { useThumbnails } from '../hooks/useThumbnails.ts'
import { slotKey, type CardSelection } from '../lib/pageGallery.ts'
import PrintSettingsPanel from './PrintSettingsPanel.tsx'

const translate = createTranslator(en, 'en')
const PAPER_NAMES: PaperName[] = ['LETTER', 'A4']

type CalibrationPanelProps = ComponentProps<typeof CalibrationPanel>

type PrintDialogProps = {
  open: boolean
  onClose: () => void
  calibrationOpen: boolean
  onCalibrationClose: () => void
  onCalibrationOpen: () => void
  cards: Card[]
  paperName: PaperName
  presetName: PresetName
  paper: Size
  printMode: PrintMode
  pieceOrientation: PieceOrientation
  summaries: Record<PrintMode, ModeSummary>
  autoSummary: ModeSummary
  missingCardCount: number
  disabled: boolean
  loadingProject: boolean
  isExporting: boolean
  exportError?: string
  activeProfile: PrinterProfile
  printerProfiles: PrinterProfiles
  printerState?: ReturnType<typeof usePrinterProfiles>
  onDownloadCalibrationSheet: () => void
  onPrintModeChange: (mode: PrintMode) => void
  onPaperChange: (paper: PaperName) => void
  onPieceOrientationChange: (orientation: string) => void
  onSelectPrinter: (id: string) => void
  onDownload: () => void
  /** Resolves to true when the file was downloaded. */
  onDownloadDuplex: (kind: ExportKind) => void | Promise<boolean | undefined>
  onQuantityChange: (cardId: string, update: QuantityUpdate) => void
}

type PrintFlowProps = Omit<
  PrintDialogProps,
  | 'calibrationOpen'
  | 'onCalibrationClose'
  | 'printerState'
  | 'onDownloadCalibrationSheet'
>

function stepTitle(step: number): string {
  if (step === 1) return translate('print.step.cut.title')
  if (step === 2) return translate('print.step.printer.title')
  return translate('print.step.pages.title')
}

function sideIllustrations(
  pages: PreviewPage[],
  mode: PrintMode,
): Array<{ page: PreviewPage; side: CardSide }> {
  if (mode !== 'ONE_SIDE_GLUE') {
    const frontPage = pages[0]
    if (!frontPage) return []
    return [
      { page: frontPage, side: 'front' },
      { page: pages[1] ?? frontPage, side: 'back' },
    ]
  }

  const frontPage = pages.find((page) =>
    page.placements.some(({ side }) => side === 'FRONT'),
  )
  const backPage = pages.find((page) =>
    page.placements.some(({ side }) => side === 'BACK'),
  )
  if (!frontPage) return []
  return [
    { page: frontPage, side: 'front' },
    { page: backPage ?? frontPage, side: 'back' },
  ]
}

function PageSummary({
  illustrations,
  paper,
  cards,
  mode,
  sheets,
  pageCountLabel,
  pageCountForCardsLabel,
  locale,
  thumbnails,
  rotated,
  largePages = false,
}: {
  thumbnails: ReadonlyMap<string, string>
  rotated: boolean
  illustrations: Array<{ page: PreviewPage; side: CardSide }>
  paper: Size
  cards: Card[]
  mode: PrintMode
  sheets: number
  pageCountLabel: string
  pageCountForCardsLabel: string
  locale: string
  largePages?: boolean
}) {
  return (
    <div className="flex items-start justify-center gap-3 md:grid md:grid-cols-2 md:items-center md:gap-x-4 md:gap-y-2">
      {illustrations.map(({ page, side }, index) => (
        <div
          className={`w-[34%] min-w-16 max-md:max-w-[min(8rem,13vh)] md:w-full md:min-w-0 md:justify-self-center ${
            largePages ? 'md:max-w-[220px]' : 'md:max-w-[130px]'
          }`}
          key={`${side}-${index}`}
        >
          <PageDrawing
            page={page}
            paper={paper}
            cards={cards}
            sideOverride={side}
            thumbnails={thumbnails}
            rotated={rotated}
          />
          <p className="mt-1 text-center text-xs text-base-content/60">
            {translate(
              mode === 'ONE_SIDE_GLUE'
                ? side === 'front'
                  ? 'print.fronts'
                  : 'print.backs'
                : side === 'front'
                  ? 'print.frontSide'
                  : 'print.backSide',
            )}
          </p>
        </div>
      ))}
      <p className="w-[24%] min-w-20 self-center text-center text-sm text-base-content/70 md:col-span-2 md:w-auto md:min-w-0 md:justify-self-center">
        <strong className="block text-4xl leading-none text-[#b9acff]">
          {formatNumber(sheets, locale)}
        </strong>{' '}
        <span className="md:hidden">{pageCountLabel}</span>
        <span className="hidden md:inline">{pageCountForCardsLabel}</span>
      </p>
    </div>
  )
}

export function PrintWindowSettings({ printMode }: { printMode: PrintMode }) {
  return (
    <div className="divide-y divide-base-300 rounded-[10px] border border-base-300 bg-[#1f2633] px-3">
      <p className="m-0 flex min-h-9 items-center justify-between gap-3 text-sm">
        <span className="text-base-content/70">{translate('print.scale')}</span>
        <strong>{translate('print.scale.value')}</strong>
      </p>
      <p className="m-0 flex min-h-9 items-center justify-between gap-3 text-sm">
        <span className="text-base-content/70">
          {translate('print.twoSided')}
        </span>
        <strong>{twoSidedWindowSetting(printMode)}</strong>
      </p>
    </div>
  )
}

function PrintFlowDialog({
  open,
  onClose,
  onCalibrationOpen,
  cards,
  paperName,
  presetName,
  paper,
  printMode,
  pieceOrientation,
  summaries,
  autoSummary,
  missingCardCount,
  disabled,
  loadingProject,
  isExporting,
  exportError,
  activeProfile,
  printerProfiles,
  onPrintModeChange,
  onPaperChange,
  onPieceOrientationChange,
  onSelectPrinter,
  onDownload,
  onDownloadDuplex,
  onQuantityChange,
  alignButtonRef,
}: PrintFlowProps & { alignButtonRef: RefObject<HTMLButtonElement | null> }) {
  const [step, setStep] = useState(1)
  const [moreOpen, setMoreOpen] = useState(false)
  const [guide, setGuide] = useState<CricutGuideView>()
  const [downloaded, setDownloaded] = useState(false)
  const template =
    printMode === 'TWO_SIDES_MACHINE'
      ? cricutTemplate(paper, CARD_PRESETS[presetName])
      : undefined
  const guideTrigger = useRef<HTMLElement>(null)
  // Ask about calibration once each time the dialog opens.
  const [calibratePrompt, setCalibratePrompt] = useState<ExportKind>()
  const calibrateAsked = useRef(false)
  const locale = new Intl.NumberFormat().resolvedOptions().locale
  const [selection, setSelection] = useState<CardSelection>()
  const galleryRef = useRef<HTMLDivElement>(null)
  const plusRef = useRef<HTMLButtonElement>(null)
  const focusPlus = useRef(false)
  // The readout updates first. The pages follow in a second render.
  const pageCards = useDeferredValue(cards)
  const thumbnails = useThumbnails(cards)
  const pages = useMemo(
    () =>
      previewPages({
        cards: pageCards,
        presetName,
        paperName,
        pieceOrientation,
        mode: printMode,
      }),
    [pageCards, paperName, pieceOrientation, presetName, printMode],
  )
  const updating = pageCards !== cards || thumbnails.pending
  const summary = summaries[printMode]
  const illustrations = sideIllustrations(pages, printMode)
  const cardsToPrint = printableCopies(cards)
  const pageCountLabel = translate('print.pageCount', {
    count: summary.sheets,
  })
  const pageCountForCardsLabel = translate('print.pagesForCards.label', {
    count: cardsToPrint,
    cards: formatNumber(cardsToPrint, locale),
    sheetUnit: translate(
      summary.sheets === 1 ? 'print.unit.sheet' : 'print.unit.sheets',
    ),
  })
  const missingWarning = missingCardsWarning(missingCardCount)
  // Follows the pages, so that a card leaves one place as it reaches the other.
  const offCards = notPrintingCards(pageCards)
  const cardNumbers = new Map(cards.map((card, index) => [card.id, index + 1]))

  const selectedIndex = cards.findIndex((card) => card.id === selection?.cardId)
  const selectedCard = step === 3 ? cards[selectedIndex] : undefined
  const readoutOpen = selectedCard !== undefined

  function selectCard(next: CardSelection, fromKeyboard: boolean) {
    focusPlus.current = fromKeyboard
    setSelection({ cardId: next.cardId, side: next.side, copy: next.copy })
    if (fromKeyboard && readoutOpen) plusRef.current?.focus()
  }

  function closeReadout() {
    const gallery = galleryRef.current
    if (selection) {
      const target =
        gallery?.querySelector<SVGGElement>(
          `[data-slot="${slotKey(selection)}"]`,
        ) ??
        gallery?.querySelector<SVGGElement>(
          `[data-card="${selection.cardId}"]`,
        ) ??
        document.querySelector<HTMLButtonElement>(
          `[data-off-card="${selection.cardId}"]`,
        )
      target?.focus({ preventScroll: true })
    }
    setSelection(undefined)
  }

  useEffect(() => {
    if (focusPlus.current && readoutOpen) {
      focusPlus.current = false
      plusRef.current?.focus()
    }
  }, [readoutOpen, selection])

  // Escape closes the readout before the dialog.
  const closeReadoutRef = useRef(closeReadout)
  useEffect(() => {
    closeReadoutRef.current = closeReadout
  })
  useEffect(() => {
    if (!readoutOpen) return
    function handleEscape(event: KeyboardEvent) {
      if (event.key !== 'Escape') return
      const target = event.target
      if (target instanceof HTMLElement && target.matches('[data-copies-input]')) {
        return
      }
      event.preventDefault()
      event.stopPropagation()
      closeReadoutRef.current()
    }
    window.addEventListener('keydown', handleEscape, true)
    return () => window.removeEventListener('keydown', handleEscape, true)
  }, [readoutOpen])

  function openGuide(view: CricutGuideView, trigger: HTMLElement) {
    guideTrigger.current = trigger
    setSelection(undefined)
    setGuide(view)
  }

  // The shared dialog cannot return focus to a button behind a second dialog.
  function closeGuide() {
    setGuide(undefined)
    window.requestAnimationFrame(() => guideTrigger.current?.focus())
  }

  function download(kind: ExportKind) {
    if (!calibrateAsked.current && !isCalibrated(activeProfile)) {
      calibrateAsked.current = true
      setSelection(undefined)
      setCalibratePrompt(kind)
      return
    }
    void runDownload(kind)
  }

  async function runDownload(kind: ExportKind) {
    setDownloaded(false)
    if (await onDownloadDuplex(kind)) setDownloaded(true)
  }

  function changeStep(nextStep: number) {
    setSelection(undefined)
    setStep(nextStep)
    setMoreOpen(false)
  }

  return (
    <>
    <Dialog
        open={open}
        onClose={onClose}
        title={stepTitle(step)}
        closeButtonLabel={translate('print.close')}
        fullScreenOnPhone
        panelClassName="print-dialog-panel"
        bodyClassName="print-dialog-body"
        footer={
          <div className="flex items-center justify-between gap-2">
            {step > 1 ? (
              <button
                className="btn btn-outline min-h-11"
                type="button"
                onClick={() => changeStep(step - 1)}
              >
                {translate('print.step.back')}
              </button>
            ) : <span aria-hidden="true" />}
            {step === 3 ? (
              <ExportPanel
                exportMode={printMode === 'ONE_SIDE_GLUE' ? 'PRINT_GLUE' : 'DUPLEX'}
                activeProfile={activeProfile}
                disabled={disabled || summary.pages === 0}
                isExporting={isExporting}
                exportError={exportError}
                onDownload={onDownload}
                onDownloadDuplex={download}
                next={
                  template && downloaded && (
                    <button
                      className="btn btn-link min-h-11 basis-full"
                      type="button"
                      data-cricut-next
                      onClick={(event) => openGuide('deck', event.currentTarget)}
                    >
                      {translate('cricut.next')}
                    </button>
                  )
                }
              />
            ) : (
              <button
                className="btn btn-primary min-h-11 flex-1 sm:flex-none"
                type="button"
                onClick={() => changeStep(step + 1)}
              >
                {translate('print.step.next')}
              </button>
            )}
          </div>
        }
      >
        <div className="flex h-full min-h-0 flex-col">
          <div className="print-dialog-progress shrink-0 px-4 pb-3 pt-2 sm:px-5">
            <div className="flex items-center justify-between text-xs text-base-content/60">
              <span>{translate('print.step.count', { current: step })}</span>
            </div>
            <div className="mt-2 grid grid-cols-3 gap-1.5" aria-hidden="true">
              {[1, 2, 3].map((number) => (
                <span
                  key={number}
                  className={`h-1 rounded-full ${
                    number <= step ? 'bg-[#8f7bff]' : 'bg-[#2c3547]'
                  }`}
                />
              ))}
            </div>
          </div>

          {step === 1 && (
            <div className="print-flow-step-1 grid min-h-0 flex-1 content-start gap-3 overflow-y-auto px-4 pb-3 sm:px-5 md:grid-cols-2 md:items-center md:content-normal md:gap-6">
              <PageSummary
                illustrations={illustrations}
                paper={paper}
                cards={cards}
                mode={printMode}
                sheets={summary.sheets}
                pageCountLabel={pageCountLabel}
                pageCountForCardsLabel={pageCountForCardsLabel}
                locale={locale}
                thumbnails={thumbnails.urls}
                rotated={summary.rotated}
                largePages
              />
              <PrintSettingsPanel
                printMode={printMode}
                pieceOrientation={pieceOrientation}
                summaries={summaries}
                autoSummary={autoSummary}
                disabled={disabled}
                loadingProject={loadingProject}
                onPrintModeChange={onPrintModeChange}
                onPieceOrientationChange={onPieceOrientationChange}
                showOrientation={false}
                className="space-y-2"
              />
            </div>
          )}

          {step === 2 && (
            <div className="print-flow-step-2 min-h-0 flex-1 overflow-y-auto px-4 pb-3 sm:px-5 md:overflow-hidden">
              <div className="md:grid md:h-full md:min-h-0 md:grid-cols-[minmax(0,0.9fr)_minmax(0,1.1fr)] md:gap-6">
                <div className="mb-3 md:mb-0">
                  <PageSummary
                    illustrations={illustrations}
                    paper={paper}
                    cards={cards}
                    mode={printMode}
                    sheets={summary.sheets}
                    pageCountLabel={pageCountLabel}
                    pageCountForCardsLabel={pageCountForCardsLabel}
                    locale={locale}
                    thumbnails={thumbnails.urls}
                    rotated={summary.rotated}
                    largePages
                  />
                </div>
                <div className="min-w-0 md:min-h-0 md:overflow-y-auto">
                  {template && (
                    <button
                      className="btn btn-outline mb-2 min-h-11 w-full justify-between border-secondary text-secondary"
                      type="button"
                      aria-haspopup="dialog"
                      onClick={(event) => openGuide('setup', event.currentTarget)}
                    >
                      {translate('cricut.open')}
                      <span aria-hidden="true">›</span>
                    </button>
                  )}
                  <h3 className="mb-1 text-sm font-semibold">
                    {translate('print.paper')}
                  </h3>
                  <div className="grid grid-cols-2 gap-2">
                    {PAPER_NAMES.map((paperOption) => (
                      <button
                        key={paperOption}
                        aria-pressed={paperName === paperOption}
                        className={`min-h-11 rounded-[10px] border-2 px-2 font-semibold ${
                          paperName === paperOption
                            ? 'border-[#8f7bff] bg-[#1f2633]'
                            : 'border-base-300 bg-[#1f2633]'
                        }`}
                        type="button"
                        disabled={disabled || loadingProject}
                        onClick={() => onPaperChange(paperOption)}
                      >
                        {translate(
                          paperOption === 'LETTER'
                            ? 'print.paper.letter'
                            : 'print.paper.a4',
                        )}
                      </button>
                    ))}
                  </div>
                  <h3 className="mb-1 mt-2 text-sm font-semibold">
                    {translate('print.windowSettings')}
                  </h3>
                  <PrintWindowSettings printMode={printMode} />
                  {printMode !== 'ONE_SIDE_GLUE' && (
                    <div className="mt-2 flex min-h-16 items-center justify-between gap-2 rounded-[10px] border border-base-300 px-3 py-2">
                      <div>
                        <p className="m-0 text-sm font-semibold">
                          {translate('print.align.title')}
                        </p>
                        <p className="m-0 text-xs text-base-content/70">
                          {translate('print.align.hint')}
                        </p>
                      </div>
                      <button
                        ref={alignButtonRef}
                        className="btn btn-outline min-h-11 shrink-0 border-secondary text-secondary"
                        type="button"
                        onClick={() => {
                          setStep(2)
                          setMoreOpen(false)
                          onCalibrationOpen()
                        }}
                        data-align-button
                      >
                        {translate('print.align.button')}
                      </button>
                    </div>
                  )}
                  <button
                    aria-expanded={moreOpen}
                    aria-label={translate(
                      moreOpen ? 'print.more.close' : 'print.more',
                    )}
                    className="btn btn-ghost mt-1 min-h-11 px-2"
                    type="button"
                    onClick={() => setMoreOpen((isOpen) => !isOpen)}
                  >
                    {translate('print.more')}
                    <span aria-hidden="true">{moreOpen ? '−' : '+'}</span>
                  </button>
                  {moreOpen && (
                    <div className="mt-2 space-y-3 rounded-[10px] border border-base-300 p-3">
                      {showCardOrientation(printMode) && (
                        <label className="form-control">
                          <span className="label-text mb-1">
                            {translate('print.orientation')}
                          </span>
                          <select
                            className="select select-bordered min-h-11 w-full"
                            value={pieceOrientation}
                            disabled={disabled || loadingProject}
                            onChange={(event) =>
                              onPieceOrientationChange(
                                event.currentTarget.value,
                              )
                            }
                          >
                            <option value="AUTO">
                              {translate('deck.print.orientation.autoLabel', {
                                orientation: translate(
                                  autoSummary.rotated
                                    ? 'print.orientation.landscape'
                                    : 'print.orientation.portrait',
                                ),
                                count: autoSummary.cardsPerPage,
                              })}
                            </option>
                            <option value="UPRIGHT">
                              {translate('print.orientation.portrait')}
                            </option>
                            <option value="ROTATED">
                              {translate('print.orientation.landscape')}
                            </option>
                          </select>
                        </label>
                      )}
                      <label className="form-control">
                        <span className="label-text mb-1">
                          {translate('print.printer')}
                        </span>
                        <select
                          className="select select-bordered min-h-11 w-full"
                          value={activeProfile.id}
                          disabled={disabled}
                          onChange={(event) =>
                            onSelectPrinter(event.currentTarget.value)
                          }
                        >
                          {printerProfiles.profiles.map((profile) => (
                            <option key={profile.id} value={profile.id}>
                              {profile.name}
                            </option>
                          ))}
                        </select>
                      </label>
                    </div>
                  )}
                </div>
              </div>
            </div>
          )}

          {step === 3 && (
            <div className="print-flow-step-3 flex min-h-0 flex-1 flex-col">
              <div className="shrink-0 px-4 pb-2 sm:px-5">
                <div className="flex items-start justify-between gap-2">
                  <p className="m-0 text-sm">
                    {translate('print.gallery.hint')}
                  </p>
                  <span className="h-4 w-4 shrink-0" role="status">
                    {updating && (
                      <span className="print-gallery-loader loading loading-spinner loading-xs">
                        <span className="sr-only">
                          {translate('print.gallery.loading')}
                        </span>
                      </span>
                    )}
                  </span>
                </div>
                <p className="m-0 flex flex-wrap items-baseline justify-between gap-x-3 text-sm text-base-content/70">
                  <span>
                    <strong className="text-2xl text-[#b9acff]">
                      {formatNumber(summary.sheets, locale)}
                    </strong>{' '}
                    {pageCountForCardsLabel}
                  </span>
                  <span data-page-total>
                    {translate('print.gallery.pageCount', {
                      count: summary.pages,
                    })}
                  </span>
                </p>
              </div>
              {pages.length > 0 ? (
                <PageGallery
                  pages={pages}
                  paper={paper}
                  cards={pageCards}
                  thumbnails={thumbnails.urls}
                  paired={printMode !== 'ONE_SIDE_GLUE'}
                  rotated={summary.rotated}
                  columnsOnPage={summary.columns}
                  selection={readoutOpen ? selection : undefined}
                  containerRef={galleryRef}
                  onSelect={selectCard}
                />
              ) : (
                <p className="min-h-0 flex-1 px-4 sm:px-5">
                  {translate(
                    offCards.length > 0 && missingCardCount === 0
                      ? 'print.off.all'
                      : 'print.noPages',
                  )}
                </p>
              )}
              {offCards.length > 0 && (
                <NotPrintingRow
                  cards={offCards}
                  numbers={cardNumbers}
                  cardSize={CARD_PRESETS[presetName]}
                  thumbnails={thumbnails.urls}
                  selectedCardId={readoutOpen ? selection?.cardId : undefined}
                  onSelect={(cardId, fromKeyboard) =>
                    selectCard(
                      { cardId, side: 'FRONT', copy: 0 },
                      fromKeyboard,
                    )
                  }
                />
              )}
              {missingWarning && (
                <p
                  className="m-0 shrink-0 px-4 py-1 text-sm text-[#ffd978] sm:px-5"
                  role="alert"
                >
                  {missingWarning}
                </p>
              )}
              {selectedCard && selection && (
                <CopiesReadout
                  key={selectedCard.id}
                  card={selectedCard}
                  number={selectedIndex + 1}
                  side={selection.side === 'BACK' ? 'back' : 'front'}
                  cardSize={CARD_PRESETS[presetName]}
                  thumbnails={thumbnails.urls}
                  disabled={disabled || isExporting}
                  plusRef={plusRef}
                  onChange={(update) =>
                    onQuantityChange(selectedCard.id, update)
                  }
                  onClose={closeReadout}
                />
              )}
            </div>
          )}
        </div>
    </Dialog>
    {template && guide && (
      <CricutGuide
        view={guide}
        template={template}
        onViewChange={setGuide}
        onClose={closeGuide}
      />
    )}
    <CalibratePrompt
      open={calibratePrompt !== undefined}
      onClose={() => setCalibratePrompt(undefined)}
      onCalibrate={() => {
        setCalibratePrompt(undefined)
        onCalibrationOpen()
      }}
      onDownload={() => {
        if (calibratePrompt) void runDownload(calibratePrompt)
        setCalibratePrompt(undefined)
      }}
    />
    </>
  )
}

export default function PrintDialog({
  calibrationOpen,
  onCalibrationClose,
  printerState,
  onDownloadCalibrationSheet,
  disabled,
  printMode,
  paperName,
  isExporting,
  ...flowProps
}: PrintDialogProps) {
  const alignButtonRef = useRef<HTMLButtonElement>(null)
  const calibrationPanel: CalibrationPanelProps | undefined = printerState
    ? {
        disabled,
        printMode,
        printerProfiles: printerState.printerProfiles,
        activeProfile: printerState.activeProfile,
        hasCalibrationScale: printerState.hasCalibrationScale,
        hasFoldGauge: printerState.hasFoldGauge,
        scaleGapInput: printerState.scaleGapInput,
        setScaleGapInput: printerState.setScaleGapInput,
        validScaleGap: printerState.validScaleGap,
        scaleEstimate: printerState.scaleEstimate,
        rulerDistanceInput: printerState.rulerDistanceInput,
        setRulerDistanceInput: printerState.setRulerDistanceInput,
        validRulerDistance: printerState.validRulerDistance,
        rulerEstimate: printerState.rulerEstimate,
        paperName,
        observedXmm: printerState.observedXmm,
        setObservedXmm: printerState.setObservedXmm,
        observedYmm: printerState.observedYmm,
        setObservedYmm: printerState.setObservedYmm,
        calibrationUpdated: printerState.calibrationUpdated,
        setCalibrationUpdated: printerState.setCalibrationUpdated,
        calibrationDraft: printerState.calibrationDraft,
        setCalibrationDraft: printerState.setCalibrationDraft,
        calibrationStorageWarning: printerState.calibrationStorageWarning,
        isExporting,
        onSelectPrinter: printerState.handleSelectPrinter,
        onAddPrinter: printerState.handleAddPrinter,
        onRenamePrinter: printerState.handleRenamePrinter,
        onDeletePrinter: printerState.handleDeletePrinter,
        onResetCalibration: printerState.resetCalibration,
        onDownloadCalibrationSheet,
        onApplyObservedCorrection: printerState.applyObservedCorrection,
        onCommitCalibrationAxis: printerState.commitCalibrationAxis,
      }
    : undefined

  function closeCalibration() {
    onCalibrationClose()
    // Step 3 has no Align button, so return to the download button there.
    restoreAlignButtonFocus(
      flowProps.open,
      () =>
        alignButtonRef.current ??
        document.querySelector<HTMLButtonElement>('[data-download-button]'),
      (callback) => window.requestAnimationFrame(callback),
    )
  }

  return (
    <>
      {flowProps.open && (
        <PrintFlowDialog
          key="print-flow"
          {...flowProps}
          alignButtonRef={alignButtonRef}
          disabled={disabled}
          printMode={printMode}
          paperName={paperName}
          isExporting={isExporting}
        />
      )}
      <Dialog
        open={calibrationOpen && calibrationPanel !== undefined}
        onClose={closeCalibration}
        title={translate('calibration.dialog.title')}
        closeButtonLabel={translate('calibration.dialog.close')}
        fullScreenOnPhone
        panelClassName="min-[700px]:!max-w-xl min-[700px]:h-[min(90vh,46rem)]"
        bodyClassName="flex flex-col !p-0"
      >
        {calibrationPanel && printerState && (
          <CalibrationWizard
            paper={flowProps.paper}
            cardSize={CARD_PRESETS[flowProps.presetName]}
            printerProfiles={printerState.printerProfiles}
            activeProfile={printerState.activeProfile}
            disabled={disabled}
            isExporting={isExporting}
            exportError={flowProps.exportError}
            storageWarning={printerState.calibrationStorageWarning}
            onDownloadSheet={onDownloadCalibrationSheet}
            onSave={printerState.saveCalibratedPrinter}
            onClose={closeCalibration}
            moreOptions={<CalibrationPanel {...calibrationPanel} />}
          />
        )}
      </Dialog>
    </>
  )
}
