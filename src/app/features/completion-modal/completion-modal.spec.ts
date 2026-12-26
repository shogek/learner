import { type ComponentFixture, TestBed } from '@angular/core/testing'
import { evaluateAnswers, getCountry, LearningFact } from '../data/country-options'
import { CompletionModal } from './completion-modal'

const LT = getCountry('LT')
const LV = getCountry('LV')
const EE = getCountry('EE')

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
   await fixture.whenStable()
   return { fixture, dismissals: () => dismissals }
}

function query(fixture: ComponentFixture<CompletionModal>, selector: string) {
   return fixture.nativeElement.querySelector(selector) as HTMLElement
}

function getDialog(fixture: ComponentFixture<CompletionModal>): HTMLDialogElement {
   return query(fixture, 'dialog') as HTMLDialogElement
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

   it('should show the right and wrong guesses', async () => {
      // Act
      const { fixture } = await renderModal()

      // Assert
      expect(query(fixture, 'app-score-grid').textContent).toContain('Countries')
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
