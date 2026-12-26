import { LABEL_LAYOUT } from './label-layout'
import { type MapPoint, MIN_MAP_WIDTH } from './map-view-box'

/** Label scale per map unit of view width: about 8 px text on a phone, at any zoom. */
export const SCREEN_LABEL_SCALE = 0.001528
/**
 * In screen pixels per layout pixel: the usual text stops growing with the map at 12 px, so a large screen shows more
 * labels instead of larger ones.
 */
const MAX_USUAL_SCREEN_SCALE = 12 / LABEL_LAYOUT.fontSize
/** Below this share of the usual on-screen size, label text is too small to read (6 px on a phone, 9 on a desktop). */
const MIN_LEGIBLE_RATIO = 0.75
/** Labels stop growing at this multiple of the usual on-screen size, so they stay on screen when zoomed in far. */
const MAX_SCREEN_RATIO = 3
/** In screen pixels per layout pixel: a sea's name has 13 px to 21 px text. */
const MIN_SEA_NAME_SCREEN_SCALE = 13 / LABEL_LAYOUT.seaNameFontSize
const MAX_SEA_NAME_SCREEN_SCALE = 21 / LABEL_LAYOUT.seaNameFontSize

/**
 * The label's scale: as large as the country has room for (`fitScale`), so it grows on screen as you zoom in,
 * up to three times its usual on-screen size, or `null` to hide it while that is too small to read. Countries
 * too small for a label of a phone's usual size even at maximum zoom show a floating label once zoomed in as far as
 * tapping them zooms: the usual on-screen size there, growing as the player zooms in further.
 */
export function labelScale(
   viewBoxWidth: number,
   focusWidth: number,
   fitScale: number,
   mapPixelWidth: number,
): number | null {
   const usualScale = usualLabelScale(mapPixelWidth)
   if (isFloating(fitScale)) {
      // Fixed on the map from the selection zoom inward, so it grows on screen as the player zooms in.
      return viewBoxWidth <= focusWidth
         ? usualScale * Math.min(focusWidth, MAX_SCREEN_RATIO * viewBoxWidth)
         : null
   }
   const screenScale = usualScale * viewBoxWidth
   if (fitScale < MIN_LEGIBLE_RATIO * screenScale) {
      return null
   }
   return Math.min(fitScale, MAX_SCREEN_RATIO * screenScale)
}

/**
 * The view width that selecting a country zooms in to: `focusWidth`, or closer where its label would be smaller than
 * usual there, so the label is easy to read right after the guess.
 * e.g. a label with half its usual size at a focus width of 44 => 22
 */
export function selectionWidth(
   focusWidth: number,
   fitScale: number,
   mapPixelWidth: number,
): number {
   return isFloating(fitScale)
      ? focusWidth
      : Math.min(focusWidth, fitScale / usualLabelScale(mapPixelWidth))
}

/** Whether the country is too small for a label of a phone's usual size even at maximum zoom. */
function isFloating(fitScale: number): boolean {
   return fitScale < SCREEN_LABEL_SCALE * MIN_MAP_WIDTH
}

/** The scale of a label at its usual on-screen size, per map unit of view width. */
function usualLabelScale(mapPixelWidth: number): number {
   return Math.min(SCREEN_LABEL_SCALE, MAX_USUAL_SCREEN_SCALE / mapPixelWidth)
}

/**
 * The scale that keeps a sea's round marker at one size on screen, or `null` while the sea is too small to hold it.
 * `pixelsPerUnit` is the screen size of a map unit.
 * e.g. room for a marker at scale 0.5 => hidden at 1.9 pixels per unit, shown at 2
 */
export function seaMarkerScale(pixelsPerUnit: number, fitScale: number): number | null {
   return fitScale * pixelsPerUnit < 1 ? null : 1 / pixelsPerUnit
}

/** The scale of a guessed sea's name, or `null` while it would be too small to read. */
export function seaNameScale(pixelsPerUnit: number, fitScale: number): number | null {
   return fitScale * pixelsPerUnit < MIN_SEA_NAME_SCREEN_SCALE
      ? null
      : Math.min(fitScale, MAX_SEA_NAME_SCREEN_SCALE / pixelsPerUnit)
}

/** Draws a label centred on its spot on the map, at this scale. */
export function labelTransform({ x, y }: MapPoint, scale: number): string {
   return `translate(${x} ${y}) scale(${scale})`
}
