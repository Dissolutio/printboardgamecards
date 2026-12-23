import { en } from '../i18n/en.ts'
import { createTranslator } from '../i18n/messages.ts'

const translate = createTranslator(en, 'en')

/** A sheet of paper with the arrow at the top. */
function Sheet({ x, y, fill = '#f6f4ee' }: { x: number; y: number; fill?: string }) {
  return (
    <g transform={`translate(${x} ${y})`}>
      <rect width="34" height="46" rx="2" fill={fill} />
      <path d="M17 6l5 8h-10z" fill="#10141c" />
    </g>
  )
}

function Printer() {
  return (
    <>
      <rect x="12" y="34" width="56" height="24" rx="4" fill="#2c3547" />
      <path d="M22 43h36" stroke="#a3adc2" strokeWidth="3" />
    </>
  )
}

export function ManualDuplexGuide() {
  const steps = [
    {
      key: 'wizard.print.manual.step1',
      drawing: (
        <>
          <Sheet x={23} y={2} />
          <Printer />
        </>
      ),
    },
    {
      key: 'wizard.print.manual.step2',
      drawing: (
        <>
          <Sheet x={2} y={8} fill="#a3adc2" />
          <Sheet x={44} y={8} />
          <path
            d="M24 8q16-12 32 0m0 0l-8-1m8 1l-2-8"
            fill="none"
            stroke="#8f7bff"
            strokeWidth="3"
          />
        </>
      ),
    },
    {
      key: 'wizard.print.manual.step3',
      drawing: (
        <>
          <Sheet x={23} y={2} />
          <Printer />
        </>
      ),
    },
  ]

  return (
    <div className="shrink-0">
      <ol className="grid grid-cols-3 gap-2">
        {steps.map(({ key, drawing }) => (
          <li key={key} className="text-center text-xs leading-tight">
            <svg className="mx-auto h-14 w-20" viewBox="0 0 80 60" aria-hidden="true">
              {drawing}
            </svg>
            {translate(key)}
          </li>
        ))}
      </ol>
      <p className="mt-2 text-center text-xs text-[#a3adc2]">
        {translate('wizard.print.manual.tip')}
      </p>
    </div>
  )
}

export function HoldDrawing() {
  return (
    <svg
      className="absolute inset-0 h-full w-full"
      viewBox="0 0 200 220"
      role="img"
      aria-label={translate('wizard.hold.picture')}
    >
      <rect x="8" y="6" width="184" height="208" rx="6" fill="#24405f" stroke="#a3adc2" strokeWidth="5" />
      <path d="M100 6v208M8 110h184" stroke="#a3adc2" strokeWidth="3" />
      <rect x="45" y="30" width="110" height="156" rx="3" fill="#f6f4ee" />
      <text x="54" y="46" fontSize="10" fill="#10141c">
        {translate('wizard.hold.front')}
      </text>
      <path d="M100 38l9 15h-18z" fill="#10141c" />
      {[
        [66, 72],
        [134, 72],
        [66, 160],
        [134, 160],
      ].map(([x, y]) => (
        <g key={`${x}-${y}`}>
          <rect x={x - 3} y={y - 4} width="11" height="11" fill="none" stroke="#8b8798" strokeWidth="2" />
          <path d={`M${x - 11} ${y}h22M${x} ${y - 11}v22`} stroke="#10141c" strokeWidth="1.5" />
        </g>
      ))}
    </svg>
  )
}
