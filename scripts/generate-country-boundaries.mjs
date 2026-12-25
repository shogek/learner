// Builds src/app/features/data/country-boundaries.ts from Natural Earth. See docs/map-data.md.
import { readFileSync, writeFileSync } from 'node:fs'
import { basename, dirname, join, resolve } from 'node:path'
import opentype from 'opentype.js'
import { COUNTRY_NAMES } from '../src/app/features/data/country-names.ts'
import { SEA_NAMES } from '../src/app/features/data/sea-names.ts'
import {
   contextLabelSize,
   countryLabelSize,
   LABEL_LAYOUT,
   seaNameSize,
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
const marineDbf = readFileSync(join(sourceDirectory, 'ne_10m_geography_marine_polys.dbf'))
const marineShp = readFileSync(join(sourceDirectory, 'ne_10m_geography_marine_polys.shp'))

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
   ['AF', 'Afghanistan'],
   ['BH', 'Bahrain'],
   ['BD', 'Bangladesh'],
   ['BT', 'Bhutan'],
   ['BN', 'Brunei'],
   ['KH', 'Cambodia'],
   ['CN', 'China'],
   ['CY', 'Cyprus'],
   ['IN', 'India'],
   ['ID', 'Indonesia'],
   ['IR', 'Iran'],
   ['IQ', 'Iraq'],
   ['IL', 'Israel'],
   ['JP', 'Japan'],
   ['JO', 'Jordan'],
   ['KW', 'Kuwait'],
   ['KG', 'Kyrgyzstan'],
   ['LA', 'Laos'],
   ['LB', 'Lebanon'],
   ['MY', 'Malaysia'],
   ['MV', 'Maldives'],
   ['MN', 'Mongolia'],
   ['MM', 'Myanmar'],
   ['NP', 'Nepal'],
   ['KP', 'North Korea'],
   ['OM', 'Oman'],
   ['PK', 'Pakistan'],
   ['PS', 'Palestine'],
   ['PH', 'Philippines'],
   ['QA', 'Qatar'],
   ['SA', 'Saudi Arabia'],
   ['SG', 'Singapore'],
   ['KR', 'South Korea'],
   ['LK', 'Sri Lanka'],
   ['SY', 'Syria'],
   ['TW', 'Taiwan'],
   ['TJ', 'Tajikistan'],
   ['TH', 'Thailand'],
   ['TL', 'East Timor'],
   ['TM', 'Turkmenistan'],
   ['AE', 'United Arab Emirates'],
   ['UZ', 'Uzbekistan'],
   ['VN', 'Vietnam'],
   ['YE', 'Yemen'],
])

/** Parts of a game country that Natural Earth stores as their own map units. */
const extraAdminsByCode = new Map([
   ['FI', ['Aland']],
   ['KZ', ['Baykonur Cosmodrome']],
   ['CN', ['Hong Kong S.A.R.', 'Macao S.A.R']],
   [
      'CY',
      [
         'Northern Cyprus',
         'Cyprus No Mans Area',
         'Dhekelia Sovereign Base Area',
         'Akrotiri Sovereign Base Area',
      ],
   ],
])

/** Remote islands left off the map: a country's rings whose average longitude lies west of the cut-off. */
const droppedIslandsByCode = new Map([
   ['PT', { islands: 'Azores and Madeira', westOfLongitude: -12 }],
   ['ES', { islands: 'Canary Islands', westOfLongitude: -12 }],
   ['NO', { islands: 'Jan Mayen', westOfLongitude: 0 }],
])

/** Map units outside the game that are labeled with their name; all other land outside it is drawn unlabeled. */
const contextNameByAdmin = new Map([
   ['Liechtenstein', 'Liechtenstein'],
   ['Malta', 'Malta'],
   ['Monaco', 'Monaco'],
   ['San Marino', 'San Marino'],
   ['Vatican', 'Vatican City'],
])

/** Countries taken from Natural Earth's Ukrainian point-of-view edition, which draws Crimea as part of Ukraine. */
const ukrainianViewCodes = new Set(['RU', 'UA'])

