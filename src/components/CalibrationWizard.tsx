import {
  useEffect,
  useRef,
  useState,
  type KeyboardEvent,
  type ReactNode,
} from 'react'
import { en } from '../i18n/en.ts'
import { createTranslator } from '../i18n/messages.ts'
import { formatNumber } from '../i18n/numbers.ts'
import type { CalibrationMm } from '../lib/calibration.ts'
import { calibrationAdvice } from '../lib/calibrationAdvice.ts'
import {
  averageReadingMm,
  CORNERS,
  EMPTY_READINGS,
  loadPrintedSheet,
  readingFor,
  setReading,
  storePrintedSheet,
  totalCorrection,
  type Corner,
  type Reading,
} from '../lib/calibrationWizard.ts'
import type { Size } from '../lib/geometry.ts'
import {
  isCalibrated,
  MAX_PROFILES,
  sanitizeProfileName,
  type PrinterProfile,
  type PrinterProfiles,
} from '../lib/printerProfiles.ts'
import CalibrationCornerPicture from './CalibrationCornerPicture.tsx'
import { HoldDrawing, ManualDuplexGuide } from './CalibrationDrawings.tsx'
import RepeatButton from './RepeatButton.tsx'

const translate = createTranslator(en, 'en')
const locale = new Intl.NumberFormat().resolvedOptions().locale
const STEPS = ['print', 'hold', 'match', 'save'] as const
type Step = (typeof STEPS)[number]

const MOVES = [
  { key: 'ArrowLeft', name: 'left', dx: -1, dy: 0, turn: -90 },
  { key: 'ArrowUp', name: 'up', dx: 0, dy: -1, turn: 0 },
  { key: 'ArrowDown', name: 'down', dx: 0, dy: 1, turn: 180 },
  { key: 'ArrowRight', name: 'right', dx: 1, dy: 0, turn: 90 },
] as const

type CalibrationWizardProps = {
  paper: Size
  cardSize: Size
  printerProfiles: PrinterProfiles
  activeProfile: PrinterProfile
  disabled: boolean
  isExporting: boolean
  exportError?: string
  storageWarning?: string
  onDownloadSheet: () => void
  onSave: (target: {
    targetId: string | null
    name: string
    offsets: CalibrationMm
  }) => void
  onClose: () => void
  moreOptions: ReactNode
}

function readingSentences({ x, y }: Reading): string[] {
  const value = (tenths: number) =>
    formatNumber(Math.abs(tenths) / 10, locale, {
      minimumFractionDigits: 1,
      maximumFractionDigits: 1,
    })
  const sentences: string[] = []
  if (x !== 0) {
    sentences.push(
      translate(`wizard.match.reading.${x > 0 ? 'right' : 'left'}`, { value: value(x) }),
    )
  }
  if (y !== 0) {
    sentences.push(
      translate(`wizard.match.reading.${y > 0 ? 'down' : 'up'}`, { value: value(y) }),
    )
  }
  return sentences.length > 0 ? sentences : [translate('wizard.match.reading.same')]
}

function CornerIcon({ corner }: { corner: Corner }) {
  const x = corner.endsWith('Left') ? 7 : 17
  const y = corner.startsWith('top') ? 7 : 25
  return (
    <svg width="24" height="32" viewBox="0 0 24 32" aria-hidden="true">
      <rect x="2" y="2" width="20" height="28" rx="1" fill="#f6f4ee" />
      <path d={`M${x - 4} ${y}h8M${x} ${y - 4}v8`} stroke="#10141c" strokeWidth="2" />
    </svg>
  )
}

