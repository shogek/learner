// Builds src/app/features/data/country-boundaries.ts from Natural Earth. See docs/map-data.md.
import { readFileSync, writeFileSync } from 'node:fs'
import { basename, dirname, join, resolve } from 'node:path'
import opentype from 'opentype.js'
import { COUNTRY_NAMES } from '../src/app/features/data/country-names.ts'
import {
   contextLabelSize,
   countryLabelSize,
   LABEL_LAYOUT,
} from '../src/app/features/atlas-map/label-layout.ts'

const sourceShapeFile = process.argv[2]
if (!sourceShapeFile) {
   throw new Error('Pass the path to ne_10m_admin_0_countries.shp as the first argument.')
}

const sourceDirectory = dirname(resolve(sourceShapeFile))
const sourceBaseName = basename(sourceShapeFile, '.shp')
const dbf = readFileSync(join(sourceDirectory, `${sourceBaseName}.dbf`))
const shp = readFileSync(sourceShapeFile)
const ukrainianViewDbf = readFileSync(join(sourceDirectory, `${sourceBaseName}_ukr.dbf`))
const ukrainianViewShp = readFileSync(join(sourceDirectory, `${sourceBaseName}_ukr.shp`))

const sourceAdminByCode = new Map([
   ['AL', 'Albania'],
   ['AD', 'Andorra'],
   ['AT', 'Austria'],
   ['BY', 'Belarus'],
   ['BE', 'Belgium'],
   ['BA', 'Bosnia and Herzegovina'],
   ['BG', 'Bulgaria'],
   ['HR', 'Croatia'],
   ['CZ', 'Czechia'],
   ['DK', 'Denmark'],
   ['EE', 'Estonia'],
   ['FI', 'Finland'],
   ['FR', 'France'],
   ['DE', 'Germany'],
   ['GR', 'Greece'],
   ['HU', 'Hungary'],
   ['IS', 'Iceland'],
   ['IE', 'Ireland'],
   ['IT', 'Italy'],
   ['XK', 'Kosovo'],
   ['LV', 'Latvia'],
   ['LT', 'Lithuania'],
   ['LU', 'Luxembourg'],
   ['MD', 'Moldova'],
   ['ME', 'Montenegro'],
   ['NL', 'Netherlands'],
   ['MK', 'North Macedonia'],
   ['NO', 'Norway'],
   ['PL', 'Poland'],
   ['PT', 'Portugal'],
   ['RO', 'Romania'],
   ['RU', 'Russia'],
   ['RS', 'Republic of Serbia'],
   ['SK', 'Slovakia'],
   ['SI', 'Slovenia'],
   ['ES', 'Spain'],
   ['SE', 'Sweden'],
   ['CH', 'Switzerland'],
   ['UA', 'Ukraine'],
   ['GB', 'United Kingdom'],
   ['AM', 'Armenia'],
   ['AZ', 'Azerbaijan'],
   ['GE', 'Georgia'],
   ['KZ', 'Kazakhstan'],
   ['TR', 'Turkey'],
])

/** Parts of a game country that Natural Earth stores as their own map units. */
const extraAdminsByCode = new Map([
   ['FI', ['Aland']],
   ['KZ', ['Baykonur Cosmodrome']],
])

/** Remote islands left off the map: a country's rings whose average longitude lies west of the cut-off. */
const droppedIslandsByCode = new Map([
   ['PT', { islands: 'Azores', westOfLongitude: -12 }],
   ['NO', { islands: 'Jan Mayen', westOfLongitude: 0 }],
])

/** Map units drawn as plain land with their name, outside the game, so the map has no gap where they are. */
const contextNameByAdmin = new Map([
   ['Liechtenstein', 'Liechtenstein'],
   ['Malta', 'Malta'],
   ['Monaco', 'Monaco'],
   ['San Marino', 'San Marino'],
   ['Vatican', 'Vatican City'],
])

/** Countries taken from Natural Earth's Ukrainian point-of-view edition, which draws Crimea as part of Ukraine. */
const ukrainianViewCodes = new Set(['RU', 'UA'])

const bounds = { west: -29, east: 90, south: 34, north: 72 }
const padding = 24
const unitsPerDegree = 10
const xScale = unitsPerDegree * Math.cos(((bounds.south + bounds.north) / 2) * (Math.PI / 180))
const mapWidth = (bounds.east - bounds.west) * xScale
const mapHeight = (bounds.north - bounds.south) * unitsPerDegree
const viewBoxWidth = Math.ceil(mapWidth + padding * 2)
const viewBoxHeight = Math.ceil(mapHeight + padding * 2)
const mapAspectRatio = viewBoxWidth / viewBoxHeight

