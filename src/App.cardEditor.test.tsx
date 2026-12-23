import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it } from 'vitest'
import App from './App.tsx'

describe('App card editor entry point', () => {
  it('opens on the deck screen with one empty card and no open dialog', () => {
    const markup = renderToStaticMarkup(<App />)

    expect(markup).toContain('Untitled deck')
    expect(markup).toContain('1 card')
    expect(markup).toContain('Card 1, front, empty')
    expect(markup).toContain('Tap the card to add your picture')
    expect(markup).not.toContain('role="dialog"')
  })
})
