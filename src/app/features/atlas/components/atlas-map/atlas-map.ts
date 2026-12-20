import { Component, computed, ElementRef, input, output, signal, viewChildren } from '@angular/core'
import { COUNTRY_OPTIONS } from '../../data/country-options'
import { COUNTRY_MAP_GEOMETRIES, COUNTRY_MAP_VIEWBOX } from '../../data/country-boundaries'
import type { CountryAnswerResult } from '../../data/country-options'
import { CountryFlagComponent } from '../country-flag/country-flag'
import { MapProgressPillComponent } from '../map-progress-pill/map-progress-pill'

type MapViewBox = {
   readonly x: number
   readonly y: number
   readonly width: number
   readonly height: number
}

type MapPointer = {
   readonly x: number
   readonly y: number
}

type MapGesture = {
   readonly viewBox: MapViewBox
   readonly startX: number
   readonly startY: number
   readonly startDistance: number
   readonly anchor: MapPointer
   readonly pointerCount: 1 | 2
}

const MAP_ASPECT_RATIO = COUNTRY_MAP_VIEWBOX.width / COUNTRY_MAP_VIEWBOX.height
const MIN_MAP_WIDTH = 12
const COUNTRY_LABEL_SCALE = 0.55
const COUNTRY_ANSWER_LABEL_POSITIONS: Readonly<Record<string, MapPointer>> = {
   DK: { x: 160, y: 190 },
   EE: { x: 268, y: 138 },
   FI: { x: 276, y: 70 },
   IS: { x: 61, y: 94 },
   LV: { x: 262, y: 175 },
   LT: { x: 259, y: 212 },
   NO: { x: 232, y: 98 },
   SE: { x: 230, y: 122 },
}

@Component({
   imports: [CountryFlagComponent, MapProgressPillComponent],
   selector: 'app-atlas-map',
   templateUrl: './atlas-map.html',
   styleUrl: './atlas-map.css',
})
export class AtlasMapComponent {
   readonly selectedCountryCode = input<string | null>(null)
   readonly completedResults = input<readonly CountryAnswerResult[]>([])
   readonly countrySelected = output<string>()
   protected readonly countryCount = COUNTRY_OPTIONS.length
   protected readonly mapCountries = COUNTRY_MAP_GEOMETRIES
   protected readonly countryTargets = viewChildren<ElementRef<SVGGElement>>('countryTarget')
   protected readonly viewBox = signal<MapViewBox>(COUNTRY_MAP_VIEWBOX)
   protected readonly viewBoxAttribute = computed(() => {
      const viewBox = this.viewBox()
      return `${viewBox.x} ${viewBox.y} ${viewBox.width} ${viewBox.height}`
   })
   protected readonly countryLabelScale = computed(
      () => (COUNTRY_LABEL_SCALE * this.viewBox().width) / COUNTRY_MAP_VIEWBOX.width,
   )
   private readonly activePointers = new Map<number, MapPointer>()
   private gesture: MapGesture | null = null
   private gestureStartedOnCountry = false
   private gestureMoved = false
   private suppressNextCountryClick = false

   protected resultFor(countryCode: string): CountryAnswerResult | undefined {
      return this.completedResults().find((result) => result.targetCountry.code === countryCode)
   }

   protected countryName(countryCode: string): string {
      return COUNTRY_OPTIONS.find((country) => country.code === countryCode)?.name ?? countryCode
   }

   protected countryAnswerLabelTransform(country: (typeof COUNTRY_MAP_GEOMETRIES)[number]): string {
      const position = COUNTRY_ANSWER_LABEL_POSITIONS[country.code] ?? {
         x: country.labelX,
         y: country.labelY,
      }
      return `translate(${position.x} ${position.y}) scale(${this.countryLabelScale()})`
   }

   protected accessibleCountryName(countryCode: string): string {
      const countryName = this.countryName(countryCode)
      const result = this.resultFor(countryCode)
      if (!result) {
         return this.selectedCountryCode() === countryCode
            ? `${countryName} selected`
            : `Select ${countryName}`
      }

      const flagResult = result.flagCorrect ? 'correct' : 'incorrect'
      const countryResult = result.countryCorrect ? 'correct' : 'incorrect'
      return `${countryName} completed. Flag identification was ${flagResult}. Country name identification was ${countryResult}.`
   }

