import { type ComponentFixture, TestBed } from '@angular/core/testing'
import {
   COUNTRY_OPTIONS,
   type CountryOption,
   evaluateAnswers,
   LearningFact,
} from '../data/country-options'
import { SEA_OPTIONS, type SeaOption } from '../data/sea-options'
import { MapProgressPill } from './map-progress-pill'

async function renderPill(countries: readonly CountryOption[], seas: readonly SeaOption[]) {
   const fixture = TestBed.createComponent(MapProgressPill)
   fixture.componentRef.setInput(
      'results',
      countries.map((country) =>
         evaluateAnswers(country, { [LearningFact.Flag]: country, [LearningFact.Name]: country }),
      ),
   )
   fixture.componentRef.setInput(
      'completedSeas',
      Object.fromEntries(seas.map(({ code }) => [code, code])),
   )
   await fixture.whenStable()
   return fixture
}

function getPill(fixture: ComponentFixture<MapProgressPill>): HTMLButtonElement {
   return fixture.nativeElement.querySelector('.progress-pill')
}

function getDialog(fixture: ComponentFixture<MapProgressPill>): HTMLDialogElement {
   return fixture.nativeElement.querySelector('dialog')
}

describe('MapProgressPill', () => {
   it.each([
      { countries: 0, seas: 0, percentage: 0 },
      { countries: 1, seas: 0, percentage: 1 },
      { countries: 30, seas: 29, percentage: 50 },
      { countries: 89, seas: 28, percentage: 99 },
      { countries: 89, seas: 29, percentage: 100 },
   ])(
      'should show $percentage% for $countries countries and $seas seas',
      async ({ countries, seas, percentage }) => {
         // Act
         const fixture = await renderPill(
            COUNTRY_OPTIONS.slice(0, countries),
            SEA_OPTIONS.slice(0, seas),
         )

         // Assert
         expect(getPill(fixture).textContent?.trim()).toBe(`${percentage}% COMPLETE`)
         expect(getPill(fixture).getAttribute('aria-label')).toBe(
            `${percentage}% complete. Show progress.`,
         )
      },
   )

   it('should open a dialog with the progress so far on click', async () => {
      // Arrange
      const fixture = await renderPill(COUNTRY_OPTIONS.slice(0, 12), SEA_OPTIONS.slice(0, 3))

      // Act
      getPill(fixture).click()

      // Assert
      const bars = [...getDialog(fixture).querySelectorAll('progress')]
      expect(getDialog(fixture).open).toBe(true)
      expect(bars.map(({ value, max }) => [value, max])).toEqual([
         [12, 89],
         [3, 29],
      ])
      expect(getDialog(fixture).textContent).toContain('12 / 89')
      expect(getDialog(fixture).textContent).toContain('3 / 29')
      expect(getDialog(fixture).querySelector('app-score-grid')).not.toBeNull()
   })

   it('should still open once everything is complete', async () => {
      // Arrange
      const fixture = await renderPill(COUNTRY_OPTIONS, SEA_OPTIONS)

      // Act
      getPill(fixture).click()

      // Assert
      expect(getDialog(fixture).open).toBe(true)
   })

   it('should close when the backdrop is clicked', async () => {
      // Arrange
      const fixture = await renderPill([], [])
      getPill(fixture).click()

      // Act
      getDialog(fixture).click()

      // Assert
      expect(getDialog(fixture).open).toBe(false)
   })
})
