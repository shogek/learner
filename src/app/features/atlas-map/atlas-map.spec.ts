import { type ComponentFixture, TestBed } from '@angular/core/testing'
import {
   type CountryAnswerResult,
   type CountryCode,
   COUNTRY_OPTIONS,
   evaluateAnswers,
   getCountry,
   LearningFact,
} from '../data/country-options'
import { COUNTRY_MAP_GEOMETRIES } from '../data/country-boundaries'
import { AtlasMap } from './atlas-map'

const LT = getCountry('LT')
const LV = getCountry('LV')

const BOTH_CORRECT = evaluateAnswers(LT, { [LearningFact.Flag]: LT, [LearningFact.Name]: LT })
const NAME_WRONG = evaluateAnswers(LV, { [LearningFact.Flag]: LV, [LearningFact.Name]: LT })

async function renderMap(completedResults: readonly CountryAnswerResult[] = []) {
   const fixture = TestBed.createComponent(AtlasMap)
   const selected: CountryCode[] = []
   let restarts = 0
   fixture.componentInstance.countrySelected.subscribe((code) => selected.push(code))
   fixture.componentInstance.restartRequested.subscribe(() => restarts++)
   fixture.componentRef.setInput('completedResults', completedResults)
   await fixture.whenStable()
   return { fixture, selected, restarts: () => restarts }
}

function getTarget(fixture: ComponentFixture<AtlasMap>, code: CountryCode): SVGGElement {
   return fixture.nativeElement.querySelector(`g.country-target[data-country-code="${code}"]`)
}

function query(fixture: ComponentFixture<AtlasMap>, selector: string) {
   return fixture.nativeElement.querySelector(selector) as HTMLElement
}

