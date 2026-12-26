import { COUNTRY_OPTIONS } from '@features/data/country-options'
import { SEA_OPTIONS } from '@features/data/sea-options'
import { get, getAll, render, resultOf, tap } from '@test-helpers'
import { MapProgressPill } from './map-progress-pill'

function renderPill(countryCount: number, seaCount: number) {
   return render(MapProgressPill, {
      results: COUNTRY_OPTIONS.slice(0, countryCount).map(({ code }) => resultOf(code)),
      completedSeas: Object.fromEntries(
         SEA_OPTIONS.slice(0, seaCount).map(({ code }) => [code, code]),
      ),
   })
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
         const fixture = await renderPill(countries, seas)

         // Assert
         expect(get(fixture, '.progress-pill').textContent?.trim()).toBe(`${percentage}% COMPLETE`)
      },
   )

   it('should open a dialog with the progress so far', async () => {
      // Arrange
      const fixture = await renderPill(12, 3)

      // Act
      await tap(fixture, '.progress-pill')

      // Assert
      const bars = getAll<HTMLProgressElement>(fixture, 'progress')
      expect(get<HTMLDialogElement>(fixture, 'dialog').open).toBe(true)
      expect(bars.map(({ value, max }) => [value, max])).toEqual([
         [12, 89],
         [3, 29],
      ])
      expect(getAll(fixture, '.progress-count').map((count) => count.textContent)).toEqual([
         'Countries12 / 89',
         'Seas3 / 29',
      ])
      expect(get(fixture, 'app-score-grid').textContent).toContain('Flags12right0wrong')
   })

   it('should close the dialog on a tap outside it', async () => {
      // Arrange
      const fixture = await renderPill(0, 0)
      await tap(fixture, '.progress-pill')

      // Act
      await tap(fixture, 'dialog')

      // Assert
      expect(get<HTMLDialogElement>(fixture, 'dialog').open).toBe(false)
   })
})
