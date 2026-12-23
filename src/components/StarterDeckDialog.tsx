import { useState } from 'react'
import { createTranslator } from '../i18n/messages.ts'
import { en } from '../i18n/en.ts'
import type { PaperName } from '../hooks/useSettings.ts'
import type { Size } from '../lib/geometry.ts'
import type { StarterBackChoice } from './StarterDeckPanel.tsx'
import StarterDeckPanel from './StarterDeckPanel.tsx'
import { Dialog } from './Dialog.tsx'

const translate = createTranslator(en, 'en')

// eslint-disable-next-line react-refresh/only-export-components
export async function createStarterDeckAndClose(
  create: (options: {
    includeJokers: boolean
    back: StarterBackChoice
  }) => Promise<boolean>,
  close: () => void,
  options: {
    includeJokers: boolean
    back: StarterBackChoice
  },
) {
  const created = await create(options)
  if (created) close()
  return created
}

export default function StarterDeckDialog({
  open,
  onClose,
  cardSize,
  paperName,
  disabled,
  isLoadingManifest,
  isProcessing,
  progress,
  error,
  onCreate,
}: {
  open: boolean
  onClose: () => void
  cardSize: Size
  paperName: PaperName
  disabled: boolean
  isLoadingManifest: boolean
  isProcessing: boolean
  progress?: { done: number; total: number }
  error?: string
  onCreate: (options: {
    includeJokers: boolean
    back: StarterBackChoice
  }) => Promise<boolean>
}) {
  const [includeJokers, setIncludeJokers] = useState(false)

  function createDeck(options: {
    includeJokers: boolean
    back: StarterBackChoice
  }) {
    return createStarterDeckAndClose(onCreate, onClose, options)
  }

  return (
    <Dialog
      open={open}
      onClose={onClose}
      title={translate('deck.menu.starterDeck')}
      size="sm"
      fullScreenOnPhone
      closeButtonLabel={translate('deck.starter.close')}
      panelClassName="new-deck-dialog"
      bodyClassName="new-deck-dialog-body"
    >
      <StarterDeckPanel
        cardSize={cardSize}
        paperName={paperName}
        disabled={disabled}
        isLoadingManifest={isLoadingManifest}
        isProcessing={isProcessing}
        progress={progress}
        error={error}
        includeJokers={includeJokers}
        onIncludeJokersChange={setIncludeJokers}
        onCreate={createDeck}
      />
    </Dialog>
  )
}