function parseDbfFields(data) {
   const fields = []
   for (let offset = 32; data[offset] !== 13; offset += 32) {
      fields.push({
         name: data
            .subarray(offset, offset + 11)
            .toString('ascii')
            .split('\0')[0]
            .trim(),
         length: data[offset + 16],
      })
   }
   return fields
}

function parseDbfRecords(data) {
   const fields = parseDbfFields(data)
   const headerLength = data.readUInt16LE(8)
   const recordLength = data.readUInt16LE(10)
   const recordCount = data.readUInt32LE(4)
   const records = []

   for (let i = 0, offset = headerLength; i < recordCount; i++, offset += recordLength) {
      let fieldOffset = offset + 1
      const record = {}
      for (const field of fields) {
         record[field.name] = data
            .subarray(fieldOffset, fieldOffset + field.length)
            .toString('utf8')
            .split('\0')[0]
            .trim()
         fieldOffset += field.length
      }
      records.push(record)
   }
   return records
}

function parseShapeRecords(data) {
   const records = []
   for (let offset = 100; offset < data.length;) {
      const contentLength = data.readInt32BE(offset + 4) * 2
      const bodyOffset = offset + 8
      const shapeType = data.readInt32LE(bodyOffset)
      if (shapeType !== 5) {
         throw new Error(`Expected polygon shapefile records, found shape type ${shapeType}.`)
      }

      const partCount = data.readInt32LE(bodyOffset + 36)
      const pointCount = data.readInt32LE(bodyOffset + 40)
      const partsOffset = bodyOffset + 44
      const pointsOffset = partsOffset + partCount * 4
      const partStarts = Array.from({ length: partCount }, (_, index) =>
         data.readInt32LE(partsOffset + index * 4),
      )
      const points = Array.from({ length: pointCount }, (_, index) => {
         const pointOffset = pointsOffset + index * 16
         return [data.readDoubleLE(pointOffset), data.readDoubleLE(pointOffset + 8)]
      })

      records.push(
         partStarts.map((start, index) => points.slice(start, partStarts[index + 1] ?? pointCount)),
      )
      offset += 8 + contentLength
   }
   return records
}

function clipAt(points, isInside, intersection) {
   const output = []
   for (let index = 0; index < points.length; index++) {
      const current = points[index]
      const previous = points[(index + points.length - 1) % points.length]
      const currentInside = isInside(current)
      const previousInside = isInside(previous)
      if (currentInside) {
         if (!previousInside) output.push(intersection(previous, current))
         output.push(current)
      } else if (previousInside) {
         output.push(intersection(previous, current))
      }
   }
   return output
}

function clipRing(ring) {
   let points = ring.slice(0, -1)
   const verticalIntersection = (x) => (start, end) => {
      const t = (x - start[0]) / (end[0] - start[0])
      return [x, start[1] + t * (end[1] - start[1])]
   }
   const horizontalIntersection = (y) => (start, end) => {
      const t = (y - start[1]) / (end[1] - start[1])
      return [start[0] + t * (end[0] - start[0]), y]
   }

   points = clipAt(points, ([x]) => x >= bounds.west, verticalIntersection(bounds.west))
   points = clipAt(points, ([x]) => x <= bounds.east, verticalIntersection(bounds.east))
   points = clipAt(points, ([, y]) => y >= bounds.south, horizontalIntersection(bounds.south))
   points = clipAt(points, ([, y]) => y <= bounds.north, horizontalIntersection(bounds.north))
   return points.length >= 3 ? [...points, points[0]] : []
}

function project([longitude, latitude]) {
   return [
      padding + (longitude - bounds.west) * xScale,
      padding + (bounds.north - latitude) * unitsPerDegree,
   ]
}

function squaredDistanceToSegment(point, start, end) {
   const dx = end[0] - start[0]
   const dy = end[1] - start[1]
   if (dx === 0 && dy === 0) {
      return (point[0] - start[0]) ** 2 + (point[1] - start[1]) ** 2
   }
   const ratio = Math.max(
      0,
      Math.min(1, ((point[0] - start[0]) * dx + (point[1] - start[1]) * dy) / (dx * dx + dy * dy)),
   )
   const x = start[0] + ratio * dx
   const y = start[1] + ratio * dy
   return (point[0] - x) ** 2 + (point[1] - y) ** 2
}

