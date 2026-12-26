import { type ComponentFixture, TestBed } from '@angular/core/testing'
import { evaluateAnswers, getCountry, LearningFact } from '../data/country-options'
import { ScoreGrid } from './score-grid'

const LT = getCountry('LT')
const LV = getCountry('LV')
const EE = getCountry('EE')

function scoreOf(fixture: ComponentFixture<ScoreGrid>, title: string) {
   const section = fixture.nativeElement.querySelector(`[aria-label="${title}"]`)
   const number = (selector: string) =>
      section.querySelector(`${selector} .score-number`).textContent.trim()
   return { right: number('.is-right'), wrong: number('.is-wrong') }
}

describe('ScoreGrid', () => {
   it('should count right and wrong guesses for flags, country names and seas', async () => {
      // Arrange
      const fixture = TestBed.createComponent(ScoreGrid)
      fixture.componentRef.setInput('results', [
         evaluateAnswers(LT, { [LearningFact.Flag]: LT, [LearningFact.Name]: LT }),
         evaluateAnswers(LV, { [LearningFact.Flag]: LV, [LearningFact.Name]: EE }),
         evaluateAnswers(EE, { [LearningFact.Flag]: LV, [LearningFact.Name]: LV }),
      ])
      fixture.componentRef.setInput('completedSeas', { baltic: 'baltic', black: 'red' })

      // Act
      await fixture.whenStable()

      // Assert
      expect(scoreOf(fixture, 'Flags')).toEqual({ right: '2', wrong: '1' })
      expect(scoreOf(fixture, 'Countries')).toEqual({ right: '1', wrong: '2' })
      expect(scoreOf(fixture, 'Seas')).toEqual({ right: '1', wrong: '1' })
   })
})
