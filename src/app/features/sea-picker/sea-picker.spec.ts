import { type ComponentFixture, TestBed } from '@angular/core/testing'
import {
   choice,
   choiceNames,
   collect,
   get,
   getAll,
   query,
   render,
   search,
   tap,
} from '../../../test-helpers'
import { Settings } from '../../shared/settings'
import { SEA_OPTIONS } from '../data/sea-options'
import { SeaPicker } from './sea-picker'

/** The picker, open for the Baltic Sea after the North Sea was guessed wrong. */
async function renderOpenPicker(): Promise<ComponentFixture<SeaPicker>> {
   const fixture = await render(SeaPicker, { completedSeas: { north: 'black' } })
   fixture.componentInstance.open('baltic')
   await fixture.whenStable()
   return fixture
}

describe('SeaPicker', () => {
   it('should list every sea in alphabetical order', async () => {
      // Act
      const fixture = await renderOpenPicker()

      // Assert
      expect(choiceNames(fixture)).toEqual(SEA_OPTIONS.map(({ name }) => name))
   })

   it('should report the guess and close as soon as a name is chosen', async () => {
      // Arrange
      const fixture = await renderOpenPicker()
      const guesses = collect(fixture.componentInstance.guessed)

      // Act
      await tap(fixture, choice(fixture, 'Black Sea'))

      // Assert
      expect(guesses).toEqual([{ sea: 'baltic', answer: 'black' }])
      expect(query(fixture, '.picker-panel')).toBeNull()
   })

   it('should close without a guess from the close button', async () => {
      // Arrange
      const fixture = await renderOpenPicker()
      const guesses = collect(fixture.componentInstance.guessed)

      // Act
      await tap(fixture, '.close-picker')

      // Assert
      expect(guesses).toEqual([])
      expect(get<HTMLDialogElement>(fixture, 'dialog').open).toBe(false)
   })

   it('should disable only the names of guessed seas', async () => {
      // Act
      const fixture = await renderOpenPicker()

      // Assert
      expect(getAll(fixture, ':disabled')).toEqual([choice(fixture, 'North Sea')])
   })

   it('should offer the names of guessed seas too when the player keeps them', async () => {
      // Arrange
      TestBed.inject(Settings).keepGuessed.set(true)

      // Act
      const fixture = await renderOpenPicker()

      // Assert
      expect(getAll(fixture, ':disabled')).toEqual([])
   })

   it('should say so when no sea matches the search', async () => {
      // Arrange
      const fixture = await renderOpenPicker()

      // Act
      await search(fixture, 'atlantis')

      // Assert
      expect(get(fixture, '.picker-empty').textContent).toBe('No sea matches “atlantis”.')
   })

   it('should start with an empty search, also when opened again on its way out', async () => {
      // Arrange
      const fixture = await renderOpenPicker()
      await search(fixture, 'black')

      // Act
      fixture.componentInstance.open('red')
      await fixture.whenStable()

      // Assert
      expect(get<HTMLInputElement>(fixture, '.picker-search').value).toBe('')
      expect(choiceNames(fixture)).toHaveLength(SEA_OPTIONS.length)
   })
})