function simplifyOpenLine(points, tolerance) {
   const keep = new Uint8Array(points.length)
   keep[0] = 1
   keep[points.length - 1] = 1
   const stack = [[0, points.length - 1]]
   const toleranceSquared = tolerance * tolerance

   while (stack.length > 0) {
      const [startIndex, endIndex] = stack.pop()
      let greatestDistance = toleranceSquared
      let greatestIndex = -1
      for (let index = startIndex + 1; index < endIndex; index++) {
         const distance = squaredDistanceToSegment(
            points[index],
            points[startIndex],
            points[endIndex],
         )
         if (distance > greatestDistance) {
            greatestDistance = distance
            greatestIndex = index
         }
      }
      if (greatestIndex > 0) {
         keep[greatestIndex] = 1
         stack.push([startIndex, greatestIndex], [greatestIndex, endIndex])
      }
   }

   return points.filter((_, index) => keep[index] === 1)
}

function simplifyClosedRing(points, tolerance) {
   const openRing = points.slice(0, -1)
   let pivotIndex = 1
   let farthestDistance = 0
   for (let index = 1; index < openRing.length; index++) {
      const dx = openRing[index][0] - openRing[0][0]
      const dy = openRing[index][1] - openRing[0][1]
      const distance = dx * dx + dy * dy
      if (distance > farthestDistance) {
         farthestDistance = distance
         pivotIndex = index
      }
   }

   const firstHalf = simplifyOpenLine(openRing.slice(0, pivotIndex + 1), tolerance)
   const secondHalf = simplifyOpenLine([...openRing.slice(pivotIndex), openRing[0]], tolerance)
   const result = [...firstHalf.slice(0, -1), ...secondHalf.slice(0, -1)]
   return result.length >= 3 ? result : openRing
}

function ringArea(points) {
   let area = 0
   for (let index = 0; index < points.length; index++) {
      const current = points[index]
      const next = points[(index + 1) % points.length]
      area += current[0] * next[1] - next[0] * current[1]
   }
   return Math.abs(area / 2)
}

// The font file the app serves for labels (see LABEL_LAYOUT.fontFamily).
const labelFontFile = readFileSync(
   resolve('node_modules/@fontsource/arimo/files/arimo-latin-700-normal.woff'),
)
const labelFont = opentype.parse(
   labelFontFile.buffer.slice(
      labelFontFile.byteOffset,
      labelFontFile.byteOffset + labelFontFile.byteLength,
   ),
)

/**
 * A label text's width in CSS pixels: the sum of its glyph advances. The map turns kerning and ligatures off for
 * labels, so the browser lays out the same sum.
 * e.g. 'Hungary' => 60.84
 */
function textWidth(text) {
   const advance = [...text].reduce((sum, character) => {
      const glyph = labelFont.charToGlyph(character)
      if (glyph.index === 0) {
         throw new Error(`The label font has no glyph for "${character}" in "${text}".`)
      }
      return sum + glyph.advanceWidth
   }, 0)
   return (advance * LABEL_LAYOUT.fontSize) / labelFont.unitsPerEm
}

/** Rounds down to `digits` significant digits. e.g. (0.016549, 3) => 0.0165 */
function floorSignificant(value, digits) {
   if (value <= 0) {
      return 0
   }
   const factor = 10 ** (digits - 1 - Math.floor(Math.log10(value)))
   return Math.floor(value * factor) / factor
}

/**
 * Where a label of this shape (width ÷ height) has the most room, and half the height of the largest one that
 * fits there. Dividing x by the shape turns the label into a square, which fits around a point exactly when its
 * half-size is at most the point's L∞ distance to the outline. The search is polylabel's, with that distance in
 * place of the Euclidean one. Rings are even-odd, like the drawn path; the first ring bounds the search.
 * e.g. an L of a 20 × 2 bar and a 4 × 12 bar, shape 5 => a spot on the long bar with halfHeight 1
 */
function labelFit(rings, aspectRatio) {
   const squashed = rings.map((ring) => ring.map(([x, y]) => [x / aspectRatio, y]))
   const xs = squashed[0].map(([x]) => x)
   const ys = squashed[0].map(([, y]) => y)
   const minX = Math.min(...xs)
   const minY = Math.min(...ys)
   const halfSize = Math.max(Math.max(...xs) - minX, Math.max(...ys) - minY) / 2
   // No point of a square cell is further than its half-size from the centre in L∞.
   const cell = (x, y, half) => {
      const distance = signedSquareDistance([x, y], squashed)
      return { x, y, half, distance, potential: distance + half }
   }

   const queue = [cell(minX + halfSize, minY + halfSize, halfSize)]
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
      if (current.potential - best.distance <= 0.01) {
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
function signedSquareDistance(point, rings) {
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
         distance = Math.min(distance, squareDistanceToSegment(point, start, end))
      }
   }
   return inside ? distance : -distance
}