export default function CalibrationWizard({
  paper,
  cardSize,
  printerProfiles,
  activeProfile,
  disabled,
  isExporting,
  exportError,
  storageWarning,
  onDownloadSheet,
  onSave,
  onClose,
  moreOptions,
}: CalibrationWizardProps) {
  const [step, setStep] = useState<Step>('print')
  const [showMore, setShowMore] = useState(false)
  const [manual, setManual] = useState(false)
  const [corner, setCorner] = useState<Corner>('topLeft')
  const [readings, setReadings] = useState(EMPTY_READINGS)
  const [sheet, setSheet] = useState(() =>
    loadPrintedSheet({ profile: activeProfile, paper, card: cardSize }),
  )
  // The printer that Save replaces. Null makes a new printer.
  const [targetId, setTargetId] = useState<string | null>(null)
  const [name, setName] = useState('')
  const [savedName, setSavedName] = useState<string>()
  const headingRef = useRef<HTMLHeadingElement>(null)
  const pictureRef = useRef<HTMLDivElement>(null)
  const moved = useRef(false)

  useEffect(() => {
    // The dialog sets the first focus. Later screens move it to their content.
    if (!moved.current) return
    ;(step === 'match' && !showMore ? pictureRef : headingRef).current?.focus()
  }, [step, showMore, savedName])

  function goTo(next: Step) {
    moved.current = true
    setStep(next)
  }

  function loadSheet() {
    setSheet(loadPrintedSheet({ profile: activeProfile, paper, card: cardSize }))
  }

  const reading = readingFor(readings, corner)

  function change(next: Reading) {
    setReadings((current) => setReading(current, corner, next))
  }

  function nudge(dx: number, dy: number) {
    setReadings((current) => {
      const value = readingFor(current, corner)
      return setReading(current, corner, { x: value.x + dx, y: value.y + dy })
    })
  }

  function handleMatchKey(event: KeyboardEvent) {
    const move = MOVES.find(({ key }) => key === event.key)
    if (!move) return
    event.preventDefault()
    nudge(move.dx, move.dy)
  }

  const average = averageReadingMm(readings)
  const accurate =
    calibrationAdvice({
      observedXmm: average.xMm,
      observedYmm: average.yMm,
      cutting: 'TWO_SIDES_MACHINE',
    })?.kind === 'SKIP'
  const canAdd = printerProfiles.profiles.length < MAX_PROFILES
  const target = printerProfiles.profiles.find(({ id }) => id === targetId)

  function confirmMatch() {
    const printed = printerProfiles.profiles.find(({ id }) => id === sheet.profileId)
    const profile = printed ?? activeProfile
    setTargetId(profile.id)
    setName(profile.name)
    setSavedName(undefined)
    goTo('save')
  }

  function save() {
    const finalName = sanitizeProfileName(name)
    storePrintedSheet(sheet)
    onSave({ targetId, name: finalName, offsets: totalCorrection(sheet, average) })
    moved.current = true
    setSavedName(finalName)
  }

  function checkAgain() {
    setReadings(EMPTY_READINGS)
    setSavedName(undefined)
    goTo('print')
  }

  function goBack() {
    if (showMore) {
      moved.current = true
      setShowMore(false)
      // The other options can change the printer or make a new page.
      loadSheet()
      return
    }
    const index = STEPS.indexOf(step)
    if (index === 0) {
      onClose()
      return
    }
    setSavedName(undefined)
    goTo(STEPS[index - 1])
  }

  const primaryClass = 'btn btn-primary min-h-12 flex-1'
  const heading = (text: string) => (
    <h3
      ref={headingRef}
      className="text-center text-lg font-semibold leading-snug outline-none"
      tabIndex={-1}
    >
      {text}
    </h3>
  )

  return (
    <div className="flex min-h-0 flex-1 flex-col" data-calibration-wizard>
      <div className="flex shrink-0 items-center justify-between gap-2 px-4">
        {showMore ? (
          <span />
        ) : (
          <div
            aria-label={translate('wizard.progress', {
              current: STEPS.indexOf(step) + 1,
              total: STEPS.length,
            })}
            className="flex gap-1.5"
            role="img"
          >
            {STEPS.map((item) => (
              <span
                key={item}
                className={`h-2 w-2 rounded-full ${
                  item === step ? 'bg-[#8f7bff]' : 'bg-[#2c3547]'
                }`}
              />
            ))}
          </div>
        )}
        {!showMore && (
          <button
            className="btn btn-link min-h-11 px-1 text-sm font-normal text-[#a3adc2]"
            type="button"
            onClick={() => {
              moved.current = true
              setShowMore(true)
            }}
          >
            {translate('wizard.more')}
          </button>
        )}
      </div>

      {showMore ? (
        <div className="min-h-0 flex-1 overflow-y-auto px-4 pt-3">
          {heading(translate('wizard.more'))}
          <div className="mt-3">{moreOptions}</div>
        </div>
      ) : (
        <div className="flex min-h-0 flex-1 flex-col gap-3 overflow-y-auto px-4 pb-2">
          {step === 'print' && (
            <>
              {heading(translate('wizard.print.title'))}
              <button
                className="btn btn-outline min-h-12 shrink-0 border-[#8f7bff]"
                type="button"
                disabled={disabled || isExporting}
                onClick={onDownloadSheet}
              >
                {translate(
                  isExporting ? 'wizard.print.preparing' : 'wizard.print.download',
                )}
              </button>
              {exportError && (
                <p className="text-sm text-[#ff7aa2]" role="alert">
                  {exportError}
                </p>
              )}
              <dl className="flex shrink-0 gap-2 text-center">
                {(
                  [
                    ['size', 'size.value'],
                    ['twoSided', manual ? 'twoSided.off' : 'twoSided.on'],
                    ...(manual ? [] : [['flip', 'flip.value']]),
                  ] as const
                ).map(([label, value]) => (
                  <div key={label} className="flex-1 rounded-[10px] bg-[#1f2633] px-1 py-1.5">
                    <dt className="text-xs text-[#a3adc2]">
                      {translate(`wizard.print.${label}`)}
                    </dt>
                    <dd className="text-sm font-semibold">
                      {translate(`wizard.print.${value}`)}
                    </dd>
                  </div>
                ))}
              </dl>
              <fieldset className="shrink-0 space-y-2">
                <legend className="sr-only">{translate('wizard.print.method')}</legend>
                {[false, true].map((value) => (
                  <label
                    key={String(value)}
                    className={`flex min-h-11 cursor-pointer items-center gap-3 rounded-[10px] border px-3 text-sm ${
                      manual === value ? 'border-[#8f7bff] bg-[#1f2633]' : 'border-[#2c3547]'
                    }`}
                  >
                    <input
                      className="radio radio-sm radio-secondary"
                      type="radio"
                      name="calibration-duplex"
                      checked={manual === value}
                      onChange={() => setManual(value)}
                    />
                    {translate(
                      value ? 'wizard.print.method.manual' : 'wizard.print.method.auto',
                    )}
                  </label>
                ))}
              </fieldset>
              {manual && <ManualDuplexGuide />}
            </>
          )}

          {step === 'hold' && (
            <>
              {heading(translate('wizard.hold.title'))}
              <div className="relative min-h-40 flex-1">
                <HoldDrawing />
              </div>
              <p className="text-center text-sm">{translate('wizard.hold.see')}</p>
            </>
          )}

          {step === 'match' && (
            <div className="flex min-h-0 flex-1 flex-col gap-2" onKeyDown={handleMatchKey}>
              {heading(translate('wizard.match.title'))}
              <div
                ref={pictureRef}
                className="relative min-h-40 flex-1 rounded-md outline-offset-0"
                tabIndex={0}
              >
                <CalibrationCornerPicture
                  paper={sheet.paper}
                  card={sheet.card}
                  corner={corner}
                  reading={reading}
                  label={translate('wizard.match.picture')}
                  onChange={change}
                />
              </div>
              <div className="flex shrink-0 items-center gap-2">
                <div className="flex gap-1" role="group" aria-label={translate('wizard.match.corners')}>
                  {CORNERS.map((item) => (
                    <button
                      key={item}
                      aria-label={translate(`wizard.match.corner.${item}`)}
                      aria-pressed={corner === item}
                      className={`flex h-12 w-11 items-center justify-center rounded-lg border-2 ${
                        corner === item ? 'border-[#8f7bff]' : 'border-transparent'
                      }`}
                      type="button"
                      onClick={() => setCorner(item)}
                    >
                      <CornerIcon corner={item} />
                    </button>
                  ))}
                </div>
                <p className="min-w-0 flex-1 text-right text-xs text-[#a3adc2]" aria-live="polite">
                  {readingSentences(reading).map((sentence) => (
                    <span key={sentence} className="block">
                      {sentence}
                    </span>
                  ))}
                </p>
              </div>
              <div className="flex shrink-0 items-center justify-center gap-2">
                {MOVES.map((move) => (
                  <RepeatButton
                    key={move.name}
                    label={translate(`wizard.match.move.${move.name}`)}
                    onStep={() => nudge(move.dx, move.dy)}
                  >
                    <svg width="20" height="20" viewBox="0 0 20 20" aria-hidden="true">
                      <path
                        d="M10 4l7 11H3z"
                        fill="currentColor"
                        transform={`rotate(${move.turn} 10 10)`}
                      />
                    </svg>
                  </RepeatButton>
                ))}
                <button
                  className="btn btn-ghost min-h-12 px-2 text-sm font-normal"
                  type="button"
                  onClick={() => setReadings(EMPTY_READINGS)}
                >
                  {translate('wizard.match.reset')}
                </button>
              </div>
            </div>
          )}

          {step === 'save' && savedName === undefined && (
            <>
              {heading(translate('wizard.save.title'))}
              <p className="text-center text-sm text-[#a3adc2]">
                {accurate ? (
                  <span className="block text-[#7ee2a8]">
                    {translate('wizard.save.accurate')}
                  </span>
                ) : (
                  translate('wizard.save.hint')
                )}
              </p>
              <label className="flex shrink-0 flex-col gap-1">
                <span className="text-sm">{translate('wizard.save.name')}</span>
                <input
                  className="input input-bordered min-h-11 w-full"
                  maxLength={40}
                  type="text"
                  value={name}
                  onChange={(event) => setName(event.currentTarget.value)}
                />
              </label>
              <div
                aria-label={translate('wizard.save.list')}
                className="flex min-h-24 flex-1 flex-col gap-2 overflow-y-auto p-0.5"
                role="group"
              >
                {[
                  ...printerProfiles.profiles,
                  ...(canAdd ? [null] : []),
                ].map((profile) => (
                  <button
                    key={profile?.id ?? 'new'}
                    aria-pressed={targetId === (profile?.id ?? null)}
                    className={`flex min-h-11 shrink-0 items-center rounded-[10px] border px-3 text-left text-sm ${
                      targetId === (profile?.id ?? null)
                        ? 'border-[#8f7bff] bg-[#1f2633]'
                        : 'border-[#2c3547]'
                    }`}
                    type="button"
                    onClick={() => {
                      setTargetId(profile?.id ?? null)
                      setName(
                        profile?.name ??
                          translate('wizard.save.newName', {
                            number: printerProfiles.profiles.length + 1,
                          }),
                      )
                    }}
                  >
                    {profile?.name ?? translate('wizard.save.new')}
                  </button>
                ))}
              </div>
              {target && isCalibrated(target) && (
                <p className="text-xs text-[#ffd978]">
                  {translate('wizard.save.replaces', { name: target.name })}
                </p>
              )}
            </>
          )}

          {step === 'save' && savedName !== undefined && (
            <div className="flex flex-1 flex-col items-center justify-center gap-4">
              <span aria-hidden="true" className="text-5xl text-[#7ee2a8]">
                ✓
              </span>
              {heading(translate('wizard.saved.title', { name: savedName }))}
              {storageWarning && (
                <p className="text-sm text-[#ffd978]" role="alert">
                  {storageWarning}
                </p>
              )}
              <button className="btn btn-link min-h-11 text-[#b9acff]" type="button" onClick={checkAgain}>
                {translate('wizard.saved.check')}
              </button>
            </div>
          )}
        </div>
      )}

      <div className="flex shrink-0 gap-2 border-t border-[#2c3547] bg-[#141922] p-3">
        <button className="btn btn-outline min-h-12" type="button" onClick={goBack}>
          {translate('wizard.back')}
        </button>
        {!showMore && step === 'print' && (
          <button
            className={primaryClass}
            type="button"
            onClick={() => {
              loadSheet()
              goTo('hold')
            }}
          >
            {translate('wizard.print.next')}
          </button>
        )}
        {!showMore && step === 'hold' && (
          <button className={primaryClass} type="button" onClick={() => goTo('match')}>
            {translate('wizard.hold.next')}
          </button>
        )}
        {!showMore && step === 'match' && (
          <button className={primaryClass} type="button" onClick={confirmMatch}>
            {translate('wizard.match.ok')}
          </button>
        )}
        {!showMore && step === 'save' && savedName === undefined && (
          <button
            className={primaryClass}
            type="button"
            disabled={name.trim() === ''}
            onClick={save}
          >
            {translate('wizard.save.button')}
          </button>
        )}
        {!showMore && step === 'save' && savedName !== undefined && (
          <button className={primaryClass} type="button" onClick={onClose}>
            {translate('wizard.saved.done')}
          </button>
        )}
      </div>
    </div>
  )
}
