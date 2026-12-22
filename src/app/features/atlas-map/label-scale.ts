import { COUNTRY_MAP_VIEWBOX, type MapRegionGeometry } from '../data/country-boundaries'
import { MIN_MAP_WIDTH } from './map-view-box'

/** A label's laid-out size in its own units, before any scaling. */
export interface LabelSize {
   readonly width: number
   readonly height: number
}

/** At full view, this scale makes a label about 8 px text on a phone. */
const SCREEN_LABEL_SCALE = 1.169
/** Below this share of the usual on-screen size, label text is too small to read (about 6 px on a phone). */
export const MIN_LEGIBLE_RATIO = 0.75
/** Labels stop growing at this multiple of the usual on-screen size, so they stay on screen when zoomed in far. */
export const MAX_SCREEN_RATIO = 3

/**
 * The label's scale: as large as the country has room for, so it grows on screen as you zoom in, up to
 * three times its usual on-screen size, or `null` to hide it while that is too small to read. Countries
 * too small for a label of the usual size even at maximum zoom show a floating label once zoomed in as far as
 * tapping them zooms: the usual on-screen size there, growing as the player zooms in further.
 */
export function labelScale(
   viewBoxWidth: number,
   region: Pick<MapRegionGeometry, 'labelRadius' | 'focusWidth'>,
   size: LabelSize,
): number | null {
   // The label stays inside the circle of room around its centre when its half-diagonal does.
   const fitScale = (2 * region.labelRadius) / Math.hypot(size.width, size.height)

   if (fitScale < screenLabelScale(MIN_MAP_WIDTH)) {
      // Fixed on the map from the selection zoom inward, so it grows on screen as the player zooms in.
      return viewBoxWidth <= region.focusWidth
         ? Math.min(
              screenLabelScale(region.focusWidth),
              MAX_SCREEN_RATIO * screenLabelScale(viewBoxWidth),
           )
         : null
   }
   const screenScale = screenLabelScale(viewBoxWidth)
   if (fitScale < MIN_LEGIBLE_RATIO * screenScale) {
      return null
   }
   return Math.min(fitScale, MAX_SCREEN_RATIO * screenScale)
}

/** The scale that keeps a label at its usual on-screen size at this zoom. */
function screenLabelScale(viewBoxWidth: number): number {
   return (SCREEN_LABEL_SCALE * viewBoxWidth) / COUNTRY_MAP_VIEWBOX.width
}
