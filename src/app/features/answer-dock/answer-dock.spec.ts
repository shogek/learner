import { type ComponentFixture } from '@angular/core/testing'
import { choice, collect, get, getAll, query, render, setInputs, tap } from '../../../test-helpers'
import { getCountry, LearningFact } from '../data/country-options'
import { AnswerDock } from './answer-dock'

async function choose(fixture: ComponentFixture<AnswerDock>, card: string, name: string) {
   await tap(fixture, `${card} button`)
   await tap(fixture, choice(fixture, name))
}

describe('AnswerDock', () => {
   it.each([
      ['TAP A COUNTRY OR SEA', {}],
      ['TAP A COUNTRY', { allSeasCompleted: true }],
      ['TAP A SEA TO FINISH', { allCountriesCompleted: true }],
   ])(
      'should say "%s" and offer a random one while no country is selected',
      async (text, inputs) => {
         // Arrange
         const fixture = await render(AnswerDock, inputs)
         const randomPicks = collect(fixture.componentInstance.randomPickRequested)

         // Act
         await tap(fixture, '.empty-dock')

         // Assert
         expect(getAll(fixture, '.empty-dock > *').map((line) => line.textContent)).toEqual([
            text,
            'or tap here for a random one',
         ])
         expect(randomPicks).toHaveLength(1)
      },
   )

   it('should show nothing once every country and sea is complete', async () => {
      // Act
      const fixture = await render(AnswerDock, {
         allCountriesCompleted: true,
         allSeasCompleted: true,
      })

      // Assert
      expect(get(fixture, '.answer-dock').childElementCount).toBe(0)
   })

   it('should enable Submit only after both answers are chosen', async () => {
      // Arrange
      const fixture = await render(AnswerDock, { selectedCountry: getCountry('LT') })
      const submit = get<HTMLButtonElement>(fixture, '.submit-button')
      const withNoAnswer = submit.disabled

      // Act
      await choose(fixture, '.flag-card', 'Latvia')
      const withFlagOnly = submit.disabled
      await choose(fixture, '.name-card', 'Latvia')

      // Assert
      expect(withNoAnswer).toBe(true)
      expect(withFlagOnly).toBe(true)
      expect(submit.disabled).toBe(false)
   })

   it('should submit the chosen answers', async () => {
      // Arrange
      const fixture = await render(AnswerDock, { selectedCountry: getCountry('LT') })
      const submitted = collect(fixture.componentInstance.submitted)
      await choose(fixture, '.flag-card', 'Latvia')
      await choose(fixture, '.name-card', 'Lithuania')

      // Act
      await tap(fixture, '.submit-button')

      // Assert
      expect(submitted).toEqual([
         { [LearningFact.Flag]: getCountry('LV'), [LearningFact.Name]: getCountry('LT') },
      ])
   })

   it('should highlight the earlier choice when its picker opens again', async () => {
      // Arrange
      const fixture = await render(AnswerDock, { selectedCountry: getCountry('LT') })
      await choose(fixture, '.flag-card', 'Latvia')

      // Act
      await tap(fixture, '.flag-card button')

      // Assert
      expect(getAll(fixture, '.is-selected')).toEqual([choice(fixture, 'Latvia')])
   })

   it('should discard the choices when another country is selected', async () => {
      // Arrange
      const fixture = await render(AnswerDock, { selectedCountry: getCountry('LT') })
      await choose(fixture, '.flag-card', 'Latvia')

      // Act
      await setInputs(fixture, { selectedCountry: getCountry('EE') })

      // Assert
      expect(query(fixture, '.has-choice')).toBeNull()
   })
})