   protected selectCountry(countryCode: string): void {
      if (this.suppressNextCountryClick) {
         this.suppressNextCountryClick = false
         return
      }

      const country = this.mapCountries.find((candidate) => candidate.code === countryCode)
      if (!country || this.resultFor(countryCode)) return

      this.focusCountry(country)
      this.countrySelected.emit(countryCode)
   }

   protected activateFromKeyboard(event: Event, countryCode: string): void {
      event.preventDefault()
      this.selectCountry(countryCode)
   }

   protected focusNextIncompleteCountry(): void {
      const country = COUNTRY_OPTIONS.find((candidate) => !this.resultFor(candidate.code))
      if (country) this.selectCountry(country.code)
   }

   protected onMapWheel(event: WheelEvent, svg: Element): void {
      event.preventDefault()
      const width = this.viewBox().width * (event.deltaY < 0 ? 0.82 : 1.22)
      const anchor = this.clientPointToMap(svg, event.clientX, event.clientY, this.viewBox())
      this.viewBox.set(this.viewBoxAroundPoint(svg, anchor, event.clientX, event.clientY, width))
   }

   protected onPointerDown(event: PointerEvent, svg: Element): void {
      if (event.pointerType === 'mouse' && event.button !== 0) return
      if (event.target instanceof Element) event.target.setPointerCapture(event.pointerId)
      if (this.activePointers.size === 0) {
         this.suppressNextCountryClick = false
         this.gestureMoved = false
         this.gestureStartedOnCountry =
            event.target instanceof Element && event.target.closest('.country-target') !== null
      }

      this.activePointers.set(event.pointerId, { x: event.clientX, y: event.clientY })
      if (this.activePointers.size === 1) {
         this.startPanGesture(svg, event.clientX, event.clientY)
      } else if (this.activePointers.size === 2) {
         this.startPinchGesture(svg)
      }
   }

   protected onPointerMove(event: PointerEvent, svg: Element): void {
      if (!this.activePointers.has(event.pointerId)) return
      this.activePointers.set(event.pointerId, { x: event.clientX, y: event.clientY })

      if (this.activePointers.size >= 2) {
         this.movePinchGesture(svg)
      } else if (this.gesture?.pointerCount === 1) {
         const deltaX = event.clientX - this.gesture.startX
         const deltaY = event.clientY - this.gesture.startY
         if (Math.hypot(deltaX, deltaY) > 6) this.gestureMoved = true
         if (this.gestureMoved) {
            const metrics = this.screenMetrics(svg, this.gesture.viewBox)
            this.viewBox.set(
               this.clampViewBox({
                  ...this.gesture.viewBox,
                  x: this.gesture.viewBox.x - deltaX / metrics.scale,
                  y: this.gesture.viewBox.y - deltaY / metrics.scale,
               }),
            )
         }
      }
   }

   protected onPointerUp(event: PointerEvent, svg: Element): void {
      if (!this.activePointers.has(event.pointerId)) return
      if (this.gestureMoved && this.gestureStartedOnCountry) {
         this.suppressNextCountryClick = true
      }
      this.activePointers.delete(event.pointerId)

      if (this.activePointers.size === 1) {
         const remainingPointer = this.activePointers.values().next().value
         if (remainingPointer) this.startPanGesture(svg, remainingPointer.x, remainingPointer.y)
      } else {
         this.gesture = null
         if (this.activePointers.size === 0) this.gestureStartedOnCountry = false
      }
   }

   private focusCountry(country: (typeof COUNTRY_MAP_GEOMETRIES)[number]): void {
      const width = Math.min(this.viewBox().width, country.focusWidth)
      const height = width / MAP_ASPECT_RATIO
      this.viewBox.set(
         this.clampViewBox({
            x: country.labelX - width / 2,
            y: country.labelY - height / 2,
            width,
            height,
         }),
      )
      this.countryTargets()
         .find((target) => target.nativeElement.dataset['countryCode'] === country.code)
         ?.nativeElement.focus()
   }

