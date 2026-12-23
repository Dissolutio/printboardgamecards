import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it } from 'vitest'
import CardEditorDialog, { BackUsePanel } from './CardEditorDialog.tsx'
import type { useCards } from '../hooks/useCards.ts'
import type { Card } from '../types.ts'

function makeCard(id: string, backSrc = 'back.png'): Card {
  return {
    id,
    bleedMode: 'IMAGE',
    frontSrc: `front-${id}.png`,
    frontCrop: { x: 0, y: 0, width: 100, height: 140 },
    frontProcessedSrc: `front-processed-${id}.png`,
    backSrc,
    backCrop: { x: 0, y: 0, width: 100, height: 140 },
    backProcessedSrc: `back-processed-${id}.png`,
    frontBackground: { enabled: false, color: '#ffffff' },
    backBackground: { enabled: false, color: '#ffffff' },
    bleedColor: '#ffffff',
    quantity: 1,
  }
}

function makeEmptyCard(id: string): Card {
  return {
    ...makeCard(id, undefined),
    frontSrc: undefined,
    frontCrop: undefined,
    frontProcessedSrc: undefined,
    backSrc: undefined,
    backCrop: undefined,
    backProcessedSrc: undefined,
  }
}

function renderDialog(
  cards: Card[],
  selectedId: string,
  open = true,
  initialSide: 'front' | 'back' = 'front',
) {
  const cardState = {
    cards,
    selectedId,
    errors: { front: undefined, back: undefined },
    handleQuantityStep: () => {},
    updateCard: () => {},
    handleImageSelect: () => {},
    handleImageRemove: () => {},
    handleCropChange: () => {},
    handleProcessedImage: () => {},
    handleError: () => {},
    handleDuplicateCard: () => {},
    handleUseBackForEveryCard: () => {},
  } as unknown as ReturnType<typeof useCards>

  return renderToStaticMarkup(
    <CardEditorDialog
      open={open}
      onClose={() => {}}
      cardState={cardState}
      cardSize={{ width: 180, height: 252 }}
      disabled={false}
      initialSide={initialSide}
      onSelect={() => {}}
      onBleedModeChange={() => {}}
      onDelete={() => {}}
    />,
  )
}

