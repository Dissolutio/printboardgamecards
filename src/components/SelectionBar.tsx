import { createTranslator } from '../i18n/messages.ts'
import { en } from '../i18n/en.ts'

const translate = createTranslator(en, 'en')

type SelectionBarProps = {
  selectedCount: number
  allSelected: boolean
  disabled: boolean
  onSelectAll: () => void
  onClear: () => void
  onDuplicate: () => void
  onDelete: () => void
  onDone: () => void
}

const actionClass =
  'btn btn-ghost flex h-14 min-h-14 w-[4.25rem] shrink-0 flex-col gap-0.5 px-0 text-xs font-semibold disabled:!bg-transparent disabled:opacity-40 min-[700px]:w-24 min-[700px]:text-sm'

function ActionIcon({ path }: { path: string }) {
  return (
    <svg aria-hidden="true" viewBox="0 0 24 24" className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
      <path d={path} />
    </svg>
  )
}

export default function SelectionBar({
  selectedCount,
  allSelected,
  disabled,
  onSelectAll,
  onClear,
  onDuplicate,
  onDelete,
  onDone,
}: SelectionBarProps) {
  const noAction = disabled || selectedCount === 0

  return (
    <div
      data-selection-bar
      role="group"
      aria-label={translate('deck.select.bar')}
      className="absolute inset-x-0 bottom-0 z-10 flex h-full min-h-20 items-center justify-center gap-1 border-t border-[#2c3547] bg-[#1f2633] px-3"
    >
      <div className="flex min-w-0 flex-1 flex-col items-start min-[700px]:flex-none min-[700px]:pr-6">
        <span role="status" className="text-sm font-semibold leading-5">
          {translate('deck.select.count', { count: selectedCount })}
        </span>
        <button
          className="min-h-11 pr-3 text-left text-sm font-semibold text-[#b9acff] underline"
          type="button"
          disabled={disabled}
          onClick={allSelected ? onClear : onSelectAll}
        >
          {translate(allSelected ? 'deck.select.clear' : 'deck.select.all')}
        </button>
      </div>
      <button className={actionClass} type="button" disabled={noAction} onClick={onDuplicate}>
        <ActionIcon path="M8 8h12v12H8zM16 8V4H4v12h4" />
        {translate('deck.select.duplicate')}
      </button>
      <button className={`${actionClass} text-[#ff7aa2]`} type="button" disabled={noAction} onClick={onDelete}>
        <ActionIcon path="M4 7h16M9 7V4h6v3M6 7l1 13h10l1-13M10 11v5M14 11v5" />
        {translate('deck.select.delete')}
      </button>
      <button className={actionClass} type="button" onClick={onDone}>
        <ActionIcon path="m5 12.500 4.500 4.500L19 7" />
        {translate('deck.select.done')}
      </button>
    </div>
  )
}