   private startPanGesture(svg: Element, x: number, y: number): void {
      const viewBox = this.viewBox()
      this.gesture = {
         viewBox,
         startX: x,
         startY: y,
         startDistance: 0,
         anchor: this.clientPointToMap(svg, x, y, viewBox),
         pointerCount: 1,
      }
   }

   private startPinchGesture(svg: Element): void {
      const [first, second] = [...this.activePointers.values()]
      if (!first || !second) return
      const midpointX = (first.x + second.x) / 2
      const midpointY = (first.y + second.y) / 2
      const viewBox = this.viewBox()
      this.gesture = {
         viewBox,
         startX: midpointX,
         startY: midpointY,
         startDistance: Math.max(1, Math.hypot(second.x - first.x, second.y - first.y)),
         anchor: this.clientPointToMap(svg, midpointX, midpointY, viewBox),
         pointerCount: 2,
      }
   }

   private movePinchGesture(svg: Element): void {
      if (!this.gesture || this.gesture.pointerCount !== 2) return
      const [first, second] = [...this.activePointers.values()]
      if (!first || !second) return
      const midpointX = (first.x + second.x) / 2
      const midpointY = (first.y + second.y) / 2
      const distance = Math.max(1, Math.hypot(second.x - first.x, second.y - first.y))
      if (
         Math.abs(distance - this.gesture.startDistance) > 6 ||
         Math.hypot(midpointX - this.gesture.startX, midpointY - this.gesture.startY) > 6
      ) {
         this.gestureMoved = true
      }
      if (!this.gestureMoved) return

      const width = this.gesture.viewBox.width * (this.gesture.startDistance / distance)
      this.viewBox.set(
         this.viewBoxAroundPoint(svg, this.gesture.anchor, midpointX, midpointY, width),
      )
   }

   private clientPointToMap(
      svg: Element,
      clientX: number,
      clientY: number,
      viewBox: MapViewBox,
   ): MapPointer {
      const metrics = this.screenMetrics(svg, viewBox)
      return {
         x: viewBox.x + (clientX - metrics.rect.left - metrics.offsetX) / metrics.scale,
         y: viewBox.y + (clientY - metrics.rect.top - metrics.offsetY) / metrics.scale,
      }
   }

   private viewBoxAroundPoint(
      svg: Element,
      anchor: MapPointer,
      clientX: number,
      clientY: number,
      requestedWidth: number,
   ): MapViewBox {
      const width = Math.max(MIN_MAP_WIDTH, Math.min(COUNTRY_MAP_VIEWBOX.width, requestedWidth))
      const height = width / MAP_ASPECT_RATIO
      const viewBox = { x: 0, y: 0, width, height }
      const metrics = this.screenMetrics(svg, viewBox)
      return this.clampViewBox({
         ...viewBox,
         x: anchor.x - (clientX - metrics.rect.left - metrics.offsetX) / metrics.scale,
         y: anchor.y - (clientY - metrics.rect.top - metrics.offsetY) / metrics.scale,
      })
   }

   private screenMetrics(svg: Element, viewBox: MapViewBox) {
      const rect = svg.getBoundingClientRect()
      const scale = Math.min(rect.width / viewBox.width, rect.height / viewBox.height)
      return {
         rect,
         scale,
         offsetX: (rect.width - viewBox.width * scale) / 2,
         offsetY: (rect.height - viewBox.height * scale) / 2,
      }
   }

   private clampViewBox(viewBox: MapViewBox): MapViewBox {
      const width = Math.max(MIN_MAP_WIDTH, Math.min(COUNTRY_MAP_VIEWBOX.width, viewBox.width))
      const height = width / MAP_ASPECT_RATIO
      return {
         width,
         height,
         x: Math.max(0, Math.min(COUNTRY_MAP_VIEWBOX.width - width, viewBox.x)),
         y: Math.max(0, Math.min(COUNTRY_MAP_VIEWBOX.height - height, viewBox.y)),
      }
   }
}
