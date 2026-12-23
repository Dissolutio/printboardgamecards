import { useRef, type PointerEvent } from 'react'
import { cornerPicture } from '../lib/calibrationPicture.ts'
import type { Corner, Reading } from '../lib/calibrationWizard.ts'
import { mmToPt, type Size } from '../lib/geometry.ts'

type CalibrationCornerPictureProps = {
  paper: Size
  card: Size
  corner: Corner
  reading: Reading
  label: string
  onChange: (reading: Reading) => void
}

/** The page corner held to the light, magnified. Dragging moves the back. */
export default function CalibrationCornerPicture({
  paper,
  card,
  corner,
  reading,
  label,
  onChange,
}: CalibrationCornerPictureProps) {
  const drag = useRef<{ x: number; y: number; reading: Reading; half: number }>(null)
  const picture = cornerPicture(paper, card, corner)
  // 8 mm of paper across. A large shift shows more paper so it stays visible.
  const farthest = Math.max(Math.abs(reading.x), Math.abs(reading.y)) / 10
  const halfMm = Math.max(4, Math.ceil(farthest) + 1)
  const half = mmToPt(halfMm)

  function startDrag(event: PointerEvent<SVGSVGElement>) {
    event.currentTarget.setPointerCapture(event.pointerId)
    drag.current = { x: event.clientX, y: event.clientY, reading, half: halfMm }
  }

  function moveDrag(event: PointerEvent<SVGSVGElement>) {
    const start = drag.current
    if (!start) return
    const box = event.currentTarget.getBoundingClientRect()
    const tenthsPerPixel = (start.half * 20) / Math.min(box.width, box.height)
    onChange({
      x: start.reading.x + (event.clientX - start.x) * tenthsPerPixel,
      y: start.reading.y + (event.clientY - start.y) * tenthsPerPixel,
    })
  }

  function endDrag() {
    drag.current = null
  }

  return (
    <svg
      aria-label={label}
      className="absolute inset-0 h-full w-full cursor-move touch-none select-none"
      data-calibration-picture
      preserveAspectRatio="xMidYMid meet"
      role="img"
      viewBox={`${-half} ${-half} ${half * 2} ${half * 2}`}
      onPointerDown={startDrag}
      onPointerMove={moveDrag}
      onPointerUp={endDrag}
      onPointerCancel={endDrag}
    >
      <svg
        x={-half}
        y={-half}
        width={half * 2}
        height={half * 2}
        viewBox={`${-half} ${-half} ${half * 2} ${half * 2}`}
      >
        <rect x={-half} y={-half} width={half * 2} height={half * 2} fill="#f6f4ee" />
        <g
          data-calibration-back
          fill="#8b8798"
          transform={`translate(${mmToPt(reading.x / 10)} ${mmToPt(reading.y / 10)})`}
        >
          {picture.back.map((rect, index) => (
            <rect key={index} x={rect.left} y={rect.top} width={rect.width} height={rect.height} />
          ))}
        </g>
        <g fill="#000000">
          {picture.front.map((rect, index) => (
            <rect key={index} x={rect.left} y={rect.top} width={rect.width} height={rect.height} />
          ))}
          {picture.labels.map((text, index) => (
            <text
              key={`label-${index}`}
              x={text.left + text.width / 2}
              y={text.top + text.fontSize}
              fontSize={text.fontSize}
              fontFamily="Helvetica, Arial, sans-serif"
              textAnchor="middle"
            >
              {text.text}
            </text>
          ))}
        </g>
      </svg>
    </svg>
  )
}
