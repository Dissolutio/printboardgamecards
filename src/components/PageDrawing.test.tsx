import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it } from 'vitest'
import PageDrawing from './PageDrawing.tsx'
import type { PreviewPage } from '../lib/printSummary.ts'
import type { Card } from '../types.ts'

const cards: Card[] = [
  {
    id: 'front-card',
    bleedMode: 'IMAGE',
    frontProcessedSrc: '/front.png',
    frontCrop: { x: 0, y: 0, width: 10, height: 10 },
    frontBackground: { enabled: false, color: '#ffffff' },
    backBackground: { enabled: false, color: '#ffffff' },
    bleedColor: '#ffffff',
    quantity: 1,
  },
  {
    id: 'back-card',
    bleedMode: 'IMAGE',
    backProcessedSrc: '/back.png',
    backCrop: { x: 0, y: 0, width: 10, height: 10 },
    frontBackground: { enabled: false, color: '#ffffff' },
    backBackground: { enabled: false, color: '#ffffff' },
    bleedColor: '#ffffff',
    quantity: 1,
  },
]

const page: PreviewPage = {
  pageNumber: 1,
  firstCardNumber: 1,
  lastCardNumber: 1,
  placements: [
    {
      cardId: 'front-card',
      x: 10,
      y: 10,
      width: 20,
      height: 30,
      side: 'FRONT',
    },
    {
      cardId: 'back-card',
      x: 40,
      y: 10,
      width: 20,
      height: 30,
      side: 'BACK',
    },
  ],
}

describe('PageDrawing', () => {
  it('draws the page placements with distinct front and back fills', () => {
    const markup = renderToStaticMarkup(
      <PageDrawing
        page={page}
        paper={{ width: 100, height: 120 }}
        cards={cards}
      />,
    )

    expect(markup).toContain('aria-label="Page 1"')
    expect(markup).toContain('fill="#a7b5ca"')
    expect(markup).toContain('fill="#5940b8"')
    expect(markup).not.toContain('<image')
  })

  it('shows the thumbnail of each card when it is ready', () => {
    const markup = renderToStaticMarkup(
      <PageDrawing
        page={page}
        paper={{ width: 100, height: 120 }}
        cards={cards}
        thumbnails={new Map([['/front.png', '/front-small.png'], ['/back.png', '/back-small.png']])}
      />,
    )

    expect(markup).toContain('href="/front-small.png"')
    expect(markup).toContain('href="/back-small.png"')
  })
})
