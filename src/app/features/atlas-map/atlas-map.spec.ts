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
import { SEA_OPTIONS, type SeaCode } from '../data/sea-options'
import { AtlasMap } from './atlas-map'
import { AREA_PADDING_PX, clientPointToMap, type MapViewBox } from './map-view-box'

const PHONE = { left: 0, top: 0, width: 390, height: 844 } as DOMRect
const LT = getCountry('LT')
const LV = getCountry('LV')

const BOTH_CORRECT = evaluateAnswers(LT, { [LearningFact.Flag]: LT, [LearningFact.Name]: LT })
const NAME_WRONG = evaluateAnswers(LV, { [LearningFact.Flag]: LV, [LearningFact.Name]: LT })

async function renderMap(completedResults: readonly CountryAnswerResult[] = []) {
   const fixture = TestBed.createComponent(AtlasMap)
   const selected: (CountryCode | null)[] = []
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

/** Makes the next random pick land on this position in the incomplete countries followed by the unguessed seas. */
function pickPosition(position: number, incompleteCount: number): void {
   vi.spyOn(Math, 'random').mockReturnValue((position + 0.5) / incompleteCount)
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
      expect(COUNTRY_OPTIONS).toHaveLength(89)
   })

   it('should zoom out only until a selected country fits when zoomed in further', async () => {
      // Arrange
      const { fixture } = await renderMap()
      const svg = renderOnPhone(fixture)
      for (let step = 0; step < 25; step++) {
         svg.dispatchEvent(new WheelEvent('wheel', { deltaY: -100, clientX: 195, clientY: 400 }))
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
      getTarget(fixture, 'LT').dispatchEvent(
         new MouseEvent('click', { bubbles: true, clientX: 100 }),
      )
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

   it('should select the Maldives from the sea between its islands', async () => {
      // Arrange
      const { fixture, selected } = await renderMap()

      // Act
      query(fixture, '.scattered-area').dispatchEvent(new MouseEvent('click', { bubbles: true }))

      // Assert
      expect(fixture.nativeElement.querySelectorAll('.scattered-area')).toHaveLength(1)
      expect(selected).toEqual(['MV'])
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

   it('should unselect the selected country when it is tapped, without moving the map', async () => {
      // Arrange
      const { fixture, selected } = await renderMap()
      const svg = renderOnPhone(fixture)
      fixture.componentRef.setInput('selectedCountryCode', 'LT')
      await fixture.whenStable()
      const viewBox = getViewBox(svg)

      // Act
      getTarget(fixture, 'LT').dispatchEvent(new MouseEvent('click', { bubbles: true }))
      await fixture.whenStable()

      // Assert
      expect(selected).toEqual([null])
      expect(getViewBox(svg)).toEqual(viewBox)
   })

   it.each(['Enter', ' '])('should unselect the selected country on the %j key', async (key) => {
      // Arrange
      const { fixture, selected } = await renderMap()
      fixture.componentRef.setInput('selectedCountryCode', 'LT')
      await fixture.whenStable()

      // Act
      getTarget(fixture, 'LT').dispatchEvent(
         new KeyboardEvent('keydown', { key, bubbles: true, cancelable: true }),
      )

      // Assert
      expect(selected).toEqual([null])
   })

   it('should not unselect a country while the key that selected it is held', async () => {
      // Arrange
      const { fixture, selected } = await renderMap()
      fixture.componentRef.setInput('selectedCountryCode', 'LT')
      await fixture.whenStable()

      // Act
      getTarget(fixture, 'LT').dispatchEvent(
         new KeyboardEvent('keydown', { key: 'Enter', repeat: true, bubbles: true }),
      )

      // Assert
      expect(selected).toEqual([])
   })

   it.each([
      ['both guesses are correct', LV, LV, ['completed']],
      ['only the flag is wrong', LT, LV, ['completed', 'completed-partial']],
      ['only the name is wrong', LV, LT, ['completed', 'completed-partial']],
      ['both guesses are wrong', LT, LT, ['completed', 'completed-incorrect']],
   ])('should mark the country shape when %s', async (_, flag, name, expected) => {
      // Arrange
      const result = evaluateAnswers(LV, { [LearningFact.Flag]: flag, [LearningFact.Name]: name })

      // Act
      const { fixture } = await renderMap([result])

      // Assert
      const classes = [...getTarget(fixture, 'LV').classList]
      expect(classes.filter((name) => name.startsWith('completed'))).toEqual(expected)
      expect(getTarget(fixture, 'LT').classList.value).toBe('country-target')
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

   it('should fit the flag and name boxes around the label, so a long name is not cut off', async () => {
      // Arrange
      const labelWidth = getGeometry('LT').label.width

      // Act
      const { fixture } = await renderMap([BOTH_CORRECT])

      // Assert
      const boxes = fixture.nativeElement.querySelectorAll('.country-answer-label foreignObject')
      const [flag, name] = [...boxes].map((box: Element) => {
         const x = Number(box.getAttribute('x'))
         return { left: x, right: x + Number(box.getAttribute('width')) }
      })
      expect(flag.left).toBeCloseTo(labelWidth / -2 - 1)
      expect(flag.right).toBeLessThan(name.left)
      expect(name.right).toBeCloseTo(labelWidth / 2 + 1)
   })

   it('should reveal only the result of the country guessed last, not the saved ones', async () => {
      // Arrange
      const { fixture } = await renderMap([BOTH_CORRECT])
      const revealed = () => fixture.nativeElement.querySelectorAll('.just-guessed')
      const revealedOnLoad = revealed().length

      // Act
      fixture.componentRef.setInput('completedResults', [NAME_WRONG, BOTH_CORRECT])
      await fixture.whenStable()

      // Assert
      expect(revealedOnLoad).toBe(0)
      expect(revealed()).toHaveLength(1)
      expect(revealed()[0].textContent).toContain('Latvia')
   })

   it('should reveal the first result of a new game', async () => {
      // Arrange
      const { fixture } = await renderMap()

      // Act
      fixture.componentRef.setInput('completedResults', [BOTH_CORRECT])
      await fixture.whenStable()

      // Assert
      expect(query(fixture, '.just-guessed')?.textContent).toContain('Lithuania')
   })

   it('should reveal a country again when it is guessed after a restart', async () => {
      // Arrange
      const { fixture } = await renderMap([BOTH_CORRECT])
      fixture.componentRef.setInput('completedResults', [])
      await fixture.whenStable()

      // Act
      fixture.componentRef.setInput('completedResults', [BOTH_CORRECT])
      await fixture.whenStable()

      // Assert
      expect(query(fixture, '.just-guessed')?.textContent).toContain('Lithuania')
   })

   it('should keep the zoom it is gliding to when another country is selected on the way', async () => {
      // Arrange
      const { fixture } = await renderMap()
      const svg = renderOnPhone(fixture)
      const select = (code: CountryCode, clientX: number) =>
         getTarget(fixture, code).dispatchEvent(new MouseEvent('click', { bubbles: true, clientX }))
      select('AD', 0)
      await fixture.whenStable()
      const andorraWidth = getViewBox(svg).width
      for (let step = 0; step < 25; step++) {
         svg.dispatchEvent(new WheelEvent('wheel', { deltaY: 100, clientX: 195, clientY: 400 }))
      }

      // Act
      const media = vi.spyOn(window, 'matchMedia')
      media.mockReturnValue({ matches: false } as MediaQueryList)
      select('AD', 100)
      media.mockRestore()
      select('LT', 200)
      await fixture.whenStable()

      // Assert
      expect(getViewBox(svg).width).toBeCloseTo(andorraWidth)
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

   it('should show the completed percentage in the progress pill', async () => {
      // Act
      const { fixture } = await renderMap([BOTH_CORRECT, NAME_WRONG])

      // Assert
      expect(query(fixture, 'app-map-progress-pill button').textContent).toContain('2% COMPLETE')
   })

   it('should select a random incomplete country on a random pick', async () => {
      // Arrange
      const { fixture, selected } = await renderMap([
         evaluateAnswers(COUNTRY_OPTIONS[0], {
            [LearningFact.Flag]: COUNTRY_OPTIONS[0],
            [LearningFact.Name]: COUNTRY_OPTIONS[0],
         }),
      ])
      pickPosition(4, 117)

      // Act
      fixture.componentInstance.focusRandomIncomplete()

      // Assert
      expect(selected).toEqual([COUNTRY_OPTIONS[5].code])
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

   describe('seas', () => {
      const seaTarget = (fixture: ComponentFixture<AtlasMap>, code: SeaCode) =>
         query(fixture, `g.sea-marker[data-sea-code="${code}"]`)
      const ALL_COUNTRIES = COUNTRY_OPTIONS.map((country) =>
         evaluateAnswers(country, { [LearningFact.Flag]: country, [LearningFact.Name]: country }),
      )

      it('should show an unguessed sea as an unnamed marker that asks to guess it', async () => {
         // Arrange
         const { fixture } = await renderMap()
         const requested: SeaCode[] = []
         fixture.componentInstance.seaRequested.subscribe((code) => requested.push(code))

         // Act
         seaTarget(fixture, 'black').dispatchEvent(new MouseEvent('click', { bubbles: true }))

         // Assert
         expect(seaTarget(fixture, 'black').querySelector('.marker-icon')).not.toBeNull()
         expect(seaTarget(fixture, 'black').textContent).toBe('')
         expect(seaTarget(fixture, 'black').getAttribute('aria-label')).toBe('Guess sea: Black Sea')
         expect(seaTarget(fixture, 'black').getAttribute('role')).toBe('button')
         expect(requested).toEqual(['black'])
      })

      it('should show a marker for a guessed sea until its name is large enough to read', async () => {
         // Arrange
         const { fixture } = await renderMap()

         // Act
         fixture.componentRef.setInput('completedSeas', { black: 'black', red: 'black' })
         await fixture.whenStable()

         // Assert
         for (const code of ['black', 'red'] as const) {
            expect(seaTarget(fixture, code).textContent).toBe('')
            expect(seaTarget(fixture, code).querySelector('.marker-icon')).not.toBeNull()
         }
      })

      it('should show the name of a guessed sea once zoomed in, with a cross after a wrong guess', async () => {
         // Arrange
         const { fixture } = await renderMap()
         renderOnPhone(fixture)
         const nameLines = async (code: SeaCode) => {
            seaTarget(fixture, code).dispatchEvent(new FocusEvent('focus'))
            await fixture.whenStable()
            const lines = seaTarget(fixture, code).querySelectorAll('.sea-name')
            return [...lines].map((line) => line.textContent)
         }

         // Act
         fixture.componentRef.setInput('completedSeas', { black: 'black', red: 'black' })
         await fixture.whenStable()
         const black = await nameLines('black')
         const red = await nameLines('red')

         // Assert
         expect(black.join(' ')).toBe('Black Sea')
         expect(red.join(' ')).toBe('×Red Sea')
      })

      it('should stop offering a guessed sea and say whether the guess was correct', async () => {
         // Arrange
         const { fixture } = await renderMap()
         const requested: SeaCode[] = []
         fixture.componentInstance.seaRequested.subscribe((code) => requested.push(code))

         // Act
         fixture.componentRef.setInput('completedSeas', { black: 'black', red: 'black' })
         await fixture.whenStable()
         seaTarget(fixture, 'black').dispatchEvent(new MouseEvent('click', { bubbles: true }))

         // Assert
         expect(seaTarget(fixture, 'black').getAttribute('aria-label')).toBe(
            'Black Sea completed. Your guess was correct.',
         )
         expect(seaTarget(fixture, 'red').getAttribute('aria-label')).toBe(
            'Red Sea completed. Your guess was incorrect.',
         )
         expect(requested).toEqual([])
      })

      it('should zoom in to a sea too small to show when it gets keyboard focus', async () => {
         // Arrange
         const { fixture } = await renderMap()
         const svg = renderOnPhone(fixture)
         const wasHidden = seaTarget(fixture, 'aegean').classList.contains('too-small')

         // Act
         seaTarget(fixture, 'aegean').dispatchEvent(new FocusEvent('focus'))
         await fixture.whenStable()

         // Assert
         expect(wasHidden).toBe(true)
         expect(seaTarget(fixture, 'aegean').classList).not.toContain('too-small')
         expect(getViewBox(svg).width).toBeLessThan(100)
      })

      it('should show the sea when a random pick lands on a sea', async () => {
         // Arrange
         const { fixture, selected } = await renderMap()
         renderOnPhone(fixture)
         pickPosition(89 + 1, 118)

         // Act
         fixture.componentInstance.focusRandomIncomplete()
         await fixture.whenStable()

         // Assert
         expect(selected).toEqual([])
         expect(document.activeElement).toBe(seaTarget(fixture, SEA_OPTIONS[1].code))
         expect(seaTarget(fixture, SEA_OPTIONS[1].code).classList).not.toContain('too-small')
      })

      it('should pick only unguessed seas once every country is complete', async () => {
         // Arrange
         const { fixture } = await renderMap(ALL_COUNTRIES)
         renderOnPhone(fixture)
         fixture.componentRef.setInput('completedSeas', { [SEA_OPTIONS[0].code]: 'black' })
         await fixture.whenStable()
         pickPosition(2, 28)

         // Act
         fixture.componentInstance.focusRandomIncomplete()
         await fixture.whenStable()

         // Assert
         expect(document.activeElement).toBe(seaTarget(fixture, SEA_OPTIONS[3].code))
      })
   })
})
