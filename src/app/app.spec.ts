import { type ComponentFixture, TestBed } from '@angular/core/testing'
import { choice, choiceNames, get, getAll, query, render, resultOf, tap } from '../test-helpers'
import { App } from './app'
import {
   type CompletedCountries,
   type CountryCode,
   COUNTRY_OPTIONS,
} from './features/data/country-options'
import { loadProgress, saveProgress } from './features/data/progress-storage'
import { type CompletedSeas, SEA_OPTIONS } from './features/data/sea-options'
import { Settings } from './shared/settings'

type Fixture = ComponentFixture<App>

const country = (code: CountryCode) => `[data-country-code="${code}"]`

function progressText(fixture: Fixture): string | undefined {
   return get(fixture, '.progress-pill').textContent?.trim()
}

/** Selects the country, picks the flag and the name of these countries, and submits. */
async function guess(fixture: Fixture, code: CountryCode, flag: string, name: string) {
   await tap(fixture, country(code))
   await tap(fixture, '.flag-card button')
   await tap(fixture, choice(fixture, flag))
   await tap(fixture, '.name-card button')
   await tap(fixture, choice(fixture, name))
   await tap(fixture, '.submit-button')
}

async function guessSea(fixture: Fixture, code: string, name: string) {
   await tap(fixture, `[data-sea-code="${code}"]`)
   await tap(fixture, choice(fixture, name))
}

/** Every country and sea guessed right. */
const EVERY_COUNTRY: CompletedCountries = Object.fromEntries(
   COUNTRY_OPTIONS.map(({ code }) => [code, resultOf(code).answers]),
)
const EVERY_SEA: CompletedSeas = Object.fromEntries(SEA_OPTIONS.map(({ code }) => [code, code]))

