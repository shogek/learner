import { readFileSync, writeFileSync } from 'node:fs'
import { basename, dirname, join, resolve } from 'node:path'

const sourceShapeFile = process.argv[2]
if (!sourceShapeFile) {
   throw new Error('Pass the path to ne_10m_admin_0_countries.shp as the first argument.')
}

const sourceDirectory = dirname(resolve(sourceShapeFile))
const sourceBaseName = basename(sourceShapeFile, '.shp')
const dbf = readFileSync(join(sourceDirectory, `${sourceBaseName}.dbf`))
const shp = readFileSync(sourceShapeFile)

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
   ['LV', 'Latvia'],
   ['LI', 'Liechtenstein'],
   ['LT', 'Lithuania'],
   ['LU', 'Luxembourg'],
   ['MT', 'Malta'],
   ['MD', 'Moldova'],
   ['MC', 'Monaco'],
   ['ME', 'Montenegro'],
   ['NL', 'Netherlands'],
   ['MK', 'North Macedonia'],
   ['NO', 'Norway'],
   ['PL', 'Poland'],
   ['PT', 'Portugal'],
   ['RO', 'Romania'],
   ['RU', 'Russia'],
   ['SM', 'San Marino'],
   ['RS', 'Republic of Serbia'],
   ['SK', 'Slovakia'],
   ['SI', 'Slovenia'],
   ['ES', 'Spain'],
   ['SE', 'Sweden'],
   ['CH', 'Switzerland'],
   ['UA', 'Ukraine'],
   ['GB', 'United Kingdom'],
   ['VA', 'Vatican'],
   ['AM', 'Armenia'],
   ['AZ', 'Azerbaijan'],
   ['GE', 'Georgia'],
   ['KZ', 'Kazakhstan'],
   ['TR', 'Turkey'],
])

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

function formatNumber(number) {
   return Number(number.toFixed(2)).toString()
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

function projectAndClipFeature(feature, code) {
   const clippedRings = feature.flatMap((ring) => {
      const unclosed = ring.slice(0, -1)
      const averageLongitude = unclosed.reduce((sum, point) => sum + point[0], 0) / unclosed.length
      if (code === 'PT' && averageLongitude < -12) return []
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

   return {
      labelX: formatNumber((minX + maxX) / 2),
      labelY: formatNumber((minY + maxY) / 2),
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

const geometryByCode = new Map()
for (const [index, record] of dbfRecords.entries()) {
   const code = record.ISO_A2 === '-99' ? record.ISO_A2_EH : record.ISO_A2
   const expectedAdmin = sourceAdminByCode.get(code)
   if (!expectedAdmin || record.ADMIN !== expectedAdmin) continue
   geometryByCode.set(code, projectAndClipFeature(shapeRecords[index], code))
}

const missingCodes = [...sourceAdminByCode.keys()].filter((code) => !geometryByCode.get(code))
if (missingCodes.length > 0) {
   throw new Error(`Missing country geometries for: ${missingCodes.join(', ')}`)
}

const geometryEntries = [...sourceAdminByCode.keys()]
   .map((code) => {
      const geometry = geometryByCode.get(code)
      return `   { code: '${code}', labelX: ${geometry.labelX}, labelY: ${geometry.labelY}, focusWidth: ${geometry.focusWidth}, path: '${geometry.path}' },`
   })
   .join('\n')

const output = `export type CountryMapGeometry = {
   readonly code: string
   readonly path: string
   readonly labelX: number
   readonly labelY: number
   readonly focusWidth: number
}

// Natural Earth 1:10m Admin-0 Countries 5.1.1, clipped to the active Eurasian map bounds.
export const COUNTRY_MAP_VIEWBOX = { x: 0, y: 0, width: ${viewBoxWidth}, height: ${viewBoxHeight} } as const
export const COUNTRY_MAP_GEOMETRIES: readonly CountryMapGeometry[] = [
${geometryEntries}
]
`

const outputFile = resolve('src/app/features/atlas/data/country-boundaries.ts')
writeFileSync(outputFile, output)
console.log(`Wrote ${geometryByCode.size} country geometries to ${outputFile}.`)
