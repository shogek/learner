import { getCountry, LearningFact } from './country-options'
import { clearProgress, loadProgress, saveProgress } from './progress-storage'

const STORAGE_KEY = 'country-atlas.progress.v1'

describe('progress storage', () => {
   beforeEach(() => localStorage.clear())

   it('should restore saved answers', () => {
      // Arrange
      const answers = {
         [LearningFact.Flag]: getCountry('LV'),
         [LearningFact.Name]: getCountry('LT'),
      }

      // Act
      saveProgress({ countries: { LT: answers }, seas: { baltic: 'north' } })

      // Assert
      expect(loadProgress()).toEqual({ countries: { LT: answers }, seas: { baltic: 'north' } })
   })

   it('should keep the saved format that existing players already have', () => {
      // Arrange
      localStorage.setItem(
         STORAGE_KEY,
         JSON.stringify({
            version: 1,
            completedCountries: { LT: { flagCode: 'LV', countryCode: 'LT' } },
         }),
      )

      // Act
      const progress = loadProgress()

      // Assert
      expect(progress).toEqual({
         countries: {
            LT: { [LearningFact.Flag]: getCountry('LV'), [LearningFact.Name]: getCountry('LT') },
         },
         seas: {},
      })
   })

   it.each([
      ['corrupt JSON', '{'],
      ['an unknown version', JSON.stringify({ version: 2, completedCountries: {} })],
      [
         'an unknown country code',
         JSON.stringify({
            version: 1,
            completedCountries: { XX: { flagCode: 'LT', countryCode: 'LT' } },
         }),
      ],
      [
         'an unknown answer code',
         JSON.stringify({
            version: 1,
            completedCountries: { LT: { flagCode: 'XX', countryCode: 'LT' } },
         }),
      ],
      [
         'unknown seas',
         JSON.stringify({
            version: 1,
            completedCountries: {},
            completedSeas: { atlantis: 'baltic', baltic: 'atlantis', north: 3 },
         }),
      ],
   ])('should ignore %s', (_, stored) => {
      // Arrange
      localStorage.setItem(STORAGE_KEY, stored)

      // Act
      const progress = loadProgress()

      // Assert
      expect(progress).toEqual({ countries: {}, seas: {} })
   })

   it('should start without progress, and not fail to save, when the browser blocks storage', () => {
      // Arrange
      const storage = vi.spyOn(window, 'localStorage', 'get').mockImplementation(() => {
         throw new DOMException('Access is denied for this document.', 'SecurityError')
      })
      onTestFinished(() => storage.mockRestore())

      // Act
      const progress = loadProgress()

      // Assert
      expect(progress).toEqual({ countries: {}, seas: {} })
      expect(() => saveProgress({ countries: {}, seas: { baltic: 'baltic' } })).not.toThrow()
      expect(() => clearProgress()).not.toThrow()
   })

   it('should clear only the game progress', () => {
      // Arrange
      localStorage.setItem('other-app', 'keep')
      saveProgress({ countries: {}, seas: { baltic: 'baltic' } })

      // Act
      clearProgress()

      // Assert
      expect(localStorage.getItem(STORAGE_KEY)).toBeNull()
      expect(localStorage.getItem('other-app')).toBe('keep')
   })
})
