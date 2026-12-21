import { COUNTRY_MAP_GEOMETRIES } from './country-boundaries'
import {
   COUNTRY_OPTIONS,
   evaluateAnswers,
   getCountry,
   isCountryCode,
   LearningFact,
} from './country-options'

describe('country catalog', () => {
   it('should list 49 unique countries in alphabetical order', () => {
      // Arrange
      const names = COUNTRY_OPTIONS.map((country) => country.name)

      // Assert
      expect(new Set(COUNTRY_OPTIONS.map((country) => country.code)).size).toBe(49)
      expect(names).toEqual([...names].sort((a, b) => a.localeCompare(b)))
   })

   it('should have exactly one map shape per catalog country', () => {
      // Arrange
      const mapCodes = COUNTRY_MAP_GEOMETRIES.map((geometry) => geometry.code)

      // Assert
      expect([...mapCodes].sort()).toEqual(COUNTRY_OPTIONS.map((country) => country.code).sort())
   })

   it.each([
      ['LT', true],
      ['XX', false],
      ['lt', false],
      ['toString', false],
   ])('should report whether %s is a catalog country code', (value, expected) => {
      // Act
      const result = isCountryCode(value)

      // Assert
      expect(result).toBe(expected)
   })
})

describe('evaluateAnswers', () => {
   it('should score each learning fact independently', () => {
      // Arrange
      const lithuania = getCountry('LT')
      const latvia = getCountry('LV')

      // Act
      const result = evaluateAnswers(lithuania, {
         [LearningFact.Flag]: latvia,
         [LearningFact.Name]: lithuania,
      })

      // Assert
      expect(result.correct).toEqual({ [LearningFact.Flag]: false, [LearningFact.Name]: true })
   })
})
