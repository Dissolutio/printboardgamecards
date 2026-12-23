import { View } from '@react-pdf/renderer'
import { isValidElement, type ReactElement, type ReactNode } from 'react'
import { describe, expect, it } from 'vitest'
import { calibrationMarks } from '../lib/calibration.ts'
import type { MarkRect } from '../lib/calibrationMarkShapes.ts'
import { cornerPicture } from '../lib/calibrationPicture.ts'
import { CORNERS } from '../lib/calibrationWizard.ts'
import { calculateGrid, CARD_PRESETS, mmToPt, PAPER, type Point } from '../lib/geometry.ts'
import CalibrationDoc from './CalibrationDoc.tsx'

type Style = MarkRect & { borderWidth?: number; backgroundColor?: string }
type Element = ReactElement<{ children?: ReactNode; style?: Style }>

/** Every black rectangle below a node, in page points. */
function drawn(node: ReactNode, origin: Point = { x: 0, y: 0 }): MarkRect[] {
  if (Array.isArray(node)) return node.flatMap((child) => drawn(child, origin))
  if (!isValidElement(node)) return []
  const element = node as Element
  // react-pdf primitives are strings. Function components are rendered here.
  if (typeof element.type === 'function') {
    const render = element.type as (props: object) => ReactNode
    return drawn(render(element.props), origin)
  }
  const { style, children } = element.props
  const own: MarkRect[] = []
  let next = origin
  if ((element.type as unknown) === View && style && typeof style.left === 'number') {
    const box = {
      left: origin.x + style.left,
      top: origin.y + style.top,
      width: style.width,
      height: style.height,
    }
    next = { x: box.left, y: box.top }
    if (style.backgroundColor) own.push(box)
    const line = style.borderWidth
    if (line) {
      own.push(
        { ...box, height: line },
        { ...box, top: box.top + box.height - line, height: line },
        { ...box, width: line },
        { ...box, left: box.left + box.width - line, width: line },
      )
    }
  }
  return [...own, ...drawn(children, next)]
}

/** The visible parts inside the magnified window, as comparable text. */
function visible(rects: MarkRect[], center: Point): string[] {
  const half = mmToPt(4)
  const clip = (start: number, size: number, middle: number) => [
    Math.max(start, middle - half) - middle,
    Math.min(start + size, middle + half) - middle,
  ]
  const parts = rects.flatMap((rect) => {
    const [left, right] = clip(rect.left, rect.width, center.x)
    const [top, bottom] = clip(rect.top, rect.height, center.y)
    return right > left && bottom > top
      ? [[left, top, right, bottom].map((value) => (value + 0).toFixed(2)).join(' ')]
      : []
  })
  return [...new Set(parts.map((part) => part.replaceAll('-0.00', '0.00')))].sort()
}

describe('corner picture and calibration PDF', () => {
  for (const [paperName, paper] of Object.entries(PAPER)) {
    for (const [presetName, card] of Object.entries(CARD_PRESETS)) {
      it(`draw the same lines for ${presetName} on ${paperName}`, () => {
        const grid = calculateGrid({ paper, card })
        const calibration = { offsetX: 0, offsetY: 0 }
        const document = CalibrationDoc({ paper, cardSize: card, grid, calibration }) as Element
        const [frontPage, backPage] = document.props.children as ReactNode[]
        const front = drawn(frontPage)
        const back = drawn(backPage)
        const marks = calibrationMarks(grid, paper, calibration)

        for (const [index, corner] of CORNERS.entries()) {
          const picture = cornerPicture(paper, card, corner)
          const zero = { x: 0, y: 0 }
          expect(visible(picture.front, zero)).toEqual(visible(front, marks.front[index]))
          // The back page is mirrored when it is seen from the front.
          const mirrored = back.map((rect) => ({
            ...rect,
            left: paper.width - rect.left - rect.width,
          }))
          expect(visible(picture.back, zero)).toEqual(visible(mirrored, marks.front[index]))
        }
      })
    }
  }
})
