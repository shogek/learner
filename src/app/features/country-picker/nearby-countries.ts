import { COUNTRY_MAP_GEOMETRIES } from '../data/country-boundaries'
import { COUNTRY_OPTIONS, type CountryCode, type CountryOption } from '../data/country-options'

/** Seven full rows of flags, which fit on a phone without scrolling. */
const NEARBY_COUNTRY_COUNT = 28

/**
 * The target, its available land neighbours and then the available countries whose borders are nearest to its
 * centre, in catalog order.
 * Not random, so the flag and name pickers offer the same countries and comparing them reveals nothing.
 */
export function nearbyCountries(
   target: CountryCode,
   unavailable: ReadonlySet<CountryCode>,
): CountryOption[] {
   const targetGeometry = COUNTRY_MAP_GEOMETRIES.find(({ code }) => code === target)
   if (!targetGeometry) {
      throw new Error(`No map geometry for country: ${target}`)
   }

   const { bounds, path } = targetGeometry
   const centreX = bounds.x + bounds.width / 2
   const centreY = bounds.y + bounds.height / 2
   const targetCorners = new Set(outlineCorners(path))

   /** Zero for the target and its land neighbours: a shared border runs through the same corners. */
   function distanceTo(otherPath: string): number {
      let distance = Infinity
      for (const corner of outlineCorners(otherPath)) {
         if (targetCorners.has(corner)) {
            return 0
         }
         // Sliced, not split: this runs for every corner on the map, and split doubles the time a picker takes to open.
         const gap = corner.indexOf(' ')
         const x = Number(corner.slice(0, gap))
         const y = Number(corner.slice(gap + 1))
         distance = Math.min(distance, Math.hypot(x - centreX, y - centreY))
      }
      return distance
   }

   const nearest = COUNTRY_MAP_GEOMETRIES.filter(({ code }) => !unavailable.has(code))
      .map((geometry) => ({ code: geometry.code, distance: distanceTo(geometry.path) }))
      .sort((a, b) => a.distance - b.distance)
      .slice(0, NEARBY_COUNTRY_COUNT)
   const nearestCodes = new Set(nearest.map(({ code }) => code))
   return COUNTRY_OPTIONS.filter(({ code }) => nearestCodes.has(code))
}

/**
 * The generated outlines hold only absolute M, L and Z commands.
 * e.g. 'M300.5 323.79L299.9 325.95Z' => ['300.5 323.79', '299.9 325.95']
 */
function outlineCorners(path: string): string[] {
   return path.split(/[MLZ]+/).filter((corner) => corner !== '')
}
