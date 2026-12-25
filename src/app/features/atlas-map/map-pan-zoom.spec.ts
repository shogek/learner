import { Component, signal, viewChild } from '@angular/core'
import { type ComponentFixture, TestBed } from '@angular/core/testing'
import { COUNTRY_MAP_VIEWBOX } from '../data/country-boundaries'
import { MapPanZoom, WHEEL_ZOOM_IN_FACTOR } from './map-pan-zoom'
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
         <g class="country" (click)="countTapUnlessDragged()"></g>
      </svg>
   `,
})
class TestHost {
   readonly viewBox = signal<MapViewBox>(COUNTRY_MAP_VIEWBOX)
   readonly panZoom = viewChild.required(MapPanZoom)
   countryTaps = 0

   countTapUnlessDragged(): void {
      if (!this.panZoom().isDragClick()) {
         this.countryTaps++
      }
   }
}

/** jsdom has no PointerEvent; a MouseEvent with the pointer fields is enough for the directive. */
function dispatchPointer(target: Element, type: string, x: number, y: number, pointerId = 1): void {
   const event = new MouseEvent(type, { bubbles: true, clientX: x, clientY: y, button: 0 })
   Object.assign(event, { pointerId, pointerType: 'touch' })
   target.dispatchEvent(event)
}

function getSvg(fixture: ComponentFixture<TestHost>): SVGSVGElement {
   return fixture.nativeElement.querySelector('svg')
}

function getCountry(fixture: ComponentFixture<TestHost>): Element {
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

   it('should zoom in around the pointer on wheel up', async () => {
      // Arrange
      const fixture = await renderHost()

      // Act
      getSvg(fixture).dispatchEvent(
         new WheelEvent('wheel', { deltaY: -1, clientX: 100, clientY: 100, cancelable: true }),
      )

      // Assert
      const viewBox = fixture.componentInstance.viewBox()
      const pointUnderPointer = clientPointToMap(RECT, 100, 100, viewBox)
      expect(viewBox.width).toBeCloseTo(COUNTRY_MAP_VIEWBOX.width * WHEEL_ZOOM_IN_FACTOR)
      expect(pointUnderPointer.x).toBeCloseTo(100)
      expect(pointUnderPointer.y).toBeCloseTo(100)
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

   it('should flag the click that ends a drag so taps can ignore it', async () => {
      // Arrange
      const fixture = await renderHost()
      const country = getCountry(fixture)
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
      const country = getCountry(fixture)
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
