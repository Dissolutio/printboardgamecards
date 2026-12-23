import { useEffect, useRef, useState } from 'react'
import AdjustPdfDialog from './components/AdjustPdfDialog.tsx'
import CalibrationPanel from './components/CalibrationPanel.tsx'
import CardEditorDialog from './components/CardEditorDialog.tsx'
import DeckScreen from './components/DeckScreen.tsx'
import DeckSettingsDialog from './components/DeckSettingsDialog.tsx'
import { Dialog } from './components/Dialog.tsx'
import ExportPanel from './components/ExportPanel.tsx'
import PrintSettingsPanel from './components/PrintSettingsPanel.tsx'
import StarterDeckDialog from './components/StarterDeckDialog.tsx'
import Toast from './components/Toast.tsx'
import { useConfirm } from './components/useConfirm.tsx'
import { pdf } from '@react-pdf/renderer'
import CalibrationDoc from './pdf/CalibrationDoc.tsx'
import { useCards } from './hooks/useCards.ts'
import { prepareSideCrop, useProjectIo } from './hooks/useProjectIo.tsx'
import { usePrinterProfiles } from './hooks/usePrinterProfiles.ts'
import {
  useSettings,
  type PaperName,
  type PresetName,
} from './hooks/useSettings.ts'
import {
  createCard,
  downloadBlob,
  sideProcessedSource,
  sideSource,
  withSideCrop,
} from './lib/cardOps.ts'
import {
  calculateGrid,
  calculateTightGrid,
  CARD_PRESETS,
  DEFAULT_BLEED,
  PAPER,
} from './lib/geometry.ts'
import {
  exportCalibrationPt,
  hasCalibration,
} from './lib/printerProfiles.ts'
import {
  layoutDuplexPages,
  layoutPrintAndGlue,
} from './lib/layout.ts'
import { totalCopies } from './lib/deck.ts'
import {
  summarizeAllModes,
  summarizePrint,
  type PrintMode,
} from './lib/printSummary.ts'
import type { BleedMode, CardSide } from './types.ts'
import { createTranslator } from './i18n/messages.ts'
import { en } from './i18n/en.ts'
import type { HistorySettings } from './lib/history.ts'
import {
  AdjustPdfError,
  adjustDuplexPdf,
  type AdjustPdfErrorCode,
} from './lib/adjustDuplexPdf.ts'

const SIDES: CardSide[] = ['front', 'back']
const translate = createTranslator(en, 'en')

