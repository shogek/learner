import { SEA_MAP_GEOMETRIES } from './country-boundaries'
import { SEA_OPTIONS } from './sea-options'

describe('sea catalog', () => {
   it('should list 29 seas in alphabetical order', () => {
      // Arrange
      const names = SEA_OPTIONS.map((sea) => sea.name)

      // Assert
      expect(new Set(names).size).toBe(29)
      expect(names).toEqual([...names].sort((a, b) => a.localeCompare(b)))
   })

   it('should have exactly one map position per sea', () => {
      // Assert
      expect(SEA_MAP_GEOMETRIES.map((sea) => sea.code)).toEqual(SEA_OPTIONS.map((sea) => sea.code))
   })
})
