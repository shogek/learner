import { get, getAll, render, resultOf, tap } from '../../../test-helpers'
import { GuessDialog } from './guess-dialog'

describe('GuessDialog', () => {
   it.each([
      // Without the name of the flag's country, which the player may still have to guess.
      ['flag', { flag: 'EE' }, ['🇪🇪', 'Latvia'], [true, false]],
      ['name', { name: 'EE' }, ['🇱🇻', 'Estonia'], [false, true]],
   ] as const)(
      "should show the country's flag and name above the guesses, after a wrong %s",
      async (_, guesses, texts, wrong) => {
         // Arrange
         const fixture = await render(GuessDialog)

         // Act
         fixture.componentInstance.open(resultOf('LV', guesses))
         await fixture.whenStable()

         // Assert
         const shown = getAll(fixture, '.guess')
         expect(get<HTMLDialogElement>(fixture, 'dialog').open).toBe(true)
         expect(get(fixture, 'h2').textContent?.trim()).toBe('🇱🇻 Latvia')
         expect(shown.map((guess) => guess.textContent?.trim())).toEqual(texts)
         expect(shown.map((guess) => guess.classList.contains('answer-wrong'))).toEqual(wrong)
         expect(shown.map((guess) => guess.classList.contains('answer-correct'))).toEqual(
            wrong.map((isWrong) => !isWrong),
         )
      },
   )

   it('should close on a tap outside it', async () => {
      // Arrange
      const fixture = await render(GuessDialog)
      fixture.componentInstance.open(resultOf('LV'))
      await fixture.whenStable()

      // Act
      await tap(fixture, 'dialog')

      // Assert
      expect(get<HTMLDialogElement>(fixture, 'dialog').open).toBe(false)
   })
})
