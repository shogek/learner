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
import { AREA_PADDING_PX, clientPointToMap, type MapViewBox } from './map-view-box'

const PHONE = { left: 0, top: 0, width: 390, height: 844 } as DOMRect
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

/** Gives the map a phone's on-screen size; jsdom lays nothing out. */
function renderOnPhone(fixture: ComponentFixture<AtlasMap>): HTMLElement {
   const svg = query(fixture, 'svg.map-texture')
   vi.spyOn(svg, 'getBoundingClientRect').mockReturnValue(PHONE)
   return svg
}

function getViewBox(svg: HTMLElement): MapViewBox {
   const [x, y, width, height] = (svg.getAttribute('viewBox') ?? '').split(' ').map(Number)
   return { x, y, width, height }
}

function getGeometry(code: CountryCode) {
   const geometry = COUNTRY_MAP_GEOMETRIES.find((country) => country.code === code)
   if (!geometry) {
      throw new Error(`No map geometry for ${code}.`)
   }
   return geometry
}

describe('AtlasMap', () => {
   beforeEach(() => {
      // jsdom rejects pointer ids it did not create itself.
      vi.spyOn(Element.prototype, 'setPointerCapture').mockImplementation(() => undefined)
   })

   afterEach(() => {
      vi.restoreAllMocks()
   })

   it('should render one target per country', async () => {
      // Act
      const { fixture } = await renderMap()

      // Assert
      expect(fixture.nativeElement.querySelectorAll('g.country-target')).toHaveLength(
         COUNTRY_OPTIONS.length,
      )
      expect(COUNTRY_OPTIONS).toHaveLength(45)
   })

   it('should zoom out only until a selected country fits when zoomed in further', async () => {
      // Arrange
      const { fixture } = await renderMap()
      const svg = renderOnPhone(fixture)
      for (let step = 0; step < 25; step++) {
         svg.dispatchEvent(new WheelEvent('wheel', { deltaY: -1, clientX: 195, clientY: 400 }))
      }
      await fixture.whenStable()

      // Act
      getTarget(fixture, 'LT').dispatchEvent(new MouseEvent('click', { bubbles: true }))
      await fixture.whenStable()

      // Assert
      const lithuania = getGeometry('LT').bounds
      expect(clientPointToMap(PHONE, AREA_PADDING_PX, 0, getViewBox(svg)).x).toBeCloseTo(
         lithuania.x,
      )
      expect(
         clientPointToMap(PHONE, PHONE.width - AREA_PADDING_PX, 0, getViewBox(svg)).x,
      ).toBeCloseTo(lithuania.x + lithuania.width)
   })

   it('should keep the zoom when a selected country already fits', async () => {
      // Arrange
      const { fixture } = await renderMap()
      const svg = renderOnPhone(fixture)
      getTarget(fixture, 'AD').dispatchEvent(new MouseEvent('click', { bubbles: true }))
      await fixture.whenStable()
      const andorraWidth = getViewBox(svg).width

      // Act
      getTarget(fixture, 'LT').dispatchEvent(new MouseEvent('click', { bubbles: true }))
      await fixture.whenStable()

      // Assert
      const lithuania = getGeometry('LT').bounds
      const viewBox = getViewBox(svg)
      expect(viewBox.width).toBeCloseTo(andorraWidth)
      expect(viewBox.x + viewBox.width / 2).toBeCloseTo(lithuania.x + lithuania.width / 2)
      expect(viewBox.y + viewBox.height / 2).toBeCloseTo(lithuania.y + lithuania.height / 2)
   })

   it('should draw San Marino as land that cannot be selected', async () => {
      // Arrange
      const { fixture, selected } = await renderMap()
      const sanMarino = query(fixture, 'g.context-region[aria-label="San Marino, not in the game"]')

      // Act
      sanMarino.dispatchEvent(new MouseEvent('click', { bubbles: true }))

      // Assert
      const contextNames = [...fixture.nativeElement.querySelectorAll('.context-name')].map(
         (name) => name.textContent?.trim(),
      )
      expect(contextNames).toContain('San Marino')
      expect(sanMarino.hasAttribute('tabindex')).toBe(false)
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

   it('should draw answer labels after every country, so neighbours do not paint over them', async () => {
      // Act
      const { fixture } = await renderMap([BOTH_CORRECT])

      // Assert
      const countries = fixture.nativeElement.querySelectorAll('g.country-target')
      const lastCountry = countries[countries.length - 1] as Element
      const label = query(fixture, '.country-answer-label')
      expect(
         lastCountry.compareDocumentPosition(label) & Node.DOCUMENT_POSITION_FOLLOWING,
      ).toBeTruthy()
   })

   it('should size a label box to the label, so a long name is not cut off', async () => {
      // Arrange
      const lithuania = COUNTRY_MAP_GEOMETRIES.find((country) => country.code === 'LT')
      const boxWidth = Math.ceil(lithuania?.label.width ?? Number.NaN) + 2

      // Act
      const { fixture } = await renderMap([BOTH_CORRECT])

      // Assert
      const box = query(fixture, '.country-answer-label foreignObject')
      expect(box.getAttribute('width')).toBe(`${boxWidth}`)
      expect(box.getAttribute('x')).toBe(`${boxWidth / -2}`)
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
         '2 / 45 COMPLETE',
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
