import { Component, signal, viewChild } from '@angular/core'
import { type ComponentFixture, TestBed } from '@angular/core/testing'
import { COUNTRY_MAP_VIEWBOX } from '@features/data/country-boundaries'
import { MapPanZoom } from './map-pan-zoom'
import { clampViewBox, clientPointToMap, type MapViewBox } from './map-view-box'

/** Same aspect ratio as the map, so at full view 1 map unit = 1 pixel. */
const RECT = {
   left: 0,
   top: 0,
   width: COUNTRY_MAP_VIEWBOX.width,
   height: COUNTRY_MAP_VIEWBOX.height,
} as DOMRect

@Component({
   imports: [MapPanZoom],
   template: `
      <svg appMapPanZoom [(viewBox)]="viewBox">
         <g class="country" (click)="countryTaps = countryTaps + 1"></g>
      </svg>
   `,
})
class TestHost {
   readonly viewBox = signal<MapViewBox>(COUNTRY_MAP_VIEWBOX)
   readonly panZoom = viewChild.required(MapPanZoom)
   countryTaps = 0
}

/** jsdom has no PointerEvent; a MouseEvent with the pointer fields is enough for the directive. */
function dispatchPointer(target: Element, type: string, x: number, y: number, pointerId = 1): void {
   const event = new MouseEvent(type, { bubbles: true, clientX: x, clientY: y })
   Object.assign(event, { pointerId, pointerType: 'touch' })
   target.dispatchEvent(event)
}

function tapCountry(fixture: ComponentFixture<TestHost>): void {
   const country = getCountryShape(fixture)
   dispatchPointer(country, 'pointerdown', 100, 100)
   dispatchPointer(country, 'pointerup', 100, 100)
   country.dispatchEvent(new MouseEvent('click', { bubbles: true }))
}

/** How much of the view's width is left after zooming in by one mouse wheel notch. */
const NOTCH_ZOOM_IN = Math.exp(-0.2)

function scroll(fixture: ComponentFixture<TestHost>, event: WheelEventInit): void {
   getSvg(fixture).dispatchEvent(
      new WheelEvent('wheel', { clientX: 100, clientY: 100, cancelable: true, ...event }),
   )
}

function getSvg(fixture: ComponentFixture<TestHost>): SVGSVGElement {
   return fixture.nativeElement.querySelector('svg')
}

function getCountryShape(fixture: ComponentFixture<TestHost>): Element {
   return fixture.nativeElement.querySelector('.country')
}

async function renderHost(viewBox: MapViewBox = COUNTRY_MAP_VIEWBOX) {
   const fixture = TestBed.createComponent(TestHost)
   fixture.componentInstance.viewBox.set(viewBox)
   await fixture.whenStable()
   vi.spyOn(getSvg(fixture), 'getBoundingClientRect').mockReturnValue(RECT)
   return fixture
}

