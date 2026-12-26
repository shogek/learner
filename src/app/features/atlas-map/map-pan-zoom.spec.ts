import { Component, signal } from '@angular/core'
import { type ComponentFixture, TestBed } from '@angular/core/testing'
import { COUNTRY_MAP_VIEWBOX } from '../data/country-boundaries'
import { MapPanZoom } from './map-pan-zoom'
import { clampViewBox, clientPointToMap, type MapViewBox } from './map-view-box'

// Same aspect ratio as the map, so at full view 1 map unit = 1 pixel.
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
   countryTaps = 0
}

/** jsdom has no PointerEvent; a MouseEvent with the pointer fields is enough for the directive. */
function dispatchPointer(target: Element, type: string, x: number, y: number, pointerId = 1): void {
   const event = new MouseEvent(type, { bubbles: true, clientX: x, clientY: y, button: 0 })
   Object.assign(event, { pointerId, pointerType: 'touch' })
   target.dispatchEvent(event)
}

/** Clicks at this time, in milliseconds, and this far from the left. */
function clickAt(target: Element, time: number, x = 100): void {
   const click = new MouseEvent('click', { bubbles: true, clientX: x, clientY: 100 })
   Object.defineProperty(click, 'timeStamp', { value: time })
   target.dispatchEvent(click)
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
   beforeEach(() => {
      // jsdom rejects pointer ids it did not create itself.
      vi.spyOn(Element.prototype, 'setPointerCapture').mockImplementation(() => undefined)
   })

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

   it('should zoom when pinched', async () => {
      // Arrange
      const fixture = await renderHost()
      const svg = getSvg(fixture)
      dispatchPointer(svg, 'pointerdown', 300, 200, 1)
      dispatchPointer(svg, 'pointerdown', 400, 200, 2)

      // Act
      dispatchPointer(svg, 'pointermove', 500, 200, 2)

      // Assert
      expect(fixture.componentInstance.viewBox().width).toBeCloseTo(COUNTRY_MAP_VIEWBOX.width / 2)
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

   it.each([
      ['ignore a second tap at the same place within half a second', 1400, 110, 1],
      ['let a tap at the same place through after half a second', 1500, 110, 2],
      ['let a quick tap elsewhere through', 1200, 200, 2],
   ])('should %s', async (_, time, x, expectedTaps) => {
      // Arrange
      const fixture = await renderHost()
      clickAt(getCountryShape(fixture), 1000)

      // Act
      clickAt(getCountryShape(fixture), time, x)

      // Assert
      expect(fixture.componentInstance.countryTaps).toBe(expectedTaps)
   })

   it('should not wait longer for the next tap after ignoring one', async () => {
      // Arrange
      const fixture = await renderHost()
      clickAt(getCountryShape(fixture), 1000)
      clickAt(getCountryShape(fixture), 1400)

      // Act
      clickAt(getCountryShape(fixture), 1800)

      // Assert
      expect(fixture.componentInstance.countryTaps).toBe(2)
   })

   it('should ignore the second tap of a double-tap that closed a dialog above the map', async () => {
      // Arrange
      const fixture = await renderHost()
      clickAt(document.body, 1000)

      // Act
      clickAt(getCountryShape(fixture), 1200)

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
      dispatchPointer(country, 'pointerdown', 100, 100)
      dispatchPointer(country, 'pointerup', 100, 100)
      country.dispatchEvent(new MouseEvent('click', { bubbles: true }))

      // Assert
      expect(fixture.componentInstance.countryTaps).toBe(1)
   })
})
