import { computed, DestroyRef, Directive, ElementRef, inject, model } from '@angular/core'
import { DOUBLE_CLICK_MS } from '../../shared/modal-dialog'
import {
   clientPointToMap,
   type MapPoint,
   type MapViewBox,
   panViewBox,
   viewBoxAroundPoint,
   viewBoxFlight,
} from './map-view-box'

/** Where a one-finger or mouse drag, or a two-finger pinch, began: on screen and in the view it started from. */
type MapGesture = {
   readonly viewBox: MapViewBox
   readonly startX: number
   readonly startY: number
} & (
   | { readonly kind: 'pan' }
   | {
        readonly kind: 'pinch'
        readonly startDistance: number
        /** The map point that stays between the fingers. */
        readonly anchor: MapPoint
     }
)

/** Zoom per pixel scrolled, as a power of e. A mouse wheel notch is about 100 pixels, or a zoom of 1.22. */
const SCROLL_ZOOM_SPEED = 0.002
/** Browsers send a trackpad pinch as scrolling with Ctrl held, in far smaller steps. */
const TRACKPAD_PINCH_ZOOM_SPEED = 0.01
/** The most that one event zooms: about one mouse wheel notch. */
const MAX_ZOOM_STEP = 0.2
/** Firefox can report a mouse wheel notch as 3 lines instead of in pixels. */
const PIXELS_PER_LINE = 100 / 3
/** Pointer travel in screen pixels before a press counts as a drag rather than a tap. */
const DRAG_THRESHOLD_PX = 6
/** A glide takes this long, plus GLIDE_MS_PER_LENGTH for each unit of its flight's length. */
const MIN_GLIDE_MS = 250
/** e.g. from the full map to Lithuania, a flight of length 1.96 => 250 + 1.96 * 130 = 505 ms */
const GLIDE_MS_PER_LENGTH = 130
/** How far apart the two taps of a double-tap can land. */
const DOUBLE_TAP_DISTANCE_PX = 40

/** What a wheel event multiplies the view's width by, so a trackpad's many small events zoom smoothly. */
function wheelZoomFactor({ deltaMode, deltaY, ctrlKey }: WheelEvent): number {
   const pixels = deltaMode === WheelEvent.DOM_DELTA_PIXEL ? deltaY : deltaY * PIXELS_PER_LINE
   const step = pixels * (ctrlKey ? TRACKPAD_PINCH_ZOOM_SPEED : SCROLL_ZOOM_SPEED)
   return Math.exp(Math.max(-MAX_ZOOM_STEP, Math.min(MAX_ZOOM_STEP, step)))
}

/** Wheel and trackpad zoom, one-finger or mouse drag to pan, and two-finger pinch to zoom, on an `<svg>` map. */
@Directive({
   selector: 'svg[appMapPanZoom]',
   host: {
      '[attr.viewBox]': 'viewBoxAttribute()',
      '(wheel)': 'zoomAtPointer($event)',
      '(pointerdown)': 'trackPointer($event)',
      '(pointermove)': 'moveGesture($event)',
      '(pointerup)': 'releasePointer($event)',
      '(pointercancel)': 'releasePointer($event)',
      '(document:click)': 'lastClick = $event',
   },
})
export class MapPanZoom {
   readonly viewBox = model.required<MapViewBox>()
   private readonly svg = inject<ElementRef<SVGSVGElement>>(ElementRef).nativeElement
   protected readonly viewBoxAttribute = computed(() => {
      const viewBox = this.viewBox()
      return `${viewBox.x} ${viewBox.y} ${viewBox.width} ${viewBox.height}`
   })
   private readonly activePointers = new Map<number, MapPoint>()
   private gesture: MapGesture | null = null
   private gestureMoved = false
   private glide: { readonly target: MapViewBox; readonly frame: number } | null = null
   /** The browser fires a click at the end of a drag; the next one is not a tap. */
   private clickEndsDrag = false
   /** Anywhere on the page: a double-tap that closes a dialog lands its second tap on the map behind it. */
   protected lastClick: MouseEvent | null = null

   constructor() {
      // In the capture phase, so the click is stopped before it reaches any tap handler inside the map.
      this.svg.addEventListener('click', (event) => this.stopUnlessTap(event), { capture: true })
      inject(DestroyRef).onDestroy(() => this.stopGlide())
   }

   /** Moves the map there over a few frames, or at once for a player who prefers less motion. */
   glideTo(target: MapViewBox): void {
      this.stopGlide()
      if (matchMedia('(prefers-reduced-motion: reduce)').matches) {
         this.viewBox.set(target)
         return
      }

      const flight = viewBoxFlight(this.viewBox(), target)
      const duration = MIN_GLIDE_MS + GLIDE_MS_PER_LENGTH * flight.length
      const start = performance.now()
      const scheduleFrame = () => {
         this.glide = { target, frame: requestAnimationFrame(showFrame) }
      }
      const showFrame = (now: number) => {
         const elapsed = (now - start) / duration
         if (elapsed >= 1) {
            this.viewBox.set(target)
            this.glide = null
         } else {
            // Speeds up at the start and slows down at the end.
            this.viewBox.set(flight.at((1 - Math.cos(Math.PI * elapsed)) / 2))
            scheduleFrame()
         }
      }
      scheduleFrame()
   }

