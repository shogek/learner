import { COUNTRY_MAP_VIEWBOX } from '@features/data/country-boundaries'
import {
   AREA_PADDING_PX,
   clampViewBox,
   clientPointToMap,
   MIN_MAP_WIDTH,
   panViewBox,
   viewBoxAroundPoint,
   viewBoxFlight,
   viewBoxShowing,
} from './map-view-box'

/** Same aspect ratio as the map, so there is no letterboxing: 1 map unit = 1 pixel at full view. */
const RECT = {
   left: 10,
   top: 20,
   width: COUNTRY_MAP_VIEWBOX.width,
   height: COUNTRY_MAP_VIEWBOX.height,
}
/** A country-sized box away from the map's edges, which would stop the view centring it. */
const AREA = { x: 300, y: 200, width: 40, height: 20 }

describe('map view box', () => {
   it('should keep the view inside the map and above the zoom-in limit', () => {
      // Act
      const viewBox = clampViewBox({ x: -50, y: 9999, width: 1, height: 1 })

      // Assert
      expect(viewBox.width).toBe(MIN_MAP_WIDTH)
      expect(viewBox.x).toBe(0)
      expect(viewBox.y + viewBox.height).toBeCloseTo(COUNTRY_MAP_VIEWBOX.height)
   })

   it('should convert a screen point to map coordinates', () => {
      // Act
      const point = clientPointToMap(RECT, 110, 70, COUNTRY_MAP_VIEWBOX)

      // Assert
      expect(point.x).toBeCloseTo(100)
      expect(point.y).toBeCloseTo(50)
   })

   it.each([
      ['taller', { left: 0, top: 0, width: 390, height: 844 }],
      ['wider', { left: 0, top: 0, width: 1200, height: 300 }],
   ])('should allow for the strips around the map on a screen %s than it', (_, rect) => {
      // Arrange
      const view = clampViewBox({ x: 300, y: 200, width: 100, height: 0 })

      // Act
      const point = clientPointToMap(rect, rect.width / 2, rect.height / 2, view)

      // Assert
      expect(point.x).toBeCloseTo(view.x + view.width / 2)
      expect(point.y).toBeCloseTo(view.y + view.height / 2)
   })

   it('should keep the zoom anchor under the pointer', () => {
      // Arrange
      const anchor = clientPointToMap(RECT, 300, 200, COUNTRY_MAP_VIEWBOX)

      // Act
      const zoomed = viewBoxAroundPoint(RECT, anchor, 300, 200, 200)

      // Assert
      const pointUnderPointer = clientPointToMap(RECT, 300, 200, zoomed)
      expect(zoomed.width).toBe(200)
      expect(pointUnderPointer.x).toBeCloseTo(anchor.x)
      expect(pointUnderPointer.y).toBeCloseTo(anchor.y)
   })

   it('should zoom out until the area spans a phone screen less the padding', () => {
      // Arrange
      const phone = { left: 0, top: 0, width: 390, height: 844 }
      const zoomedIn = clampViewBox({ x: 310, y: 205, width: 20, height: 0 })

      // Act
      const viewBox = viewBoxShowing(phone, zoomedIn, AREA, 30)

      // Assert
      expect(clientPointToMap(phone, AREA_PADDING_PX, 0, viewBox).x).toBeCloseTo(AREA.x)
      expect(clientPointToMap(phone, phone.width - AREA_PADDING_PX, 0, viewBox).x).toBeCloseTo(
         AREA.x + AREA.width,
      )
   })

   it('should fit the area to the screen height when that is the tighter side', () => {
      // Arrange
      const wide = { left: 0, top: 0, width: 1200, height: 300 }

      // Act
      const viewBox = viewBoxShowing(wide, COUNTRY_MAP_VIEWBOX, AREA, 30)

      // Assert
      expect(clientPointToMap(wide, 0, AREA_PADDING_PX, viewBox).y).toBeCloseTo(AREA.y)
      expect(clientPointToMap(wide, 0, wide.height - AREA_PADDING_PX, viewBox).y).toBeCloseTo(
         AREA.y + AREA.height,
      )
   })

   it('should keep the zoom and centre the area when it already fits', () => {
      // Arrange
      const current = clampViewBox({ x: 0, y: 0, width: 100, height: 0 })

      // Act
      const viewBox = viewBoxShowing(RECT, current, AREA, 200)

      // Assert
      expect(viewBox.width).toBe(100)
      expect(viewBox.x + viewBox.width / 2).toBeCloseTo(AREA.x + AREA.width / 2)
      expect(viewBox.y + viewBox.height / 2).toBeCloseTo(AREA.y + AREA.height / 2)
   })

   it('should zoom in to the focus width from further out', () => {
      // Act
      const viewBox = viewBoxShowing(RECT, COUNTRY_MAP_VIEWBOX, AREA, 60)

      // Assert
      expect(viewBox.width).toBe(60)
   })

   it('should zoom to the focus width when the map has no size yet', () => {
      // Arrange
      const unmeasured = { left: 0, top: 0, width: 0, height: 0 }
      const zoomedIn = clampViewBox({ x: 310, y: 205, width: 20, height: 0 })

      // Act
      const viewBox = viewBoxShowing(unmeasured, zoomedIn, AREA, 60)

      // Assert
      expect(viewBox.width).toBe(60)
   })

   it('should move the view opposite to the drag', () => {
      // Arrange
      const start = clampViewBox({ x: 100, y: 100, width: 200, height: 0 })

      // Act
      const panned = panViewBox(RECT, start, COUNTRY_MAP_VIEWBOX.width / 10, 0)

      // Assert
      expect(panned.x).toBeCloseTo(80)
      expect(panned.y).toBeCloseTo(start.y)
   })

   it.each([
      ['a far place', { x: 100, y: 100, width: 60 }, { x: 900, y: 400, width: 60 }],
      ['the same place, closer', { x: 100, y: 100, width: 200 }, { x: 150, y: 133.5, width: 100 }],
      ['the same view', { x: 100, y: 100, width: 60 }, { x: 100, y: 100, width: 60 }],
   ])('should fly from one view to %s', (_, start, end) => {
      // Arrange
      const from = clampViewBox({ ...start, height: 0 })
      const to = clampViewBox({ ...end, height: 0 })

      // Act
      const flight = viewBoxFlight(from, to)

      // Assert
      for (const [progress, expected] of [
         [0, from],
         [1, to],
      ] as const) {
         const viewBox = flight.at(progress)
         expect(viewBox.x).toBeCloseTo(expected.x)
         expect(viewBox.y).toBeCloseTo(expected.y)
         expect(viewBox.width).toBeCloseTo(expected.width)
      }
   })

   it('should zoom out on the way to a far place until the middle of both is in view', () => {
      // Arrange
      const from = clampViewBox({ x: 300, y: 300, width: 60, height: 0 })
      const to = clampViewBox({ x: 600, y: 300, width: 60, height: 0 })

      // Act
      const halfway = viewBoxFlight(from, to).at(0.5)

      // Assert
      expect(halfway.x).toBeLessThan(from.x + from.width / 2)
      expect(halfway.x + halfway.width).toBeGreaterThan(to.x + to.width / 2)
   })

   it('should make a flight to a far place longer than one to a near place', () => {
      // Arrange
      const from = clampViewBox({ x: 300, y: 300, width: 60, height: 0 })

      // Act
      const near = viewBoxFlight(from, { ...from, x: 320 })
      const far = viewBoxFlight(from, { ...from, x: 800 })

      // Assert
      expect(near.length).toBeGreaterThan(0)
      expect(far.length).toBeGreaterThan(2 * near.length)
   })
})