const bounds = { west: -29, east: 150, south: -11.5, north: 72 }
/** Unlabeled land reaches past the map's edges, so the strips a tall or wide screen shows there are not cut flat. */
const unlabeledLandBounds = { ...bounds, east: 180, south: -56 }
const padding = 24
/** Map units per degree of longitude: at 53°N, a degree of latitude is then 10 units. */
const unitsPerDegree = 10 * Math.cos(53 * (Math.PI / 180))
const mapWidth = (bounds.east - bounds.west) * unitsPerDegree
const mapHeight = (mercatorLatitude(bounds.north) - mercatorLatitude(bounds.south)) * unitsPerDegree
const viewBoxWidth = Math.ceil(mapWidth + padding * 2)
const viewBoxHeight = Math.ceil(mapHeight + padding * 2)
const mapAspectRatio = viewBoxWidth / viewBoxHeight
/** A country whose largest landmass is smaller than this, in square map units, is scattered: the Maldives. */
const scatteredLandArea = 0.5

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

function clipRing(ring, clipBounds) {
   let points = ring.slice(0, -1)
   const verticalIntersection = (x) => (start, end) => {
      const t = (x - start[0]) / (end[0] - start[0])
      return [x, start[1] + t * (end[1] - start[1])]
   }
   const horizontalIntersection = (y) => (start, end) => {
      const t = (y - start[1]) / (end[1] - start[1])
      return [start[0] + t * (end[0] - start[0]), y]
   }

   points = clipAt(points, ([x]) => x >= clipBounds.west, verticalIntersection(clipBounds.west))
   points = clipAt(points, ([x]) => x <= clipBounds.east, verticalIntersection(clipBounds.east))
   points = clipAt(
      points,
      ([, y]) => y >= clipBounds.south,
      horizontalIntersection(clipBounds.south),
   )
   points = clipAt(
      points,
      ([, y]) => y <= clipBounds.north,
      horizontalIntersection(clipBounds.north),
   )
   return points.length >= 3 ? [...points, points[0]] : []
}

/**
 * How far from the equator Mercator draws a latitude, in degrees of longitude.
 * e.g. 60 => 75.5
 */
function mercatorLatitude(latitude) {
   const radians = latitude * (Math.PI / 180)
   return Math.log(Math.tan(Math.PI / 4 + radians / 2)) * (180 / Math.PI)
}

