import { type ComponentFixture, TestBed } from '@angular/core/testing'
import { getCountry, LearningFact } from '../data/country-options'
import { type CountryChoice, CountryPicker } from './country-picker'

async function renderPicker(fact: LearningFact): Promise<{
   fixture: ComponentFixture<CountryPicker>
   chosen: CountryChoice[]
}> {
   const fixture = TestBed.createComponent(CountryPicker)
   const chosen: CountryChoice[] = []
   fixture.componentInstance.chosen.subscribe((choice) => chosen.push(choice))
   await fixture.whenStable()
   fixture.componentInstance.open(fact)
   await fixture.whenStable()
   return { fixture, chosen }
}

function query(fixture: ComponentFixture<CountryPicker>, selector: string) {
   return fixture.nativeElement.querySelector(selector) as HTMLElement | null
}

function getDialog(fixture: ComponentFixture<CountryPicker>): HTMLDialogElement {
   return fixture.nativeElement.querySelector('dialog')
}

describe('CountryPicker', () => {
   it('should show flags without country names when choosing a flag', async () => {
      // Act
      const { fixture } = await renderPicker(LearningFact.Flag)

      // Assert
      expect(query(fixture, 'h2')?.textContent).toBe('Choose a flag')
      expect(query(fixture, '.picker-grid')?.classList).toContain('flag-grid')
      expect(query(fixture, '.picker-grid')?.textContent).not.toContain('Lithuania')
   })

   it('should show country names when choosing a name', async () => {
      // Act
      const { fixture } = await renderPicker(LearningFact.Name)

      // Assert
      expect(query(fixture, 'h2')?.textContent).toBe('Choose a country')
      expect(query(fixture, '.picker-grid')?.textContent).toContain('Lithuania')
   })

   it('should report the chosen country for the open fact and close', async () => {
      // Arrange
      const { fixture, chosen } = await renderPicker(LearningFact.Flag)

      // Act
      query(fixture, '.picker-choice[aria-label="Latvia"]')?.click()
      await fixture.whenStable()

      // Assert
      expect(chosen).toEqual([{ fact: LearningFact.Flag, country: getCountry('LV') }])
      expect(getDialog(fixture).open).toBe(false)
   })

   it('should close without a choice from the close button', async () => {
      // Arrange
      const { fixture, chosen } = await renderPicker(LearningFact.Name)

      // Act
      query(fixture, '.close-picker')?.click()
      await fixture.whenStable()

      // Assert
      expect(chosen).toEqual([])
      expect(getDialog(fixture).open).toBe(false)
   })

   it('should close without a choice on Escape', async () => {
      // Arrange
      const { fixture, chosen } = await renderPicker(LearningFact.Name)

      // Act
      getDialog(fixture).dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' }))
      await fixture.whenStable()

      // Assert
      expect(chosen).toEqual([])
      expect(getDialog(fixture).open).toBe(false)
   })

   it('should disable completed countries', async () => {
      // Arrange
      const fixture = TestBed.createComponent(CountryPicker)
      fixture.componentRef.setInput('unavailableCountryCodes', new Set(['LT']))
      await fixture.whenStable()

      // Act
      fixture.componentInstance.open(LearningFact.Name)
      await fixture.whenStable()

      // Assert
      const lithuania = query(
         fixture,
         '.picker-choice[aria-label="Lithuania, unavailable because this country is complete"]',
      )
      expect(lithuania?.hasAttribute('disabled')).toBe(true)
      expect(query(fixture, '.picker-choice[aria-label="Latvia"]')?.hasAttribute('disabled')).toBe(
         false,
      )
   })

   it('should mark the current choice for the open fact', async () => {
      // Arrange
      const fixture = TestBed.createComponent(CountryPicker)
      fixture.componentRef.setInput('choices', {
         [LearningFact.Flag]: getCountry('LV'),
         [LearningFact.Name]: getCountry('EE'),
      })
      await fixture.whenStable()

      // Act
      fixture.componentInstance.open(LearningFact.Flag)
      await fixture.whenStable()

      // Assert
      const pressed = fixture.nativeElement.querySelectorAll('[aria-pressed="true"]')
      expect([...pressed].map((button: Element) => button.getAttribute('aria-label'))).toEqual([
         'Latvia',
      ])
   })
})
