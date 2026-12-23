import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it } from 'vitest'
import { CARD_PRESETS, PAPER } from '../lib/geometry.ts'
import CalibrationWizard from './CalibrationWizard.tsx'

const profile = { id: 'a', name: 'A', offsetXmm: 0, offsetYmm: 0 }

describe('CalibrationWizard', () => {
  it('starts with the test page and hides the other options', () => {
    const markup = renderToStaticMarkup(
      <CalibrationWizard
        paper={PAPER.LETTER}
        cardSize={CARD_PRESETS.POKER}
        printerProfiles={{ profiles: [profile], activeId: 'a' }}
        activeProfile={profile}
        disabled={false}
        isExporting={false}
        onDownloadSheet={() => {}}
        onSave={() => {}}
        onClose={() => {}}
        moreOptions={<p>extra panel</p>}
      />,
    )
    expect(markup).toContain('Print one test page.')
    expect(markup).toContain('Long edge')
    expect(markup).toContain('More options')
    expect(markup).not.toContain('extra panel')
  })
})
