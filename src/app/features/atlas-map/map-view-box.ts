import { COUNTRY_MAP_VIEWBOX } from '../data/country-boundaries'

export interface MapViewBox {
   readonly x: number
   readonly y: number
   readonly width: number
   readonly height: number
}

export interface MapPoint {
   readonly x: number
   readonly y: number
}

/** The SVG element's on-screen box, as `getBoundingClientRect()` returns it. */
export type ScreenRect = Pick<DOMRect, 'left' | 'top' | 'width' | 'height'>

/** The narrowest view, in map units; this is the zoom-in limit. */
export const MIN_MAP_WIDTH = 12
const MAP_ASPECT_RATIO = COUNTRY_MAP_VIEWBOX.width / COUNTRY_MAP_VIEWBOX.height

/**
 * Pixels per map unit and the letterbox offsets of `preserveAspectRatio="xMidYMid meet"`.
 * e.g. a 200×100 view in a 400×400 rect => scale 2, offsetX 0, offsetY 100
 */
function screenMetrics(rect: ScreenRect, viewBox: MapViewBox) {
   const scale = Math.min(rect.width / viewBox.width, rect.height / viewBox.height)
   return {
      scale,
      offsetX: (rect.width - viewBox.width * scale) / 2,
      offsetY: (rect.height - viewBox.height * scale) / 2,
   }
}

export function clientPointToMap(
   rect: ScreenRect,
   clientX: number,
   clientY: number,
   viewBox: MapViewBox,
): MapPoint {
   const metrics = screenMetrics(rect, viewBox)
   return {
      x: viewBox.x + (clientX - rect.left - metrics.offsetX) / metrics.scale,
      y: viewBox.y + (clientY - rect.top - metrics.offsetY) / metrics.scale,
   }
}

/** Zooms to `requestedWidth` while keeping the map point `anchor` under the screen point (clientX, clientY). */
export function viewBoxAroundPoint(
   rect: ScreenRect,
   anchor: MapPoint,
   clientX: number,
   clientY: number,
   requestedWidth: number,
): MapViewBox {
   const width = clampWidth(requestedWidth)
   const viewBox = { x: 0, y: 0, width, height: width / MAP_ASPECT_RATIO }
   const metrics = screenMetrics(rect, viewBox)
   return clampViewBox({
      ...viewBox,
      x: anchor.x - (clientX - rect.left - metrics.offsetX) / metrics.scale,
      y: anchor.y - (clientY - rect.top - metrics.offsetY) / metrics.scale,
   })
}

/** Moves `start` by a screen-pixel drag distance. */
export function panViewBox(
   rect: ScreenRect,
   start: MapViewBox,
   deltaX: number,
   deltaY: number,
): MapViewBox {
   const { scale } = screenMetrics(rect, start)
   return clampViewBox({ ...start, x: start.x - deltaX / scale, y: start.y - deltaY / scale })
}

export function viewBoxCenteredOn(center: MapPoint, requestedWidth: number): MapViewBox {
   const width = clampWidth(requestedWidth)
   const height = width / MAP_ASPECT_RATIO
   return clampViewBox({ x: center.x - width / 2, y: center.y - height / 2, width, height })
}

/** Keeps the view between the zoom limits, at the map's aspect ratio, and inside the map. */
export function clampViewBox(viewBox: MapViewBox): MapViewBox {
   const width = clampWidth(viewBox.width)
   const height = width / MAP_ASPECT_RATIO
   return {
      width,
      height,
      x: Math.max(0, Math.min(COUNTRY_MAP_VIEWBOX.width - width, viewBox.x)),
      y: Math.max(0, Math.min(COUNTRY_MAP_VIEWBOX.height - height, viewBox.y)),
   }
}

function clampWidth(width: number): number {
   return Math.max(MIN_MAP_WIDTH, Math.min(COUNTRY_MAP_VIEWBOX.width, width))
}
