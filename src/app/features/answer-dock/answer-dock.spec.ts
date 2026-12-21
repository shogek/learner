import { type ComponentFixture, TestBed } from '@angular/core/testing'
import { type CountryAnswers, getCountry, LearningFact } from '../data/country-options'
import { AnswerDock } from './answer-dock'

async function renderDock(inputs: Record<string, unknown> = {}): Promise<{
   fixture: ComponentFixture<AnswerDock>
   submitted: CountryAnswers[]
}> {
   const fixture = TestBed.createComponent(AnswerDock)
   const submitted: CountryAnswers[] = []
   fixture.componentInstance.submitted.subscribe((answers) => submitted.push(answers))
   for (const [name, value] of Object.entries(inputs)) {
      fixture.componentRef.setInput(name, value)
   }
   await fixture.whenStable()
   return { fixture, submitted }
}

async function click(fixture: ComponentFixture<AnswerDock>, selector: string) {
   const element = fixture.nativeElement.querySelector(selector) as HTMLElement | null
   if (!element) {
      throw new Error(`No element matches ${selector}`)
   }
   element.click()
   await fixture.whenStable()
}

function query(fixture: ComponentFixture<AnswerDock>, selector: string) {
   return fixture.nativeElement.querySelector(selector) as HTMLElement | null
}

describe('AnswerDock', () => {
   it('should ask the player to tap a country when none is selected', async () => {
      // Act
      const { fixture } = await renderDock()

      // Assert
      expect(query(fixture, '.empty-dock')?.textContent).toContain('TAP A COUNTRY TO BEGIN')
   })

   it('should show nothing once every country is complete', async () => {
      // Act
      const { fixture } = await renderDock({ allCountriesCompleted: true })

      // Assert
      expect(query(fixture, '.empty-dock')).toBeNull()
      expect(query(fixture, '.answer-cards')).toBeNull()
   })

   it('should show Submit only after both answers are chosen', async () => {
      // Arrange
      const { fixture } = await renderDock({ selectedCountry: getCountry('LT') })

      // Act
      await click(fixture, 'button[aria-label="Choose flag"]')
      await click(fixture, '.picker-choice[aria-label="Latvia"]')

      // Assert
      expect(query(fixture, '.submit-button')).toBeNull()
   })

   it('should submit the chosen answers', async () => {
      // Arrange
      const { fixture, submitted } = await renderDock({ selectedCountry: getCountry('LT') })
      await click(fixture, 'button[aria-label="Choose flag"]')
      await click(fixture, '.picker-choice[aria-label="Latvia"]')
      await click(fixture, 'button[aria-label="Choose country"]')
      await click(fixture, '.picker-choice[aria-label="Lithuania"]')

      // Act
      await click(fixture, '.submit-button')

      // Assert
      expect(submitted).toEqual([
         { [LearningFact.Flag]: getCountry('LV'), [LearningFact.Name]: getCountry('LT') },
      ])
   })

   it('should discard the choices when another country is selected', async () => {
      // Arrange
      const { fixture } = await renderDock({ selectedCountry: getCountry('LT') })
      await click(fixture, 'button[aria-label="Choose flag"]')
      await click(fixture, '.picker-choice[aria-label="Latvia"]')

      // Act
      fixture.componentRef.setInput('selectedCountry', getCountry('EE'))
      await fixture.whenStable()

      // Assert
      expect(query(fixture, 'button[aria-label="Choose flag"]')).not.toBeNull()
   })
})
