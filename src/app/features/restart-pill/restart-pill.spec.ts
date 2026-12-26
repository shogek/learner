import { type ComponentFixture } from '@angular/core/testing'
import { collect, get, query, render, tap } from '../../../test-helpers'
import { RestartPill } from './restart-pill'

/** The pill with its dialog open, and what it has asked for so far. */
async function renderOpenDialog(inputs: Readonly<Record<string, unknown>> = {}) {
   const fixture = await render(RestartPill, inputs)
   await tap(fixture, '.restart-pill')
   return {
      fixture,
      restarts: collect(fixture.componentInstance.confirmed),
      retries: collect(fixture.componentInstance.retryRequested),
   }
}

function isOpen(fixture: ComponentFixture<RestartPill>): boolean {
   return get<HTMLDialogElement>(fixture, 'dialog').open
}

describe('RestartPill', () => {
   it('should not open its dialog while disabled', async () => {
      // Act
      const { fixture } = await renderOpenDialog({ disabled: true })

      // Assert
      expect(isOpen(fixture)).toBe(false)
   })

   it('should ask before starting over', async () => {
      // Act
      const { fixture, restarts } = await renderOpenDialog()

      // Assert
      expect(isOpen(fixture)).toBe(true)
      expect(get(fixture, 'h2').textContent).toBe('Start over?')
      expect(restarts).toHaveLength(0)
   })

   it('should start over and close when confirmed', async () => {
      // Arrange
      const { fixture, restarts, retries } = await renderOpenDialog({ hasWrongGuesses: true })

      // Act
      await tap(fixture, '.confirm-button')

      // Assert
      expect(isOpen(fixture)).toBe(false)
      expect(restarts).toHaveLength(1)
      expect(retries).toHaveLength(0)
   })

   it('should ask for a retry of the wrong guesses and close', async () => {
      // Arrange
      const { fixture, restarts, retries } = await renderOpenDialog({ hasWrongGuesses: true })

      // Act
      await tap(fixture, '.retry-button')

      // Assert
      expect(isOpen(fixture)).toBe(false)
      expect(restarts).toHaveLength(0)
      expect(retries).toHaveLength(1)
   })

   it('should not offer a retry without wrong guesses', async () => {
      // Act
      const { fixture } = await renderOpenDialog()

      // Assert
      expect(query(fixture, '.retry-button')).toBeNull()
   })

   it.each([
      ['Cancel', '.cancel-button'],
      ['the area outside the dialog', 'dialog'],
   ])('should close without changes on a tap on %s', async (_, target) => {
      // Arrange
      const { fixture, restarts, retries } = await renderOpenDialog({ hasWrongGuesses: true })

      // Act
      await tap(fixture, target)

      // Assert
      expect(isOpen(fixture)).toBe(false)
      expect(restarts).toHaveLength(0)
      expect(retries).toHaveLength(0)
   })
})
