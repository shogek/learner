import { LABEL_LAYOUT } from '@features/atlas-map/label-layout'
import { LABEL_INPUTS } from './country-boundaries'
import { COUNTRY_NAMES } from './country-names'
import { SEA_NAMES } from './sea-names'

describe('country-boundaries', () => {
   it('should have labels fitted for the current names and label layout', () => {
      // Assert
      expect(LABEL_INPUTS, 'Run npm run generate:boundaries (see docs/map-data.md).').toEqual({
         names: COUNTRY_NAMES,
         seaNames: SEA_NAMES,
         layout: LABEL_LAYOUT,
      })
   })
})
