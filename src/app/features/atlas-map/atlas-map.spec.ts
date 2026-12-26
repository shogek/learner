import { type ComponentFixture } from '@angular/core/testing'
import {
   collect,
   get,
   getAll,
   query,
   render,
   resultOf,
   setInputs,
   tap,
} from '../../../test-helpers'
import {
   COUNTRY_MAP_GEOMETRIES,
   COUNTRY_MAP_VIEWBOX,
   SEA_MAP_GEOMETRIES,
} from '../data/country-boundaries'
import { type CountryCode, COUNTRY_OPTIONS } from '../data/country-options'
import { type SeaCode } from '../data/sea-options'
import { AtlasMap } from './atlas-map'
import { AREA_PADDING_PX, clientPointToMap, type MapViewBox } from './map-view-box'

type Fixture = ComponentFixture<AtlasMap>

const PHONE = { left: 0, top: 0, width: 390, height: 844 } as DOMRect
const EVERY_COUNTRY = COUNTRY_OPTIONS.map(({ code }) => resultOf(code))

const country = (code: CountryCode) => `[data-country-code="${code}"]`
const sea = (code: SeaCode) => `[data-sea-code="${code}"]`

/** The map at a phone's size; jsdom lays nothing out. */
async function renderOnPhone(inputs: Readonly<Record<string, unknown>> = {}): Promise<Fixture> {
   const fixture = await render(AtlasMap, inputs)
   vi.spyOn(get<Element>(fixture, 'svg'), 'getBoundingClientRect').mockReturnValue(PHONE)
   return fixture
}

/** Returns a function that gives the map a size on screen, as a browser does; jsdom has no ResizeObserver. */
function fakeMapSize(): (size: Partial<DOMRectReadOnly>) => void {
   let resize: (size: Partial<DOMRectReadOnly>) => void = () => undefined
   class FakeResizeObserver {
      constructor(callback: (entries: { contentRect: Partial<DOMRectReadOnly> }[]) => void) {
         resize = (contentRect) => callback([{ contentRect }])
      }
      observe = () => undefined
      disconnect = () => undefined
   }
   vi.stubGlobal('ResizeObserver', FakeResizeObserver)
   onTestFinished(() => void vi.unstubAllGlobals())
   return (size) => resize(size)
}

function getViewBox(fixture: Fixture): MapViewBox {
   const attribute = get(fixture, 'svg').getAttribute('viewBox') ?? ''
   const [x, y, width, height] = attribute.split(' ').map(Number)
   return { x, y, width, height }
}

async function scrollAllTheWay(fixture: Fixture, direction: 'in' | 'out'): Promise<void> {
   const deltaY = direction === 'in' ? -100 : 100
   for (let notch = 0; notch < 25; notch++) {
      get(fixture, 'svg').dispatchEvent(
         new WheelEvent('wheel', { deltaY, clientX: 195, clientY: 400 }),
      )
   }
   await fixture.whenStable()
}

function getGeometry(code: CountryCode) {
   const geometry = COUNTRY_MAP_GEOMETRIES.find((candidate) => candidate.code === code)
   if (!geometry) {
      throw new Error(`No map geometry for ${code}.`)
   }
   return geometry
}

/** Picks at random, landing on this position in the incomplete countries followed by the unguessed seas. */
async function pickRandom(fixture: Fixture, position: number, incomplete: number): Promise<void> {
   vi.spyOn(Math, 'random').mockReturnValue((position + 0.5) / incomplete)
   fixture.componentInstance.pickRandomIncomplete()
   await fixture.whenStable()
}

