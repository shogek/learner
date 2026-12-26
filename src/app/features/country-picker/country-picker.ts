import { Component, computed, inject, input, output, signal, viewChild } from '@angular/core'
import { ModalDialog } from '../../shared/modal-dialog'
import { SearchField } from '../../shared/search-field'
import { Settings } from '../../shared/settings'
import { filterByName } from '../../shared/filter-by-name'
import { CountryFlag } from '../country-flag/country-flag'
import {
   COUNTRY_OPTIONS,
   type CountryChoices,
   type CountryCode,
   type CountryOption,
   LearningFact,
} from '../data/country-options'
import { nearbyCountries } from './nearby-countries'

export interface CountryChoice {
   readonly fact: LearningFact
   readonly country: CountryOption
}

/**
 * Full-screen picker of the countries near the selected one, or of every country in hard mode: flags in a
 * shuffled grid, or names in a searchable list.
 */
@Component({
   imports: [CountryFlag, ModalDialog, SearchField],
   selector: 'app-country-picker',
   templateUrl: './country-picker.html',
   styleUrls: ['../../shared/picker.css', './country-picker.css'],
})
export class CountryPicker {
   readonly selectedCountry = input<CountryOption | null>(null)
   readonly choices = input<CountryChoices>({})
   readonly unavailableCountryCodes = input<ReadonlySet<CountryCode>>(new Set())
   readonly chosen = output<CountryChoice>()
   private readonly dialog = viewChild.required(ModalDialog)
   private readonly settings = inject(Settings)
   protected readonly LearningFact = LearningFact
   protected readonly openFact = signal<LearningFact | null>(null)
   protected readonly flagOrder = signal<readonly CountryOption[]>([])
   protected readonly query = signal('')
   /** Measured once, so both pickers keep offering the same countries when the window changes size. */
   private readonly nearbyCount = flagsThatFit(window.innerHeight)
   private readonly offeredCountries = computed(() => {
      if (this.settings.hardMode()) {
         return COUNTRY_OPTIONS
      }

      const country = this.selectedCountry()
      return country
         ? nearbyCountries(country.code, this.unavailableCountryCodes(), this.nearbyCount)
         : []
   })
   protected readonly matchingCountries = computed(() =>
      filterByName(this.offeredCountries(), this.query()),
   )

   open(fact: LearningFact): void {
      if (this.dialog().isOpen()) {
         return
      }

      this.flagOrder.set(shuffled(this.offeredCountries()))
      this.query.set('')
      this.openFact.set(fact)
      this.dialog().open()
   }

   protected choose(country: CountryOption): void {
      const fact = this.openFact()
      if (fact !== null) {
         this.chosen.emit({ fact, country })
      }
      this.dialog().close()
   }
}

/**
 * The flags that fill the picker without scrolling, in full rows of four. At least the seven rows that fit on a
 * small phone, and at most ten, so a tall window does not turn the nearby countries into most of the catalog.
 */
function flagsThatFit(windowHeight: number): number {
   // From the picker's CSS: a row with its gap, and all that is above and below the rows, with room for taller fonts.
   const rowHeight = 72
   const otherHeight = 130
   const rows = Math.floor((windowHeight - otherHeight) / rowHeight)
   return 4 * Math.min(10, Math.max(7, rows))
}

/** A copy in random order (Fisher–Yates). */
function shuffled<T>(items: readonly T[]): T[] {
   const result = [...items]
   for (let index = result.length - 1; index > 0; index--) {
      const swapIndex = Math.floor(Math.random() * (index + 1))
      ;[result[index], result[swapIndex]] = [result[swapIndex], result[index]]
   }
   return result
}
