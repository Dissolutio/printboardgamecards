export function keepDialogFocusInside(
  dialog: HTMLElement,
  activeElement: Element | null,
) {
  if (!activeElement || !dialog.contains(activeElement)) dialog.focus()
}

export function cardTileForFocus<T extends { dataset: { cardId?: string } }>(
  tiles: Iterable<T>,
  cardId: string,
  fallbackIndex: number,
): T | undefined {
  const tileList = Array.from(tiles)
  return (
    tileList.find((tile) => tile.dataset.cardId === cardId) ??
    tileList[fallbackIndex]
  )
}

export function handleTopmostDialogEscape(
  event: Pick<globalThis.KeyboardEvent, 'key' | 'preventDefault'>,
  dialog: HTMLElement,
  openDialogs: Iterable<HTMLElement>,
  onClose: () => void,
) {
  if (event.key !== 'Escape' || Array.from(openDialogs).at(-1) !== dialog) return
  event.preventDefault()
  onClose()
}
