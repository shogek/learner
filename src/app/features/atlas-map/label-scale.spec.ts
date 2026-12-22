import { COUNTRY_MAP_VIEWBOX } from '../data/country-boundaries'
import { labelScale } from './label-scale'
import { MIN_MAP_WIDTH } from './map-view-box'

// About the size of a label with a short name, such as Iceland's; its half-diagonal is ~72.5 units.
const LABEL = { width: 140, height: 38 }
const FULL_VIEW = COUNTRY_MAP_VIEWBOX.width
const FOCUS_WIDTH = 44
/** The scale that keeps a label at its usual on-screen size for a given view width. */
const screenScale = (viewBoxWidth: number) => (1.169 * viewBoxWidth) / COUNTRY_MAP_VIEWBOX.width
/** The largest scale that keeps the label inside a circle of `radius` map units. */
const fitScale = (radius: number) => (2 * radius) / Math.hypot(LABEL.width, LABEL.height)
const country = (labelRadius: number) => ({ labelRadius, focusWidth: FOCUS_WIDTH })

describe('labelScale', () => {
   it('should fill the room the country has around the label', () => {
      // Act
      const scale = labelScale(FULL_VIEW, country(100), LABEL)

      // Assert
      expect(scale).toBeCloseTo(fitScale(100))
   })

   it('should keep the same map size when zoomed in, so the label grows on screen', () => {
      // Act
      const fullView = labelScale(FULL_VIEW, country(100), LABEL)
      const zoomedIn = labelScale(FULL_VIEW / 2, country(100), LABEL)

      // Assert
      expect(zoomedIn).toBeCloseTo(fitScale(100))
      expect(zoomedIn).toBe(fullView)
   })

   it('should stop growing at three times the usual on-screen size', () => {
      // Act
      const scale = labelScale(MIN_MAP_WIDTH, country(100), LABEL)

      // Assert
      expect(scale).toBeCloseTo(3 * screenScale(MIN_MAP_WIDTH))
      expect(scale).toBeLessThan(fitScale(100))
   })

   it('should hide the label when fitting it would make it unreadable', () => {
      // Act
      const scale = labelScale(FULL_VIEW, country(11), LABEL)

      // Assert
      expect(scale).toBeNull()
   })

   it('should show the same label once zoomed in far enough', () => {
      // Act
      const scale = labelScale(100, country(11), LABEL)

      // Assert
      expect(scale).toBeCloseTo(fitScale(11))
   })

   it('should hide the label of a country too small to ever fit it until zoomed in to that country', () => {
      // Act
      const scale = labelScale(FOCUS_WIDTH + 1, country(0.1), LABEL)

      // Assert
      expect(scale).toBeNull()
   })

   it('should float the label of a country too small to ever fit it at the usual size once zoomed in to it', () => {
      // Act
      const scale = labelScale(FOCUS_WIDTH, country(0.1), LABEL)

      // Assert
      expect(scale).toBeCloseTo(screenScale(FOCUS_WIDTH))
   })

   it('should float the label of a country that fits it only below the usual size at maximum zoom', () => {
      // Act
      const scale = labelScale(MIN_MAP_WIDTH, country(1.2), LABEL)

      // Assert
      expect(fitScale(1.2)).toBeGreaterThan(0.75 * screenScale(MIN_MAP_WIDTH))
      expect(scale).toBeCloseTo(3 * screenScale(MIN_MAP_WIDTH))
   })

   it('should grow the floating label on screen when zoomed in further, up to three times the usual size', () => {
      // Act
      const zoomedIn = labelScale(FOCUS_WIDTH / 2, country(0.1), LABEL)
      const maxZoom = labelScale(MIN_MAP_WIDTH, country(0.1), LABEL)

      // Assert
      expect(zoomedIn).toBeCloseTo(screenScale(FOCUS_WIDTH))
      expect(maxZoom).toBeCloseTo(3 * screenScale(MIN_MAP_WIDTH))
   })
})
