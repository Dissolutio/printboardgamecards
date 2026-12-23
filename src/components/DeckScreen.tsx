import { useState } from 'react'
import type { CardSide } from '../types.ts'
import type { ModeSummary } from '../lib/printSummary.ts'
import type { Size } from '../lib/geometry.ts'
import type { Card } from '../types.ts'
import { SideSwitch } from './DeckHeader.tsx'
import DeckFooter from './DeckFooter.tsx'
import DeckHeader from './DeckHeader.tsx'
import CardList from './CardList.tsx'

type DeckScreenProps = {
  cards: Card[]
  cardSize: Size
  projectName: string
  cardCount: number
  summary: ModeSummary
  missingFrontCount: number
  disabled: boolean
  historyDisabled: boolean
  canUndo: boolean
  canRedo: boolean
  onProjectNameChange: (value: string) => void
  onUndo: () => void
  onRedo: () => void
  onOpenSettings: () => void
  onOpenPrint: () => void
  onNewDeck: () => void
  onStarterDeck: () => void
  onOpenProject: () => void
  onSaveProject: () => void
  onAlignPrinter: () => void
  onAdjustPdf: () => void
  onHelp: () => void
  onAddCard: () => void
  onOpenCard: (cardId: string, side: CardSide) => void
}

export default function DeckScreen({
  cards,
  cardSize,
  projectName,
  cardCount,
  summary,
  missingFrontCount,
  disabled,
  historyDisabled,
  canUndo,
  canRedo,
  onProjectNameChange,
  onUndo,
  onRedo,
  onOpenSettings,
  onOpenPrint,
  onNewDeck,
  onStarterDeck,
  onOpenProject,
  onSaveProject,
  onAlignPrinter,
  onAdjustPdf,
  onHelp,
  onAddCard,
  onOpenCard,
}: DeckScreenProps) {
  const [side, setSide] = useState<CardSide>('front')

  return (
    <main className="flex h-[100dvh] min-h-0 flex-col overflow-hidden bg-[#10141c] text-[#e8ecf4]">
      <DeckHeader
        projectName={projectName}
        cardCount={cardCount}
        sheets={summary.sheets}
        side={side}
        disabled={disabled}
        historyDisabled={historyDisabled}
        canUndo={canUndo}
        canRedo={canRedo}
        onProjectNameChange={onProjectNameChange}
        onSideChange={setSide}
        onUndo={onUndo}
        onRedo={onRedo}
        onOpenSettings={onOpenSettings}
        onOpenPrint={onOpenPrint}
        onNewDeck={onNewDeck}
        onStarterDeck={onStarterDeck}
        onOpenProject={onOpenProject}
        onSaveProject={onSaveProject}
        onAlignPrinter={onAlignPrinter}
        onAdjustPdf={onAdjustPdf}
        onHelp={onHelp}
      />
      <div className="flex shrink-0 justify-center px-4 pt-2 min-[700px]:hidden">
        <SideSwitch side={side} onChange={setSide} />
      </div>
      <CardList
        cards={cards}
        cardSize={cardSize}
        side={side}
        disabled={disabled}
        onAdd={onAddCard}
        onSelect={onOpenCard}
        onStartStarterDeck={onStarterDeck}
      />
      <DeckFooter
        summary={summary}
        missingFrontCount={missingFrontCount}
        disabled={disabled}
        onPrint={onOpenPrint}
      />
    </main>
  )
}
