import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it, vi } from 'vitest'
import StarterDeckDialog, { createStarterDeckAndClose } from './StarterDeckDialog.tsx'
import StarterDeckPanel from './StarterDeckPanel.tsx'
import type { StarterBackChoice } from './StarterDeckPanel.tsx'

const cardSize = { width: 180, height: 252 }

function renderDialog(overrides: Partial<React.ComponentProps<typeof StarterDeckDialog>> = {}) {
  return renderToStaticMarkup(
    <StarterDeckDialog
      open
      onClose={() => {}}
      cardSize={cardSize}
      paperName="LETTER"
      disabled={false}
      isLoadingManifest={false}
      isProcessing={false}
      onCreate={async () => true}
      {...overrides}
    />,
  )
}

function renderPanel(includeJokers = false, overrides: Partial<React.ComponentProps<typeof StarterDeckPanel>> = {}) {
  return renderToStaticMarkup(
    <StarterDeckPanel
      cardSize={cardSize}
      paperName="LETTER"
      disabled={false}
      isLoadingManifest={false}
      isProcessing={false}
      includeJokers={includeJokers}
      onIncludeJokersChange={() => {}}
      onCreate={async () => true}
      {...overrides}
    />,
  )
}

describe('StarterDeckDialog', () => {
  it('previews a classic front and a generated back with design choices', () => {
    const markup = renderDialog()

    expect(markup).toContain('role="dialog"')
    expect(markup).toContain('aria-label="Live card preview"')
    expect(markup).toContain('src="/decks/classic/AS.svg"')
    expect(markup).toContain('aria-pressed="true"')
    expect(markup).toContain('>Lattice</button>')
    expect(markup).toContain('>Stripes</button>')
    expect(markup).toContain('>Dots</button>')
    expect(markup).toContain('>My picture</button>')
    expect(markup).toContain('>Make 52 cards</button>')
    expect(markup).not.toContain('Create deck')
  })

  it('names the 54-card result when jokers are selected', () => {
    expect(renderPanel(true)).toContain('>Make 54 cards</button>')
  })

  it('shows manifest progress, card progress, and errors in the dialog', () => {
    const markup = renderDialog({
      isLoadingManifest: true,
      isProcessing: true,
      progress: { done: 3, total: 52 },
      error: 'Could not create the standard deck. Try again.',
    })

    expect(markup).toContain('Loading the standard deck.')
    expect(markup).toContain('Processing card 3 of 52.')
    expect(markup).toContain('role="alert"')
    expect(markup).toContain('Could not create the standard deck. Try again.')
  })

  it('keeps the dialog open when creation is canceled', async () => {
    const close = vi.fn()
    const create = vi.fn(async () => false)
    const choice: StarterBackChoice = {
      type: 'design',
      design: 'LATTICE',
      paletteId: 'NAVY_GOLD',
      border: true,
    }

    await expect(
      createStarterDeckAndClose(create, close, {
        includeJokers: false,
        back: choice,
      }),
    ).resolves.toBe(false)
    expect(create).toHaveBeenCalledWith({ includeJokers: false, back: choice })
    expect(close).not.toHaveBeenCalled()
  })

  it('closes the dialog after successful creation', async () => {
    const close = vi.fn()
    const choice: StarterBackChoice = {
      type: 'design',
      design: 'DOTS',
      paletteId: 'CRIMSON_CREAM',
      border: false,
    }

    await expect(
      createStarterDeckAndClose(async () => true, close, {
        includeJokers: true,
        back: choice,
      }),
    ).resolves.toBe(true)
    expect(close).toHaveBeenCalledOnce()
  })
})
