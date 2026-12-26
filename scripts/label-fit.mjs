/** Measures map labels and finds where each has the most room. */
import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import opentype from 'opentype.js'
import { LABEL_LAYOUT } from '../src/app/features/atlas-map/label-layout.ts'
import { boundingBox } from './geometry.mjs'

/** A font file the app serves for labels (see LABEL_LAYOUT). */
function readLabelFont(file) {
   const data = readFileSync(resolve('node_modules/@fontsource', file))
   return opentype.parse(data.buffer.slice(data.byteOffset, data.byteOffset + data.byteLength))
}

const labelFont = readLabelFont('arimo/files/arimo-latin-700-normal.woff')
const seaNameFont = readLabelFont('tinos/files/tinos-latin-400-italic.woff')

/**
 * A label text's width in CSS pixels: the sum of its glyph advances. The map turns kerning and ligatures off for
 * labels, so the browser lays out the same sum.
 * e.g. 'Hungary' => 60.84
 */
export function textWidth(text, font = labelFont, fontSize = LABEL_LAYOUT.fontSize) {
   const advance = [...text].reduce((sum, character) => {
      const glyph = font.charToGlyph(character)
      if (glyph.index === 0) {
         throw new Error(`The label font has no glyph for "${character}" in "${text}".`)
      }
      return sum + glyph.advanceWidth
   }, 0)
   return (advance * fontSize) / font.unitsPerEm
}

export function seaNameWidth(text) {
   return (
      textWidth(text, seaNameFont, LABEL_LAYOUT.seaNameFontSize) +
      text.length * LABEL_LAYOUT.seaNameLetterSpacing
   )
}

/** What the cross of a wrong guess takes up before the sea's name. */
export const seaCrossWidth =
   textWidth('×', labelFont, LABEL_LAYOUT.seaCrossFontSize) +
   LABEL_LAYOUT.seaNameLetterSpacing +
   LABEL_LAYOUT.seaCrossGap

/** The MapLabel for a label of this size inside these rings, largest ring first. */
export function fitLabel(rings, labelSize) {
   /**
    * Fitted a quarter pixel wider than the glyph sum, because browsers lay text out on a fractional-pixel grid (up
    * to 0.02 px wider in Chromium).
    */
   const spot = findRoomiestSpot(rings, (labelSize.width + 0.25) / labelSize.height)
   /** Rounded down, leaving room for x and y rounding to three decimals, so the label never crosses a border. */
   const fitScale = floorSignificant(
      (2 * Math.max(0, spot.halfHeight - 0.0005)) / labelSize.height,
      4,
   )
   return { x: spot.x, y: spot.y, width: labelSize.width, fitScale }
}

/** Rounds down to `digits` significant digits. e.g. (0.016549, 3) => 0.0165 */
function floorSignificant(value, digits) {
   if (value <= 0) {
      return 0
   }
   const factor = 10 ** (digits - 1 - Math.floor(Math.log10(value)))
   return Math.floor(value * factor) / factor
}

/** How close to the best possible half-height the search for a label's spot gets, in map units. */
const FIT_PRECISION = 0.01

/**
 * Where a label of this shape (width ÷ height) has the most room, and half the height of the largest one that
 * fits there. Dividing x by the shape turns the label into a square, which fits around a point exactly when its
 * half-size is at most the point's L∞ distance to the outline. The search is polylabel's, with that distance in
 * place of the Euclidean one. Rings are even-odd, like the drawn path; the first ring bounds the search.
 * e.g. an L of a 20 × 2 bar and a 4 × 12 bar, shape 5 => a spot on the long bar with halfHeight 1
 */
function findRoomiestSpot(rings, aspectRatio) {
   const squashed = rings.map((ring) => ring.map(([x, y]) => [x / aspectRatio, y]))
   const box = boundingBox(squashed[0])
   const halfSize = Math.max(box.width, box.height) / 2
   /** No point of a square cell is further than its half-size from the centre in L∞. */
   const cell = (x, y, half) => {
      const distance = signedLinfDistance([x, y], squashed)
      return { x, y, half, distance, potential: distance + half }
   }

   const queue = [cell(box.x + halfSize, box.y + halfSize, halfSize)]
   let best = queue[0]
   while (queue.length > 0) {
      const index = queue.reduce(
         (top, candidate, i) => (candidate.potential > queue[top].potential ? i : top),
         0,
      )
      const [current] = queue.splice(index, 1)
      if (current.distance > best.distance) {
         best = current
      }
      if (current.potential - best.distance <= FIT_PRECISION) {
         continue
      }
      const half = current.half / 2
      queue.push(
         cell(current.x - half, current.y - half, half),
         cell(current.x + half, current.y - half, half),
         cell(current.x - half, current.y + half, half),
         cell(current.x + half, current.y + half, half),
      )
   }
   return { x: best.x * aspectRatio, y: best.y, halfHeight: best.distance }
}

/** L∞ distance from the point to the nearest outline, negative outside (even-odd). */
function signedLinfDistance(point, rings) {
   let inside = false
   let distance = Infinity
   for (const ring of rings) {
      for (let index = 0, previous = ring.length - 1; index < ring.length; previous = index++) {
         const start = ring[index]
         const end = ring[previous]
         if (
            start[1] > point[1] !== end[1] > point[1] &&
            point[0] <
               ((end[0] - start[0]) * (point[1] - start[1])) / (end[1] - start[1]) + start[0]
         ) {
            inside = !inside
         }
         distance = Math.min(distance, linfDistanceToSegment(point, start, end))
      }
   }
   return inside ? distance : -distance
}

/** max(|Δx|, |Δy|) along the segment is convex and piecewise linear, so its minimum is at an end or a kink. */
function linfDistanceToSegment(point, start, end) {
   const ax = start[0] - point[0]
   const ay = start[1] - point[1]
   const dx = end[0] - start[0]
   const dy = end[1] - start[1]
   const kinks = [0, 1]
   if (dx !== 0) {
      kinks.push(-ax / dx)
   }
   if (dy !== 0) {
      kinks.push(-ay / dy)
   }
   if (dx !== dy) {
      kinks.push((ay - ax) / (dx - dy))
   }
   if (dx !== -dy) {
      kinks.push(-(ax + ay) / (dx + dy))
   }
   return Math.min(
      ...kinks.map((kink) => {
         const t = Math.min(1, Math.max(0, kink))
         return Math.max(Math.abs(ax + t * dx), Math.abs(ay + t * dy))
      }),
   )
}

/** Self-check: the circle's spot is the L's corner, but a label 5× as wide as tall fits best on the long bar. */
const checkSpot = findRoomiestSpot(
   [
      [
         [0, 0],
         [20, 0],
         [20, 2],
         [4, 2],
         [4, 12],
         [0, 12],
      ],
   ],
   5,
)
if (Math.abs(checkSpot.halfHeight - 1) > 0.02 || Math.abs(checkSpot.y - 1) > 0.02) {
   throw new Error(`findRoomiestSpot self-check failed: ${JSON.stringify(checkSpot)}`)
}
