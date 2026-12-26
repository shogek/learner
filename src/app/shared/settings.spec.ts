import { TestBed } from '@angular/core/testing'
import { Settings } from './settings'

const HARD_MODE_KEY = 'country-atlas.hard-mode'

describe('Settings', () => {
   afterEach(() => {
      vi.restoreAllMocks()
   })

   it('should start with hard mode off', () => {
      // Assert
      expect(TestBed.inject(Settings).hardMode()).toBe(false)
   })

   it.each([true, false])('should remember hard mode being %s after a reload', (on) => {
      // Arrange
      TestBed.inject(Settings).setHardMode(!on)
      TestBed.inject(Settings).setHardMode(on)

      // Act
      TestBed.resetTestingModule()

      // Assert
      expect(TestBed.inject(Settings).hardMode()).toBe(on)
   })

   it('should start with hard mode off when the saved value is unknown', () => {
      // Arrange
      localStorage.setItem(HARD_MODE_KEY, 'maybe')

      // Assert
      expect(TestBed.inject(Settings).hardMode()).toBe(false)
   })

   it('should still turn on hard mode while the browser blocks storage', () => {
      // Arrange
      vi.spyOn(window, 'localStorage', 'get').mockImplementation(() => {
         throw new DOMException('Blocked', 'SecurityError')
      })
      const settings = TestBed.inject(Settings)

      // Act
      settings.setHardMode(true)

      // Assert
      expect(settings.hardMode()).toBe(true)
   })
})
