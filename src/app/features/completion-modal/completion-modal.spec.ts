import { type ComponentFixture, TestBed } from '@angular/core/testing'
import { evaluateAnswers, getCountry, LearningFact } from '../data/country-options'
import { CompletionModal } from './completion-modal'

const LT = getCountry('LT')
const LV = getCountry('LV')
const EE = getCountry('EE')

// Flags: 2 right, 1 wrong. Names: 1 right, 2 wrong.
const RESULTS = [
   evaluateAnswers(LT, { [LearningFact.Flag]: LT, [LearningFact.Name]: LT }),
   evaluateAnswers(LV, { [LearningFact.Flag]: LV, [LearningFact.Name]: EE }),
   evaluateAnswers(EE, { [LearningFact.Flag]: LV, [LearningFact.Name]: LV }),
]

async function renderModal() {
   const fixture = TestBed.createComponent(CompletionModal)
   let dismissals = 0
   fixture.componentInstance.dismissed.subscribe(() => dismissals++)
   fixture.componentRef.setInput('results', RESULTS)
   fixture.componentRef.setInput('completedSeas', { baltic: 'baltic', black: 'red', red: 'red' })
   fixture.componentRef.setInput('totalCountries', 3)
   await fixture.whenStable()
   return { fixture, dismissals: () => dismissals }
}

function query(fixture: ComponentFixture<CompletionModal>, selector: string) {
   return fixture.nativeElement.querySelector(selector) as HTMLElement
}

function getDialog(fixture: ComponentFixture<CompletionModal>): HTMLDialogElement {
   return query(fixture, 'dialog') as HTMLDialogElement
}

function scoreOf(fixture: ComponentFixture<CompletionModal>, sectionId: string) {
   const section = query(fixture, `[aria-labelledby="${sectionId}"]`)
   const numbers = (selector: string) =>
      section.querySelector(`${selector} .score-number`)?.textContent?.trim()
   return { right: numbers('.is-right'), wrong: numbers('.is-wrong') }
}

describe('CompletionModal', () => {
   it('should open as a modal dialog after rendering', async () => {
      // Act
      const { fixture } = await renderModal()

      // Assert
      expect(getDialog(fixture).open).toBe(true)
      expect(getDialog(fixture).getAttribute('aria-labelledby')).toBe('completion-title')
   })

   it('should show how many countries were finished', async () => {
      // Act
      const { fixture } = await renderModal()

      // Assert
      expect(query(fixture, '.completion-copy').textContent).toContain(
         'You finished all 3 countries and 3 seas.',
      )
   })

   it('should show right and wrong scores per fact', async () => {
      // Act
      const { fixture } = await renderModal()

      // Assert
      expect(scoreOf(fixture, 'flag-score-title')).toEqual({ right: '2', wrong: '1' })
      expect(scoreOf(fixture, 'country-score-title')).toEqual({ right: '1', wrong: '2' })
      expect(scoreOf(fixture, 'sea-score-title')).toEqual({ right: '2', wrong: '1' })
   })

   it('should dismiss when the backdrop is clicked', async () => {
      // Arrange
      const { fixture, dismissals } = await renderModal()

      // Act
      getDialog(fixture).click()

      // Assert
      expect(dismissals()).toBe(1)
   })

   it('should not dismiss when the card is clicked', async () => {
      // Arrange
      const { fixture, dismissals } = await renderModal()

      // Act
      query(fixture, '.completion-card').click()

      // Assert
      expect(dismissals()).toBe(0)
   })

   it('should dismiss on Escape without the browser closing it first', async () => {
      // Arrange
      const { fixture, dismissals } = await renderModal()
      const event = new KeyboardEvent('keydown', { key: 'Escape', cancelable: true })

      // Act
      getDialog(fixture).dispatchEvent(event)

      // Assert
      expect(dismissals()).toBe(1)
      expect(event.defaultPrevented).toBe(true)
   })
})
