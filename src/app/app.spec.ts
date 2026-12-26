import { type ComponentFixture, TestBed } from '@angular/core/testing'
import { App } from './app'
import { COUNTRY_OPTIONS } from './features/data/country-options'
import { SEA_OPTIONS } from './features/data/sea-options'

const STORAGE_KEY = 'country-atlas.progress.v1'

async function renderApp(): Promise<ComponentFixture<App>> {
   const fixture = TestBed.createComponent(App)
   await fixture.whenStable()
   return fixture
}

let clickTime = 0

/** Clicks this many milliseconds after the last click: by default too late to count as a double-click. */
async function click(
   fixture: ComponentFixture<App>,
   selector: string,
   delay = 1000,
): Promise<void> {
   const element = fixture.nativeElement.querySelector(selector)
   if (!element) {
      throw new Error(`No element matches ${selector}`)
   }
   const event = new MouseEvent('click', { bubbles: true })
   Object.defineProperty(event, 'timeStamp', { value: (clickTime += delay) })
   element.dispatchEvent(event)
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
   const names = [...fixture.nativeElement.querySelectorAll('.picker-choice')]
   const index = names.findIndex((choice) => choice.textContent.includes(name))
   await click(fixture, `.picker-choice:nth-child(${index + 1})`)
   await click(fixture, '.submit-button')
}

