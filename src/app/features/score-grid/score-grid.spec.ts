import { getAll, render, resultOf } from '../../../test-helpers'
import { ScoreGrid } from './score-grid'

describe('ScoreGrid', () => {
   it('should count right and wrong guesses for flags, country names and seas', async () => {
      // Act
      const fixture = await render(ScoreGrid, {
         results: [
            resultOf('LT'),
            resultOf('LV', { name: 'EE' }),
            resultOf('EE', { flag: 'LV', name: 'LV' }),
         ],
         completedSeas: { baltic: 'baltic', black: 'red', red: 'black' },
      })

      // Assert
      const scores = getAll(fixture, '.score-category').map((category) => category.textContent)
      expect(scores).toEqual(['Flags2right1wrong', 'Countries1right2wrong', 'Seas1right2wrong'])
   })
})