function project([longitude, latitude]) {
   return [
      padding + (longitude - bounds.west) * unitsPerDegree,
      padding + (mercatorLatitude(bounds.north) - mercatorLatitude(latitude)) * unitsPerDegree,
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
function textWidth(text, font = labelFont, fontSize = LABEL_LAYOUT.fontSize) {
   const advance = [...text].reduce((sum, character) => {
      const glyph = font.charToGlyph(character)
      if (glyph.index === 0) {
         throw new Error(`The label font has no glyph for "${character}" in "${text}".`)
      }
      return sum + glyph.advanceWidth
   }, 0)
   return (advance * fontSize) / font.unitsPerEm
}

function seaNameWidth(text) {
   return (
      textWidth(text, seaNameFont, LABEL_LAYOUT.seaNameFontSize) +
      text.length * LABEL_LAYOUT.seaNameLetterSpacing
   )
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
 * Joins areas that share borders into one, so they are drawn without a seam. Neighbours in Natural Earth trace a
 * shared border through the same points in opposite directions, so those edges cancel out and the rest are chained
 * back into rings.
 * e.g. Kazakhstan with a hole for Baykonur Cosmodrome, and Baykonur Cosmodrome => Kazakhstan without the hole
 */
function dissolve(rings) {
   const edgesOf = (ring) => ring.slice(1).map((end, index) => [ring[index], end])
   const edgeKeys = new Set(rings.flatMap(edgesOf).map(([start, end]) => `${start};${end}`))
   const isShared = ([start, end]) => edgeKeys.has(`${end};${start}`)
   const result = rings.filter((ring) => !edgesOf(ring).some(isShared))

   const edgesByStart = new Map()
   for (const edge of rings.filter((ring) => edgesOf(ring).some(isShared)).flatMap(edgesOf)) {
      if (!isShared(edge)) {
         const key = `${edge[0]}`
         edgesByStart.set(key, [...(edgesByStart.get(key) ?? []), edge])
      }
   }
   for (const edges of edgesByStart.values()) {
      while (edges.length > 0) {
         const ring = [edges[0][0]]
         for (let edge = edges.pop(); edge; edge = edgesByStart.get(`${edge[1]}`)?.pop()) {
            ring.push(edge[1])
         }
         if (`${ring[0]}` !== `${ring.at(-1)}`) {
            throw new Error(`Dissolving left an open ring at ${ring.at(-1)}.`)
         }
         result.push(ring)
      }
   }
   return result
}

// Self-check: two unit squares side by side become one 2 × 1 rectangle.
const checkDissolve = dissolve([
   [
      [0, 0],
      [0, 1],
      [1, 1],
      [1, 0],
      [0, 0],
   ],
   [
      [1, 0],
      [1, 1],
      [2, 1],
      [2, 0],
      [1, 0],
   ],
])
if (checkDissolve.length !== 1 || ringArea(checkDissolve[0].slice(1)) !== 2) {
   throw new Error(`dissolve self-check failed: ${JSON.stringify(checkDissolve)}`)
}

function projectAndClipRing(ring, clipBounds = bounds) {
   const clipped = clipRing(ring, clipBounds)
   return clipped.length < 4 ? [] : [simplifyClosedRing(clipped.map(project), 0.18)]
}

/** The ring as drawn: its coordinates rounded like the path's. */
function roundRing(ring) {
   return ring.map((point) => point.map((coordinate) => Number(formatNumber(coordinate))))
}

/** The MapLabel for a label of this size inside these rings, largest ring first. */
function fitLabel(rings, labelSize) {
   // Fitted a quarter pixel wider than the glyph sum, because browsers lay text out on a fractional-pixel grid (up
   // to 0.02 px wider in Chromium).
   const fit = labelFit(rings, (labelSize.width + 0.25) / labelSize.height)
   // Rounded down, leaving room for x and y rounding to three decimals, so the label never crosses a border.
   const fitScale = floorSignificant(
      (2 * Math.max(0, fit.halfHeight - 0.0005)) / labelSize.height,
      4,
   )
   return { x: fit.x, y: fit.y, width: labelSize.width, fitScale }
}

function labelProperties({ x, y, width, fitScale }) {
   return `x: ${formatNumber(x, 3)}, y: ${formatNumber(y, 3)}, width: ${formatNumber(width)}, fitScale: ${fitScale}`
}

/** The source text of the MapLabel for a label of this size. */
function fittedLabel(rings, labelSize) {
   return `{ ${labelProperties(fitLabel(rings, labelSize))} }`
}

function projectAndClipFeature(feature, code, labelSize) {
   const clippedRings = feature.flatMap((ring) => {
      const unclosed = ring.slice(0, -1)
      const averageLongitude = unclosed.reduce((sum, point) => sum + point[0], 0) / unclosed.length
      const droppedIslands = droppedIslandsByCode.get(code)
      if (droppedIslands && averageLongitude < droppedIslands.westOfLongitude) {
         return []
      }
      return projectAndClipRing(ring)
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
   const otherRings = clippedRings.filter((ring) => ring !== labelRing)
   const drawnRings = [labelRing, ...otherRings].map(roundRing)
   const drawnXs = drawnRings.flat().map(([x]) => x)
   const drawnYs = drawnRings.flat().map(([, y]) => y)
   const boundsX = Math.min(...drawnXs)
   const boundsY = Math.min(...drawnYs)
   const boundsWidth = Math.max(...drawnXs) - boundsX
   const boundsHeight = Math.max(...drawnYs) - boundsY
   const isScattered = ringArea(labelRing) < scatteredLandArea
   const width = isScattered ? boundsWidth : maxX - minX
   const height = isScattered ? boundsHeight : maxY - minY
   const focusWidth = Math.min(mapWidth, Math.max(44, width * 2.1, height * mapAspectRatio * 2.1))
   return {
      bounds: `{ x: ${formatNumber(boundsX)}, y: ${formatNumber(boundsY)}, width: ${formatNumber(boundsWidth)}, height: ${formatNumber(boundsHeight)} }`,
      isScattered,
      label: fittedLabel(drawnRings, labelSize),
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
   const code = /^[A-Z]{2}$/.test(record.ISO_A2) ? record.ISO_A2 : record.ISO_A2_EH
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
   geometryByCode.set(
      code,
      projectAndClipFeature(dissolve([...feature, ...parts.flat()]), code, labelSize),
   )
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

const namedAdmins = new Set([
   ...sourceAdminByCode.values(),
   ...[...extraAdminsByCode.values()].flat(),
   ...contextNameByAdmin.keys(),
])
const unlabeledLand = dissolve(
   dbfRecords.flatMap((record, index) =>
      namedAdmins.has(record.ADMIN) ? [] : shapeRecords[index],
   ),
)
   .flatMap((ring) => projectAndClipRing(ring, unlabeledLandBounds))
   .filter((ring) => ringArea(ring) > 0.05)

const geometryEntries = [...sourceAdminByCode.keys()]
   .map((code) => {
      const geometry = geometryByCode.get(code)
      return `   { code: '${code}', bounds: ${geometry.bounds}, isScattered: ${geometry.isScattered}, label: ${geometry.label}, focusWidth: ${geometry.focusWidth}, path: '${geometry.path}' },`
   })
   .join('\n')

const marineShapeRecords = parseShapeRecords(marineShp)
const marineFeatureByName = new Map(
   parseDbfRecords(marineDbf).map((record, index) => [record.name, marineShapeRecords[index]]),
)
const seaCrossWidth =
   textWidth('×', labelFont, LABEL_LAYOUT.seaCrossFontSize) +
   LABEL_LAYOUT.seaNameLetterSpacing +
   LABEL_LAYOUT.seaCrossGap

/**
 * The source text of the SeaLabel for a name, on one line or broken in two at the space that gives it the most room.
 * `prefixWidth` is what stands before the name on its first line.
 */
function fittedSeaLabel(rings, name, prefixWidth) {
   const words = name.split(' ')
   const [best] = words
      .map((_, index) => [words.slice(0, index).join(' '), words.slice(index).join(' ')])
      .map((lines) => lines.filter((line) => line !== ''))
      .map((lines) => {
         const [firstWidth, ...otherWidths] = lines.map(seaNameWidth)
         const size = seaNameSize([prefixWidth + firstWidth, ...otherWidths])
         return { lines, fit: fitLabel(rings, size) }
      })
      .sort((a, b) => b.fit.fitScale - a.fit.fitScale)
   return `{ ${labelProperties(best.fit)}, lines: ${JSON.stringify(best.lines)} }`
}

const seaEntries = Object.entries(SEA_NAMES)
   .map(([code, name]) => {
      const feature = marineFeatureByName.get(name)
      if (!feature) {
         throw new Error(`Missing sea ${name}.`)
      }
      const rings = feature
         .flatMap((ring) => projectAndClipRing(ring))
         .map(roundRing)
         .sort((a, b) => ringArea(b) - ringArea(a))
      const marker = fittedLabel(rings, {
         width: LABEL_LAYOUT.seaMarkerSize,
         height: LABEL_LAYOUT.seaMarkerSize,
      })
      const label = fittedSeaLabel(rings, name, 0)
      const wrongLabel = fittedSeaLabel(rings, name, seaCrossWidth)
      return `   { code: '${code}', marker: ${marker}, label: ${label}, wrongLabel: ${wrongLabel} },`
   })
   .join('\n')

const output = `import { type CountryCode } from './country-options'
import { type SeaCode } from './sea-options'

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
   /** Only specks of land, too small to tap, so the whole box around them is the tap target. */
   readonly isScattered: boolean
}

/** Land drawn for context only: not part of the game. */
export interface ContextRegionGeometry extends MapRegionGeometry {
   readonly name: string
}

export interface SeaLabel extends MapLabel {
   /** The sea's name, broken where that gives it the most room. */
   readonly lines: readonly string[]
}

/** Where a sea's round marker and its name have the most room. The sea's outline itself is not drawn. */
export interface SeaMapGeometry {
   readonly code: SeaCode
   readonly marker: MapLabel
   readonly label: SeaLabel
   /** The name with a cross before it, for a wrong guess. */
   readonly wrongLabel: SeaLabel
}

/** The names and label layout the labels were fitted for; a test checks they are still current. */
export const LABEL_INPUTS = ${JSON.stringify({ names: COUNTRY_NAMES, seaNames: SEA_NAMES, layout: LABEL_LAYOUT })} as const

// Natural Earth 1:10m Admin-0 Countries 5.1.1, clipped to the active Eurasian map bounds.
export const COUNTRY_MAP_VIEWBOX = { x: 0, y: 0, width: ${viewBoxWidth}, height: ${viewBoxHeight} } as const
export const COUNTRY_MAP_GEOMETRIES: readonly CountryMapGeometry[] = [
${geometryEntries}
]
export const CONTEXT_REGION_GEOMETRIES: readonly ContextRegionGeometry[] = [
${contextEntries}
]
export const SEA_MAP_GEOMETRIES: readonly SeaMapGeometry[] = [
${seaEntries}
]
/** All other land outside the game, drawn without names or borders between its countries. */
export const UNLABELED_LAND_PATH = '${toPath(unlabeledLand)}'
`

const outputFile = resolve('src/app/features/data/country-boundaries.ts')
writeFileSync(outputFile, output)
console.log(
   `Wrote ${geometryByCode.size} country geometries and ${Object.keys(SEA_NAMES).length} seas to ${outputFile}.`,
)
