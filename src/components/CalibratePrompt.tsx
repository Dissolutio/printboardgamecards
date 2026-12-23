import { createTranslator } from '../i18n/messages.ts'
import { en } from '../i18n/en.ts'
import { Dialog } from './Dialog.tsx'

const translate = createTranslator(en, 'en')

type CalibratePromptProps = {
  open: boolean
  onClose: () => void
  onCalibrate: () => void
  onDownload: () => void
}

export default function CalibratePrompt({
  open,
  onClose,
  onCalibrate,
  onDownload,
}: CalibratePromptProps) {
  return (
    <Dialog
      open={open}
      onClose={onClose}
      title={translate('print.calibrateFirst.title')}
      closeButtonLabel={translate('print.calibrateFirst.close')}
      size="sm"
      footer={
        <div className="flex flex-wrap justify-end gap-2">
          <button className="btn btn-outline min-h-11" type="button" onClick={onDownload}>
            {translate('print.calibrateFirst.download')}
          </button>
          <button className="btn btn-primary min-h-11" type="button" onClick={onCalibrate}>
            {translate('print.calibrateFirst.calibrate')}
          </button>
        </div>
      }
    >
      <p className="m-0">{translate('print.calibrateFirst.body')}</p>
    </Dialog>
  )
}