describe('AtlasMap', () => {
   afterEach(() => {
      vi.restoreAllMocks()
   })

   it('should draw every country inside its bounds, and the land around them at the same scale', async () => {
      // Act
      const fixture = await render(AtlasMap)

      // Assert
      const transforms = getAll(fixture, '.country-shape, .context-shape').map((shape) =>
         shape.getAttribute('transform'),
      )
      const scale = Number(/^scale\((.+)\)$/.exec(transforms[0] ?? '')?.[1])
      expect(new Set(transforms).size).toBe(1)
      expect(getAll(fixture, '.country-shape')).toHaveLength(COUNTRY_OPTIONS.length)
      for (const { code, path, bounds } of COUNTRY_MAP_GEOMETRIES) {
         const [x, y] = path
            .slice(1)
            .split(/[ l]/)
            .map((step) => Number(step) * scale)
         expect(x - bounds.x, code).toBeGreaterThan(-0.01)
         expect(y - bounds.y, code).toBeGreaterThan(-0.01)
         expect(x - bounds.x - bounds.width, code).toBeLessThan(0.01)
         expect(y - bounds.y - bounds.height, code).toBeLessThan(0.01)
      }
   })

   describe('selecting a country', () => {
      it('should select an incomplete country that is tapped', async () => {
         // Arrange
         const fixture = await render(AtlasMap)
         const selected = collect(fixture.componentInstance.countrySelected)

         // Act
         await tap(fixture, country('LT'))

         // Assert
         expect(selected).toEqual(['LT'])
      })

      it('should highlight only the selected country', async () => {
         // Act
         const fixture = await render(AtlasMap, { selectedCountryCode: 'LT' })

         // Assert
         expect(getAll(fixture, '.selected')).toEqual([get(fixture, country('LT'))])
      })

      it('should zoom in far enough that the label shows once the country is guessed', async () => {
         // Arrange
         const fixture = await renderOnPhone()

         // Act
         await tap(fixture, country('NO'))
         await setInputs(fixture, { completedResults: [resultOf('NO')] })

         // Assert
         expect(get(fixture, '.country-answer-label').style.visibility).toBe('')
      })

      it('should zoom in less when the map has more room on screen', async () => {
         // Arrange
         const resize = fakeMapSize()
         const fixture = await render(AtlasMap)
         await tap(fixture, country('GB'))
         const onPhone = getViewBox(fixture).width
         await scrollAllTheWay(fixture, 'out')

         // Act
         resize({ width: 1920, height: 1080 })
         await tap(fixture, country('GB'))

         // Assert
         expect(onPhone).toBeLessThan(getGeometry('GB').focusWidth)
         expect(getViewBox(fixture).width).toBeCloseTo(getGeometry('GB').focusWidth)
      })

      it('should zoom out only until a selected country fits when zoomed in further', async () => {
         // Arrange
         const fixture = await renderOnPhone()
         await scrollAllTheWay(fixture, 'in')

         // Act
         await tap(fixture, country('LT'))

         // Assert
         const { x, width } = getGeometry('LT').bounds
         const mapX = (clientX: number) =>
            clientPointToMap(PHONE, clientX, 0, getViewBox(fixture)).x
         expect(mapX(AREA_PADDING_PX)).toBeCloseTo(x)
         expect(mapX(PHONE.width - AREA_PADDING_PX)).toBeCloseTo(x + width)
      })

      it('should keep the zoom when a selected country already fits', async () => {
         // Arrange
         const fixture = await renderOnPhone()
         await tap(fixture, country('AD'))
         const andorraWidth = getViewBox(fixture).width

         // Act
         await tap(fixture, country('LT'))

         // Assert
         const { bounds } = getGeometry('LT')
         const viewBox = getViewBox(fixture)
         expect(viewBox.width).toBeCloseTo(andorraWidth)
         expect(viewBox.x + viewBox.width / 2).toBeCloseTo(bounds.x + bounds.width / 2)
         expect(viewBox.y + viewBox.height / 2).toBeCloseTo(bounds.y + bounds.height / 2)
      })

      it('should keep the zoom it is gliding to when another country is selected on the way', async () => {
         // Arrange
         const fixture = await renderOnPhone()
         await tap(fixture, country('AD'))
         const andorraWidth = getViewBox(fixture).width
         await scrollAllTheWay(fixture, 'out')

         // Act
         const media = vi.spyOn(window, 'matchMedia')
         media.mockReturnValue({ matches: false } as MediaQueryList)
         get(fixture, country('AD')).dispatchEvent(new MouseEvent('click', { bubbles: true }))
         media.mockRestore()
         await tap(fixture, country('LT'))

         // Assert
         expect(getViewBox(fixture).width).toBeCloseTo(andorraWidth)
      })

      it('should unselect the selected country when it is tapped, without moving the map', async () => {
         // Arrange
         const fixture = await renderOnPhone({ selectedCountryCode: 'LT' })
         const selected = collect(fixture.componentInstance.countrySelected)

         // Act
         await tap(fixture, country('LT'))

         // Assert
         expect(selected).toEqual([null])
         expect(getViewBox(fixture)).toEqual(COUNTRY_MAP_VIEWBOX)
      })

      it('should select the Maldives from the sea between its islands', async () => {
         // Arrange
         const fixture = await render(AtlasMap)
         const selected = collect(fixture.componentInstance.countrySelected)

         // Act
         await tap(fixture, '.scattered-area')

         // Assert
         expect(getAll(fixture, '.scattered-area')).toHaveLength(1)
         expect(selected).toEqual(['MV'])
      })

      it('should draw San Marino as land that cannot be selected', async () => {
         // Arrange
         const fixture = await render(AtlasMap)
         const selected = collect(fixture.componentInstance.countrySelected)

         // Act
         for (const land of getAll(fixture, '.context-shape')) {
            await tap(fixture, land)
         }

         // Assert
         const names = getAll(fixture, '.context-name').map((name) => name.textContent?.trim())
         expect(names).toContain('San Marino')
         expect(getAll(fixture, '.context-shape')).toHaveLength(names.length + 1)
         expect(selected).toEqual([])
      })
   })

   describe('results', () => {
      it('should ask to show the result of a completed country that is tapped', async () => {
         // Arrange
         const latvia = resultOf('LV', { name: 'LT' })
         const fixture = await renderOnPhone({ completedResults: [resultOf('LT'), latvia] })
         const selected = collect(fixture.componentInstance.countrySelected)
         const requested = collect(fixture.componentInstance.resultRequested)

         // Act
         await tap(fixture, country('LV'))

         // Assert
         expect(requested).toEqual([latvia])
         expect(selected).toEqual([])
         expect(getViewBox(fixture)).toEqual(COUNTRY_MAP_VIEWBOX)
      })

      it.each([
         ['both guesses are correct', {}, ['completed']],
         ['only the flag is wrong', { flag: 'LT' }, ['completed', 'completed-partial']],
         ['only the name is wrong', { name: 'LT' }, ['completed', 'completed-partial']],
         ['both are wrong', { flag: 'LT', name: 'EE' }, ['completed', 'completed-incorrect']],
      ] as const)('should mark the country shape when %s', async (_, guesses, expected) => {
         // Act
         const fixture = await render(AtlasMap, { completedResults: [resultOf('LV', guesses)] })

         // Assert
         const classes = [...get(fixture, country('LV')).classList]
         expect(classes.filter((name) => name.startsWith('completed'))).toEqual(expected)
         expect(get(fixture, country('LT')).classList.value).toBe('country-target')
      })

      it.each([
         ['flag', { flag: 'EE' }, [false, true]],
         ['name', { name: 'EE' }, [true, false]],
      ] as const)(
         'should show the correct flag and name, each marked by its own guess, after a wrong %s',
         async (_, guesses, correct) => {
            // Act
            const fixture = await render(AtlasMap, { completedResults: [resultOf('LV', guesses)] })

            // Assert
            const cards = getAll(fixture, '.country-label-card')
            const withClass = (elements: readonly Element[], name: string) =>
               elements.map(({ classList }) => classList.contains(name))
            expect(cards.map((card) => card.textContent?.trim())).toEqual(['🇱🇻', 'Latvia'])
            expect(withClass(cards, 'answer-correct')).toEqual(correct)
            expect(withClass(cards, 'answer-wrong')).toEqual(correct.map((right) => !right))
            expect(withClass(getAll(fixture, '.answer-reveal'), 'reveal-correct')).toEqual(correct)
         },
      )

      it('should show a label at its spot in the country, once zoomed in far enough to read it', async () => {
         // Arrange
         const fixture = await renderOnPhone({ completedResults: [resultOf('LV')] })
         const label = get(fixture, '.country-answer-label')
         const visibilityAtFirst = label.style.visibility

         // Act
         await tap(fixture, country('LT'))

         // Assert
         const { x, y } = getGeometry('LV').label
         expect(visibilityAtFirst).toBe('hidden')
         expect(label.style.visibility).toBe('')
         expect(label.getAttribute('transform')).toContain(`translate(${x} ${y}) scale(`)
      })

      it('should show more labels when the map gets more room on screen', async () => {
         // Arrange
         const resize = fakeMapSize()
         const fixture = await render(AtlasMap, { completedResults: EVERY_COUNTRY })
         const countShown = () =>
            getAll(fixture, '.country-answer-label').filter(({ style }) => !style.visibility).length
         const atFirst = countShown()

         // Act
         resize({ width: 1920, height: 1080 })
         await fixture.whenStable()

         // Assert
         expect(countShown()).toBeGreaterThan(atFirst)
      })

      it('should draw labels after every country, so neighbours do not paint over them', async () => {
         // Act
         const fixture = await render(AtlasMap, { completedResults: [resultOf('LT')] })

         // Assert
         const lastCountry = getAll(fixture, '.country-target').at(-1)
         const label = get(fixture, '.country-answer-label')
         expect(lastCountry && lastCountry.compareDocumentPosition(label)).toBe(
            Node.DOCUMENT_POSITION_FOLLOWING,
         )
      })

      it('should fit the flag and name boxes around the label, so a long name is not cut off', async () => {
         // Arrange
         const labelWidth = getGeometry('LT').label.width

         // Act
         const fixture = await render(AtlasMap, { completedResults: [resultOf('LT')] })

         // Assert
         const [flag, name] = getAll(fixture, '.country-answer-label foreignObject').map((box) => {
            const left = Number(box.getAttribute('x'))
            return { left, right: left + Number(box.getAttribute('width')) }
         })
         expect(flag.left).toBeCloseTo(labelWidth / -2 - 1)
         expect(flag.right).toBeLessThan(name.left)
         expect(name.right).toBeCloseTo(labelWidth / 2 + 1)
      })

      it('should reveal only the result of the country guessed last', async () => {
         // Act
         const fixture = await render(AtlasMap, {
            completedResults: [resultOf('LV'), resultOf('LT')],
            justGuessed: 'LV',
         })

         // Assert
         const revealed = getAll(fixture, '.just-guessed')
         expect(revealed).toHaveLength(1)
         expect(revealed[0].textContent).toContain('Latvia')
      })

      it('should wait for the label fonts, whose widths the labels are fitted to', async () => {
         // Arrange
         let finishLoading: () => void = () => undefined
         const loading = new Promise<void>((resolve) => (finishLoading = resolve))
         const load = vi.fn<(font: string) => Promise<void>>(() => loading)
         Object.defineProperty(document, 'fonts', { configurable: true, value: { load } })
         onTestFinished(() => void Reflect.deleteProperty(document, 'fonts'))
         const labels = '.country-answer-label, .context-label, [data-sea-code]'
         const fixture = await render(AtlasMap, { completedResults: [resultOf('LV')] })
         const labelBefore = query(fixture, labels)

         // Act
         finishLoading()
         await vi.waitFor(() => get(fixture, labels))

         // Assert
         expect(load.mock.calls.flat().sort()).toEqual(['700 15px Arimo', 'italic 15px Tinos'])
         expect(labelBefore).toBeNull()
         expect(getAll(fixture, labels)).toHaveLength(1 + 5 + SEA_MAP_GEOMETRIES.length)
      })

      it('should show the labels in another font when the label fonts do not load', async () => {
         // Arrange
         const load = () => Promise.reject(new DOMException('No network', 'NetworkError'))
         Object.defineProperty(document, 'fonts', { configurable: true, value: { load } })
         onTestFinished(() => void Reflect.deleteProperty(document, 'fonts'))

         // Act
         const fixture = await render(AtlasMap, { completedResults: [resultOf('LV')] })

         // Assert
         await vi.waitFor(() => get(fixture, '.country-answer-label'))
      })
   })

   describe('seas', () => {
      it('should ask to guess the sea whose marker is tapped, and mark it as the active one', async () => {
         // Arrange
         const fixture = await render(AtlasMap)
         const requested = collect(fixture.componentInstance.seaRequested)

         // Act
         await tap(fixture, sea('black'))

         // Assert
         expect(requested).toEqual(['black'])
         expect(getAll(fixture, '.active')).toEqual([get(fixture, sea('black'))])
      })

      it.each([
         ['a sea is guessed', { completedSeas: { black: 'black' } }],
         ['a country is selected', { selectedCountryCode: 'LT' }],
      ])('should have no active sea once %s', async (_, inputs) => {
         // Arrange
         const fixture = await render(AtlasMap)
         await tap(fixture, sea('red'))

         // Act
         await setInputs(fixture, inputs)

         // Assert
         expect(query(fixture, '.active')).toBeNull()
      })

      it('should pass on what each sea was taken for', async () => {
         // Act
         const fixture = await render(AtlasMap, {
            completedSeas: { black: 'red', baltic: 'baltic' },
         })

         // Assert
         expect(getAll(fixture, '.answer-wrong')).toEqual([get(fixture, sea('black'))])
         expect(getAll(fixture, '.answer-correct')).toEqual([get(fixture, sea('baltic'))])
      })

      it('should show more markers when the map gets more room on screen', async () => {
         // Arrange
         const resize = fakeMapSize()
         const fixture = await render(AtlasMap)
         const atFirst = getAll(fixture, '.marker-disc').length

         // Act
         resize({ width: 1920, height: 1080 })
         await fixture.whenStable()

         // Assert
         expect(getAll(fixture, '.marker-disc').length).toBeGreaterThan(atFirst)
      })
   })

   describe('a random pick', () => {
      it('should select an incomplete country', async () => {
         // Arrange
         const [first] = COUNTRY_MAP_GEOMETRIES
         const fixture = await renderOnPhone({ completedResults: [resultOf(first.code)] })
         const selected = collect(fixture.componentInstance.countrySelected)

         // Act
         await pickRandom(fixture, 4, 88 + 29)

         // Assert
         expect(selected).toEqual([COUNTRY_MAP_GEOMETRIES[5].code])
         expect(getViewBox(fixture).width).toBeLessThan(COUNTRY_MAP_VIEWBOX.width)
      })

      it('should zoom in to an unguessed sea and mark it as the active one', async () => {
         // Arrange
         const [, aegean] = SEA_MAP_GEOMETRIES
         const fixture = await renderOnPhone()
         const selected = collect(fixture.componentInstance.countrySelected)
         const shownAtFirst = query(fixture, `${sea(aegean.code)} .marker-disc`)

         // Act
         await pickRandom(fixture, 89 + 1, 89 + 29)

         // Assert
         const { x, y, width, height } = getViewBox(fixture)
         expect(selected).toEqual([])
         expect(shownAtFirst).toBeNull()
         expect(query(fixture, `${sea(aegean.code)}.active .marker-disc`)).not.toBeNull()
         expect(x + width / 2).toBeCloseTo(aegean.marker.x)
         expect(y + height / 2).toBeCloseTo(aegean.marker.y)
      })

      it('should pick only unguessed seas once every country is complete', async () => {
         // Arrange
         const [first, , , fourth] = SEA_MAP_GEOMETRIES
         const fixture = await renderOnPhone({
            completedResults: EVERY_COUNTRY,
            completedSeas: { [first.code]: 'black' },
         })

         // Act
         await pickRandom(fixture, 2, 28)

         // Assert
         expect(getAll(fixture, '.active')).toEqual([get(fixture, sea(fourth.code))])
      })
   })
})
