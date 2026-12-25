import { type ComponentFixture, TestBed } from '@angular/core/testing'
import { SEA_OPTIONS } from '../data/sea-options'
import { type SeaGuess, SeaPicker } from './sea-picker'

async function renderPicker() {
   const fixture = TestBed.createComponent(SeaPicker)
   const guesses: SeaGuess[] = []
   fixture.componentInstance.guessed.subscribe((guess) => guesses.push(guess))
   fixture.componentRef.setInput('completedSeas', { north: 'black' })
   await fixture.whenStable()
   fixture.componentInstance.open('baltic')
   await fixture.whenStable()
   return { fixture, guesses }
}

function choices(fixture: ComponentFixture<SeaPicker>): HTMLButtonElement[] {
   return [...fixture.nativeElement.querySelectorAll('.picker-choice')]
}

function choice(fixture: ComponentFixture<SeaPicker>, name: string): HTMLButtonElement {
   const match = choices(fixture).find((button) => button.textContent?.includes(name))
   if (!match) {
      throw new Error(`No choice for ${name}`)
   }
   return match
}

async function search(fixture: ComponentFixture<SeaPicker>, text: string): Promise<void> {
   const field = fixture.nativeElement.querySelector('.picker-search') as HTMLInputElement
   field.value = text
   field.dispatchEvent(new Event('input'))
   await fixture.whenStable()
}

describe('SeaPicker', () => {
   it('should list every sea with its Lithuanian name underneath', async () => {
      // Act
      const { fixture } = await renderPicker()

      // Assert
      expect(choices(fixture)).toHaveLength(SEA_OPTIONS.length)
      expect(choice(fixture, 'Baltic Sea').querySelector('[lang="lt"]')?.textContent).toBe(
         'Baltijos jūra',
      )
   })

   it('should report the guess and close as soon as a name is chosen', async () => {
      // Arrange
      const { fixture, guesses } = await renderPicker()

      // Act
      choice(fixture, 'Black Sea').click()
      await fixture.whenStable()

      // Assert
      expect(guesses).toEqual([{ sea: 'baltic', answer: 'black' }])
      expect(fixture.nativeElement.querySelector('dialog').open).toBe(false)
   })

   it('should disable only the names of guessed seas', async () => {
      // Act
      const { fixture } = await renderPicker()

      // Assert
      expect(choice(fixture, 'North Sea').disabled).toBe(true)
      expect(choice(fixture, 'Black Sea').disabled).toBe(false)
   })

   it.each(['black', 'JUODOJI', 'juodoji jura'])(
      'should find the Black Sea by %j',
      async (text) => {
         // Arrange
         const { fixture } = await renderPicker()

         // Act
         await search(fixture, text)

         // Assert
         expect(choices(fixture)).toHaveLength(1)
         expect(choices(fixture)[0].textContent).toContain('Black Sea')
      },
   )

   it('should say so when no name matches the search', async () => {
      // Arrange
      const { fixture } = await renderPicker()

      // Act
      await search(fixture, 'atlantis')

      // Assert
      expect(fixture.nativeElement.querySelector('.picker-empty').textContent).toBe(
         'No sea matches “atlantis”.',
      )
   })
})
