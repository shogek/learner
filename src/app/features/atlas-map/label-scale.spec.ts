import { COUNTRY_MAP_GEOMETRIES, COUNTRY_MAP_VIEWBOX } from '@features/data/country-boundaries'
import { LABEL_LAYOUT } from './label-layout'
import {
   labelScale,
   SCREEN_LABEL_SCALE,
   seaMarkerScale,
   seaNameScale,
   selectionWidth,
} from './label-scale'
import { MIN_MAP_WIDTH, viewBoxShowing } from './map-view-box'

const FULL_VIEW = COUNTRY_MAP_VIEWBOX.width
const FOCUS_WIDTH = 44
/** The map's width on screen, in pixels. */
const PHONE = 366
const DESKTOP = 1200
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
      const scale = labelScale(FULL_VIEW, FOCUS_WIDTH, ROOMY_FIT, PHONE)

      // Assert
      expect(scale).toBe(ROOMY_FIT)
   })

   it('should keep the same map size when zoomed in, so the label grows on screen', () => {
      // Act
      const zoomedIn = labelScale(FULL_VIEW / 2, FOCUS_WIDTH, ROOMY_FIT, PHONE)

      // Assert
      expect(zoomedIn).toBe(ROOMY_FIT)
   })

   it('should stop growing at three times the usual on-screen size', () => {
      // Act
      const scale = labelScale(MIN_MAP_WIDTH, FOCUS_WIDTH, ROOMY_FIT, PHONE)

      // Assert
      expect(scale).toBeCloseTo(3 * screenScale(MIN_MAP_WIDTH))
      expect(scale).toBeLessThan(ROOMY_FIT)
   })

   it('should hide the label when fitting it would make it unreadable', () => {
      // Act
      const scale = labelScale(FULL_VIEW, FOCUS_WIDTH, SMALL_FIT, PHONE)

      // Assert
      expect(scale).toBeNull()
   })

   it('should show the same label once zoomed in far enough', () => {
      // Act
      const scale = labelScale(100, FOCUS_WIDTH, SMALL_FIT, PHONE)

      // Assert
      expect(scale).toBe(SMALL_FIT)
   })

   it('should hide the label of a country too small to ever fit it until zoomed in to that country', () => {
      // Act
      const scale = labelScale(FOCUS_WIDTH + 1, FOCUS_WIDTH, TINY_FIT, PHONE)

      // Assert
      expect(scale).toBeNull()
   })

   it('should float the label of a country too small to ever fit it at the usual size once zoomed in to it', () => {
      // Act
      const scale = labelScale(FOCUS_WIDTH, FOCUS_WIDTH, TINY_FIT, PHONE)

      // Assert
      expect(scale).toBeCloseTo(screenScale(FOCUS_WIDTH))
   })

   it('should float the label of a country that fits it only below the usual size at maximum zoom', () => {
      // Arrange
      const fitScale = 0.9 * screenScale(MIN_MAP_WIDTH)

      // Act
      const scale = labelScale(MIN_MAP_WIDTH, FOCUS_WIDTH, fitScale, PHONE)

      // Assert
      expect(fitScale).toBeGreaterThan(0.75 * screenScale(MIN_MAP_WIDTH))
      expect(scale).toBeCloseTo(3 * screenScale(MIN_MAP_WIDTH))
   })

   it('should grow the floating label on screen when zoomed in further, up to three times the usual size', () => {
      // Act
      const zoomedIn = labelScale(FOCUS_WIDTH / 2, FOCUS_WIDTH, TINY_FIT, PHONE)
      const maxZoom = labelScale(MIN_MAP_WIDTH, FOCUS_WIDTH, TINY_FIT, PHONE)

      // Assert
      expect(zoomedIn).toBeCloseTo(screenScale(FOCUS_WIDTH))
      expect(maxZoom).toBeCloseTo(3 * screenScale(MIN_MAP_WIDTH))
   })

   describe('on a desktop', () => {
      /** The scale that gives a label text of this many pixels. */
      const scaleFor = (textPx: number, viewBoxWidth: number) =>
         ((textPx / LABEL_LAYOUT.fontSize) * viewBoxWidth) / DESKTOP

      it('should hide a label while its text would be smaller than 9 px', () => {
         // Arrange
         const tooSmall = scaleFor(8.9, FULL_VIEW)
         const readable = scaleFor(9.1, FULL_VIEW)

         // Assert
         expect(labelScale(FULL_VIEW, FOCUS_WIDTH, tooSmall, DESKTOP)).toBeNull()
         expect(labelScale(FULL_VIEW, FOCUS_WIDTH, readable, DESKTOP)).toBe(readable)
      })

      it('should stop growing at 36 px text', () => {
         // Act
         const scale = labelScale(MIN_MAP_WIDTH, FOCUS_WIDTH, ROOMY_FIT, DESKTOP)

         // Assert
         expect(scale).toBeCloseTo(scaleFor(36, MIN_MAP_WIDTH), 4)
      })

      it('should float the label of a country that is too small for it on a phone, with 12 px text', () => {
         // Arrange
         const fitScale = 0.9 * screenScale(MIN_MAP_WIDTH)

         // Act
         const scale = labelScale(FOCUS_WIDTH, FOCUS_WIDTH, fitScale, DESKTOP)

         // Assert
         expect(scale).toBeCloseTo(scaleFor(12, FOCUS_WIDTH), 4)
      })
   })
})

describe('selectionWidth', () => {
   it('should keep the focus width where the label has its usual size there', () => {
      // Act
      const width = selectionWidth(FOCUS_WIDTH, screenScale(FOCUS_WIDTH + 1), PHONE)

      // Assert
      expect(width).toBe(FOCUS_WIDTH)
   })

   it('should zoom in closer until the label has its usual size', () => {
      // Act
      const width = selectionWidth(FOCUS_WIDTH, screenScale(30), PHONE)

      // Assert
      expect(width).toBeCloseTo(30)
   })

   it('should zoom in less on a desktop, where the same label is larger on screen', () => {
      // Assert
      expect(selectionWidth(FOCUS_WIDTH, 0.02, PHONE)).toBeCloseTo(13.09)
      expect(selectionWidth(FOCUS_WIDTH, 0.02, DESKTOP)).toBeCloseTo(30)
   })

   it('should keep the focus width of a country whose label floats', () => {
      // Act
      const width = selectionWidth(FOCUS_WIDTH, TINY_FIT, PHONE)

      // Assert
      expect(width).toBe(FOCUS_WIDTH)
   })

   it('should make the label of every country show on a phone, but for the Philippines, which would not fit', () => {
      // Arrange
      const phone = { left: 0, top: 0, width: PHONE, height: 471 }

      // Act
      const withoutLabel = COUNTRY_MAP_GEOMETRIES.filter(({ bounds, focusWidth, label }) => {
         const width = selectionWidth(focusWidth, label.fitScale, PHONE)
         const view = viewBoxShowing(phone, COUNTRY_MAP_VIEWBOX, bounds, width)
         return labelScale(view.width, focusWidth, label.fitScale, PHONE) === null
      })

      // Assert
      expect(withoutLabel.map(({ code }) => code)).toEqual(['PH'])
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
