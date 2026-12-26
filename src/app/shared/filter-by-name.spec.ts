import { COUNTRY_OPTIONS } from '../features/data/country-options'
import { SEA_OPTIONS } from '../features/data/sea-options'
import { filterByName } from './filter-by-name'

describe('filterByName', () => {
   it.each([
      ['whatever the case, accents and spaces around it', ' TURK', ['Türkiye', 'Turkmenistan']],
      ['by any part of the name', 'republic', ['Czech Republic']],
      ['by the Lithuanian name', 'Vokietija', ['Germany']],
      ['by the Lithuanian name without its accents', 'pietu kor', ['South Korea']],
      ['by another English name', 'england', ['United Kingdom']],
      ['by another Lithuanian name', 'gruzija', ['Georgia']],
   ])('should find countries %s', (_, text, expected) => {
      // Act
      const found = filterByName(COUNTRY_OPTIONS, text)

      // Assert
      expect(found.map(({ name }) => name)).toEqual(expected)
   })

   it('should find seas, which have no other names', () => {
      // Act
      const found = filterByName(SEA_OPTIONS, 'juodoji jura')

      // Assert
      expect(found.map(({ name }) => name)).toEqual(['Black Sea'])
   })

   it('should keep every option while there is no text', () => {
      // Assert
      expect(filterByName(SEA_OPTIONS, ' ')).toEqual(SEA_OPTIONS)
   })
})
