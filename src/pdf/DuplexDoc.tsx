import { Document, Page, Path, Svg, View } from '@react-pdf/renderer'
import type { Size } from '../lib/geometry.ts'
import {
  layoutDuplexPages,
  type Calibration,
  type Grid,
} from '../lib/layout.ts'
import { layoutDensePages } from '../lib/denseLayout.ts'
import {
  CRICUT_MARK_COLOR,
  cricutMarkPath,
  cricutTemplate,
  layoutCricutPages,
} from '../lib/cricut.ts'
import type { Card } from '../types.ts'
import PrintPage from './PrintPage.tsx'

type DuplexDocProps = {
  cards: Card[]
  paper: Size
  grid: Grid
  cardSize: Size
  calibration: Calibration
  /** Cards edge to edge. `grid` is not used then. */
  dense?: boolean
  /** Cut with a Cricut. Needs a template for this card size and paper. */
  cricut?: boolean
}

export default function DuplexDoc({
  cards,
  paper,
  grid,
  cardSize,
  calibration,
  dense = false,
  cricut = false,
}: DuplexDocProps) {
  const template = cricut ? cricutTemplate(paper, cardSize) : undefined
  const pagePairs = cricut
    ? layoutCricutPages(cards, paper, cardSize, calibration)
    : dense
      ? layoutDensePages(cards, paper, cardSize, calibration)
      : layoutDuplexPages(cards, grid, calibration)

  return (
    <Document>
      {pagePairs.flatMap((pair, pairIndex) => [
        <Page
          key={`front-${pairIndex}`}
          size={[paper.width, paper.height]}
        >
          <View
            style={{
              position: 'relative',
              width: paper.width,
              height: paper.height,
            }}
          >
            <PrintPage
              placements={pair.front}
              cards={cards}
              cardSize={cardSize}
              side="front"
              drawCropMarks={!template}
            />
            {/* Design Space reads these marks. They go over the pictures. */}
            {template && (
              <Svg
                width={paper.width}
                height={paper.height}
                viewBox={`0 0 ${paper.width} ${paper.height}`}
                style={{ position: 'absolute', left: 0, top: 0 }}
              >
                <Path d={cricutMarkPath(template.markBox)} fill={CRICUT_MARK_COLOR} />
              </Svg>
            )}
          </View>
        </Page>,
        <Page
          key={`back-${pairIndex}`}
          size={[paper.width, paper.height]}
        >
          <View
            style={{
              position: 'relative',
              width: paper.width,
              height: paper.height,
            }}
          >
            <PrintPage
              placements={pair.back}
              cards={cards}
              cardSize={cardSize}
              side="back"
              drawCropMarks={false}
            />
          </View>
        </Page>,
      ])}
    </Document>
  )
}
