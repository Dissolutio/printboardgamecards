import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it } from 'vitest'
import CardList from './CardList.tsx'
import { flipCard, initialFlipState } from '../lib/cardFlip.ts'
import type { Card } from '../types.ts'
import { showAddCardLabel } from '../lib/deckGrid.ts'

const card: Card = {
  id: 'card-1',
  bleedMode: 'IMAGE',
  frontBackground: { enabled: false, color: '#ffffff' },
  backBackground: { enabled: false, color: '#ffffff' },
  bleedColor: '#ffffff',
  quantity: 2,
}

describe('CardList deck grid', () => {
  it('shows the add label only when the tile can fit it', () => {
    expect(showAddCardLabel(46)).toBe(false)
    expect(showAddCardLabel(72)).toBe(true)
  })

  it('renders fixed-width side tiles and a separate add tile', () => {
    const markup = renderToStaticMarkup(
      <CardList
        cards={[card]}
        cardSize={{ width: 180, height: 252 }}
        side="front"
        disabled={false}
        onAdd={() => {}}
        onSelect={() => {}}
        onStartStarterDeck={() => {}}
      />,
    )

    expect(markup).toContain('aria-label="Card 1, front, empty"')
    expect(markup).toContain('aria-label="2 copies"')
    expect(markup).toContain('grid-template-columns:repeat(')
    expect(markup).toMatch(/style="width:\d+px;height:\d+(?:\.\d+)?px"/)
    expect(markup).toContain('Or start with a 52-card deck')
  })

  it('does not show the starter prompt for a card that has an image', () => {
    const markup = renderToStaticMarkup(
      <CardList
        cards={[{ ...card, frontSrc: '/front.png' }]}
        cardSize={{ width: 180, height: 252 }}
        side="front"
        disabled={false}
        onAdd={() => {}}
        onSelect={() => {}}
        onStartStarterDeck={() => {}}
      />,
    )

    expect(markup).toContain('Card 1, front, has a picture')
    expect(markup).not.toContain('Or start with a 52-card deck')
  })

  it('turns tiles into check boxes and disables the add tile while selecting', () => {
    const markup = renderToStaticMarkup(
      <CardList
        cards={[card, { ...card, id: 'card-2' }]}
        cardSize={{ width: 180, height: 252 }}
        side="front"
        disabled={false}
        onAdd={() => {}}
        onSelect={() => {}}
        onStartStarterDeck={() => {}}
        selection={new Set(['card-2'])}
      />,
    )

    expect(markup.match(/role="checkbox"/g)).toHaveLength(2)
    expect(markup.match(/aria-checked="true"/g)).toHaveLength(1)
    expect(markup.match(/data-check-circle/g)).toHaveLength(2)
    expect(markup).toMatch(/aria-label="Add card"[^>]*disabled=""/)
  })

  it('shows the other side and its mark for a flipped card', () => {
    const markup = renderToStaticMarkup(
      <CardList
        cards={[card, { ...card, id: 'card-2' }]}
        cardSize={{ width: 180, height: 252 }}
        side="front"
        flips={flipCard(initialFlipState(), 'card-2', ['card-1', 'card-2'])}
        onFlip={() => {}}
        disabled={false}
        onAdd={() => {}}
        onSelect={() => {}}
        onStartStarterDeck={() => {}}
      />,
    )

    expect(markup).toContain('Card 1, front, empty')
    expect(markup).toContain('Card 2, back, empty')
    expect(markup).toContain('data-side-mark="front"')
    expect(markup).toContain('data-side-mark="back"')
    expect(markup.match(/aria-keyshortcuts="F"/g)).toHaveLength(2)
    expect(markup.match(/class="card-3d-face"/g)).toHaveLength(2)
    expect(markup).toContain('aria-label="Flip card 2"')
  })
})
