import { COUNTRY_OPTIONS, type CountryCode } from '../data/country-options'
import { nearbyCountries } from './nearby-countries'

const NONE: ReadonlySet<CountryCode> = new Set()

function codes(target: CountryCode, unavailable = NONE): CountryCode[] {
   return nearbyCountries(target, unavailable).map((country) => country.code)
}

describe('nearbyCountries', () => {
   it('should offer 28 different countries including the target, for every country', () => {
      for (const { code } of COUNTRY_OPTIONS) {
         // Act
         const offered = codes(code)

         // Assert
         expect(new Set(offered).size, code).toBe(28)
         expect(offered, code).toContain(code)
      }
   })

   it('should offer the countries around the target and not the far ones', () => {
      // Act
      const offered = codes('LA')

      // Assert
      expect(offered).toEqual(expect.arrayContaining(['TH', 'VN', 'KH', 'MM', 'CN']))
      expect(offered).not.toContain('PT')
   })

   it('should measure to the border, so a large neighbour with a far centre is offered', () => {
      // Assert
      expect(codes('EE')).toContain('RU')
      expect(codes('LT')).toContain('RU')
   })

   it('should offer every land neighbour, however far from the centre the border is', () => {
      // Act
      const offered = codes('RU')

      // Assert
      expect(offered).toHaveLength(28)
      expect(offered).toEqual(
         expect.arrayContaining([
            ...['NO', 'FI', 'EE', 'LV', 'LT', 'PL', 'BY'],
            ...['UA', 'GE', 'AZ', 'KZ', 'CN', 'MN', 'KP'],
         ]),
      )
   })

   it('should reach further out in place of unavailable countries', () => {
      // Arrange
      const unavailable = new Set<CountryCode>(codes('LT').filter((code) => code !== 'LT'))

      // Act
      const offered = codes('LT', unavailable)

      // Assert
      expect(offered).toHaveLength(28)
      expect(offered).toContain('LT')
      expect(offered.filter((code) => unavailable.has(code))).toEqual([])
   })

   it('should offer all that is left once fewer than 28 countries are available', () => {
      // Arrange
      const left = new Set<CountryCode>(['IS', 'JP', 'LT'])
      const unavailable = new Set(
         COUNTRY_OPTIONS.map((country) => country.code).filter((code) => !left.has(code)),
      )

      // Assert
      expect(codes('LT', unavailable)).toEqual(['IS', 'JP', 'LT'])
   })

   it('should list the countries in catalog order', () => {
      // Act
      const offered = nearbyCountries('LT', NONE)

      // Assert
      expect(offered).toEqual(COUNTRY_OPTIONS.filter((country) => offered.includes(country)))
   })
})
