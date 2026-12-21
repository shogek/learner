import { getCountry, LearningFact } from './country-options'
import { clearProgress, loadCompletedCountries, saveCompletedCountries } from './progress-storage'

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
      saveCompletedCountries({ LT: answers })

      // Assert
      expect(loadCompletedCountries()).toEqual({ LT: answers })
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
      const completed = loadCompletedCountries()

      // Assert
      expect(completed).toEqual({
         LT: { [LearningFact.Flag]: getCountry('LV'), [LearningFact.Name]: getCountry('LT') },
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
   ])('should ignore %s', (_, stored) => {
      // Arrange
      localStorage.setItem(STORAGE_KEY, stored)

      // Act
      const completed = loadCompletedCountries()

      // Assert
      expect(completed).toEqual({})
   })

   it('should clear only the game progress', () => {
      // Arrange
      localStorage.setItem('other-app', 'keep')
      saveCompletedCountries({
         LT: { [LearningFact.Flag]: getCountry('LT'), [LearningFact.Name]: getCountry('LT') },
      })

      // Act
      clearProgress()

      // Assert
      expect(localStorage.getItem(STORAGE_KEY)).toBeNull()
      expect(localStorage.getItem('other-app')).toBe('keep')
   })
})
