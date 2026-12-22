import { type ComponentFixture, TestBed } from '@angular/core/testing'
import { App } from './app'
import { COUNTRY_OPTIONS } from './features/data/country-options'

const STORAGE_KEY = 'country-atlas.progress.v1'

async function renderApp(): Promise<ComponentFixture<App>> {
   const fixture = TestBed.createComponent(App)
   await fixture.whenStable()
   return fixture
}

async function click(fixture: ComponentFixture<App>, selector: string): Promise<void> {
   const element = fixture.nativeElement.querySelector(selector)
   if (!element) {
      throw new Error(`No element matches ${selector}`)
   }
   element.dispatchEvent(new MouseEvent('click', { bubbles: true }))
   await fixture.whenStable()
}

function query(fixture: ComponentFixture<App>, selector: string): HTMLElement | null {
   return fixture.nativeElement.querySelector(selector)
}

async function answer(fixture: ComponentFixture<App>, target: string, flag: string, name: string) {
   await click(fixture, `[data-country-code="${target}"]`)
   await click(fixture, 'button[aria-label="Choose flag"]')
   await click(fixture, `.picker-choice[aria-label="${flag}"]`)
   await click(fixture, 'button[aria-label="Choose country"]')
   await click(fixture, `.picker-choice[aria-label="${name}"]`)
   await click(fixture, '.submit-button')
}

describe('App', () => {
   beforeEach(async () => {
      localStorage.clear()
      await TestBed.configureTestingModule({ imports: [App] }).compileComponents()
   })

   it('should start with every country unanswered', async () => {
      // Act
      const fixture = await renderApp()

      // Assert
      expect(query(fixture, '.progress-pill')?.textContent).toContain('0 / 45 COMPLETE')
      expect(query(fixture, '.empty-dock')?.textContent).toContain('TAP A COUNTRY TO BEGIN')
   })

   it('should save a submitted country and show its result on the map', async () => {
      // Arrange
      const fixture = await renderApp()

      // Act
      await answer(fixture, 'LT', 'Latvia', 'Lithuania')

      // Assert
      expect(query(fixture, '[data-country-code="LT"]')?.getAttribute('aria-label')).toBe(
         'Lithuania completed. Flag identification was incorrect. Country name identification was correct.',
      )
      expect(JSON.parse(localStorage.getItem(STORAGE_KEY) ?? '{}')).toEqual({
         version: 1,
         completedCountries: { LT: { flagCode: 'LV', countryCode: 'LT' } },
      })
   })

   it('should reserve only the completed country in the pickers', async () => {
      // Arrange
      const fixture = await renderApp()
      await answer(fixture, 'LT', 'Latvia', 'Latvia')

      // Act
      await click(fixture, '[data-country-code="EE"]')
      await click(fixture, 'button[aria-label="Choose flag"]')

      // Assert
      const lithuania = query(
         fixture,
         '.picker-choice[aria-label="Lithuania, unavailable because this country is complete"]',
      )
      expect(lithuania?.hasAttribute('disabled')).toBe(true)
      expect(query(fixture, '.picker-choice[aria-label="Latvia"]')?.hasAttribute('disabled')).toBe(
         false,
      )
   })

   it('should disable the restart pill while nothing is complete', async () => {
      // Act
      const fixture = await renderApp()

      // Assert
      expect(query(fixture, '.restart-pill')?.hasAttribute('disabled')).toBe(true)
   })

   it('should wipe progress when a restart is confirmed', async () => {
      // Arrange
      const fixture = await renderApp()
      await answer(fixture, 'LT', 'Lithuania', 'Lithuania')
      await click(fixture, '.restart-pill')

      // Act
      await click(fixture, '.confirm-button')

      // Assert
      expect(localStorage.getItem(STORAGE_KEY)).toBeNull()
      expect(query(fixture, '.progress-pill')?.textContent).toContain('0 / 45 COMPLETE')
   })

   it('should keep progress when a restart is cancelled', async () => {
      // Arrange
      const fixture = await renderApp()
      await answer(fixture, 'LT', 'Lithuania', 'Lithuania')
      await click(fixture, '.restart-pill')

      // Act
      await click(fixture, '.cancel-button')

      // Assert
      expect(query(fixture, '.confirm-dialog')?.hasAttribute('open')).toBe(false)
      expect(query(fixture, '.progress-pill')?.textContent).toContain('1 / 45 COMPLETE')
   })

   it('should show only the flag on the flag card after choosing it', async () => {
      // Arrange
      const fixture = await renderApp()
      await click(fixture, '[data-country-code="LT"]')
      await click(fixture, 'button[aria-label="Choose flag"]')

      // Act
      await click(fixture, '.picker-choice[aria-label="Latvia"]')

      // Assert
      expect(query(fixture, '.flag-card')?.textContent).not.toContain('Latvia')
   })

   it('should clear saved progress on restart', async () => {
      // Arrange
      const completedCountries = Object.fromEntries(
         COUNTRY_OPTIONS.map((country) => [
            country.code,
            { flagCode: country.code, countryCode: country.code },
         ]),
      )
      localStorage.setItem(STORAGE_KEY, JSON.stringify({ version: 1, completedCountries }))
      const fixture = await renderApp()

      // Act
      await click(fixture, '.restart-button')

      // Assert
      expect(localStorage.getItem(STORAGE_KEY)).toBeNull()
      expect(query(fixture, '.progress-pill')?.textContent).toContain('0 / 45 COMPLETE')
      expect(query(fixture, '.restart-button')).toBeNull()
   })
})
