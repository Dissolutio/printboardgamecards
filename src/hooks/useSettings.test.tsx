import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it } from 'vitest'
import { useSettings } from './useSettings.ts'

function SettingsProbe() {
  const { exportMode } = useSettings()
  return <span>{exportMode}</span>
}

describe('useSettings', () => {
  it('defaults new sessions to two-sided printing', () => {
    expect(renderToStaticMarkup(<SettingsProbe />)).toContain('DUPLEX')
  })
})
