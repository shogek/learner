import { collect, get, render, resultOf, tap } from '../../../test-helpers'
import { CompletionModal } from './completion-modal'

function renderModal() {
   return render(CompletionModal, {
      results: [resultOf('LT'), resultOf('LV', { name: 'EE' })],
      completedSeas: { baltic: 'baltic', black: 'red', red: 'red' },
   })
}

describe('CompletionModal', () => {
   it('should open by itself, with how much was finished and guessed right', async () => {
      // Act
      const fixture = await renderModal()

      // Assert
      expect(get<HTMLDialogElement>(fixture, 'dialog').open).toBe(true)
      expect(get(fixture, '.completion-copy').textContent?.trim()).toBe(
         'You finished all 2 countries and 3 seas.',
      )
      expect(get(fixture, 'app-score-grid').textContent).toContain('Flags2right0wrong')
   })

   it('should be dismissed by a tap outside its card', async () => {
      // Arrange
      const fixture = await renderModal()
      const dismissals = collect(fixture.componentInstance.dismissed)

      // Act
      await tap(fixture, 'dialog')

      // Assert
      expect(dismissals).toHaveLength(1)
   })
})
