import { Children, isValidElement, type ReactElement } from 'react'
import { describe, expect, it, vi } from 'vitest'
import ExportPanel from './ExportPanel.tsx'
import type { ExportKind, PrinterProfile } from '../lib/printerProfiles.ts'

const profile: PrinterProfile = {
  id: 'printer-1',
  name: 'Office printer',
  offsetXmm: 0,
  offsetYmm: 0,
}

function clickDownloadButtons(props: {
  exportMode: 'PRINT_GLUE' | 'DUPLEX'
  activeProfile: PrinterProfile
  onDownload: () => void
  onDownloadDuplex: (kind: ExportKind) => void
}) {
  const panel = ExportPanel({
    ...props,
    disabled: false,
    isExporting: false,
  }) as ReactElement<{ children: React.ReactNode }>
  const buttons = Children.toArray(panel.props.children).filter(
    (child): child is ReactElement<{ onClick: () => void }> =>
      isValidElement(child) && child.type === 'button',
  )
  buttons.forEach(({ props: buttonProps }) => buttonProps.onClick())
}

describe('ExportPanel downloads', () => {
  it('calls the print-and-glue download for the one-sided choice', () => {
    const onDownload = vi.fn()
    clickDownloadButtons({
      exportMode: 'PRINT_GLUE',
      activeProfile: profile,
      onDownload,
      onDownloadDuplex: vi.fn(),
    })

    expect(onDownload).toHaveBeenCalledOnce()
  })

  it('calls the original download when the printer has no correction', () => {
    const onDownloadDuplex = vi.fn()
    clickDownloadButtons({
      exportMode: 'DUPLEX',
      activeProfile: profile,
      onDownload: vi.fn(),
      onDownloadDuplex,
    })

    expect(onDownloadDuplex.mock.calls).toEqual([['ORIGINAL']])
  })

  it('offers calibrated and original downloads when the printer has a correction', () => {
    const onDownloadDuplex = vi.fn()
    clickDownloadButtons({
      exportMode: 'DUPLEX',
      activeProfile: { ...profile, offsetYmm: -1.5 },
      onDownload: vi.fn(),
      onDownloadDuplex,
    })

    expect(onDownloadDuplex.mock.calls).toEqual([
      ['CALIBRATED'],
      ['ORIGINAL'],
    ])
  })
})
