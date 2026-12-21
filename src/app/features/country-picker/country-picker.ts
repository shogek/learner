import { Component, input, output, signal, viewChild } from '@angular/core'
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

/** Full-screen grid of every catalog country, shown as flags or as names depending on the fact being answered. */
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
   protected readonly countryOptions = COUNTRY_OPTIONS
   protected readonly openFact = signal<LearningFact | null>(null)

   open(fact: LearningFact): void {
      if (this.dialog().isOpen()) {
         return
      }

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
