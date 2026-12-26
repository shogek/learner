import { type ComponentFixture, TestBed } from '@angular/core/testing'
import { Settings } from '../../shared/settings'
import {
   COUNTRY_OPTIONS,
   type CountryCode,
   getCountry,
   LearningFact,
} from '../data/country-options'
import { type CountryChoice, CountryPicker } from './country-picker'
import { nearbyCountries } from './nearby-countries'

async function renderPicker(
   fact: LearningFact,
   selected: CountryCode = 'LT',
): Promise<{
   fixture: ComponentFixture<CountryPicker>
   chosen: CountryChoice[]
}> {
   const fixture = TestBed.createComponent(CountryPicker)
   fixture.componentRef.setInput('selectedCountry', getCountry(selected))
   const chosen: CountryChoice[] = []
   fixture.componentInstance.chosen.subscribe((choice) => chosen.push(choice))
   await fixture.whenStable()
   fixture.componentInstance.open(fact)
   await fixture.whenStable()
   return { fixture, chosen }
}

function query(fixture: ComponentFixture<CountryPicker>, selector: string) {
   return fixture.nativeElement.querySelector(selector) as HTMLElement | null
}

function choices(fixture: ComponentFixture<CountryPicker>): HTMLButtonElement[] {
   return [...fixture.nativeElement.querySelectorAll('.picker-choice')]
}

/** Each flag's accessible name, or each name choice's English line. */
function choiceLabels(fixture: ComponentFixture<CountryPicker>): (string | undefined)[] {
   return choices(fixture).map(
      (choice) =>
         choice.getAttribute('aria-label') ??
         choice.querySelector('span')?.firstChild?.textContent?.trim(),
   )
}

function choice(fixture: ComponentFixture<CountryPicker>, name: string): HTMLButtonElement {
   return choices(fixture)[choiceLabels(fixture).indexOf(name)]
}

async function search(fixture: ComponentFixture<CountryPicker>, text: string): Promise<void> {
   const field = query(fixture, '.picker-search') as HTMLInputElement
   field.value = text
   field.dispatchEvent(new Event('input'))
   await fixture.whenStable()
}

/** The names offered on a small phone for Lithuania, the country these tests select. */
const ALPHABETICAL_NAMES = nearbyCountries('LT', new Set(), 28).map((country) => country.name)

function getDialog(fixture: ComponentFixture<CountryPicker>): HTMLDialogElement {
   return fixture.nativeElement.querySelector('dialog')
}