describe('MapPanZoom', () => {
   it('should write the view box to the svg', async () => {
      // Act
      const fixture = await renderHost()

      // Assert
      expect(getSvg(fixture).getAttribute('viewBox')).toBe(
         `0 0 ${COUNTRY_MAP_VIEWBOX.width} ${COUNTRY_MAP_VIEWBOX.height}`,
      )
   })

   it('should zoom in around the pointer on one mouse wheel notch up', async () => {
      // Arrange
      const fixture = await renderHost()

      // Act
      scroll(fixture, { deltaY: -100 })

      // Assert
      const viewBox = fixture.componentInstance.viewBox()
      const pointUnderPointer = clientPointToMap(RECT, 100, 100, viewBox)
      expect(viewBox.width).toBeCloseTo(COUNTRY_MAP_VIEWBOX.width * NOTCH_ZOOM_IN)
      expect(pointUnderPointer.x).toBeCloseTo(100)
      expect(pointUnderPointer.y).toBeCloseTo(100)
   })

   it.each([
      ['many small trackpad events as one event of their total', 10, { deltaY: -10 }],
      ['a notch that Firefox reports in lines', 1, { deltaY: -3, deltaMode: 1 }],
      ['a notch of a coarser mouse wheel, as no single event zooms further', 1, { deltaY: -500 }],
   ])('should zoom by %s', async (_, count, event) => {
      // Arrange
      const fixture = await renderHost()

      // Act
      for (let index = 0; index < count; index++) {
         scroll(fixture, event)
      }

      // Assert
      expect(fixture.componentInstance.viewBox().width).toBeCloseTo(
         COUNTRY_MAP_VIEWBOX.width * NOTCH_ZOOM_IN,
      )
   })

   it('should zoom faster by a trackpad pinch, whose events are smaller', async () => {
      // Arrange
      const fixture = await renderHost()

      // Act
      scroll(fixture, { deltaY: -20, ctrlKey: true })

      // Assert
      expect(fixture.componentInstance.viewBox().width).toBeCloseTo(
         COUNTRY_MAP_VIEWBOX.width * NOTCH_ZOOM_IN,
      )
   })

   it('should keep the page from scrolling while the map zooms', async () => {
      // Arrange
      const fixture = await renderHost()
      const event = new WheelEvent('wheel', { deltaY: -100, cancelable: true })

      // Act
      getSvg(fixture).dispatchEvent(event)

      // Assert
      expect(event.defaultPrevented).toBe(true)
   })

   it('should not zoom when scrolled sideways', async () => {
      // Arrange
      const start = clampViewBox({ x: 200, y: 100, width: 200, height: 0 })
      const fixture = await renderHost(start)

      // Act
      scroll(fixture, { deltaX: 60, deltaY: 0 })

      // Assert
      expect(fixture.componentInstance.viewBox().width).toBeCloseTo(start.width)
   })

   it('should pan the map when dragged', async () => {
      // Arrange
      const start = clampViewBox({ x: 200, y: 100, width: 200, height: 0 })
      const fixture = await renderHost(start)
      const svg = getSvg(fixture)

      // Act
      dispatchPointer(svg, 'pointerdown', 100, 100)
      dispatchPointer(svg, 'pointermove', 100 + COUNTRY_MAP_VIEWBOX.width / 10, 100)

      // Assert
      expect(fixture.componentInstance.viewBox().x).toBeCloseTo(start.x - 20)
   })

   it('should not pan for a movement below the drag threshold', async () => {
      // Arrange
      const start = clampViewBox({ x: 200, y: 100, width: 200, height: 0 })
      const fixture = await renderHost(start)
      const svg = getSvg(fixture)

      // Act
      dispatchPointer(svg, 'pointerdown', 100, 100)
      dispatchPointer(svg, 'pointermove', 104, 100)

      // Assert
      expect(fixture.componentInstance.viewBox()).toEqual(start)
   })

   it('should not pan with the right mouse button', async () => {
      // Arrange
      const start = clampViewBox({ x: 200, y: 100, width: 200, height: 0 })
      const fixture = await renderHost(start)
      const svg = getSvg(fixture)
      const press = new MouseEvent('pointerdown', { clientX: 100, clientY: 100, button: 2 })
      Object.assign(press, { pointerId: 1, pointerType: 'mouse' })

      // Act
      svg.dispatchEvent(press)
      dispatchPointer(svg, 'pointermove', 200, 100)

      // Assert
      expect(fixture.componentInstance.viewBox()).toEqual(start)
   })

   it('should zoom when pinched, keeping the map under the fingers', async () => {
      // Arrange
      const start = clampViewBox({ x: 200, y: 100, width: 400, height: 0 })
      const fixture = await renderHost(start)
      const svg = getSvg(fixture)
      dispatchPointer(svg, 'pointerdown', 300, 200, 1)
      dispatchPointer(svg, 'pointerdown', 400, 200, 2)
      const betweenFingers = clientPointToMap(RECT, 350, 200, start)

      // Act
      dispatchPointer(svg, 'pointermove', 500, 200, 2)

      // Assert
      const viewBox = fixture.componentInstance.viewBox()
      const nowBetweenFingers = clientPointToMap(RECT, 400, 200, viewBox)
      expect(viewBox.width).toBeCloseTo(200)
      expect(nowBetweenFingers.x).toBeCloseTo(betweenFingers.x)
      expect(nowBetweenFingers.y).toBeCloseTo(betweenFingers.y)
   })

   it('should pan when two fingers move together', async () => {
      // Arrange
      const start = clampViewBox({ x: 200, y: 100, width: 200, height: 0 })
      const fixture = await renderHost(start)
      const svg = getSvg(fixture)
      dispatchPointer(svg, 'pointerdown', 300, 200, 1)
      dispatchPointer(svg, 'pointerdown', 400, 200, 2)

      // Act: in small steps, as real fingers do, so the distance between them hardly changes.
      const step = COUNTRY_MAP_VIEWBOX.width / 200
      for (let moved = 1; moved <= 20; moved += 1) {
         dispatchPointer(svg, 'pointermove', 300 + moved * step, 200, 1)
         dispatchPointer(svg, 'pointermove', 400 + moved * step, 200, 2)
      }

      // Assert
      expect(fixture.componentInstance.viewBox().width).toBeCloseTo(start.width)
      expect(fixture.componentInstance.viewBox().x).toBeCloseTo(start.x - 20)
   })

   it('should go on panning with the finger that stays down after a pinch', async () => {
      // Arrange
      const start = clampViewBox({ x: 200, y: 100, width: 200, height: 0 })
      const fixture = await renderHost(start)
      const svg = getSvg(fixture)
      dispatchPointer(svg, 'pointerdown', 300, 200, 1)
      dispatchPointer(svg, 'pointerdown', 400, 200, 2)
      dispatchPointer(svg, 'pointerup', 400, 200, 2)

      // Act
      dispatchPointer(svg, 'pointermove', 300 + COUNTRY_MAP_VIEWBOX.width / 10, 200, 1)

      // Assert
      expect(fixture.componentInstance.viewBox().x).toBeCloseTo(start.x - 20)
   })

   it('should forget a finger whose touch the browser cancels', async () => {
      // Arrange
      const start = clampViewBox({ x: 200, y: 100, width: 200, height: 0 })
      const fixture = await renderHost(start)
      const svg = getSvg(fixture)
      dispatchPointer(svg, 'pointerdown', 300, 200, 1)
      dispatchPointer(svg, 'pointercancel', 300, 200, 1)

      // Act
      dispatchPointer(svg, 'pointerdown', 100, 100, 2)
      dispatchPointer(svg, 'pointermove', 100 + COUNTRY_MAP_VIEWBOX.width / 10, 100, 2)

      // Assert
      expect(fixture.componentInstance.viewBox().width).toBeCloseTo(start.width)
      expect(fixture.componentInstance.viewBox().x).toBeCloseTo(start.x - 20)
   })

   it('should stop the click that ends a drag before it counts as a tap', async () => {
      // Arrange
      const fixture = await renderHost()
      const country = getCountryShape(fixture)
      dispatchPointer(country, 'pointerdown', 100, 100)
      dispatchPointer(country, 'pointermove', 150, 100)
      dispatchPointer(country, 'pointerup', 150, 100)

      // Act
      country.dispatchEvent(new MouseEvent('click', { bubbles: true }))

      // Assert
      expect(fixture.componentInstance.countryTaps).toBe(0)
   })

   it('should let a tap through after a drag', async () => {
      // Arrange
      const fixture = await renderHost()
      const country = getCountryShape(fixture)
      dispatchPointer(country, 'pointerdown', 100, 100)
      dispatchPointer(country, 'pointermove', 150, 100)
      dispatchPointer(country, 'pointerup', 150, 100)
      country.dispatchEvent(new MouseEvent('click', { bubbles: true }))

      // Act
      tapCountry(fixture)

      // Assert
      expect(fixture.componentInstance.countryTaps).toBe(1)
   })

   it('should let the first tap through after a drag on a touch screen, which sends no click for the drag', async () => {
      // Arrange
      const fixture = await renderHost()
      const country = getCountryShape(fixture)
      dispatchPointer(country, 'pointerdown', 100, 100)
      dispatchPointer(country, 'pointermove', 150, 100)
      dispatchPointer(country, 'pointerup', 150, 100)

      // Act
      tapCountry(fixture)

      // Assert
      expect(fixture.componentInstance.countryTaps).toBe(1)
   })

   describe('glide', () => {
      const TARGET = clampViewBox({ x: 300, y: 200, width: 100, height: 0 })
      /** Longer than any glide. */
      const ARRIVAL_MS = 3000

      afterEach(() => {
         vi.useRealTimers()
         vi.restoreAllMocks()
      })

      /** Starts a glide from the whole map and stops the clock partway. */
      async function glidePartway() {
         const fixture = await renderHost()
         const { viewBox, panZoom } = fixture.componentInstance
         vi.spyOn(window, 'matchMedia').mockReturnValue({ matches: false } as MediaQueryList)
         vi.useFakeTimers()
         panZoom().glideTo(TARGET)
         vi.advanceTimersByTime(200)
         return { fixture, viewBox, panZoom: panZoom() }
      }

      it('should pass through the views in between and stop at the target', async () => {
         // Act
         const { viewBox, panZoom } = await glidePartway()
         const partway = viewBox()
         const destination = panZoom.destination()
         vi.advanceTimersByTime(ARRIVAL_MS)

         // Assert
         expect(partway.width).toBeLessThan(COUNTRY_MAP_VIEWBOX.width)
         expect(partway.width).toBeGreaterThan(TARGET.width)
         expect(destination).toEqual(TARGET)
         expect(viewBox()).toEqual(TARGET)
      })

      it('should jump to the target when the player prefers less motion', async () => {
         // Arrange
         const fixture = await renderHost()

         // Act
         fixture.componentInstance.panZoom().glideTo(TARGET)

         // Assert
         expect(fixture.componentInstance.viewBox()).toEqual(TARGET)
      })

      it('should stop when the player scrolls', async () => {
         // Arrange
         const { fixture, viewBox, panZoom } = await glidePartway()
         const { width } = viewBox()

         // Act
         scroll(fixture, { deltaY: -100 })
         vi.advanceTimersByTime(ARRIVAL_MS)

         // Assert
         expect(viewBox().width).toBeCloseTo(width * NOTCH_ZOOM_IN)
         expect(panZoom.destination()).toEqual(viewBox())
      })

      it('should let a drag take over from where the map is by then', async () => {
         // Arrange
         const { fixture, viewBox } = await glidePartway()
         const svg = getSvg(fixture)

         // Act
         dispatchPointer(svg, 'pointerdown', 100, 100)
         vi.advanceTimersByTime(50)
         const { x, width } = viewBox()
         dispatchPointer(svg, 'pointermove', 110, 100)
         vi.advanceTimersByTime(ARRIVAL_MS)

         // Assert
         expect(viewBox().width).toBeCloseTo(width)
         expect(viewBox().x).toBeCloseTo(x - (10 * width) / RECT.width)
      })

      it('should stop when a second finger starts a pinch', async () => {
         // Arrange
         const { fixture, viewBox } = await glidePartway()
         const svg = getSvg(fixture)
         const { width } = viewBox()

         // Act
         dispatchPointer(svg, 'pointerdown', 100, 100, 1)
         dispatchPointer(svg, 'pointerdown', 200, 100, 2)
         vi.advanceTimersByTime(ARRIVAL_MS)

         // Assert
         expect(viewBox().width).toBe(width)
      })

      it('should go on through a tap', async () => {
         // Arrange
         const { fixture, viewBox } = await glidePartway()

         // Act
         dispatchPointer(getSvg(fixture), 'pointerdown', 100, 100)
         dispatchPointer(getSvg(fixture), 'pointerup', 100, 100)
         vi.advanceTimersByTime(ARRIVAL_MS)

         // Assert
         expect(viewBox()).toEqual(TARGET)
      })
   })
})
