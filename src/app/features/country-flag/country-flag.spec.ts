import { countryCodeToFlagEmoji } from './country-flag'

describe('countryCodeToFlagEmoji', () => {
   it.each([
      ['LT', '🇱🇹'],
      ['gb', '🇬🇧'],
   ])('should turn %s into %s', (code, emoji) => {
      // Act
      const result = countryCodeToFlagEmoji(code)

      // Assert
      expect(result).toBe(emoji)
   })
})