function App() {
  const presetGeneration = useRef(0)
  const presetInProgress = useRef(false)
  const projectOperationInProgress = useRef(false)
  const starterDeckOperationInProgress = useRef(false)
  const appliedPreset = useRef<PresetName>('POKER')
  const openProjectFileInput = useRef<HTMLInputElement>(null)
  const {
    presetName,
    setPresetName,
    paperName,
    setPaperName,
    exportMode,
    setExportMode,
    pieceOrientation,
    setPieceOrientation,
  } = useSettings()
  const [isChangingPreset, setIsChangingPreset] = useState(false)
  const [isExporting, setIsExporting] = useState(false)
  const [projectName, setProjectName] = useState('Untitled deck')
  const [settingsDialogOpen, setSettingsDialogOpen] = useState(false)
  const [printDialogOpen, setPrintDialogOpen] = useState(false)
  const [starterDeckDialogOpen, setStarterDeckDialogOpen] = useState(false)
  const [howPrintingWorksOpen, setHowPrintingWorksOpen] = useState(false)
  const [calibrationDialogOpen, setCalibrationDialogOpen] = useState(false)
  const [cardEditorOpen, setCardEditorOpen] = useState(false)
  const [initialEditorSide, setInitialEditorSide] = useState<CardSide>('front')
  const [adjustPdfDialogOpen, setAdjustPdfDialogOpen] = useState(false)
  const [adjustPdfPaperName, setAdjustPdfPaperName] =
    useState<PaperName>(paperName)
  const [adjustPdfPresetName, setAdjustPdfPresetName] =
    useState<PresetName>('POKER')
  const [adjustPdfFile, setAdjustPdfFile] = useState<File | null>(null)
  const [adjustPdfFirstPageIsFront, setAdjustPdfFirstPageIsFront] = useState(true)
  const [adjustPdfIsRunning, setAdjustPdfIsRunning] = useState(false)
  const [adjustPdfErrorCode, setAdjustPdfErrorCode] =
    useState<AdjustPdfErrorCode>()
  const [adjustPdfSheetError, setAdjustPdfSheetError] = useState<string>()
  const [adjustPdfResult, setAdjustPdfResult] = useState<{
    href: string
    fileName: string
    shiftedPageCount: number
  }>()
  const [toastMessage, setToastMessage] = useState<string>()
  const toastTimer = useRef<number | undefined>(undefined)
  const historyBusyRef = useRef(false)
  const projectLoadInProgressRef = useRef(false)
  const requestedPrintModeRef = useRef<PrintMode | undefined>(undefined)
  const previousExportModeRef = useRef(exportMode)
  const showUndoToast = (
    key:
      | 'undo.toast.cardDeleted'
      | 'undo.toast.imageRemoved'
      | 'undo.toast.backsReplaced'
      | 'undo.toast.projectOpened'
      | 'undo.toast.starterDeckCreated',
    params?: { count: number },
  ) => {
    setToastMessage(translate(key, params))
    if (toastTimer.current !== undefined) window.clearTimeout(toastTimer.current)
    toastTimer.current = window.setTimeout(() => {
      setToastMessage(undefined)
      toastTimer.current = undefined
    }, 8000)
  }
  const initialHistorySettings: HistorySettings = {
    presetName,
    paperName,
    exportMode,
    pieceOrientation,
  }
  const { confirm, dialog: confirmDialog } = useConfirm()
  const cardState = useCards({
    appliedPreset,
    presetInProgress,
    projectOperationInProgress,
    starterDeckOperationInProgress,
    isExporting,
    confirm,
    settings: initialHistorySettings,
    restoreSettings: (settings) => {
      setPresetName(settings.presetName)
      setPaperName(settings.paperName)
      setExportMode(settings.exportMode)
      setPieceOrientation(settings.pieceOrientation)
      appliedPreset.current = settings.presetName
    },
    isHistoryBusy: () =>
      starterDeckOperationInProgress.current ||
      projectOperationInProgress.current ||
      presetInProgress.current ||
      isExporting,
    showUndoToast,
  })
  const {
    cards,
    cardsRef,
    setSelectedId,
    setErrors,
    replaceCards,
    releaseUnusedUrls,
    beginCardOperation,
    isCurrentCardOperation,
    handleAddCard,
    handleDeleteCard,
  } = cardState
  function updateSettings(next: Partial<HistorySettings>) {
    const updated = cardState.commitSettings(next)
    if (next.presetName !== undefined) setPresetName(updated.presetName)
    if (next.paperName !== undefined) setPaperName(updated.paperName)
    if (next.exportMode !== undefined) setExportMode(updated.exportMode)
    if (next.pieceOrientation !== undefined) {
      setPieceOrientation(updated.pieceOrientation)
    }
  }

  function handlePrintModeChange(nextMode: PrintMode) {
    if (nextMode === 'TWO_SIDES_MACHINE') return
    const nextExportMode =
      nextMode === 'ONE_SIDE_GLUE' ? 'PRINT_GLUE' : 'DUPLEX'
    if (nextExportMode !== exportMode) {
      requestedPrintModeRef.current = nextMode
    }
    setPrintMode(nextMode)
    updateSettings({ exportMode: nextExportMode })
  }

  function undoFromToast() {
    setToastMessage(undefined)
    if (toastTimer.current !== undefined) window.clearTimeout(toastTimer.current)
    toastTimer.current = undefined
    cardState.undo()
  }

  useEffect(() => {
    function handleHistoryShortcut(event: KeyboardEvent) {
      if (!(event.ctrlKey || event.metaKey) || event.altKey) return
      const key = event.key.toLowerCase()
      const isUndo = key === 'z' && !event.shiftKey
      const isRedo = (key === 'z' && event.shiftKey) || (key === 'y' && !event.shiftKey)
      if (!isUndo && !isRedo) return

      const target = event.target
      if (target instanceof HTMLElement) {
        const field = target.closest('input, textarea, select, [contenteditable="true"]')
        if (field instanceof HTMLInputElement) {
          if (['text', 'number', 'color'].includes(field.type)) return
        } else if (field) {
          return
        }
      }
      if (historyBusyRef.current) return

      event.preventDefault()
      if (isUndo) cardState.undo()
      else cardState.redo()
    }

    window.addEventListener('keydown', handleHistoryShortcut)
    return () => window.removeEventListener('keydown', handleHistoryShortcut)
  }, [cardState])

  useEffect(
    () => () => {
      if (toastTimer.current !== undefined) window.clearTimeout(toastTimer.current)
    },
    [],
  )
  useEffect(
    () => () => {
      if (adjustPdfResult?.href) URL.revokeObjectURL(adjustPdfResult.href)
    },
    [adjustPdfResult?.href],
  )

  const paper = PAPER[paperName]
  const cardSize = CARD_PRESETS[presetName]
  const grid = calculateGrid({ paper, card: cardSize, bleed: DEFAULT_BLEED })
  const tightGrid = calculateTightGrid({
    paper,
    card: cardSize,
    orientation: pieceOrientation,
  })
  const printer = usePrinterProfiles({ paper, paperName, grid, cardSize })
  const {
    printerProfiles,
    activeProfile,
    calibrationDraft,
    setCalibrationDraft,
    observedXmm,
    setObservedXmm,
    observedYmm,
    setObservedYmm,
    scaleGapInput,
    setScaleGapInput,
    rulerDistanceInput,
    setRulerDistanceInput,
    calibrationUpdated,
    setCalibrationUpdated,
    calibrationStorageWarning,
    calibrationPt,
    hasCalibrationScale,
    hasFoldGauge,
    validScaleGap,
    scaleEstimate,
    validRulerDistance,
    rulerEstimate,
    commitCalibrationAxis,
    resetCalibration,
    applyObservedCorrection,
    handleSelectPrinter,
    handleAddPrinter,
    handleRenamePrinter,
    handleDeletePrinter,
  } = printer
  function selectCard(cardId: string) {
    setSelectedId(cardId)
    setErrors({ front: undefined, back: undefined })
  }
  async function handleConfirmedCardDelete(cardId: string) {
    const confirmed = await confirm({
      title: translate('cardEditor.delete.title'),
      message: translate('cardEditor.delete.message'),
      confirmLabel: translate('cardEditor.delete.confirm'),
      destructive: true,
    })
    if (!confirmed) return
    handleDeleteCard(cardId)
    setCardEditorOpen(false)
  }
  const pageCount =
    exportMode === 'PRINT_GLUE'
      ? layoutPrintAndGlue(cards, tightGrid).length
      : layoutDuplexPages(cards, grid, exportCalibrationPt('ORIGINAL', activeProfile)).length
  const projectIo = useProjectIo({
    cards,
    cardsRef,
    replaceCards,
    releaseUnusedUrls,
    beginCardOperation,
    setSelectedId,
    setErrors,
    presetName,
    setPresetName,
    paperName,
    setPaperName,
    exportMode,
    setExportMode,
    pieceOrientation,
    setPieceOrientation,
    appliedPreset,
    presetGeneration,
    presetInProgress,
    projectOperationInProgress,
    starterDeckOperationInProgress,
    isExporting,
    setIsExporting,
    setIsChangingPreset,
    confirm,
    onProjectOpened: () => {
      showUndoToast('undo.toast.projectOpened')
    },
    onStarterDeckCreated: () => {
      showUndoToast('undo.toast.starterDeckCreated')
    },
    pageCount,
    paper,
    grid,
    tightGrid,
    cardSize,
    paperProfile: activeProfile,
    calibrationSheetCalibration: calibrationPt,
  })
  const {
    isSavingProject,
    isLoadingProject,
    isCreatingStarterDeck,
    isLoadingStarterManifest,
    starterDeckProgress,
    starterDeckError,
    exportError,
    setExportError,
    handleSaveProject,
    handleLoadProject,
    handleCreateStarterDeck,
    handleDownloadDuplex,
    handleDownload,
    handleDownloadCalibrationSheet,
  } = projectIo
  const historyBusy =
    isChangingPreset ||
    isSavingProject ||
    isLoadingProject ||
    isCreatingStarterDeck ||
    isExporting
  const [printMode, setPrintMode] = useState<PrintMode>(() =>
    exportMode === 'DUPLEX' ? 'TWO_SIDES_HAND' : 'ONE_SIDE_GLUE',
  )
  useEffect(() => {
    if (isLoadingProject) {
      projectLoadInProgressRef.current = true
      return
    }

    if (projectLoadInProgressRef.current) {
      setPrintMode(exportMode === 'DUPLEX' ? 'TWO_SIDES_HAND' : 'ONE_SIDE_GLUE')
      projectLoadInProgressRef.current = false
      requestedPrintModeRef.current = undefined
      previousExportModeRef.current = exportMode
      return
    }

    if (previousExportModeRef.current === exportMode) return
    previousExportModeRef.current = exportMode

    if (requestedPrintModeRef.current) {
      requestedPrintModeRef.current = undefined
      return
    }

    const restoredMode =
      exportMode === 'DUPLEX' ? 'TWO_SIDES_HAND' : 'ONE_SIDE_GLUE'
    setPrintMode(restoredMode)
  }, [exportMode, isLoadingProject])
  useEffect(() => {
    historyBusyRef.current = historyBusy
  }, [historyBusy])
  const isProjectControlsDisabled =
    isChangingPreset || isSavingProject || isLoadingProject || isExporting || isCreatingStarterDeck
  const calibratedDownloadNeedsOffsets =
    pageCount > 0 && !hasCalibration(activeProfile) && !isProjectControlsDisabled
  const summaries = summarizeAllModes({
    cards,
    presetName,
    paperName,
    pieceOrientation,
  })
  const autoSummary = summarizePrint({
    cards,
    presetName,
    paperName,
    pieceOrientation: 'AUTO',
    mode: 'ONE_SIDE_GLUE',
  })
  const cardCount = cards.length
  const cardCopyCount = totalCopies(cards)
  const missingFrontCount = cards.filter(
    (card) => !card.frontProcessedSrc || !card.frontCrop,
  ).length
  async function handlePresetChange(nextPreset: PresetName) {
    if (
      nextPreset === presetName ||
      presetInProgress.current ||
      projectOperationInProgress.current ||
      isExporting
    ) {
      return
    }

    const generation = ++presetGeneration.current
    presetInProgress.current = true
    const originalCards = cardsRef.current
    const nextSize = CARD_PRESETS[nextPreset]
    const generatedUrls: string[] = []
    setIsChangingPreset(true)
    for (const card of originalCards) beginCardOperation(card.id)

    try {
      const nextCards = await Promise.all(
        originalCards.map(async (card) => {
          let nextCard = { ...card }
          for (const side of SIDES) {
            const result = await prepareSideCrop(
              card,
              side,
              nextSize,
              card.bleedMode,
              false,
            )
            const processedSource = result
              ? URL.createObjectURL(result.blob)
              : undefined
            if (processedSource) generatedUrls.push(processedSource)
            nextCard = withSideCrop(
              nextCard,
              side,
              result?.crop,
              processedSource,
            )
          }
          return nextCard
        }),
      )

      if (generation !== presetGeneration.current) {
        generatedUrls.forEach(URL.revokeObjectURL)
        return
      }
      if (cardsRef.current !== originalCards) {
        generatedUrls.forEach(URL.revokeObjectURL)
        setExportError('The deck changed while updating the preset. Please try again.')
        return
      }

      setPresetName(nextPreset)
      appliedPreset.current = nextPreset
      replaceCards(nextCards, {
        settings: {
          presetName: nextPreset,
          paperName,
          exportMode,
          pieceOrientation,
        },
        label: 'presetChanged',
      })
      releaseUnusedUrls(
        originalCards.flatMap((card) => [
          card.frontProcessedSrc,
          card.backProcessedSrc,
        ].filter((url): url is string => url !== undefined)),
        nextCards,
      )
      setExportError(undefined)
    } catch (error) {
      generatedUrls.forEach(URL.revokeObjectURL)
      setExportError(
        error instanceof Error
          ? `Could not update the preset: ${error.message}`
          : 'Could not update the preset.',
      )
    } finally {
      if (generation === presetGeneration.current) {
        presetInProgress.current = false
        setIsChangingPreset(false)
      }
    }
  }

  function handleBleedModeChange(cardId: string, nextBleedMode: BleedMode) {
    const sourceCard = cardsRef.current.find((card) => card.id === cardId)
    if (!sourceCard || sourceCard.bleedMode === nextBleedMode) return

    const operationToken = beginCardOperation(cardId)
    const presetForOperation = appliedPreset.current
    const operationCardSize = CARD_PRESETS[presetForOperation]
    const generatedUrls: string[] = []

    void (async () => {
      try {
        const processedSides = await Promise.all(
          SIDES.map(async (side) => {
            const result = await prepareSideCrop(
              sourceCard,
              side,
              operationCardSize,
              nextBleedMode,
              true,
            )
            const processedSource = result
              ? URL.createObjectURL(result.blob)
              : undefined
            if (processedSource) generatedUrls.push(processedSource)
            return { side, crop: result?.crop, processedSource }
          }),
        )

        const latestCard = cardsRef.current.find((card) => card.id === cardId)
        if (
          isCurrentCardOperation(cardId, operationToken) &&
          appliedPreset.current !== presetForOperation
        ) {
          generatedUrls.forEach(URL.revokeObjectURL)
          setExportError('The card preset changed during mode conversion. Please try again.')
          return
        }
        if (
          !isCurrentCardOperation(cardId, operationToken) ||
          !latestCard ||
          latestCard.bleedMode !== sourceCard.bleedMode ||
          SIDES.some(
            (side) => sideSource(latestCard, side) !== sideSource(sourceCard, side),
          )
        ) {
          generatedUrls.forEach(URL.revokeObjectURL)
          return
        }

        const nextCard = processedSides.reduce(
          (updated, sideResult) =>
            withSideCrop(
              updated,
              sideResult.side,
              sideResult.crop,
              sideResult.processedSource,
            ),
          { ...latestCard, bleedMode: nextBleedMode },
        )
        const nextCards = cardsRef.current.map((card) =>
          card.id === cardId ? nextCard : card,
        )
        replaceCards(nextCards)
        releaseUnusedUrls(
          SIDES.map((side) => sideProcessedSource(latestCard, side)).filter(
            (url): url is string => url !== undefined,
          ),
          nextCards,
        )
        setExportError(undefined)
      } catch (error) {
        generatedUrls.forEach(URL.revokeObjectURL)
        if (isCurrentCardOperation(cardId, operationToken)) {
          setExportError(
            error instanceof Error
              ? `Could not change bleed mode: ${error.message}`
              : 'Could not change bleed mode.',
          )
        }
      }
    })()
  }

  async function handleStartNewDeck() {
    const hasDeckData =
      cards.length > 1 ||
      cards.some(
      (card) =>
        card.frontSrc ||
        card.backSrc ||
        card.frontProcessedSrc ||
        card.backProcessedSrc ||
        card.frontBackground.enabled ||
        card.backBackground.enabled ||
        card.quantity !== 1,
      )
    if (
      hasDeckData &&
      !(await confirm({
        title: translate('deck.new.confirm.title'),
        message: translate('deck.new.confirm.message'),
        confirmLabel: translate('deck.new.confirm.button'),
      }))
    ) {
      return
    }

    const nextCard = createCard(crypto.randomUUID())
    replaceCards([nextCard], { label: 'starterDeckCreated' })
    setSelectedId(nextCard.id)
    setProjectName('Untitled deck')
    setErrors({ front: undefined, back: undefined })
    setInitialEditorSide('front')
    showUndoToast('undo.toast.starterDeckCreated')
  }

  function handleSelectAdjustPdf(file: File | null) {
    setAdjustPdfResult(undefined)
    setAdjustPdfErrorCode(undefined)
    setAdjustPdfSheetError(undefined)
    if (
      file &&
      file.type.toLowerCase() !== 'application/pdf' &&
      !/\.pdf$/i.test(file.name)
    ) {
      setAdjustPdfFile(null)
      setAdjustPdfErrorCode('NOT_A_PDF')
      return
    }
    setAdjustPdfFile(file)
  }

  async function handleAdjustPdf() {
    if (!adjustPdfFile) return
    setAdjustPdfIsRunning(true)
    setAdjustPdfErrorCode(undefined)
    setAdjustPdfResult(undefined)
    try {
      const input = new Uint8Array(await adjustPdfFile.arrayBuffer())
      const result = await adjustDuplexPdf(input, {
        offsetXmm: activeProfile.offsetXmm,
        offsetYmm: activeProfile.offsetYmm,
        firstPageIsFront: adjustPdfFirstPageIsFront,
      })
      const bytes = result.bytes.slice()
      const blob = new Blob([bytes.buffer as ArrayBuffer], {
        type: 'application/pdf',
      })
      setAdjustPdfResult({
        href: URL.createObjectURL(blob),
        fileName: AdjustPdfDialog.adjustedPdfFilename(adjustPdfFile.name),
        shiftedPageCount: result.shiftedPages.length,
      })
    } catch (error) {
      setAdjustPdfErrorCode(
        error instanceof AdjustPdfError ? error.code : 'NOT_A_PDF',
      )
    } finally {
      setAdjustPdfIsRunning(false)
    }
  }

  async function handleDownloadAdjustPdfCalibration(
    nextPaperName: PaperName,
    nextPresetName: PresetName,
  ) {
    setIsExporting(true)
    setAdjustPdfSheetError(undefined)
    try {
      const paper = PAPER[nextPaperName]
      const cardSize = CARD_PRESETS[nextPresetName]
      const grid = calculateGrid({ paper, card: cardSize, bleed: DEFAULT_BLEED })
      const calibrationSheet = await pdf(
        <CalibrationDoc
          paper={paper}
          cardSize={cardSize}
          grid={grid}
          calibration={exportCalibrationPt('CALIBRATED', activeProfile)}
        />,
      ).toBlob()
      downloadBlob(
        calibrationSheet,
        `printboard-calibration-${nextPaperName.toLowerCase()}.pdf`,
      )
    } catch {
      setAdjustPdfSheetError(translate('adjustPdf.calibration.error'))
    } finally {
      setIsExporting(false)
    }
  }

  return (
    <>
      <DeckScreen
        cards={cards}
        cardSize={cardSize}
        projectName={projectName}
        cardCount={cardCount}
        summary={summaries[printMode]}
        missingFrontCount={missingFrontCount}
        disabled={isProjectControlsDisabled}
        historyDisabled={historyBusy}
        canUndo={cardState.canUndo}
        canRedo={cardState.canRedo}
        onProjectNameChange={setProjectName}
        onUndo={cardState.undo}
        onRedo={cardState.redo}
        onOpenSettings={() => setSettingsDialogOpen(true)}
        onOpenPrint={() => setPrintDialogOpen(true)}
        onNewDeck={() => void handleStartNewDeck()}
        onStarterDeck={() => setStarterDeckDialogOpen(true)}
        onOpenProject={() => openProjectFileInput.current?.click()}
        onSaveProject={handleSaveProject}
        onAlignPrinter={() => setCalibrationDialogOpen(true)}
        onAdjustPdf={() => setAdjustPdfDialogOpen(true)}
        onHelp={() => setHowPrintingWorksOpen(true)}
        onAddCard={() => {
          handleAddCard()
          setInitialEditorSide('front')
          setCardEditorOpen(true)
        }}
        onOpenCard={(cardId, side) => {
          selectCard(cardId)
          setInitialEditorSide(side)
          setCardEditorOpen(true)
        }}
      />

      <CardEditorDialog
        open={cardEditorOpen}
        onClose={() => setCardEditorOpen(false)}
        cardState={cardState}
        cardSize={cardSize}
        disabled={isProjectControlsDisabled}
        initialSide={initialEditorSide}
        onSelect={selectCard}
        onBleedModeChange={handleBleedModeChange}
        onDelete={(cardId) => void handleConfirmedCardDelete(cardId)}
      />

      <input
        ref={openProjectFileInput}
        className="hidden"
        type="file"
        accept=".json,application/json"
        disabled={isProjectControlsDisabled}
        onChange={handleLoadProject}
      />

      <DeckSettingsDialog
        open={settingsDialogOpen}
        onClose={() => setSettingsDialogOpen(false)}
        presetName={presetName}
        paperName={paperName}
        disabled={isProjectControlsDisabled}
        onPresetChange={(value) => void handlePresetChange(value)}
        onPaperChange={(value) => updateSettings({ paperName: value })}
      />

      <Dialog
        open={printDialogOpen}
        onClose={() => setPrintDialogOpen(false)}
        title={translate('deck.print.title')}
        closeButtonLabel={translate('deck.settings.close')}
        fullScreenOnPhone
        footer={
          <button
            className="btn btn-outline min-h-11"
            type="button"
            onClick={() => setPrintDialogOpen(false)}
          >
            {translate('deck.settings.done')}
          </button>
        }
      >
        <div className="space-y-5">
          <PrintSettingsPanel
            printMode={printMode}
            pieceOrientation={pieceOrientation}
            summaries={summaries}
            autoSummary={autoSummary}
            cardCount={cardCopyCount}
            disabled={isProjectControlsDisabled}
            loadingProject={isLoadingProject}
            onPrintModeChange={handlePrintModeChange}
            onPieceOrientationChange={(value) =>
              updateSettings({
                pieceOrientation:
                  value === 'UPRIGHT' || value === 'ROTATED' ? value : 'AUTO',
              })
            }
          />
          <ExportPanel
            cards={cards}
            pageCount={pageCount}
            exportMode={exportMode}
            activeProfile={activeProfile}
            calibratedDownloadNeedsOffsets={calibratedDownloadNeedsOffsets}
            disabled={isProjectControlsDisabled}
            isExporting={isExporting}
            isSavingProject={isSavingProject}
            isLoadingProject={isLoadingProject}
            exportError={exportError}
            includeProjectActions={false}
            projectFileInput={openProjectFileInput}
            onDownload={handleDownload}
            onDownloadDuplex={handleDownloadDuplex}
            onSaveProject={handleSaveProject}
            onLoadProject={handleLoadProject}
          />
        </div>
      </Dialog>

      <StarterDeckDialog
        open={starterDeckDialogOpen}
        onClose={() => setStarterDeckDialogOpen(false)}
        cardSize={cardSize}
        presetName={presetName}
        paperName={paperName}
        exportMode={exportMode}
        pieceOrientation={pieceOrientation}
        disabled={isProjectControlsDisabled}
        isLoadingManifest={isLoadingStarterManifest}
        isProcessing={isCreatingStarterDeck}
        progress={starterDeckProgress}
        error={starterDeckError}
        onCreate={handleCreateStarterDeck}
      />

      <Dialog
        open={howPrintingWorksOpen}
        onClose={() => setHowPrintingWorksOpen(false)}
        title={translate('deck.how.title')}
        closeButtonLabel={translate('deck.settings.close')}
        size="sm"
        footer={
          <button
            className="btn btn-primary min-h-11"
            type="button"
            onClick={() => setHowPrintingWorksOpen(false)}
          >
            {translate('deck.settings.done')}
          </button>
        }
      >
        <div className="space-y-4 text-sm leading-6">
          <p>{translate('deck.how.intro')}</p>
          <p>{translate('deck.how.pages')}</p>
          <p>{translate('deck.how.print')}</p>
          <p>{translate('deck.how.device')}</p>
        </div>
      </Dialog>

      <Dialog
        open={calibrationDialogOpen}
        onClose={() => setCalibrationDialogOpen(false)}
        title="Two-sided printing"
        fullScreenOnPhone
        footer={
          <div className="flex justify-end">
            <button
              className="btn btn-outline min-h-11"
              type="button"
              onClick={() => setCalibrationDialogOpen(false)}
            >
              Close
            </button>
          </div>
        }
      >
        <CalibrationPanel
          disabled={isProjectControlsDisabled}
          printMode={printMode}
          printerProfiles={printerProfiles}
          activeProfile={activeProfile}
          hasCalibrationScale={hasCalibrationScale}
          hasFoldGauge={hasFoldGauge}
          scaleGapInput={scaleGapInput}
          setScaleGapInput={setScaleGapInput}
          validScaleGap={validScaleGap}
          scaleEstimate={scaleEstimate}
          rulerDistanceInput={rulerDistanceInput}
          setRulerDistanceInput={setRulerDistanceInput}
          validRulerDistance={validRulerDistance}
          rulerEstimate={rulerEstimate}
          paperName={paperName}
          observedXmm={observedXmm}
          setObservedXmm={setObservedXmm}
          observedYmm={observedYmm}
          setObservedYmm={setObservedYmm}
          calibrationUpdated={calibrationUpdated}
          setCalibrationUpdated={setCalibrationUpdated}
          calibrationDraft={calibrationDraft}
          setCalibrationDraft={setCalibrationDraft}
          calibrationStorageWarning={calibrationStorageWarning}
          isExporting={isExporting}
          onSelectPrinter={handleSelectPrinter}
          onAddPrinter={handleAddPrinter}
          onRenamePrinter={handleRenamePrinter}
          onDeletePrinter={handleDeletePrinter}
          onResetCalibration={resetCalibration}
          onDownloadCalibrationSheet={handleDownloadCalibrationSheet}
          onApplyObservedCorrection={applyObservedCorrection}
          onCommitCalibrationAxis={commitCalibrationAxis}
        />
      </Dialog>

      <AdjustPdfDialog
        open={adjustPdfDialogOpen}
        onClose={() => setAdjustPdfDialogOpen(false)}
        paperName={adjustPdfPaperName}
        onPaperNameChange={setAdjustPdfPaperName}
        presetName={adjustPdfPresetName}
        onPresetNameChange={setAdjustPdfPresetName}
        calibration={{
          disabled: isProjectControlsDisabled,
          printMode,
          printerProfiles,
          activeProfile,
          scaleGapInput,
          setScaleGapInput,
          setRulerDistanceInput,
          rulerDistanceInput,
          observedXmm,
          setObservedXmm,
          observedYmm,
          setObservedYmm,
          calibrationUpdated,
          setCalibrationUpdated,
          calibrationDraft,
          setCalibrationDraft,
          calibrationStorageWarning,
          isExporting: isProjectControlsDisabled,
          onSelectPrinter: handleSelectPrinter,
          onAddPrinter: handleAddPrinter,
          onRenamePrinter: handleRenamePrinter,
          onDeletePrinter: handleDeletePrinter,
          onResetCalibration: resetCalibration,
          onApplyObservedCorrection: applyObservedCorrection,
          onCommitCalibrationAxis: commitCalibrationAxis,
        }}
        onDownloadCalibrationSheet={handleDownloadAdjustPdfCalibration}
        calibrationError={adjustPdfSheetError}
        file={adjustPdfFile}
        onFileSelect={handleSelectAdjustPdf}
        firstPageIsFront={adjustPdfFirstPageIsFront}
        onFirstPageIsFrontChange={setAdjustPdfFirstPageIsFront}
        onAdjust={handleAdjustPdf}
        isAdjusting={adjustPdfIsRunning}
        result={adjustPdfResult}
        errorCode={adjustPdfErrorCode}
      />

      {confirmDialog}
      {toastMessage && (
        <Toast
          message={toastMessage}
          actionLabel={translate('undo.button')}
          onAction={undoFromToast}
        />
      )}
    </>
  )
}

export default App