describe('CardEditorDialog', () => {
  it('shows the selected card position and resets to the Front tab', () => {
    const cards = Array.from({ length: 5 }, (_, index) =>
      makeCard(`card-${index + 1}`),
    )
    const before = structuredClone(cards)
    const markup = renderDialog(cards, 'card-2')

    expect(markup).toContain('Card 2 of 5')
    expect(markup).toContain('aria-label="Previous card"')
    expect(markup).toContain('role="tablist"')
    expect(markup).toContain('role="tab"')
    expect(markup).toContain('aria-selected="true"')
    expect(markup).toContain('aria-selected="false"')
    expect(markup).toContain('1. Front')
    expect(markup).toContain('2. Back')
    expect(markup).toContain('done')
    expect(markup).not.toContain('This back is used on')
    expect(cards).toEqual(before)
  })

  it('opens on the side shown by the deck grid', () => {
    const markup = renderDialog([makeCard('card-1')], 'card-1', true, 'back')

    expect(markup).toContain('aria-labelledby="card-editor-tab-back"')
    expect(markup).toContain('id="card-editor-tab-back" aria-selected="true"')
    expect(markup).not.toContain('Use this back on every card')
  })

  it('shows back sharing only for a pictured back in a multi-card deck', () => {
    const shared = renderDialog(
      [makeCard('card-1'), makeCard('card-2')],
      'card-1',
      true,
      'back',
    )
    const plainColorBack = {
      ...makeCard('color-card', undefined),
      backSrc: undefined,
      backCrop: undefined,
      backProcessedSrc: undefined,
      backBackground: { enabled: true, color: '#123456' },
    }
    const colorMarkup = renderDialog(
      [plainColorBack, makeCard('card-2')],
      'color-card',
      true,
      'back',
    )

    expect(shared).toContain('Use this back on every card')
    expect(colorMarkup).not.toContain('Use this back on every card')
  })

  it('updates the displayed position when a neighboring card is selected', () => {
    const cards = Array.from({ length: 5 }, (_, index) =>
      makeCard(`card-${index + 1}`),
    )

    expect(renderDialog(cards, 'card-3')).toContain('Card 3 of 5')
    expect(renderDialog(cards, 'card-4')).toContain('Card 4 of 5')
    expect(renderDialog(cards, 'card-3')).toContain('Card 3 of 5')
  })

  it('disables previous and next at the ends of the deck', () => {
    const cards = [makeCard('card-1'), makeCard('card-2')]
    const first = renderDialog(cards, 'card-1')
    const last = renderDialog(cards, 'card-2')

    expect(first).toMatch(/aria-label="Previous card" disabled=""/)
    expect(first).not.toMatch(/aria-label="Next card" disabled=""/)
    expect(last).not.toMatch(/aria-label="Previous card" disabled=""/)
    expect(last).toMatch(/aria-label="Next card" disabled=""/)
  })

  it('does not render a closed editor', () => {
    expect(renderDialog([makeCard('card-1')], 'card-1', false)).toBe('')
  })

  it('does not change crop or processed image data while rendering cards', () => {
    const cards = [makeCard('card-1'), makeCard('card-2')]
    const cropData = cards.map(({ frontCrop, backCrop, frontProcessedSrc, backProcessedSrc }) => ({
      frontCrop: structuredClone(frontCrop),
      backCrop: structuredClone(backCrop),
      frontProcessedSrc,
      backProcessedSrc,
    }))

    renderDialog(cards, 'card-1')
    renderDialog(cards, 'card-2')
    renderDialog(cards, 'card-1')

    expect(
      cards.map(({ frontCrop, backCrop, frontProcessedSrc, backProcessedSrc }) => ({
        frontCrop,
        backCrop,
        frontProcessedSrc,
        backProcessedSrc,
      })),
    ).toEqual(cropData)
  })

  it('renders the dialog navigation, duplicate, delete, and Done actions', () => {
    const markup = renderDialog([makeCard('card-1'), makeCard('card-2')], 'card-1')

    expect(markup).toContain('aria-label="Next card"')
    expect(markup).toContain('>Duplicate card</button>')
    expect(markup).toContain('>Delete card</button>')
    expect(markup).toContain('>Next: back</button>')
    expect(markup).toContain('>Copies</span>')
    expect(markup).toContain('aria-label="Close"')
  })

  it('offers picture and plain-color actions for an empty side', () => {
    const markup = renderDialog([makeEmptyCard('card-1')], 'card-1')

    expect(markup).toContain('Choose front picture')
    expect(markup).toContain('Use a plain color')
    expect(markup).toContain('aria-label="Choose front picture"')
    expect(markup).toContain('aria-selected="true"')
  })

  it('offers color controls and picture replacement for a plain-color side', () => {
    const card = {
      ...makeEmptyCard('color-card'),
      frontBackground: { enabled: true, color: '#123456' },
    }
    const markup = renderDialog([card], 'color-card')

    expect(markup).toContain('aria-label="Color"')
    expect(markup).toContain('Choose a picture instead')
    expect(markup).toContain('Remove color')
    expect(markup).not.toContain('Use a plain color')
  })

  it('keeps advanced crop and bleed controls behind More', () => {
    const markup = renderDialog([makeCard('card-1')], 'card-1')

    expect(markup).toContain('>More</summary>')
    expect(markup).toContain('>Fit</button>')
    expect(markup).toContain('>Fill card</button>')
    expect(markup).toContain('May print blurry.')
    expect(markup).toContain('Dashes show the cut line.')
    expect(markup).toContain('class="card-editor-zoom-slider min-h-11 flex-1"')
    expect(markup).toContain('aria-label="Close more controls"')
    expect(markup).toContain(
      'class="btn btn-ghost min-h-11 px-3" aria-label="Close more controls" type="button">×</button>',
    )
    expect(markup).not.toMatch(/<details[^>]* open="">/)

    const sharpMarkup = renderDialog(
      [{ ...makeCard('sharp-card'), frontCrop: { x: 0, y: 0, width: 600, height: 840 } }],
      'sharp-card',
    )
    expect(sharpMarkup).toContain('>Sharp enough</span>')
  })

  it('uses the compact crop workspace on the back step', () => {
    const markup = renderDialog([makeCard('card-1'), makeCard('card-2')], 'card-1', true, 'back')

    expect(markup).toContain('cropper-workspace-back')
    expect(markup).toContain('This back is used on 2 cards.')
    expect(markup).toContain('>Use this back on every card</button>')
  })
})

describe('BackUsePanel', () => {
  it('shows the count only when more than one card uses the back', () => {
    const card = makeCard('card-1')
    const shared = renderToStaticMarkup(
      <BackUsePanel card={card} count={2} disabled={false} onUse={() => {}} />,
    )
    const single = renderToStaticMarkup(
      <BackUsePanel card={card} count={1} disabled={false} onUse={() => {}} />,
    )

    expect(shared).toContain('This back is used on 2 cards.')
    expect(single).not.toContain('This back is used on')
    expect(single).toContain('Other cards keep their own fronts.')
    expect(shared).toContain('>Use this back on every card</button>')
    expect(shared).not.toContain('disabled="">Use this back on every card</button>')
    expect(shared).toContain('class="back-use-panel')
    expect(shared).toContain('class="back-use-button')
    expect(shared).toContain('class="back-use-hint')
  })
})
