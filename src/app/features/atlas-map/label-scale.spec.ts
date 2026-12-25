import { COUNTRY_MAP_VIEWBOX } from '../data/country-boundaries'
import { labelScale, SCREEN_LABEL_SCALE, seaMarkerScale, seaNameScale } from './label-scale'
import { MIN_MAP_WIDTH } from './map-view-box'

const FULL_VIEW = COUNTRY_MAP_VIEWBOX.width
const FOCUS_WIDTH = 44
/** The scale that keeps a label at its usual on-screen size for a given view width. */
const screenScale = (viewBoxWidth: number) => SCREEN_LABEL_SCALE * viewBoxWidth
/** Room for a label a little larger than usual at full view. */
const ROOMY_FIT = 2
/** Room for a label too small to read at full view, but readable once zoomed in. */
const SMALL_FIT = 0.15
/** Room for a label too small to read even at maximum zoom. */
const TINY_FIT = 0.0014

describe('labelScale', () => {
   it('should fill the room the country has around the label', () => {
      // Act
      const scale = labelScale(FULL_VIEW, FOCUS_WIDTH, ROOMY_FIT)

      // Assert
      expect(scale).toBe(ROOMY_FIT)
   })

   it('should keep the same map size when zoomed in, so the label grows on screen', () => {
      // Act
      const zoomedIn = labelScale(FULL_VIEW / 2, FOCUS_WIDTH, ROOMY_FIT)

      // Assert
      expect(zoomedIn).toBe(ROOMY_FIT)
   })

   it('should stop growing at three times the usual on-screen size', () => {
      // Act
      const scale = labelScale(MIN_MAP_WIDTH, FOCUS_WIDTH, ROOMY_FIT)

      // Assert
      expect(scale).toBeCloseTo(3 * screenScale(MIN_MAP_WIDTH))
      expect(scale).toBeLessThan(ROOMY_FIT)
   })

   it('should hide the label when fitting it would make it unreadable', () => {
      // Act
      const scale = labelScale(FULL_VIEW, FOCUS_WIDTH, SMALL_FIT)

      // Assert
      expect(scale).toBeNull()
   })

   it('should show the same label once zoomed in far enough', () => {
      // Act
      const scale = labelScale(100, FOCUS_WIDTH, SMALL_FIT)

      // Assert
      expect(scale).toBe(SMALL_FIT)
   })

   it('should hide the label of a country too small to ever fit it until zoomed in to that country', () => {
      // Act
      const scale = labelScale(FOCUS_WIDTH + 1, FOCUS_WIDTH, TINY_FIT)

      // Assert
      expect(scale).toBeNull()
   })

   it('should float the label of a country too small to ever fit it at the usual size once zoomed in to it', () => {
      // Act
      const scale = labelScale(FOCUS_WIDTH, FOCUS_WIDTH, TINY_FIT)

      // Assert
      expect(scale).toBeCloseTo(screenScale(FOCUS_WIDTH))
   })

   it('should float the label of a country that fits it only below the usual size at maximum zoom', () => {
      // Arrange
      const fitScale = 0.9 * screenScale(MIN_MAP_WIDTH)

      // Act
      const scale = labelScale(MIN_MAP_WIDTH, FOCUS_WIDTH, fitScale)

      // Assert
      expect(fitScale).toBeGreaterThan(0.75 * screenScale(MIN_MAP_WIDTH))
      expect(scale).toBeCloseTo(3 * screenScale(MIN_MAP_WIDTH))
   })

   it('should grow the floating label on screen when zoomed in further, up to three times the usual size', () => {
      // Act
      const zoomedIn = labelScale(FOCUS_WIDTH / 2, FOCUS_WIDTH, TINY_FIT)
      const maxZoom = labelScale(MIN_MAP_WIDTH, FOCUS_WIDTH, TINY_FIT)

      // Assert
      expect(zoomedIn).toBeCloseTo(screenScale(FOCUS_WIDTH))
      expect(maxZoom).toBeCloseTo(3 * screenScale(MIN_MAP_WIDTH))
   })
})

describe('seaMarkerScale', () => {
   it('should hide a marker while the sea is too small to hold it', () => {
      // Assert
      expect(seaMarkerScale(1.9, 0.5)).toBeNull()
      expect(seaMarkerScale(2, 0.5)).toBe(0.5)
   })

   it('should keep the marker the same size on screen when zoomed in further', () => {
      // Assert
      expect(seaMarkerScale(10, 0.5)).toBe(0.1)
   })
})

describe('seaNameScale', () => {
   it('should hide a name while its text would be smaller than 13 px', () => {
      // Assert
      expect(seaNameScale(12.9 / 15, 1)).toBeNull()
      expect(seaNameScale(13 / 15, 1)).toBe(1)
   })

   it('should stop growing on screen at 21 px text', () => {
      // Assert
      expect(seaNameScale(10, 1)).toBeCloseTo(0.14)
   })
})
