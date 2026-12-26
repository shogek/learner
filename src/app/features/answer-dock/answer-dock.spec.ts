import { type ComponentFixture, TestBed } from '@angular/core/testing'
import { type CountryAnswers, getCountry, LearningFact } from '../data/country-options'
import { AnswerDock } from './answer-dock'

async function renderDock(inputs: Record<string, unknown> = {}): Promise<{
   fixture: ComponentFixture<AnswerDock>
   submitted: CountryAnswers[]
   randomPicks: () => number
}> {
   const fixture = TestBed.createComponent(AnswerDock)
   const submitted: CountryAnswers[] = []
   let randomPicks = 0
   fixture.componentInstance.submitted.subscribe((answers) => submitted.push(answers))
   fixture.componentInstance.randomPickRequested.subscribe(() => randomPicks++)
   for (const [name, value] of Object.entries(inputs)) {
      fixture.componentRef.setInput(name, value)
   }
   await fixture.whenStable()
   return { fixture, submitted, randomPicks: () => randomPicks }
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
   it('should ask the player to tap a country or sea when no country is selected', async () => {
      // Act
      const { fixture } = await renderDock()

      // Assert
      expect(query(fixture, '.empty-dock')?.textContent).toBe('TAP A COUNTRY OR SEA TO BEGIN')
   })

   it('should not ask for a sea once every sea is complete', async () => {
      // Act
      const { fixture } = await renderDock({ allSeasCompleted: true })

      // Assert
      expect(query(fixture, '.empty-dock')?.textContent).toBe('TAP A COUNTRY TO BEGIN')
   })

   it('should point to the seas once every country is complete', async () => {
      // Act
      const { fixture } = await renderDock({ allCountriesCompleted: true })

      // Assert
      expect(query(fixture, '.empty-dock')?.textContent).toContain('GUESS THE SEAS TO FINISH')
   })

   it('should ask for a random pick when the prompt is clicked', async () => {
      // Arrange
      const { fixture, randomPicks } = await renderDock()

      // Act
      await click(fixture, 'button.empty-dock')

      // Assert
      expect(randomPicks()).toBe(1)
      expect(query(fixture, '.empty-dock')?.title).toBe('Pick a random one')
   })

   it('should ask for a random pick when the seas prompt is clicked', async () => {
      // Arrange
      const { fixture, randomPicks } = await renderDock({ allCountriesCompleted: true })

      // Act
      await click(fixture, 'button.empty-dock')

      // Assert
      expect(randomPicks()).toBe(1)
   })

   it('should show nothing once every country and sea is complete', async () => {
      // Act
      const { fixture } = await renderDock({ allCountriesCompleted: true, allSeasCompleted: true })

      // Assert
      expect(query(fixture, '.empty-dock')).toBeNull()
      expect(query(fixture, '.answer-cards')).toBeNull()
   })

   it('should enable Submit only after both answers are chosen', async () => {
      // Arrange
      const { fixture } = await renderDock({ selectedCountry: getCountry('LT') })
      const submitDisabled = () => query(fixture, '.submit-button')?.hasAttribute('disabled')
      const withNoAnswer = submitDisabled()

      // Act
      await click(fixture, 'button[aria-label="Choose flag"]')
      await click(fixture, '.picker-choice[aria-label="Latvia"]')
      const withFlagOnly = submitDisabled()
      await click(fixture, 'button[aria-label="Choose country"]')
      await click(fixture, '.picker-choice')

      // Assert
      expect(withNoAnswer).toBe(true)
      expect(withFlagOnly).toBe(true)
      expect(submitDisabled()).toBe(false)
   })

   it('should submit the chosen answers', async () => {
      // Arrange
      const { fixture, submitted } = await renderDock({ selectedCountry: getCountry('LT') })
      await click(fixture, 'button[aria-label="Choose flag"]')
      await click(fixture, '.picker-choice[aria-label="Latvia"]')
      await click(fixture, 'button[aria-label="Choose country"]')
      const names = [...fixture.nativeElement.querySelectorAll('.picker-choice')]
      const lithuania = names.findIndex((name) => name.textContent.includes('Lithuania'))
      await click(fixture, `.picker-choice:nth-child(${lithuania + 1})`)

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
