import { type ComponentFixture, TestBed } from '@angular/core/testing'
import { ThemePill } from './theme-pill'

const STORAGE_KEY = 'country-atlas.theme'

/** Stands in for the operating system's setting. */
function mockSystemTheme(dark: boolean) {
   const media = Object.assign(new EventTarget(), { matches: dark })
   vi.spyOn(window, 'matchMedia').mockReturnValue(media as unknown as MediaQueryList)
   return {
      change: (nowDark: boolean) => {
         media.matches = nowDark
         media.dispatchEvent(new Event('change'))
      },
   }
}

async function renderPill() {
   const fixture = TestBed.createComponent(ThemePill)
   await fixture.whenStable()
   return fixture
}

function getRadio(fixture: ComponentFixture<ThemePill>, label: string): HTMLInputElement {
   const labels: HTMLLabelElement[] = Array.from(fixture.nativeElement.querySelectorAll('label'))
   return labels.find((element) => element.textContent?.trim() === label)
      ?.control as HTMLInputElement
}

async function choose(fixture: ComponentFixture<ThemePill>, label: string) {
   getRadio(fixture, label).click()
   await fixture.whenStable()
}

function appliedTheme() {
   return document.documentElement.dataset['theme']
}

describe('ThemePill', () => {
   beforeEach(() => localStorage.clear())

   afterEach(() => {
      vi.restoreAllMocks()
      delete document.documentElement.dataset['theme']
   })

   it('should follow the system theme until the player chooses one', async () => {
      // Arrange
      const system = mockSystemTheme(true)
      const fixture = await renderPill()
      const themeAtFirst = appliedTheme()

      // Act
      system.change(false)
      await fixture.whenStable()

      // Assert
      expect(getRadio(fixture, 'System').checked).toBe(true)
      expect(themeAtFirst).toBe('dark')
      expect(appliedTheme()).toBe('light')
   })

   it('should apply and save the chosen theme, leaving the dialog open', async () => {
      // Arrange
      const system = mockSystemTheme(false)
      const fixture = await renderPill()
      fixture.nativeElement.querySelector('.theme-pill').click()

      // Act
      await choose(fixture, 'Dark')
      system.change(false)
      await fixture.whenStable()

      // Assert
      expect(appliedTheme()).toBe('dark')
      expect(localStorage.getItem(STORAGE_KEY)).toBe('dark')
      expect(fixture.nativeElement.querySelector('dialog').open).toBe(true)
   })

   it('should start with the saved theme', async () => {
      // Arrange
      mockSystemTheme(true)
      localStorage.setItem(STORAGE_KEY, 'light')

      // Act
      const fixture = await renderPill()

      // Assert
      expect(getRadio(fixture, 'Light').checked).toBe(true)
      expect(appliedTheme()).toBe('light')
   })

   it('should fall back to the system theme when the saved one is unknown', async () => {
      // Arrange
      mockSystemTheme(true)
      localStorage.setItem(STORAGE_KEY, 'sepia')

      // Act
      const fixture = await renderPill()

      // Assert
      expect(getRadio(fixture, 'System').checked).toBe(true)
      expect(appliedTheme()).toBe('dark')
   })

   it('should still apply a theme while the browser blocks storage', async () => {
      // Arrange
      mockSystemTheme(false)
      vi.spyOn(window, 'localStorage', 'get').mockImplementation(() => {
         throw new DOMException('Blocked', 'SecurityError')
      })
      const fixture = await renderPill()

      // Act
      await choose(fixture, 'Dark')

      // Assert
      expect(appliedTheme()).toBe('dark')
   })

   it('should close the dialog on Done', async () => {
      // Arrange
      mockSystemTheme(false)
      const fixture = await renderPill()
      fixture.nativeElement.querySelector('.theme-pill').click()

      // Act
      fixture.nativeElement.querySelector('.done-button').click()

      // Assert
      expect(fixture.nativeElement.querySelector('dialog').open).toBe(false)
   })
})
