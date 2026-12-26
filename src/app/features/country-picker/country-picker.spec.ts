import { type ComponentFixture, TestBed } from '@angular/core/testing'
import {
   choice,
   choiceNames,
   collect,
   get,
   getAll,
   query,
   render,
   search,
   tap,
} from '../../../test-helpers'
import { Settings } from '../../shared/settings'
import { COUNTRY_OPTIONS, getCountry, LearningFact } from '../data/country-options'
import { CountryPicker } from './country-picker'
import { nearbyCountries } from './nearby-countries'

type Fixture = ComponentFixture<CountryPicker>

const FACTS = [LearningFact.Flag, LearningFact.Name]
/** The names offered on a small phone for Lithuania, the country these tests select. */
const NEARBY_NAMES = nearbyCountries('LT', new Set(), 28).map(({ name }) => name)
const EVERY_NAME = COUNTRY_OPTIONS.map(({ name }) => name)

async function open(fixture: Fixture, fact: LearningFact): Promise<void> {
   fixture.componentInstance.open(fact)
   await fixture.whenStable()
}

async function renderOpenPicker(
   fact: LearningFact,
   inputs: Readonly<Record<string, unknown>> = {},
): Promise<Fixture> {
   const fixture = await render(CountryPicker, { selectedCountry: getCountry('LT'), ...inputs })
   await open(fixture, fact)
   return fixture
}