/** max(|Δx|, |Δy|) along the segment is convex and piecewise linear, so its minimum is at an end or a kink. */
function squareDistanceToSegment(point, start, end) {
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

// Self-check: the circle's spot is the L's corner, but a label 5× as wide as tall fits best on the long bar.
const checkFit = labelFit(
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
if (Math.abs(checkFit.halfHeight - 1) > 0.02 || Math.abs(checkFit.y - 1) > 0.02) {
   throw new Error(`labelFit self-check failed: ${JSON.stringify(checkFit)}`)
}

function formatNumber(number, decimals = 2) {
   return Number(number.toFixed(decimals)).toString()
}

function toPath(rings) {
   return rings
      .map((ring) => {
         const [first, ...remaining] = ring
         return `M${formatNumber(first[0])} ${formatNumber(first[1])}${remaining
            .map((point) => `L${formatNumber(point[0])} ${formatNumber(point[1])}`)
            .join('')}Z`
      })
      .join('')
}

/**
 * Adds the rings of separately stored parts to a country. A part the country encloses is also a hole
 * in it: both rings are dropped, so the area is filled without a seam.
 * e.g. Kazakhstan with a hole for Baykonur Cosmodrome => Kazakhstan without the hole
 */
function withParts(feature, parts) {
   const ringKey = (ring) =>
      ring
         .map((point) => point.join(','))
         .sort()
         .join(';')
   const partRings = parts.flat()
   const partKeys = new Set(partRings.map(ringKey))
   const holeKeys = new Set(feature.map(ringKey).filter((key) => partKeys.has(key)))
   return [...feature, ...partRings].filter((ring) => !holeKeys.has(ringKey(ring)))
}

function projectAndClipFeature(feature, code, labelSize) {
   const clippedRings = feature.flatMap((ring) => {
      const unclosed = ring.slice(0, -1)
      const averageLongitude = unclosed.reduce((sum, point) => sum + point[0], 0) / unclosed.length
      const droppedIslands = droppedIslandsByCode.get(code)
      if (droppedIslands && averageLongitude < droppedIslands.westOfLongitude) {
         return []
      }
      const clipped = clipRing(ring)
      if (clipped.length < 4) return []
      return [simplifyClosedRing(clipped.map(project), 0.18)]
   })

   if (clippedRings.length === 0) return null
   const labelRing = clippedRings.reduce((largest, ring) =>
      ringArea(ring) > ringArea(largest) ? ring : largest,
   )
   const xs = labelRing.map(([x]) => x)
   const ys = labelRing.map(([, y]) => y)
   const minX = Math.min(...xs)
   const maxX = Math.max(...xs)
   const minY = Math.min(...ys)
   const maxY = Math.max(...ys)
   const width = maxX - minX
   const height = maxY - minY
   const focusWidth = Math.min(mapWidth, Math.max(44, width * 2.1, height * mapAspectRatio * 2.1))
   const otherRings = clippedRings.filter((ring) => ring !== labelRing)
   // Fitted to the outline as drawn (rounded like the path) and a quarter pixel wider than the glyph sum, because
   // browsers lay text out on a fractional-pixel grid (up to 0.02 px wider in Chromium).
   const drawnRings = [labelRing, ...otherRings].map((ring) =>
      ring.map((point) => point.map((coordinate) => Number(formatNumber(coordinate)))),
   )
   const drawnXs = drawnRings.flat().map(([x]) => x)
   const drawnYs = drawnRings.flat().map(([, y]) => y)
   const boundsX = Math.min(...drawnXs)
   const boundsY = Math.min(...drawnYs)
   const fit = labelFit(drawnRings, (labelSize.width + 0.25) / labelSize.height)
   // Rounded down, leaving room for x and y rounding to three decimals, so the label never crosses a border.
   const fitScale = floorSignificant(
      (2 * Math.max(0, fit.halfHeight - 0.0005)) / labelSize.height,
      4,
   )

   return {
      bounds: `{ x: ${formatNumber(boundsX)}, y: ${formatNumber(boundsY)}, width: ${formatNumber(Math.max(...drawnXs) - boundsX)}, height: ${formatNumber(Math.max(...drawnYs) - boundsY)} }`,
      label: `{ x: ${formatNumber(fit.x, 3)}, y: ${formatNumber(fit.y, 3)}, width: ${formatNumber(labelSize.width)}, fitScale: ${fitScale} }`,
      focusWidth: formatNumber(focusWidth),
      path: toPath(clippedRings),
   }
}

const dbfRecords = parseDbfRecords(dbf)
const shapeRecords = parseShapeRecords(shp)
if (dbfRecords.length !== shapeRecords.length) {
   throw new Error(
      `DBF record count ${dbfRecords.length} did not match SHP count ${shapeRecords.length}.`,
   )
}

const featureByAdmin = new Map(
   dbfRecords.map((record, index) => [record.ADMIN, shapeRecords[index]]),
)
const ukrainianViewShapeRecords = parseShapeRecords(ukrainianViewShp)
const ukrainianViewFeatureByAdmin = new Map(
   parseDbfRecords(ukrainianViewDbf).map((record, index) => [
      record.ADMIN,
      ukrainianViewShapeRecords[index],
   ]),
)

const geometryByCode = new Map()
for (const [index, record] of dbfRecords.entries()) {
   const code = record.ISO_A2 === '-99' ? record.ISO_A2_EH : record.ISO_A2
   const expectedAdmin = sourceAdminByCode.get(code)
   if (!expectedAdmin || record.ADMIN !== expectedAdmin) continue
   const parts = (extraAdminsByCode.get(code) ?? []).map((admin) => {
      const part = featureByAdmin.get(admin)
      if (!part) {
         throw new Error(`Missing ${admin}, a part of ${code}.`)
      }
      return part
   })
   const feature = ukrainianViewCodes.has(code)
      ? ukrainianViewFeatureByAdmin.get(record.ADMIN)
      : shapeRecords[index]
   if (!feature) {
      throw new Error(`Missing ${record.ADMIN} in the Ukrainian point-of-view edition.`)
   }
   const name = COUNTRY_NAMES[code]
   if (!name) {
      throw new Error(`No name for ${code} in country-names.ts.`)
   }
   const labelSize = countryLabelSize(textWidth(name))
   geometryByCode.set(code, projectAndClipFeature(withParts(feature, parts), code, labelSize))
}

const missingCodes = [...sourceAdminByCode.keys()].filter((code) => !geometryByCode.get(code))
if (missingCodes.length > 0) {
   throw new Error(`Missing country geometries for: ${missingCodes.join(', ')}`)
}

const contextEntries = [...contextNameByAdmin]
   .map(([admin, name]) => {
      const feature = featureByAdmin.get(admin)
      if (!feature) {
         throw new Error(`Missing context region ${admin}.`)
      }
      const geometry = projectAndClipFeature(feature, null, contextLabelSize(textWidth(name)))
      return `   { name: '${name}', label: ${geometry.label}, focusWidth: ${geometry.focusWidth}, path: '${geometry.path}' },`
   })
   .join('\n')

const geometryEntries = [...sourceAdminByCode.keys()]
   .map((code) => {
      const geometry = geometryByCode.get(code)
      return `   { code: '${code}', bounds: ${geometry.bounds}, label: ${geometry.label}, focusWidth: ${geometry.focusWidth}, path: '${geometry.path}' },`
   })
   .join('\n')

const output = `import { type CountryCode } from './country-options'

/** Where a region's label has the most room, in map units, for the names and layout in LABEL_INPUTS. */
export interface MapLabel {
   readonly x: number
   readonly y: number
   /** The label's width before scaling, in CSS pixels. */
   readonly width: number
   /** The largest scale that keeps the label inside the borders. */
   readonly fitScale: number
}

export interface MapRegionGeometry {
   readonly path: string
   readonly label: MapLabel
   readonly focusWidth: number
}

export interface CountryMapGeometry extends MapRegionGeometry {
   readonly code: CountryCode
   /** The box around all of the country's land, which selecting the country centres and fits on screen. */
   readonly bounds: { readonly x: number; readonly y: number; readonly width: number; readonly height: number }
}

/** Land drawn for context only: not part of the game. */
export interface ContextRegionGeometry extends MapRegionGeometry {
   readonly name: string
}

/** The country names and label layout the labels were fitted for; a test checks they are still current. */
export const LABEL_INPUTS = ${JSON.stringify({ names: COUNTRY_NAMES, layout: LABEL_LAYOUT })} as const

// Natural Earth 1:10m Admin-0 Countries 5.1.1, clipped to the active Eurasian map bounds.
export const COUNTRY_MAP_VIEWBOX = { x: 0, y: 0, width: ${viewBoxWidth}, height: ${viewBoxHeight} } as const
export const COUNTRY_MAP_GEOMETRIES: readonly CountryMapGeometry[] = [
${geometryEntries}
]
export const CONTEXT_REGION_GEOMETRIES: readonly ContextRegionGeometry[] = [
${contextEntries}
]
`

const outputFile = resolve('src/app/features/data/country-boundaries.ts')
writeFileSync(outputFile, output)
console.log(`Wrote ${geometryByCode.size} country geometries to ${outputFile}.`)