describe('App', () => {
   it('should start with every country and sea unanswered', async () => {
      // Act
      const fixture = await render(App)

      // Assert
      expect(progressText(fixture)).toBe('0% COMPLETE')
      expect(get(fixture, '.empty-dock').textContent).toContain('TAP A COUNTRY OR SEA')
      expect(get<HTMLButtonElement>(fixture, '.restart-pill').disabled).toBe(true)
   })

   it.each([
      ['the countries', { countries: {}, seas: EVERY_SEA }, 'TAP A COUNTRY'],
      ['the seas', { countries: EVERY_COUNTRY, seas: {} }, 'TAP A SEA TO FINISH'],
   ])('should ask only for %s when nothing else is left', async (_, saved, prompt) => {
      // Arrange
      saveProgress(saved)

      // Act
      const fixture = await render(App)

      // Assert
      expect(get(fixture, '.empty-dock span').textContent).toBe(prompt)
      expect(query(fixture, '.restart-button')).toBeNull()
   })

   it('should select a random country from the prompt', async () => {
      // Arrange
      const random = vi.spyOn(Math, 'random').mockReturnValue(0)
      onTestFinished(() => random.mockRestore())
      const fixture = await render(App)

      // Act
      await tap(fixture, '.empty-dock')

      // Assert
      expect(getAll(fixture, '.country-target.selected')).toHaveLength(1)
      expect(query(fixture, '.answer-cards')).not.toBeNull()
   })

   it('should bring the prompt back when the open country is tapped again', async () => {
      // Arrange
      const fixture = await render(App)
      await tap(fixture, country('LT'))

      // Act
      await tap(fixture, country('LT'))

      // Assert
      expect(query(fixture, '.answer-cards')).toBeNull()
      expect(query(fixture, '.empty-dock')).not.toBeNull()
   })

   it('should close the cards after Submit and keep the result after a reload', async () => {
      // Arrange
      const fixture = await render(App)

      // Act
      await guess(fixture, 'LT', 'Latvia', 'Lithuania')
      const reloaded = await render(App)

      // Assert
      expect(query(fixture, '.answer-cards')).toBeNull()
      expect(loadProgress()).toEqual({
         countries: { LT: resultOf('LT', { flag: 'LV' }).answers },
         seas: {},
      })
      for (const page of [fixture, reloaded]) {
         expect(get(page, '.country-answer-label').textContent).toContain('Lithuania')
         expect(progressText(page)).toBe('1% COMPLETE')
      }
   })

   it('should reveal the result of a new guess, not the ones saved earlier', async () => {
      // Arrange
      saveProgress({ countries: { LT: resultOf('LT').answers }, seas: {} })
      const fixture = await render(App)
      const revealedOnLoad = query(fixture, '.just-guessed')

      // Act
      await guess(fixture, 'EE', 'Estonia', 'Estonia')

      // Assert
      expect(revealedOnLoad).toBeNull()
      expect(getAll(fixture, '.just-guessed')).toHaveLength(1)
      expect(get(fixture, '.just-guessed').textContent).toContain('Estonia')
   })

   it('should show the guesses for a completed country that is tapped', async () => {
      // Arrange
      saveProgress({ countries: { LT: resultOf('LT', { name: 'EE' }).answers }, seas: {} })
      const fixture = await render(App)

      // Act
      await tap(fixture, country('LT'))

      // Assert
      expect(get<HTMLDialogElement>(fixture, 'app-guess-dialog dialog').open).toBe(true)
      expect(get(fixture, 'app-guess-dialog .answer-wrong').textContent?.trim()).toBe('Estonia')
   })

   it('should leave only the completed country out of the pickers', async () => {
      // Arrange
      saveProgress({
         countries: { LT: resultOf('LT', { flag: 'LV', name: 'LV' }).answers },
         seas: {},
      })
      const fixture = await render(App)
      await tap(fixture, country('EE'))

      // Act
      await tap(fixture, '.flag-card button')

      // Assert
      expect(choiceNames(fixture)).not.toContain('Lithuania')
      expect(choiceNames(fixture)).toContain('Latvia')
   })

   it('should not offer the name of a guessed sea for another one', async () => {
      // Arrange
      saveProgress({ countries: {}, seas: { baltic: 'north' } })
      const fixture = await render(App)

      // Act
      await tap(fixture, '[data-sea-code="black"]')

      // Assert
      expect(choice(fixture, 'Baltic Sea').disabled).toBe(true)
      expect(choice(fixture, 'North Sea').disabled).toBe(false)
   })

   it('should apply a changed setting to the open country at once', async () => {
      // Arrange
      const fixture = await render(App)
      await tap(fixture, country('LT'))

      // Act
      TestBed.inject(Settings).hardMode.set(true)
      await tap(fixture, '.flag-card button')

      // Assert
      expect(choiceNames(fixture)).toHaveLength(COUNTRY_OPTIONS.length)
   })

   describe('restart', () => {
      it('should be possible once only a sea is guessed', async () => {
         // Act
         saveProgress({ countries: {}, seas: { baltic: 'north' } })
         const fixture = await render(App)

         // Assert
         expect(get<HTMLButtonElement>(fixture, '.restart-pill').disabled).toBe(false)
      })

      it('should wipe the progress and close the open country', async () => {
         // Arrange
         saveProgress({ countries: { EE: resultOf('EE').answers }, seas: { baltic: 'north' } })
         const fixture = await render(App)
         await tap(fixture, country('LT'))
         await tap(fixture, '.restart-pill')

         // Act
         await tap(fixture, '.confirm-button')

         // Assert
         expect(progressText(fixture)).toBe('0% COMPLETE')
         expect(loadProgress()).toEqual({ countries: {}, seas: {} })
         expect(query(fixture, '.answer-cards')).toBeNull()
      })

      it('should retry only what was guessed wrong', async () => {
         // Arrange
         saveProgress({
            countries: {
               LT: resultOf('LT').answers,
               LV: resultOf('LV', { flag: 'EE' }).answers,
               EE: resultOf('EE', { name: 'LV' }).answers,
            },
            seas: { black: 'black', red: 'black' },
         })
         const fixture = await render(App)
         await tap(fixture, '.restart-pill')

         // Act
         await tap(fixture, '.retry-button')

         // Assert
         const rightGuesses = {
            countries: { LT: resultOf('LT').answers },
            seas: { black: 'black' },
         }
         expect(loadProgress()).toEqual(rightGuesses)
         expect(getAll(fixture, '.completed')).toEqual([get(fixture, country('LT'))])
         expect(getAll(fixture, '.guessed')).toEqual([get(fixture, '[data-sea-code="black"]')])
      })

      it.each([
         ['a sea', { countries: {}, seas: { baltic: 'north' } }],
         ['a flag', { countries: { LT: resultOf('LT', { flag: 'LV' }).answers }, seas: {} }],
         ['a name', { countries: { LT: resultOf('LT', { name: 'LV' }).answers }, seas: {} }],
      ] as const)('should offer a retry after %s was guessed wrong', async (_, saved) => {
         // Arrange
         saveProgress(saved)

         // Act
         const fixture = await render(App)

         // Assert
         expect(query(fixture, '.retry-button')).not.toBeNull()
      })

      it('should not offer a retry while every guess is right', async () => {
         // Arrange
         saveProgress({ countries: { LT: resultOf('LT').answers }, seas: { baltic: 'baltic' } })

         // Act
         const fixture = await render(App)

         // Assert
         expect(query(fixture, '.retry-button')).toBeNull()
      })
   })

   describe('finishing the game', () => {
      it('should celebrate when the last guess is a sea', async () => {
         // Arrange
         saveProgress({ countries: EVERY_COUNTRY, seas: { ...EVERY_SEA, baltic: undefined } })
         const fixture = await render(App)
         const celebratedBefore = query(fixture, '.completion-dialog')

         // Act
         await guessSea(fixture, 'baltic', 'Baltic Sea')

         // Assert
         expect(celebratedBefore).toBeNull()
         expect(get(fixture, '.completion-copy').textContent).toContain('89 countries and 29 seas')
         expect(loadProgress().seas).toEqual(EVERY_SEA)
      })

      it('should celebrate when the last guess is a country, until the card is closed', async () => {
         // Arrange
         saveProgress({ countries: { ...EVERY_COUNTRY, LT: undefined }, seas: EVERY_SEA })
         const fixture = await render(App)

         // Act
         await guess(fixture, 'LT', 'Lithuania', 'Lithuania')
         const celebrated = query(fixture, '.completion-dialog') !== null
         await tap(fixture, '.completion-dialog')

         // Assert
         expect(celebrated).toBe(true)
         expect(query(fixture, '.completion-dialog')).toBeNull()
      })

      it('should not celebrate again after a reload, but ask before the Restart button wipes it', async () => {
         // Arrange
         saveProgress({ countries: EVERY_COUNTRY, seas: EVERY_SEA })
         const fixture = await render(App)

         // Act
         await tap(fixture, '.restart-button')

         // Assert
         expect(query(fixture, '.completion-dialog')).toBeNull()
         expect(get<HTMLDialogElement>(fixture, 'app-restart-pill dialog').open).toBe(true)
         expect(progressText(fixture)).toBe('100% COMPLETE')
      })
   })
})