describe('App', () => {
   beforeEach(async () => {
      await TestBed.configureTestingModule({ imports: [App] }).compileComponents()
   })

   afterEach(() => {
      vi.restoreAllMocks()
   })

   it('should start with every country unanswered', async () => {
      // Act
      const fixture = await renderApp()

      // Assert
      expect(query(fixture, '.progress-pill')?.textContent).toContain('0% COMPLETE')
      expect(query(fixture, '.empty-dock')?.textContent).toContain('TAP A COUNTRY OR SEA TO BEGIN')
   })

   it('should open a random country when the prompt is clicked', async () => {
      // Arrange
      const fixture = await renderApp()
      vi.spyOn(Math, 'random').mockReturnValue(0)

      // Act
      await click(fixture, 'button.empty-dock')

      // Assert
      expect(query(fixture, '[data-country-code="AF"]')?.classList).toContain('selected')
      expect(query(fixture, '.answer-cards')).not.toBeNull()
   })

   it('should bring the prompt back when the open country is clicked again', async () => {
      // Arrange
      const fixture = await renderApp()
      await click(fixture, '[data-country-code="LT"]')

      // Act
      await click(fixture, '[data-country-code="LT"]')

      // Assert
      expect(query(fixture, '.answer-cards')).toBeNull()
      expect(query(fixture, 'button.empty-dock')).not.toBeNull()
   })

   it('should keep the chosen flag when a double-tap on it also hits the open country', async () => {
      // Arrange
      const fixture = await renderApp()
      await click(fixture, '[data-country-code="LT"]')
      await click(fixture, 'button[aria-label="Choose flag"]')
      await click(fixture, '.picker-choice[aria-label="Latvia"]')

      // Act
      await click(fixture, '[data-country-code="LT"]', 200)

      // Assert
      expect(query(fixture, '.answer-cards')).not.toBeNull()
      expect(query(fixture, 'button[aria-label="Choose flag"]')).toBeNull()
   })

   it('should keep the open country when the progress pill opens its dialog', async () => {
      // Arrange
      const fixture = await renderApp()
      await click(fixture, '[data-country-code="LT"]')

      // Act
      await click(fixture, '.progress-pill')

      // Assert
      expect(query(fixture, 'app-map-progress-pill dialog')?.hasAttribute('open')).toBe(true)
      expect(query(fixture, '.answer-cards')).not.toBeNull()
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
         completedSeas: {},
      })
   })

   it('should reveal the result of a new guess, not the ones saved earlier', async () => {
      // Arrange
      await answer(await renderApp(), 'LT', 'Latvia', 'Lithuania')
      const fixture = await renderApp()
      const revealedOnLoad = query(fixture, '.just-guessed')

      // Act
      await answer(fixture, 'EE', 'Estonia', 'Estonia')

      // Assert
      const revealed = fixture.nativeElement.querySelectorAll('.just-guessed')
      expect(revealedOnLoad).toBeNull()
      expect(revealed).toHaveLength(1)
      expect(revealed[0].textContent).toContain('Estonia')
   })

   it('should leave only the completed country out of the pickers', async () => {
      // Arrange
      const fixture = await renderApp()
      await answer(fixture, 'LT', 'Latvia', 'Latvia')

      // Act
      await click(fixture, '[data-country-code="EE"]')
      await click(fixture, 'button[aria-label="Choose flag"]')

      // Assert
      expect(query(fixture, '.picker-choice[aria-label="Lithuania"]')).toBeNull()
      expect(query(fixture, '.picker-choice[aria-label="Latvia"]')).not.toBeNull()
   })

   it('should switch the pickers to every country in hard mode, and keep it after a restart', async () => {
      // Arrange
      const fixture = await renderApp()
      const countChoices = async () => {
         await click(fixture, '[data-country-code="EE"]')
         await click(fixture, 'button[aria-label="Choose flag"]')
         const count = fixture.nativeElement.querySelectorAll('.picker-choice').length
         await click(fixture, '.close-picker')
         await click(fixture, '[data-country-code="EE"]')
         return count
      }
      const before = await countChoices()

      // Act
      await click(fixture, 'app-settings-pill input[type="checkbox"]')
      const inHardMode = await countChoices()
      await answer(fixture, 'LT', 'Lithuania', 'Lithuania')
      await click(fixture, '.restart-pill')
      await click(fixture, '.confirm-button')

      // Assert
      expect(before).toBeLessThan(COUNTRY_OPTIONS.length)
      expect(inHardMode).toBe(COUNTRY_OPTIONS.length)
      expect(await countChoices()).toBe(COUNTRY_OPTIONS.length)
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
      expect(query(fixture, '.progress-pill')?.textContent).toContain('0% COMPLETE')
   })

   it('should keep progress when a restart is cancelled', async () => {
      // Arrange
      const fixture = await renderApp()
      await answer(fixture, 'LT', 'Lithuania', 'Lithuania')
      await click(fixture, '.restart-pill')

      // Act
      await click(fixture, '.cancel-button')

      // Assert
      expect(query(fixture, 'app-restart-pill dialog')?.hasAttribute('open')).toBe(false)
      expect(query(fixture, '.progress-pill')?.textContent).toContain('1% COMPLETE')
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

   it('should finish the game with the last sea, and clear everything on restart', async () => {
      // Arrange
      const completedCountries = Object.fromEntries(
         COUNTRY_OPTIONS.map((country) => [
            country.code,
            { flagCode: country.code, countryCode: country.code },
         ]),
      )
      const completedSeas = Object.fromEntries(
         SEA_OPTIONS.filter((sea) => sea.code !== 'baltic').map((sea) => [sea.code, sea.code]),
      )
      localStorage.setItem(
         STORAGE_KEY,
         JSON.stringify({ version: 1, completedCountries, completedSeas }),
      )
      const fixture = await renderApp()
      const messageBefore = query(fixture, '.empty-dock')?.textContent
      const restartBefore = query(fixture, '.restart-button')

      // Act
      await click(fixture, '[data-sea-code="baltic"]')
      await click(fixture, 'app-sea-picker .picker-choice:not(:disabled)')
      const completionShown = query(fixture, '.completion-dialog')?.hasAttribute('open')
      const saved = JSON.parse(localStorage.getItem(STORAGE_KEY) ?? '{}')
      await click(fixture, '.restart-button')

      // Assert
      expect(messageBefore).toContain('GUESS THE SEAS TO FINISH')
      expect(restartBefore).toBeNull()
      expect(completionShown).toBe(true)
      expect(saved.completedSeas.baltic).toBe('baltic')
      expect(localStorage.getItem(STORAGE_KEY)).toBeNull()
      expect(query(fixture, '.progress-pill')?.textContent).toContain('0% COMPLETE')
      expect(query(fixture, '.restart-button')).toBeNull()
   })
})
