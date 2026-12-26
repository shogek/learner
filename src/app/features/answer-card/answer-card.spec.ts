import { collect, get, query, render, tap } from '../../../test-helpers'
import { getCountry, LearningFact } from '../data/country-options'
import { AnswerCard } from './answer-card'

describe('AnswerCard', () => {
   it.each([
      [LearningFact.Flag, '.flag-card', 'Choose a flag'],
      [LearningFact.Name, '.name-card', 'Choose a name'],
   ])('should ask for a %s while none is chosen', async (fact, card, text) => {
      // Act
      const fixture = await render(AnswerCard, { fact, title: 'Title' })

      // Assert
      expect(get(fixture, `${card} h2`).textContent).toBe('Title')
      expect(get(fixture, `${card} button`).textContent).toBe(text)
      expect(query(fixture, '.has-choice')).toBeNull()
   })

   it('should show only the chosen flag, without its country name', async () => {
      // Act
      const fixture = await render(AnswerCard, {
         fact: LearningFact.Flag,
         title: 'Flag',
         choice: getCountry('LT'),
      })

      // Assert
      expect(get(fixture, '.has-choice').textContent).toBe('🇱🇹')
   })

   it('should show the chosen name', async () => {
      // Act
      const fixture = await render(AnswerCard, {
         fact: LearningFact.Name,
         title: 'Country',
         choice: getCountry('LT'),
      })

      // Assert
      expect(get(fixture, '.has-choice').textContent).toBe('Lithuania')
   })

   it('should ask for a choice when it is tapped', async () => {
      // Arrange
      const fixture = await render(AnswerCard, { fact: LearningFact.Name, title: 'Country' })
      const requests = collect(fixture.componentInstance.choose)

      // Act
      await tap(fixture, 'button')

      // Assert
      expect(requests).toHaveLength(1)
   })
})
