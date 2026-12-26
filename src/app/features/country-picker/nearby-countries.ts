import { type MapPoint } from '@features/atlas-map/map-view-box'
import { COUNTRY_MAP_GEOMETRIES, OUTLINE_SCALE } from '@features/data/country-boundaries'
import {
   COUNTRY_OPTIONS,
   type CountryCode,
   type CountryOption,
} from '@features/data/country-options'

/**
 * Up to `count` countries: the target, its available land neighbours and then the available countries whose
 * borders are nearest to its centre, in catalog order.
 * Not random, so the flag and name pickers offer the same countries and comparing them reveals nothing.
 */
export function nearbyCountries(
   target: CountryCode,
   unavailable: ReadonlySet<CountryCode>,
   count: number,
): CountryOption[] {
   const targetGeometry = COUNTRY_MAP_GEOMETRIES.find(({ code }) => code === target)
   if (!targetGeometry) {
      throw new Error(`No map geometry for country: ${target}`)
   }

   const { bounds, path } = targetGeometry
   const centreX = (bounds.x + bounds.width / 2) / OUTLINE_SCALE
   const centreY = (bounds.y + bounds.height / 2) / OUTLINE_SCALE
   const targetCorners = new Set(outlineCorners(path).map(cornerKey))

   /** Zero for the target and its land neighbours: a shared border runs through the same corners. */
   function distanceTo(otherPath: string): number {
      let distance = Infinity
      for (const corner of outlineCorners(otherPath)) {
         if (targetCorners.has(cornerKey(corner))) {
            return 0
         }
         distance = Math.min(distance, Math.hypot(corner.x - centreX, corner.y - centreY))
      }
      return distance
   }

   const nearest = COUNTRY_MAP_GEOMETRIES.filter(({ code }) => !unavailable.has(code))
      .map((geometry) => ({ code: geometry.code, distance: distanceTo(geometry.path) }))
      .sort((a, b) => a.distance - b.distance)
      .slice(0, count)
   const nearestCodes = new Set(nearest.map(({ code }) => code))
   return COUNTRY_OPTIONS.filter(({ code }) => nearestCodes.has(code))
}

/**
 * Where the corners of a generated outline are, in units of OUTLINE_SCALE.
 * e.g. 'M300 400l50-10-100 30z' => 300 400, 350 390 and 250 420
 */
function outlineCorners(path: string): MapPoint[] {
   return path.split('z').flatMap((ring) => {
      let x = 0
      let y = 0
      return Array.from(ring.matchAll(/(-?\d+) ?(-?\d+)/g), ([, stepX, stepY]) => {
         x += Number(stepX)
         y += Number(stepY)
         return { x, y }
      })
   })
}

/**
 * The corner as one number, which is faster to look up than text: a picker does it for every corner on the map.
 * e.g. 300 400 => 300000400
 */
function cornerKey({ x, y }: MapPoint): number {
   return x * 1_000_000 + y
}
