import type { ReactNode } from 'react'
import type { ExportKind, PrinterProfile } from '../lib/printerProfiles.ts'
import { hasCalibration } from '../lib/printerProfiles.ts'
import type { ExportMode } from '../hooks/useSettings.ts'
import { createTranslator } from '../i18n/messages.ts'
import { en } from '../i18n/en.ts'

const translate = createTranslator(en, 'en')

type DownloadAction = {
  label: string
  kind?: ExportKind
  run: () => void
}

function createDownloadActions({
  exportMode,
  activeProfile,
  onDownload,
  onDownloadDuplex,
}: {
  exportMode: ExportMode
  activeProfile: PrinterProfile
  onDownload: () => void
  onDownloadDuplex: (kind: ExportKind) => void
}): DownloadAction[] {
  if (exportMode === 'PRINT_GLUE') {
    return [{ label: 'print.download', kind: undefined, run: onDownload }]
  }

  const calibrated = hasCalibration(activeProfile)
  const primaryKind: ExportKind = calibrated ? 'CALIBRATED' : 'ORIGINAL'
  return [
    {
      label: calibrated ? 'print.download.calibrated' : 'print.download',
      kind: primaryKind,
      run: () => onDownloadDuplex(primaryKind),
    },
    ...(calibrated
      ? [
          {
            label: 'print.download.original',
            kind: 'ORIGINAL' as const,
            run: () => onDownloadDuplex('ORIGINAL'),
          },
        ]
      : []),
  ]
}

type ExportPanelProps = {
  exportMode: ExportMode
  activeProfile: PrinterProfile
  disabled: boolean
  isExporting: boolean
  exportError?: string
  onDownload: () => void
  onDownloadDuplex: (kind: ExportKind) => void
  /** Shown under the buttons, for example the next step after a download. */
  next?: ReactNode
}

export default function ExportPanel({
  exportMode,
  activeProfile,
  disabled,
  isExporting,
  exportError,
  onDownload,
  onDownloadDuplex,
  next,
}: ExportPanelProps) {
  const actions = createDownloadActions({
    exportMode,
    activeProfile,
    onDownload,
    onDownloadDuplex,
  })

  return (
    <div className="print-dialog-export-actions flex min-w-0 flex-1 flex-wrap justify-end gap-2">
      {actions.map(({ label, kind, run }, index) => {
        const text =
          isExporting
            ? translate('print.download.preparing')
            : translate(label, {
                printer: activeProfile.name,
              })
        return (
          <button
            key={`${kind ?? 'glue'}-${index}`}
            className={`btn min-h-11 ${index === 0 ? 'btn-primary' : 'btn-outline'}`}
            type="button"
            data-download-button
            disabled={disabled || isExporting}
            onClick={run}
          >
            {text}
          </button>
        )
      })}
      {exportMode === 'DUPLEX' && hasCalibration(activeProfile) && (
        <p className="basis-full text-right text-xs text-base-content/70">
          {translate('print.calibrated.note', {
            printer: activeProfile.name,
          })}
        </p>
      )}
      {next}
      {exportError && (
        <p role="alert" className="basis-full text-sm text-error">
          {exportError}
        </p>
      )}
    </div>
  )
}
