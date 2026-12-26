import { COUNTRY_MAP_GEOMETRIES } from './country-boundaries'
import {
   COUNTRY_OPTIONS,
   evaluateAnswers,
   getCountry,
   isCountryCode,
   LearningFact,
} from './country-options'

describe('country catalog', () => {
   it('should list 89 unique countries in alphabetical order', () => {
      // Arrange
      const names = COUNTRY_OPTIONS.map((country) => country.name)

      // Assert
      expect(new Set(COUNTRY_OPTIONS.map((country) => country.code)).size).toBe(89)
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
   it('should score each learning fact independently, and keep the answers', () => {
      // Arrange
      const lithuania = getCountry('LT')
      const answers = { [LearningFact.Flag]: getCountry('LV'), [LearningFact.Name]: lithuania }

      // Act
      const result = evaluateAnswers(lithuania, answers)

      // Assert
      expect(result).toEqual({
         targetCountry: lithuania,
         answers,
         correct: { [LearningFact.Flag]: false, [LearningFact.Name]: true },
      })
   })
})