describe('CountryPicker', () => {
   beforeEach(() => vi.stubGlobal('innerHeight', 640))
   afterEach(() => vi.unstubAllGlobals())

   it('should show flags without country names when choosing a flag', async () => {
      // Act
      const { fixture } = await renderPicker(LearningFact.Flag)

      // Assert
      expect(query(fixture, 'h2')?.textContent).toBe('Choose a flag')
      expect(query(fixture, '.picker-grid')?.classList).toContain('flag-grid')
      expect(query(fixture, '.picker-grid')?.textContent).not.toContain('Lithuania')
      expect(query(fixture, '.picker-grid')?.textContent).not.toContain('Lietuva')
   })

   it('should show each country name with its Lithuanian name underneath when choosing a name', async () => {
      // Act
      const { fixture } = await renderPicker(LearningFact.Name)

      // Assert
      expect(query(fixture, 'h2')?.textContent).toBe('Choose a country')
      expect(choice(fixture, 'Lithuania').querySelector('[lang="lt"]')?.textContent).toBe('Lietuva')
   })

   it('should report the chosen country for the open fact and close', async () => {
      // Arrange
      const { fixture, chosen } = await renderPicker(LearningFact.Flag)

      // Act
      query(fixture, '.picker-choice[aria-label="Latvia"]')?.click()
      await fixture.whenStable()

      // Assert
      expect(chosen).toEqual([{ fact: LearningFact.Flag, country: getCountry('LV') }])
      expect(getDialog(fixture).open).toBe(false)
   })

   it('should close without a choice from the close button', async () => {
      // Arrange
      const { fixture, chosen } = await renderPicker(LearningFact.Name)

      // Act
      query(fixture, '.close-picker')?.click()
      await fixture.whenStable()

      // Assert
      expect(chosen).toEqual([])
      expect(getDialog(fixture).open).toBe(false)
   })

   it('should close without a choice on Escape', async () => {
      // Arrange
      const { fixture, chosen } = await renderPicker(LearningFact.Name)

      // Act
      getDialog(fixture).dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' }))
      await fixture.whenStable()

      // Assert
      expect(chosen).toEqual([])
      expect(getDialog(fixture).open).toBe(false)
   })

   it('should offer the same nearby countries for the flag and the name', async () => {
      // Arrange
      const { fixture } = await renderPicker(LearningFact.Flag)
      const flags = choiceLabels(fixture)
      query(fixture, '.close-picker')?.click()
      await fixture.whenStable()

      // Act
      fixture.componentInstance.open(LearningFact.Name)
      await fixture.whenStable()

      // Assert
      expect(choiceLabels(fixture)).toEqual(ALPHABETICAL_NAMES)
      expect([...flags].sort()).toEqual([...ALPHABETICAL_NAMES].sort())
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
      const { fixture } = await renderPicker(LearningFact.Flag)

      // Assert
      expect(choices(fixture)).toHaveLength(count)
   })

   it('should offer the same countries after the window changes size', async () => {
      // Arrange
      const { fixture } = await renderPicker(LearningFact.Flag)
      query(fixture, '.close-picker')?.click()
      vi.stubGlobal('innerHeight', 852)
      await fixture.whenStable()

      // Act
      fixture.componentInstance.open(LearningFact.Name)
      await fixture.whenStable()

      // Assert
      expect(choiceLabels(fixture)).toEqual(ALPHABETICAL_NAMES)
   })

   it('should leave out completed countries', async () => {
      // Arrange
      const fixture = TestBed.createComponent(CountryPicker)
      fixture.componentRef.setInput('selectedCountry', getCountry('EE'))
      fixture.componentRef.setInput('unavailableCountryCodes', new Set(['LT']))
      await fixture.whenStable()

      // Act
      fixture.componentInstance.open(LearningFact.Name)
      await fixture.whenStable()

      // Assert
      expect(choiceLabels(fixture)).toHaveLength(28)
      expect(choiceLabels(fixture)).toContain('Latvia')
      expect(choiceLabels(fixture)).not.toContain('Lithuania')
   })

   it.each([LearningFact.Flag, LearningFact.Name])(
      'should offer every country in hard mode, with completed ones disabled, for the %s',
      async (fact) => {
         // Arrange
         TestBed.inject(Settings).setHardMode(true)
         const fixture = TestBed.createComponent(CountryPicker)
         fixture.componentRef.setInput('selectedCountry', getCountry('EE'))
         fixture.componentRef.setInput('unavailableCountryCodes', new Set(['LT']))
         await fixture.whenStable()

         // Act
         fixture.componentInstance.open(fact)
         await fixture.whenStable()

         // Assert
         const disabled = choices(fixture).filter((button) => button.disabled)
         expect(choiceLabels(fixture).sort()).toEqual(
            COUNTRY_OPTIONS.map(({ name }) => name).sort(),
         )
         expect(disabled).toEqual([choice(fixture, 'Lithuania')])
         expect(disabled[0].getAttribute('aria-description')).toBe(
            'Unavailable because this country is complete',
         )
      },
   )

   it('should mark the current choice for the open fact', async () => {
      // Arrange
      const fixture = TestBed.createComponent(CountryPicker)
      fixture.componentRef.setInput('selectedCountry', getCountry('LT'))
      fixture.componentRef.setInput('choices', {
         [LearningFact.Flag]: getCountry('LV'),
         [LearningFact.Name]: getCountry('EE'),
      })
      await fixture.whenStable()

      // Act
      fixture.componentInstance.open(LearningFact.Flag)
      await fixture.whenStable()

      // Assert
      const pressed = fixture.nativeElement.querySelectorAll('[aria-pressed="true"]')
      expect([...pressed].map((button: Element) => button.getAttribute('aria-label'))).toEqual([
         'Latvia',
      ])
   })

   it('should shuffle the flags each time the picker opens', async () => {
      // Arrange
      const random = vi.spyOn(Math, 'random').mockReturnValue(0)
      const { fixture } = await renderPicker(LearningFact.Flag)
      const firstOrder = choiceLabels(fixture)
      query(fixture, '.close-picker')?.click()
      await fixture.whenStable()
      // Swaps every flag with itself, so the reopened picker shows them in alphabetical order.
      random.mockReturnValue(0.99)

      // Act
      fixture.componentInstance.open(LearningFact.Flag)
      await fixture.whenStable()

      // Assert
      expect(firstOrder).not.toEqual(ALPHABETICAL_NAMES)
      expect([...firstOrder].sort()).toEqual([...ALPHABETICAL_NAMES].sort())
      expect(choiceLabels(fixture)).toEqual(ALPHABETICAL_NAMES)
      random.mockRestore()
   })

   it('should list names in alphabetical order with a search field', async () => {
      // Arrange
      const random = vi.spyOn(Math, 'random').mockReturnValue(0)

      // Act
      const { fixture } = await renderPicker(LearningFact.Name)

      // Assert
      expect(choiceLabels(fixture)).toEqual(ALPHABETICAL_NAMES)
      expect(query(fixture, '.picker-search')).not.toBeNull()
      random.mockRestore()
   })

   it('should not show a search field when choosing a flag', async () => {
      // Act
      const { fixture } = await renderPicker(LearningFact.Flag)

      // Assert
      expect(query(fixture, '.picker-search')).toBeNull()
   })

   it('should filter names ignoring case and accents', async () => {
      // Arrange
      const { fixture } = await renderPicker(LearningFact.Name, 'IR')

      // Act
      await search(fixture, ' TURK')

      // Assert
      expect(choiceLabels(fixture)).toEqual(['Türkiye', 'Turkmenistan'])
   })

   it('should match a search anywhere in the name', async () => {
      // Arrange
      const { fixture } = await renderPicker(LearningFact.Name)

      // Act
      await search(fixture, 'republic')

      // Assert
      expect(choiceLabels(fixture)).toEqual(['Czech Republic'])
   })

   it.each([
      ['VOKIETIJA', 'LT'],
      ['prancuz', 'LT'],
      ['pietų kor', 'CN'],
   ] as const)('should find one country by its Lithuanian name from %j', async (text, selected) => {
      // Arrange
      const { fixture } = await renderPicker(LearningFact.Name, selected)

      // Act
      await search(fixture, text)

      // Assert
      expect(choices(fixture)).toHaveLength(1)
   })

   it('should say so when no name matches the search', async () => {
      // Arrange
      const { fixture } = await renderPicker(LearningFact.Name)

      // Act
      await search(fixture, 'atlantis')

      // Assert
      expect(choiceLabels(fixture)).toEqual([])
      expect(query(fixture, '.picker-empty')?.textContent).toBe(
         'No country in this list matches “atlantis”.',
      )
   })

   it('should clear the search when the picker opens again', async () => {
      // Arrange
      const { fixture } = await renderPicker(LearningFact.Name)
      await search(fixture, 'czech')
      query(fixture, '.close-picker')?.click()
      await fixture.whenStable()

      // Act
      fixture.componentInstance.open(LearningFact.Name)
      await fixture.whenStable()

      // Assert
      expect((query(fixture, '.picker-search') as HTMLInputElement).value).toBe('')
      expect(choiceLabels(fixture)).toEqual(ALPHABETICAL_NAMES)
   })
})
