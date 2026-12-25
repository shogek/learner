import { LABEL_LAYOUT } from './label-layout'
import { MIN_MAP_WIDTH } from './map-view-box'

/** Label scale per map unit of view width: about 9 px text on a 390 px wide phone, at any zoom. */
export const SCREEN_LABEL_SCALE = 0.001528
/** Below this share of the usual on-screen size, label text is too small to read (about 6 px on a phone). */
export const MIN_LEGIBLE_RATIO = 0.75
/** Labels stop growing at this multiple of the usual on-screen size, so they stay on screen when zoomed in far. */
export const MAX_SCREEN_RATIO = 3

/**
 * The label's scale: as large as the country has room for (`fitScale`), so it grows on screen as you zoom in,
 * up to three times its usual on-screen size, or `null` to hide it while that is too small to read. Countries
 * too small for a label of the usual size even at maximum zoom show a floating label once zoomed in as far as
 * tapping them zooms: the usual on-screen size there, growing as the player zooms in further.
 */
export function labelScale(
   viewBoxWidth: number,
   focusWidth: number,
   fitScale: number,
): number | null {
   if (fitScale < screenLabelScale(MIN_MAP_WIDTH)) {
      // Fixed on the map from the selection zoom inward, so it grows on screen as the player zooms in.
      return viewBoxWidth <= focusWidth
         ? Math.min(screenLabelScale(focusWidth), MAX_SCREEN_RATIO * screenLabelScale(viewBoxWidth))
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
   return SCREEN_LABEL_SCALE * viewBoxWidth
}

/**
 * The scale that keeps a sea's round marker at one size on screen, or `null` while the sea is too small to hold it.
 * `pixelsPerUnit` is the screen size of a map unit.
 * e.g. room for a marker at scale 0.5 => hidden at 1.9 pixels per unit, shown at 2
 */
export function seaMarkerScale(pixelsPerUnit: number, fitScale: number): number | null {
   return fitScale * pixelsPerUnit < 1 ? null : 1 / pixelsPerUnit
}

/** In screen pixels per layout pixel: a sea's name has 13 px to 21 px text. */
const MIN_SEA_NAME_SCREEN_SCALE = 13 / LABEL_LAYOUT.seaNameFontSize
const MAX_SEA_NAME_SCREEN_SCALE = 21 / LABEL_LAYOUT.seaNameFontSize

/** The scale of a guessed sea's name, or `null` while it would be too small to read. */
export function seaNameScale(pixelsPerUnit: number, fitScale: number): number | null {
   return fitScale * pixelsPerUnit < MIN_SEA_NAME_SCREEN_SCALE
      ? null
      : Math.min(fitScale, MAX_SEA_NAME_SCREEN_SCALE / pixelsPerUnit)
}
