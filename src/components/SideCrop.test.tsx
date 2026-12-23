import { describe, expect, it } from 'vitest'
import { renderToStaticMarkup } from 'react-dom/server'
import { seededMissingCrop } from './SideCrop.tsx'
import { SideCrop } from './SideCrop.tsx'
import type { Card } from '../types.ts'

const card: Card = {
  id: 'crop-test',
  bleedMode: 'COLOR',
  backSrc: 'picture.png',
  backIsVector: false,
  frontBackground: { enabled: false, color: '#ffffff' },
  backBackground: { enabled: false, color: '#ffffff' },
  bleedColor: '#ffffff',
  quantity: 1,
}

const noOp = () => {}

describe('starter deck crop seeding', () => {
  it('creates a centered crop when an image has no saved crop', () => {
    expect(
      seededMissingCrop(
        undefined,
        { naturalWidth: 1200, naturalHeight: 1800 },
        { width: 720, height: 1008 },
      ),
    ).toEqual({ x: 0, y: 60, width: 1200, height: 1680 })
  })

  it('does not replace an existing crop', () => {
    const crop = { x: 12, y: 34, width: 900, height: 1200 }

    expect(
      seededMissingCrop(
        crop,
        { naturalWidth: 1200, naturalHeight: 1800 },
        { width: 720, height: 1008 },
      ),
    ).toBeUndefined()
  })

  it('uses a compact single-column crop layout', () => {
    const markup = renderToStaticMarkup(
      <SideCrop
        card={card}
        side="back"
        source="picture.png"
        isVector={false}
        cardSize={{ width: 180, height: 252 }}
        areaWidth={162}
        areaHeight={234}
        bleedMode="COLOR"
        bleed={9}
        background={card.backBackground}
        compact
        singleColumn
        showHeading={false}
        seedMissingCrop
        onImageSelect={noOp}
        onImageRemove={noOp}
        onCropChange={noOp}
        onProcessedImage={noOp}
        onError={noOp}
        onBackgroundToggle={noOp}
        onBackgroundChange={noOp}
      />,
    )

    expect(markup).toContain('grid min-w-0 gap-3 grid-cols-1')
    expect(markup).not.toContain('min-[700px]:grid-cols')
    expect(markup).toContain('cropper-workspace')
  })
})
