import { TestBed } from '@angular/core/testing'
import { blockStorage } from '../../test-helpers'
import { Settings } from './settings'

const THEME_KEY = 'country-atlas.theme'

/** Stands in for the device's own theme setting. */
function mockSystemTheme(dark: boolean) {
   const media = Object.assign(new EventTarget(), { matches: dark })
   vi.spyOn(window, 'matchMedia').mockReturnValue(media as unknown as MediaQueryList)
   return {
      change: (nowDark: boolean) => {
         media.matches = nowDark
         media.dispatchEvent(new Event('change'))
         TestBed.tick()
      },
   }
}

/** The settings, once the page shows them. */
function startSettings(): Settings {
   const settings = TestBed.inject(Settings)
   TestBed.tick()
   return settings
}

function appliedTheme(): string | undefined {
   return document.documentElement.dataset['theme']
}

describe('Settings', () => {
   afterEach(() => {
      vi.restoreAllMocks()
      delete document.documentElement.dataset['theme']
   })

   describe.each([
      ['hardMode', 'country-atlas.hard-mode'],
      ['keepGuessed', 'country-atlas.keep-guessed'],
   ] as const)('%s', (name, key) => {
      it('should start off', () => {
         // Act
         const settings = startSettings()

         // Assert
         expect(settings[name]()).toBe(false)
      })

      it.each([true, false])('should still be %s after a reload', (on) => {
         // Arrange
         const settings = startSettings()
         settings[name].set(!on)
         TestBed.tick()
         settings[name].set(on)
         TestBed.tick()

         // Act
         TestBed.resetTestingModule()

         // Assert
         expect(startSettings()[name]()).toBe(on)
      })

      it('should start on when it was saved as on, without the other one', () => {
         // Arrange
         localStorage.setItem(key, 'true')

         // Act
         const settings = startSettings()

         // Assert
         expect([settings.hardMode(), settings.keepGuessed()]).toEqual([
            name === 'hardMode',
            name === 'keepGuessed',
         ])
      })

      it('should start off when the saved value is unknown', () => {
         // Arrange
         localStorage.setItem(key, 'maybe')

         // Act
         const settings = startSettings()

         // Assert
         expect(settings[name]()).toBe(false)
      })

      it('should still turn on while the browser blocks storage', () => {
         // Arrange
         blockStorage()
         const settings = startSettings()

         // Act
         settings[name].set(true)
         TestBed.tick()

         // Assert
         expect(settings[name]()).toBe(true)
      })
   })

   describe('theme', () => {
      it('should follow the system theme until the player chooses one', () => {
         // Arrange
         const system = mockSystemTheme(true)
         const settings = startSettings()
         const themeAtFirst = appliedTheme()

         // Act
         system.change(false)

         // Assert
         expect(settings.theme()).toBe('system')
         expect(themeAtFirst).toBe('dark')
         expect(appliedTheme()).toBe('light')
      })

      it('should apply and save the chosen theme, whatever the system theme becomes', () => {
         // Arrange
         const system = mockSystemTheme(false)
         const settings = startSettings()

         // Act
         settings.theme.set('dark')
         system.change(false)

         // Assert
         expect(appliedTheme()).toBe('dark')
         expect(localStorage.getItem(THEME_KEY)).toBe('dark')
      })

      it('should start with the saved theme', () => {
         // Arrange
         mockSystemTheme(true)
         localStorage.setItem(THEME_KEY, 'light')

         // Act
         const settings = startSettings()

         // Assert
         expect(settings.theme()).toBe('light')
         expect(appliedTheme()).toBe('light')
      })

      it('should follow the system theme when the saved one is unknown', () => {
         // Arrange
         mockSystemTheme(true)
         localStorage.setItem(THEME_KEY, 'sepia')

         // Act
         const settings = startSettings()

         // Assert
         expect(settings.theme()).toBe('system')
         expect(appliedTheme()).toBe('dark')
      })

      it('should still apply a theme while the browser blocks storage', () => {
         // Arrange
         blockStorage()
         const settings = startSettings()

         // Act
         settings.theme.set('dark')
         TestBed.tick()

         // Assert
         expect(appliedTheme()).toBe('dark')
      })

      it("should give the phone's address bar the background of the chosen theme", () => {
         // Arrange
         const addressBar = document.createElement('meta')
         addressBar.name = 'theme-color'
         const styles = document.createElement('style')
         styles.textContent = '[data-theme="dark"] body { background-color: rgb(1, 2, 3) }'
         document.head.append(addressBar, styles)
         onTestFinished(() => {
            addressBar.remove()
            styles.remove()
         })
         const settings = startSettings()

         // Act
         settings.theme.set('dark')
         TestBed.tick()

         // Assert
         expect(addressBar.content).toBe('rgb(1, 2, 3)')
      })
   })
})