describe('AtlasMap', () => {
   beforeEach(() => {
      // jsdom rejects pointer ids it did not create itself.
      vi.spyOn(Element.prototype, 'setPointerCapture').mockImplementation(() => undefined)
   })

   it('should render one target per country', async () => {
      // Act
      const { fixture } = await renderMap()

      // Assert
      expect(fixture.nativeElement.querySelectorAll('g.country-target')).toHaveLength(
         COUNTRY_OPTIONS.length,
      )
      expect(COUNTRY_OPTIONS).toHaveLength(49)
   })

   it('should zoom out to fit a selected country when zoomed in further', async () => {
      // Arrange
      const { fixture } = await renderMap()
      const viewBoxWidth = () =>
         Number(query(fixture, 'svg.map-texture').getAttribute('viewBox')?.split(' ')[2])
      const lithuania = COUNTRY_MAP_GEOMETRIES.find((country) => country.code === 'LT')
      getTarget(fixture, 'AD').dispatchEvent(new MouseEvent('click', { bubbles: true }))
      await fixture.whenStable()
      const andorraWidth = viewBoxWidth()

      // Act
      getTarget(fixture, 'LT').dispatchEvent(new MouseEvent('click', { bubbles: true }))
      await fixture.whenStable()

      // Assert
      expect(viewBoxWidth()).toBeGreaterThan(andorraWidth)
      expect(viewBoxWidth()).toBeCloseTo(lithuania?.focusWidth ?? Number.NaN)
   })

   it('should draw Kosovo as land that cannot be selected', async () => {
      // Arrange
      const { fixture, selected } = await renderMap()
      const kosovo = query(fixture, 'g.context-region')

      // Act
      kosovo.dispatchEvent(new MouseEvent('click', { bubbles: true }))

      // Assert
      expect(kosovo.getAttribute('aria-label')).toBe('Kosovo, not in the game')
      expect(kosovo.textContent?.trim()).toBe('Kosovo')
      expect(kosovo.hasAttribute('tabindex')).toBe(false)
      expect(selected).toEqual([])
   })

   it('should emit the country when an incomplete country is clicked', async () => {
      // Arrange
      const { fixture, selected } = await renderMap()

      // Act
      getTarget(fixture, 'LT').dispatchEvent(new MouseEvent('click', { bubbles: true }))

      // Assert
      expect(selected).toEqual(['LT'])
   })

   it('should expose an incomplete country as a button', async () => {
      // Act
      const { fixture } = await renderMap()

      // Assert
      expect(getTarget(fixture, 'LT').getAttribute('role')).toBe('button')
      expect(getTarget(fixture, 'LT').getAttribute('tabindex')).toBe('0')
      expect(getTarget(fixture, 'LT').getAttribute('aria-label')).toBe('Select Lithuania')
   })

   it('should emit nothing when a completed country is clicked', async () => {
      // Arrange
      const { fixture, selected } = await renderMap([BOTH_CORRECT])

      // Act
      getTarget(fixture, 'LT').dispatchEvent(new MouseEvent('click', { bubbles: true }))

      // Assert
      expect(selected).toEqual([])
      expect(getTarget(fixture, 'LT').getAttribute('role')).toBe('img')
      expect(getTarget(fixture, 'LT').getAttribute('tabindex')).toBe('-1')
   })

   it.each(['Enter', ' '])('should emit the country on the %j key', async (key) => {
      // Arrange
      const { fixture, selected } = await renderMap()

      // Act
      getTarget(fixture, 'LT').dispatchEvent(
         new KeyboardEvent('keydown', { key, bubbles: true, cancelable: true }),
      )

      // Assert
      expect(selected).toEqual(['LT'])
   })

   it('should mark a completed country with a wrong name guess as incorrect', async () => {
      // Act
      const { fixture } = await renderMap([BOTH_CORRECT, NAME_WRONG])

      // Assert
      expect(getTarget(fixture, 'LV').classList).toContain('completed-incorrect')
      expect(getTarget(fixture, 'LT').classList).not.toContain('completed-incorrect')
      expect(getTarget(fixture, 'LT').classList).toContain('completed')
   })

   it('should say in the aria-label whether each guess was correct', async () => {
      // Act
      const { fixture } = await renderMap([BOTH_CORRECT, NAME_WRONG])

      // Assert
      expect(getTarget(fixture, 'LT').getAttribute('aria-label')).toBe(
         'Lithuania completed. Flag identification was correct. Country name identification was correct.',
      )
      expect(getTarget(fixture, 'LV').getAttribute('aria-label')).toBe(
         'Latvia completed. Flag identification was correct. Country name identification was incorrect.',
      )
   })

   it('should mark the selected country as pressed', async () => {
      // Arrange
      const { fixture } = await renderMap()

      // Act
      fixture.componentRef.setInput('selectedCountryCode', 'LV')
      await fixture.whenStable()

      // Assert
      expect(getTarget(fixture, 'LV').getAttribute('aria-pressed')).toBe('true')
      expect(getTarget(fixture, 'LV').getAttribute('aria-label')).toBe('Latvia selected')
      expect(getTarget(fixture, 'LT').getAttribute('aria-pressed')).toBe('false')
   })

   it('should show the completed count in the progress pill', async () => {
      // Act
      const { fixture } = await renderMap([BOTH_CORRECT, NAME_WRONG])

      // Assert
      expect(query(fixture, 'app-map-progress-pill button').textContent).toContain(
         '2 / 49 COMPLETE',
      )
   })

   it('should select the first incomplete country when the progress pill is activated', async () => {
      // Arrange
      const { fixture, selected } = await renderMap([
         evaluateAnswers(COUNTRY_OPTIONS[0], {
            [LearningFact.Flag]: COUNTRY_OPTIONS[0],
            [LearningFact.Name]: COUNTRY_OPTIONS[0],
         }),
      ])

      // Act
      query(fixture, 'app-map-progress-pill button').click()

      // Assert
      expect(selected).toEqual([COUNTRY_OPTIONS[1].code])
   })

   it('should disable the restart pill while there are no results', async () => {
      // Act
      const { fixture } = await renderMap()

      // Assert
      expect((query(fixture, '.restart-pill') as HTMLButtonElement).disabled).toBe(true)
   })

   it('should enable the restart pill once there are results', async () => {
      // Act
      const { fixture } = await renderMap([BOTH_CORRECT])

      // Assert
      expect((query(fixture, '.restart-pill') as HTMLButtonElement).disabled).toBe(false)
   })

   it('should emit restartRequested when the restart dialog is confirmed', async () => {
      // Arrange
      const { fixture, restarts } = await renderMap([BOTH_CORRECT])
      query(fixture, '.restart-pill').click()

      // Act
      query(fixture, '.confirm-button').click()

      // Assert
      expect(restarts()).toBe(1)
   })
})