describe('CountryPicker', () => {
   beforeEach(() => vi.stubGlobal('innerHeight', 640))
   afterEach(() => vi.unstubAllGlobals())

   it('should show flags without country names or a search field when choosing a flag', async () => {
      // Act
      const fixture = await renderOpenPicker(LearningFact.Flag)

      // Assert
      expect(get(fixture, 'h2').textContent).toBe('Choose a flag')
      expect(choice(fixture, 'Lithuania').textContent?.trim()).toBe('🇱🇹')
      expect(query(fixture, '.picker-search')).toBeNull()
   })

   it('should show a searchable list of names when choosing a name', async () => {
      // Arrange
      const fixture = await renderOpenPicker(LearningFact.Name)
      const heading = get(fixture, 'h2').textContent

      // Act
      await search(fixture, 'atlantis')

      // Assert
      expect(heading).toBe('Choose a country')
      expect(get(fixture, '.picker-empty').textContent).toBe(
         'No country in this list matches “atlantis”.',
      )
   })

   it.each(FACTS)('should report the chosen country for the %s and close', async (fact) => {
      // Arrange
      const fixture = await renderOpenPicker(fact)
      const chosen = collect(fixture.componentInstance.chosen)

      // Act
      await tap(fixture, choice(fixture, 'Latvia'))

      // Assert
      expect(chosen).toEqual([{ fact, country: getCountry('LV') }])
      expect(query(fixture, '.picker-panel')).toBeNull()
   })

   it('should close without a choice from the close button', async () => {
      // Arrange
      const fixture = await renderOpenPicker(LearningFact.Name)
      const chosen = collect(fixture.componentInstance.chosen)

      // Act
      await tap(fixture, '.close-picker')

      // Assert
      expect(chosen).toEqual([])
      expect(get<HTMLDialogElement>(fixture, 'dialog').open).toBe(false)
   })

   it.each([
      [LearningFact.Flag, 'Latvia'],
      [LearningFact.Name, 'Estonia'],
   ])('should highlight only the current choice for the %s', async (fact, name) => {
      // Act
      const fixture = await renderOpenPicker(fact, {
         choices: {
            [LearningFact.Flag]: getCountry('LV'),
            [LearningFact.Name]: getCountry('EE'),
         },
      })

      // Assert
      expect(getAll(fixture, '.is-selected')).toEqual([choice(fixture, name)])
   })

   it('should shuffle the flags each time the picker opens', async () => {
      // Arrange
      const random = vi.spyOn(Math, 'random').mockReturnValue(0)
      onTestFinished(() => random.mockRestore())
      const fixture = await renderOpenPicker(LearningFact.Flag)
      const firstOrder = choiceNames(fixture)
      // Swaps every flag with itself, so the reopened picker shows them in alphabetical order.
      random.mockReturnValue(0.99)

      // Act
      await open(fixture, LearningFact.Flag)

      // Assert
      expect(firstOrder).not.toEqual(NEARBY_NAMES)
      expect([...firstOrder].sort()).toEqual([...NEARBY_NAMES].sort())
      expect(choiceNames(fixture)).toEqual(NEARBY_NAMES)
   })

   it('should start with an empty search, also when opened again on its way out', async () => {
      // Arrange
      const fixture = await renderOpenPicker(LearningFact.Name)
      await search(fixture, 'czech')

      // Act
      await open(fixture, LearningFact.Name)

      // Assert
      expect(get<HTMLInputElement>(fixture, '.picker-search').value).toBe('')
      expect(choiceNames(fixture)).toEqual(NEARBY_NAMES)
   })

   describe('offered countries', () => {
      it('should be the same nearby ones for the flag and the name, the names in alphabetical order', async () => {
         // Arrange
         const fixture = await renderOpenPicker(LearningFact.Flag)
         const flags = choiceNames(fixture)

         // Act
         await open(fixture, LearningFact.Name)

         // Assert
         expect(choiceNames(fixture)).toEqual(NEARBY_NAMES)
         expect(flags.sort()).toEqual([...NEARBY_NAMES].sort())
      })

      it.each([
         [500, 28],
         [640, 28],
         [852, 40],
         [1440, 40],
      ])('should fill a window %i pixels high with %i flags', async (height, count) => {
         // Arrange
         vi.stubGlobal('innerHeight', height)

         // Act
         const fixture = await renderOpenPicker(LearningFact.Flag)

         // Assert
         expect(choiceNames(fixture)).toHaveLength(count)
      })

      it('should stay the same after the window changes size', async () => {
         // Arrange
         const fixture = await renderOpenPicker(LearningFact.Flag)
         vi.stubGlobal('innerHeight', 852)

         // Act
         await open(fixture, LearningFact.Name)

         // Assert
         expect(choiceNames(fixture)).toEqual(NEARBY_NAMES)
      })

      it.each(FACTS)('should not include completed countries, for the %s', async (fact) => {
         // Act
         const fixture = await renderOpenPicker(fact, { completedCountryCodes: new Set(['EE']) })

         // Assert
         expect(choiceNames(fixture)).toHaveLength(28)
         expect(choiceNames(fixture)).not.toContain('Estonia')
      })

      it.each(FACTS)(
         'should be every country in hard mode, with completed ones disabled, for the %s',
         async (fact) => {
            // Arrange
            TestBed.inject(Settings).hardMode.set(true)

            // Act
            const fixture = await renderOpenPicker(fact, {
               completedCountryCodes: new Set(['EE']),
            })

            // Assert
            expect(choiceNames(fixture).sort()).toEqual([...EVERY_NAME].sort())
            expect(getAll(fixture, ':disabled')).toEqual([choice(fixture, 'Estonia')])
         },
      )

      it.each([
         [LearningFact.Flag, false, NEARBY_NAMES],
         [LearningFact.Name, false, NEARBY_NAMES],
         [LearningFact.Flag, true, EVERY_NAME],
         [LearningFact.Name, true, EVERY_NAME],
      ])(
         'should include completed countries when the player keeps them, for the %s with hard mode %s',
         async (fact, hardMode, expected) => {
            // Arrange
            TestBed.inject(Settings).hardMode.set(hardMode)
            TestBed.inject(Settings).keepGuessed.set(true)

            // Act
            const fixture = await renderOpenPicker(fact, {
               completedCountryCodes: new Set(['EE']),
            })

            // Assert
            expect(choiceNames(fixture).sort()).toEqual([...expected].sort())
            expect(getAll(fixture, ':disabled')).toEqual([])
         },
      )
   })
})