   /** The view that the map is gliding to, or else the current one. */
   destination(): MapViewBox {
      return this.glide?.target ?? this.viewBox()
   }

   protected zoomAtPointer(event: WheelEvent): void {
      event.preventDefault()
      this.stopGlide()
      const rect = this.svg.getBoundingClientRect()
      const anchor = clientPointToMap(rect, event.clientX, event.clientY, this.viewBox())
      this.viewBox.set(
         viewBoxAroundPoint(
            rect,
            anchor,
            event.clientX,
            event.clientY,
            this.viewBox().width * wheelZoomFactor(event),
         ),
      )
   }

   protected trackPointer(event: PointerEvent): void {
      if (event.pointerType === 'mouse' && event.button !== 0) {
         return
      }
      if (event.target instanceof Element) {
         event.target.setPointerCapture(event.pointerId)
      }
      if (this.activePointers.size === 0) {
         this.clickEndsDrag = false
         this.gestureMoved = false
      }

      this.activePointers.set(event.pointerId, { x: event.clientX, y: event.clientY })
      if (this.activePointers.size === 1) {
         this.startPanGesture(event.clientX, event.clientY)
      } else if (this.activePointers.size === 2) {
         this.stopGlide()
         this.startPinchGesture()
      }
   }

   protected moveGesture(event: PointerEvent): void {
      if (!this.activePointers.has(event.pointerId)) {
         return
      }
      this.activePointers.set(event.pointerId, { x: event.clientX, y: event.clientY })

      if (this.gesture?.kind === 'pan') {
         const deltaX = event.clientX - this.gesture.startX
         const deltaY = event.clientY - this.gesture.startY
         if (!this.gestureMoved && Math.hypot(deltaX, deltaY) > DRAG_THRESHOLD_PX) {
            this.gestureMoved = true
            // The map may have glided on since the press.
            this.gesture = { ...this.gesture, viewBox: this.viewBox() }
         }
         if (this.gestureMoved) {
            this.stopGlide()
            const rect = this.svg.getBoundingClientRect()
            this.viewBox.set(panViewBox(rect, this.gesture.viewBox, deltaX, deltaY))
         }
      } else if (this.gesture?.kind === 'pinch') {
         const { viewBox, startX, startY, startDistance, anchor } = this.gesture
         const { x, y, distance } = this.pinch()
         this.gestureMoved ||=
            Math.abs(distance - startDistance) > DRAG_THRESHOLD_PX ||
            Math.hypot(x - startX, y - startY) > DRAG_THRESHOLD_PX
         if (this.gestureMoved) {
            const rect = this.svg.getBoundingClientRect()
            const width = viewBox.width * (startDistance / distance)
            this.viewBox.set(viewBoxAroundPoint(rect, anchor, x, y, width))
         }
      }
   }

   protected releasePointer(event: PointerEvent): void {
      if (!this.activePointers.has(event.pointerId)) {
         return
      }
      if (this.gestureMoved) {
         this.clickEndsDrag = true
      }
      this.activePointers.delete(event.pointerId)

      const remainingPointer = this.activePointers.values().next().value
      if (this.activePointers.size === 1 && remainingPointer) {
         this.startPanGesture(remainingPointer.x, remainingPointer.y)
      } else {
         this.gesture = null
      }
   }

   private stopGlide(): void {
      if (this.glide) {
         cancelAnimationFrame(this.glide.frame)
         this.glide = null
      }
   }

   private stopUnlessTap(event: MouseEvent): void {
      if (this.clickEndsDrag || this.isSecondTap(event)) {
         event.stopPropagation()
         this.clickEndsDrag = false
      }
   }

   /** Compares the taps itself, because iPhones do not count them in a click's `detail`. */
   private isSecondTap({ timeStamp, clientX, clientY }: MouseEvent): boolean {
      const first = this.lastClick
      return (
         first !== null &&
         timeStamp - first.timeStamp < DOUBLE_CLICK_MS &&
         Math.hypot(clientX - first.clientX, clientY - first.clientY) < DOUBLE_TAP_DISTANCE_PX
      )
   }

   private startPanGesture(startX: number, startY: number): void {
      this.gesture = { kind: 'pan', viewBox: this.viewBox(), startX, startY }
   }

   private startPinchGesture(): void {
      const viewBox = this.viewBox()
      const { x, y, distance } = this.pinch()
      this.gesture = {
         kind: 'pinch',
         viewBox,
         startX: x,
         startY: y,
         startDistance: distance,
         anchor: clientPointToMap(this.svg.getBoundingClientRect(), x, y, viewBox),
      }
   }

   /** The point halfway between the first two fingers, and the distance between them. */
   private pinch(): MapPoint & { readonly distance: number } {
      const [first, second] = this.activePointers.values()
      return {
         x: (first.x + second.x) / 2,
         y: (first.y + second.y) / 2,
         distance: Math.max(1, Math.hypot(second.x - first.x, second.y - first.y)),
      }
   }
}
