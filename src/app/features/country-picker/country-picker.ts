import { Component, computed, input, output, signal, viewChild } from '@angular/core'
import { ModalDialog } from '../../shared/modal-dialog'
import { CountryFlag } from '../country-flag/country-flag'
import {
   COUNTRY_OPTIONS,
   type CountryChoices,
   type CountryCode,
   type CountryOption,
   LearningFact,
} from '../data/country-options'

export interface CountryChoice {
   readonly fact: LearningFact
   readonly country: CountryOption
}

/** Full-screen picker of every catalog country: flags in a shuffled grid, or names in a searchable list. */
@Component({
   imports: [CountryFlag, ModalDialog],
   selector: 'app-country-picker',
   templateUrl: './country-picker.html',
   styleUrl: './country-picker.css',
})
export class CountryPicker {
   readonly choices = input<CountryChoices>({})
   readonly unavailableCountryCodes = input<ReadonlySet<CountryCode>>(new Set())
   readonly chosen = output<CountryChoice>()
   private readonly dialog = viewChild.required(ModalDialog)
   protected readonly LearningFact = LearningFact
   protected readonly openFact = signal<LearningFact | null>(null)
   protected readonly flagOrder = signal<readonly CountryOption[]>(COUNTRY_OPTIONS)
   protected readonly query = signal('')
   protected readonly matchingNames = computed(() => {
      const query = searchable(this.query().trim())
      return COUNTRY_OPTIONS.filter((country) => searchable(country.name).includes(query))
   })

   open(fact: LearningFact): void {
      if (this.dialog().isOpen()) {
         return
      }

      this.flagOrder.set(shuffled(COUNTRY_OPTIONS))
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
 * Lower case without accents, so a search matches however the player types it.
 * e.g. 'Türkiye' => 'turkiye'
 */
function searchable(text: string): string {
   return text
      .normalize('NFD')
      .replace(/\p{Diacritic}/gu, '')
      .toLowerCase()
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
