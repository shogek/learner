/** Builds src/app/features/data/country-boundaries.ts from Natural Earth. See docs/map-data.md. */
import { writeFileSync } from 'node:fs'
import { basename, dirname, join, resolve } from 'node:path'
import { COUNTRY_NAMES } from '../src/app/features/data/country-names.ts'
import { SEA_NAMES } from '../src/app/features/data/sea-names.ts'
import {
   contextLabelSize,
   countryLabelSize,
   LABEL_LAYOUT,
   seaNameSize,
} from '../src/app/features/atlas-map/label-layout.ts'
import { boundingBox, clipRing, dissolve, ringArea, simplifyClosedRing } from './geometry.mjs'
import { fitLabel, seaCrossWidth, seaNameWidth, textWidth } from './label-fit.mjs'
import { readFeatures } from './shapefile.mjs'

/** Each game country's name in Natural Earth. The order is the order the map draws them in. */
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

/** Remote islands left off the map: a country's rings whose average longitude lies west of this. */
const droppedIslandsWestOf = new Map([
   ['PT', -12], // Azores and Madeira
   ['ES', -12], // Canary Islands
   ['NO', 0], // Jan Mayen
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
/** Unlabeled islands smaller than this, in square map units, are left out. */
const smallestUnlabeledArea = 0.05
/** How far, in map units, a simplified outline may stray from the real one. */
const outlineTolerance = 0.18
/** The outlines are written in units of this many map units. */
const outlineScale = 0.01
/** Selecting a country zooms in to a view this many times its size, but never narrower than `minFocusWidth`. */
const focusMargin = 2.1
const minFocusWidth = 44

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

/** The ring in map units, clipped and simplified: an empty list when nothing of it is inside the bounds. */
function projectAndClipRing(ring, clipBounds = bounds) {
   const clipped = clipRing(ring, clipBounds)
   return clipped.length < 4 ? [] : [simplifyClosedRing(clipped.map(project), outlineTolerance)]
}

function withoutRemoteIslands(code, rings) {
   const cutOff = droppedIslandsWestOf.get(code) ?? -Infinity
   return rings.filter((ring) => {
      const points = ring.slice(0, -1)
      return points.reduce((sum, [longitude]) => sum + longitude, 0) / points.length >= cutOff
   })
}

function formatNumber(number, decimals = 2) {
   return Number(number.toFixed(decimals)).toString()
}

/** The ring as drawn: its coordinates rounded like the path's. */
function roundRing(ring) {
   return ring.map((point) => point.map((coordinate) => Number(formatNumber(coordinate))))
}

/**
 * The outlines as an SVG path in whole hundredths of a map unit: where each ring starts, then the steps from corner to
 * corner. That is about half the size of writing where each corner is.
 * e.g. [[3, 4], [3.5, 3.9], [2.5, 4.2]] => 'M300 400l50-10-100 30z'
 */
function toPath(rings) {
   return rings
      .map((ring) => {
         const corners = roundRing(ring).map(([x, y]) => [
            Math.round(x / outlineScale),
            Math.round(y / outlineScale),
         ])
         const steps = corners
            .slice(1)
            .map(([x, y], index) => `${x - corners[index][0]} ${y - corners[index][1]}`)
         return `M${corners[0].join(' ')}l${steps.join(' ')}z`
      })
      .join('')
      .replaceAll(' -', '-') // A minus sign separates two numbers too.
}

function labelProperties({ x, y, width, fitScale }) {
   return `x: ${formatNumber(x, 3)}, y: ${formatNumber(y, 3)}, width: ${formatNumber(width)}, fitScale: ${fitScale}`
}

/** The source text of the MapLabel for a label of this size. */
function labelSource(rings, labelSize) {
   return `{ ${labelProperties(fitLabel(rings, labelSize))} }`
}

/**
 * The source text of the SeaLabel for a name, on one line or broken in two at the space that gives it the most room.
 * `prefixWidth` is what stands before the name on its first line.
 */
function seaLabelSource(rings, name, prefixWidth) {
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

/** The geometry of a country or context region, each field as the source text of its value. */
function regionSource(name, sourceRings, labelSize) {
   const rings = sourceRings.flatMap((ring) => projectAndClipRing(ring))
   if (rings.length === 0) {
      throw new Error(`${name} has no land inside the map bounds.`)
   }

   const mainland = rings.reduce((largest, ring) =>
      ringArea(ring) > ringArea(largest) ? ring : largest,
   )
   const otherRings = rings.filter((ring) => ring !== mainland)
   const drawnRings = [mainland, ...otherRings].map(roundRing)
   const land = boundingBox(drawnRings.flat())
   const isScattered = ringArea(mainland) < scatteredLandArea
   const { width, height } = isScattered ? land : boundingBox(mainland)
   const focusWidth = Math.min(
      mapWidth,
      Math.max(minFocusWidth, width * focusMargin, height * mapAspectRatio * focusMargin),
   )
   return {
      bounds: `{ x: ${formatNumber(land.x)}, y: ${formatNumber(land.y)}, width: ${formatNumber(land.width)}, height: ${formatNumber(land.height)} }`,
      isScattered,
      label: labelSource(drawnRings, labelSize),
      focusWidth: formatNumber(focusWidth),
      path: toPath(rings),
   }
}

function ringsByAttribute(features, attribute) {
   return new Map(features.map(({ record, rings }) => [record[attribute], rings]))
}

function getRings(ringsByName, name) {
   const rings = ringsByName.get(name)
   if (!rings) {
      throw new Error(`Natural Earth has no ${name}.`)
   }
   return rings
}

const sourceShapeFile = process.argv[2]
if (!sourceShapeFile) {
   throw new Error('Pass the path to ne_10m_admin_0_countries.shp as the first argument.')
}
const sourceDirectory = dirname(resolve(sourceShapeFile))
const sourceBaseName = basename(sourceShapeFile, '.shp')
const features = readFeatures(join(sourceDirectory, sourceBaseName))
const ukrainianViewFeatures = readFeatures(join(sourceDirectory, `${sourceBaseName}_ukr`))
const marineFeatures = readFeatures(join(sourceDirectory, 'ne_10m_geography_marine_polys'))

const isoCodeByAdmin = new Map(
   features.map(({ record }) => [
      record.ADMIN,
      /^[A-Z]{2}$/.test(record.ISO_A2) ? record.ISO_A2 : record.ISO_A2_EH,
   ]),
)
const ringsByAdmin = ringsByAttribute(features, 'ADMIN')
const ukrainianViewRingsByAdmin = ringsByAttribute(ukrainianViewFeatures, 'ADMIN')
const ringsBySeaName = ringsByAttribute(marineFeatures, 'name')

const countryEntries = [...sourceAdminByCode].map(([code, admin]) => {
   if (isoCodeByAdmin.get(admin) !== code) {
      throw new Error(`Natural Earth has no ${admin} with the code ${code}.`)
   }
   const name = COUNTRY_NAMES[code]
   if (!name) {
      throw new Error(`No name for ${code} in country-names.ts.`)
   }

   const mainRings = getRings(
      ukrainianViewCodes.has(code) ? ukrainianViewRingsByAdmin : ringsByAdmin,
      admin,
   )
   const extraRings = (extraAdminsByCode.get(code) ?? []).flatMap((extraAdmin) =>
      getRings(ringsByAdmin, extraAdmin),
   )
   const country = regionSource(
      name,
      withoutRemoteIslands(code, dissolve([...mainRings, ...extraRings])),
      countryLabelSize(textWidth(name)),
   )
   return `   { code: '${code}', bounds: ${country.bounds}, isScattered: ${country.isScattered}, label: ${country.label}, focusWidth: ${country.focusWidth}, path: '${country.path}' },`
})

const contextEntries = [...contextNameByAdmin].map(([admin, name]) => {
   const region = regionSource(
      name,
      getRings(ringsByAdmin, admin),
      contextLabelSize(textWidth(name)),
   )
   return `   { name: '${name}', label: ${region.label}, focusWidth: ${region.focusWidth}, path: '${region.path}' },`
})

const namedAdmins = new Set([
   ...sourceAdminByCode.values(),
   ...[...extraAdminsByCode.values()].flat(),
   ...contextNameByAdmin.keys(),
])
const unlabeledLand = dissolve(
   features.filter(({ record }) => !namedAdmins.has(record.ADMIN)).flatMap(({ rings }) => rings),
)
   .flatMap((ring) => projectAndClipRing(ring, unlabeledLandBounds))
   .filter((ring) => ringArea(ring) > smallestUnlabeledArea)

const seaEntries = Object.entries(SEA_NAMES).map(([code, name]) => {
   const rings = getRings(ringsBySeaName, name)
      .flatMap((ring) => projectAndClipRing(ring))
      .map(roundRing)
      .sort((a, b) => ringArea(b) - ringArea(a))
   const marker = labelSource(rings, {
      width: LABEL_LAYOUT.seaMarkerSize,
      height: LABEL_LAYOUT.seaMarkerSize,
   })
   const label = seaLabelSource(rings, name, 0)
   const wrongLabel = seaLabelSource(rings, name, seaCrossWidth)
   return `   { code: '${code}', marker: ${marker}, label: ${label}, wrongLabel: ${wrongLabel} },`
})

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
   /** An SVG path in units of OUTLINE_SCALE: where each ring starts, then the steps from corner to corner. */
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

export const COUNTRY_MAP_VIEWBOX = { x: 0, y: 0, width: ${viewBoxWidth}, height: ${viewBoxHeight} } as const
/** The size of the outlines' units, in map units. */
export const OUTLINE_SCALE = ${outlineScale}
/** Natural Earth 1:10m Admin-0 Countries 5.1.1, clipped to the active Eurasian map bounds. */
export const COUNTRY_MAP_GEOMETRIES: readonly CountryMapGeometry[] = [
${countryEntries.join('\n')}
]
export const CONTEXT_REGION_GEOMETRIES: readonly ContextRegionGeometry[] = [
${contextEntries.join('\n')}
]
export const SEA_MAP_GEOMETRIES: readonly SeaMapGeometry[] = [
${seaEntries.join('\n')}
]
/** All other land outside the game, drawn without names or borders between its countries. */
export const UNLABELED_LAND_PATH = '${toPath(unlabeledLand)}'
`

const outputFile = resolve('src/app/features/data/country-boundaries.ts')
writeFileSync(outputFile, output)
console.log(
   `Wrote ${countryEntries.length} country geometries and ${seaEntries.length} seas to ${outputFile}.`,
)
