import { computed, Directive, ElementRef, inject, model } from '@angular/core'
import {
   clientPointToMap,
   type MapPoint,
   type MapViewBox,
   panViewBox,
   viewBoxAroundPoint,
} from './map-view-box'

interface MapGesture {
   readonly viewBox: MapViewBox
   readonly startX: number
   readonly startY: number
   readonly startDistance: number
   readonly anchor: MapPoint
   readonly pointerCount: 1 | 2
}

export const WHEEL_ZOOM_IN_FACTOR = 0.82
export const WHEEL_ZOOM_OUT_FACTOR = 1.22
/** Pointer travel in screen pixels before a press counts as a drag rather than a tap. */
export const DRAG_THRESHOLD_PX = 6

/** Wheel zoom, one-finger or mouse drag to pan, and two-finger pinch to zoom, on an `<svg>` map. */
@Directive({
   selector: 'svg[appMapPanZoom]',
   host: {
      '[attr.viewBox]': 'viewBoxAttribute()',
      '(wheel)': 'zoomAtPointer($event)',
      '(pointerdown)': 'trackPointer($event)',
      '(pointermove)': 'moveGesture($event)',
      '(pointerup)': 'releasePointer($event)',
      '(pointercancel)': 'releasePointer($event)',
      '(click)': 'endDragClick()',
   },
})
export class MapPanZoom {
   readonly viewBox = model.required<MapViewBox>()
   protected readonly viewBoxAttribute = computed(() => {
      const viewBox = this.viewBox()
      return `${viewBox.x} ${viewBox.y} ${viewBox.width} ${viewBox.height}`
   })
   private readonly svg = inject<ElementRef<SVGSVGElement>>(ElementRef).nativeElement
   private readonly activePointers = new Map<number, MapPoint>()
   private gesture: MapGesture | null = null
   private gestureMoved = false
   private clickEndsDrag = false

   /**
    * True while the click that the browser fires at the end of a drag is being dispatched.
    * Tap handlers inside the map should ignore that click; it is reset once the click reaches the `<svg>`.
    */
   isDragClick(): boolean {
      return this.clickEndsDrag
   }

   protected zoomAtPointer(event: WheelEvent): void {
      event.preventDefault()
      const rect = this.svg.getBoundingClientRect()
      const zoomFactor = event.deltaY < 0 ? WHEEL_ZOOM_IN_FACTOR : WHEEL_ZOOM_OUT_FACTOR
      const anchor = clientPointToMap(rect, event.clientX, event.clientY, this.viewBox())
      this.viewBox.set(
         viewBoxAroundPoint(
            rect,
            anchor,
            event.clientX,
            event.clientY,
            this.viewBox().width * zoomFactor,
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
         this.startPinchGesture()
      }
   }

   protected moveGesture(event: PointerEvent): void {
      if (!this.activePointers.has(event.pointerId)) {
         return
      }
      this.activePointers.set(event.pointerId, { x: event.clientX, y: event.clientY })

      if (this.activePointers.size >= 2) {
         this.movePinchGesture()
         return
      }

      if (this.gesture?.pointerCount === 1) {
         const deltaX = event.clientX - this.gesture.startX
         const deltaY = event.clientY - this.gesture.startY
         if (Math.hypot(deltaX, deltaY) > DRAG_THRESHOLD_PX) {
            this.gestureMoved = true
         }
         if (this.gestureMoved) {
            this.viewBox.set(
               panViewBox(this.svg.getBoundingClientRect(), this.gesture.viewBox, deltaX, deltaY),
            )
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

   protected endDragClick(): void {
      this.clickEndsDrag = false
   }

   private startPanGesture(x: number, y: number): void {
      const viewBox = this.viewBox()
      this.gesture = {
         viewBox,
         startX: x,
         startY: y,
         startDistance: 0,
         anchor: clientPointToMap(this.svg.getBoundingClientRect(), x, y, viewBox),
         pointerCount: 1,
      }
   }

   private startPinchGesture(): void {
      const [first, second] = [...this.activePointers.values()]
      if (!first || !second) {
         return
      }
      const midpointX = (first.x + second.x) / 2
      const midpointY = (first.y + second.y) / 2
      const viewBox = this.viewBox()
      this.gesture = {
         viewBox,
         startX: midpointX,
         startY: midpointY,
         startDistance: Math.max(1, Math.hypot(second.x - first.x, second.y - first.y)),
         anchor: clientPointToMap(this.svg.getBoundingClientRect(), midpointX, midpointY, viewBox),
         pointerCount: 2,
      }
   }

   private movePinchGesture(): void {
      if (!this.gesture || this.gesture.pointerCount !== 2) {
         return
      }
      const [first, second] = [...this.activePointers.values()]
      if (!first || !second) {
         return
      }
      const midpointX = (first.x + second.x) / 2
      const midpointY = (first.y + second.y) / 2
      const distance = Math.max(1, Math.hypot(second.x - first.x, second.y - first.y))
      if (
         Math.abs(distance - this.gesture.startDistance) > DRAG_THRESHOLD_PX ||
         Math.hypot(midpointX - this.gesture.startX, midpointY - this.gesture.startY) >
            DRAG_THRESHOLD_PX
      ) {
         this.gestureMoved = true
      }
      if (!this.gestureMoved) {
         return
      }

      const width = this.gesture.viewBox.width * (this.gesture.startDistance / distance)
      this.viewBox.set(
         viewBoxAroundPoint(
            this.svg.getBoundingClientRect(),
            this.gesture.anchor,
            midpointX,
            midpointY,
            width,
         ),
      )
   }
}
