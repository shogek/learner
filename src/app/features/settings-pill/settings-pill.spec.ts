import { type ComponentFixture, TestBed } from '@angular/core/testing'
import { get, getAll, render, tap } from '../../../test-helpers'
import { Settings } from '../../shared/settings'
import { SettingsPill } from './settings-pill'

/** The radio button or checkbox with this label. */
function getOption(fixture: ComponentFixture<unknown>, label: string): HTMLInputElement {
   return getAll<HTMLLabelElement>(fixture, 'label').find(
      (element) => element.textContent?.trim() === label,
   )?.control as HTMLInputElement
}

describe('SettingsPill', () => {
   it('should show which theme is chosen', async () => {
      // Arrange
      TestBed.inject(Settings).theme.set('dark')

      // Act
      const fixture = await render(SettingsPill)

      // Assert
      const checked = ['Light', 'Dark', 'System'].map((label) => getOption(fixture, label).checked)
      expect(checked).toEqual([false, true, false])
   })

   it('should change the theme, leaving the dialog open', async () => {
      // Arrange
      const fixture = await render(SettingsPill)
      await tap(fixture, '.settings-pill')

      // Act
      await tap(fixture, getOption(fixture, 'Dark'))

      // Assert
      expect(TestBed.inject(Settings).theme()).toBe('dark')
      expect(get<HTMLDialogElement>(fixture, 'dialog').open).toBe(true)
   })

   it.each([
      ['Hard mode', 'hardMode'],
      ['Keep guessed answers', 'keepGuessed'],
   ] as const)('should turn "%s" on and off', async (label, name) => {
      // Arrange
      const fixture = await render(SettingsPill)
      const setting = TestBed.inject(Settings)[name]
      const checkedAtFirst = getOption(fixture, label).checked

      // Act
      await tap(fixture, getOption(fixture, label))
      const afterFirstTap = setting()
      await tap(fixture, getOption(fixture, label))

      // Assert
      expect(checkedAtFirst).toBe(false)
      expect(afterFirstTap).toBe(true)
      expect(setting()).toBe(false)
   })

   it('should show which switches are on', async () => {
      // Arrange
      TestBed.inject(Settings).keepGuessed.set(true)

      // Act
      const fixture = await render(SettingsPill)

      // Assert
      expect(getOption(fixture, 'Hard mode').checked).toBe(false)
      expect(getOption(fixture, 'Keep guessed answers').checked).toBe(true)
   })

   it('should close the dialog on a tap outside it', async () => {
      // Arrange
      const fixture = await render(SettingsPill)
      const dialog = get<HTMLDialogElement>(fixture, 'dialog')
      await tap(fixture, '.settings-pill')
      const openAtFirst = dialog.open

      // Act
      await tap(fixture, dialog)

      // Assert
      expect(openAtFirst).toBe(true)
      expect(dialog.open).toBe(false)
   })
})
