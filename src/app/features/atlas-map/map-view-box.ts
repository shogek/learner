import { COUNTRY_MAP_VIEWBOX } from '@features/data/country-boundaries'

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
/** Screen pixels kept clear around a selected country. */
export const AREA_PADDING_PX = 32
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
   const pointer = clientPointToMap(rect, clientX, clientY, viewBox)
   return clampViewBox({ ...viewBox, x: anchor.x - pointer.x, y: anchor.y - pointer.y })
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

function centerOf({ x, y, width, height }: MapViewBox): MapPoint {
   return { x: x + width / 2, y: y + height / 2 }
}

function viewBoxCenteredOn(center: MapPoint, requestedWidth: number): MapViewBox {
   const width = clampWidth(requestedWidth)
   const height = width / MAP_ASPECT_RATIO
   return clampViewBox({ x: center.x - width / 2, y: center.y - height / 2, width, height })
}

/**
 * Centres `area` and keeps the current zoom, or zooms in to `focusWidth` from further out. If the area would then
 * not fit on screen with AREA_PADDING_PX on each side, zooms out just far enough that it does.
 * e.g. zoomed in on Vilnius, selecting Lithuania => zoomed out until Lithuania spans the screen less the padding
 */
export function viewBoxShowing(
   rect: ScreenRect,
   current: MapViewBox,
   area: MapViewBox,
   focusWidth: number,
): MapViewBox {
   const center = centerOf(area)
   const roomX = rect.width - 2 * AREA_PADDING_PX
   const roomY = rect.height - 2 * AREA_PADDING_PX
   // A map with no room to pad, or not laid out yet, has no fit to compute.
   if (roomX <= 0 || roomY <= 0) {
      return viewBoxCenteredOn(center, focusWidth)
   }
   const fitWidth = viewBoxPixelWidth(rect) * Math.max(area.width / roomX, area.height / roomY)
   return viewBoxCenteredOn(center, Math.max(fitWidth, Math.min(current.width, focusWidth)))
}

/** How strongly a flight zooms out on the way: the value that Van Wijk and Nuij recommend. */
const FLIGHT_CURVE = Math.SQRT2

/**
 * A smooth way from one view to another. On the way to a far place it zooms out and back in, so the player sees where
 * the two lie. `length` grows with the distance and the change in zoom; `at` takes the progress, from 0 to 1.
 * The formulas are from "Smooth and efficient zooming and panning" (Van Wijk and Nuij, 2003).
 */
export function viewBoxFlight(
   from: MapViewBox,
   to: MapViewBox,
): { readonly length: number; readonly at: (progress: number) => MapViewBox } {
   const start = centerOf(from)
   const end = centerOf(to)
   const deltaX = end.x - start.x
   const deltaY = end.y - start.y
   const distance = Math.hypot(deltaX, deltaY)
   if (distance < 1e-6) {
      const zoom = Math.log(to.width / from.width)
      return {
         length: Math.abs(zoom) / FLIGHT_CURVE,
         at: (progress) => viewBoxCenteredOn(start, from.width * Math.exp(zoom * progress)),
      }
   }

   const reach = FLIGHT_CURVE ** 2 * distance
   const widening = to.width ** 2 - from.width ** 2
   const startAngle = -Math.asinh((widening + reach ** 2) / (2 * from.width * reach))
   const endAngle = -Math.asinh((widening - reach ** 2) / (2 * to.width * reach))
   return {
      length: (endAngle - startAngle) / FLIGHT_CURVE,
      at: (progress) => {
         const angle = startAngle + (endAngle - startAngle) * progress
         const travelled =
            (from.width / reach) *
            (Math.cosh(startAngle) * Math.tanh(angle) - Math.sinh(startAngle))
         return viewBoxCenteredOn(
            { x: start.x + deltaX * travelled, y: start.y + deltaY * travelled },
            (from.width * Math.cosh(startAngle)) / Math.cosh(angle),
         )
      },
   }
}

/** The view box's width on screen; `meet` shows extra map beyond it on the screen's longer side. */
export function viewBoxPixelWidth(rect: Pick<ScreenRect, 'width' | 'height'>): number {
   return Math.min(rect.width, rect.height * MAP_ASPECT_RATIO)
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
