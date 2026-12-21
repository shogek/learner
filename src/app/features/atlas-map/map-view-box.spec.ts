import { COUNTRY_MAP_VIEWBOX } from '../data/country-boundaries'
import {
   clampViewBox,
   clientPointToMap,
   MIN_MAP_WIDTH,
   panViewBox,
   viewBoxAroundPoint,
} from './map-view-box'

// Same aspect ratio as the map, so there is no letterboxing: 1 map unit = 1 pixel at full view.
const RECT = {
   left: 10,
   top: 20,
   width: COUNTRY_MAP_VIEWBOX.width,
   height: COUNTRY_MAP_VIEWBOX.height,
}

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

   it('should move the view opposite to the drag', () => {
      // Arrange
      const start = clampViewBox({ x: 100, y: 100, width: 200, height: 0 })

      // Act
      const panned = panViewBox(RECT, start, 76.5, 0)

      // Assert
      expect(panned.x).toBeCloseTo(80)
      expect(panned.y).toBeCloseTo(start.y)
   })
})
