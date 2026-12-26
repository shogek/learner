import { Component, computed, input, linkedSignal, output } from '@angular/core'
import { AnswerCard } from '@features/answer-card/answer-card'
import { type CountryChoice, CountryPicker } from '@features/country-picker/country-picker'
import {
   type CountryAnswers,
   type CountryChoices,
   type CountryCode,
   type CountryOption,
   LearningFact,
} from '@features/data/country-options'

@Component({
   imports: [AnswerCard, CountryPicker],
   selector: 'app-answer-dock',
   templateUrl: './answer-dock.html',
   styleUrl: './answer-dock.css',
})
export class AnswerDock {
   readonly selectedCountry = input<CountryOption | null>(null)
   readonly allCountriesCompleted = input(false)
   readonly allSeasCompleted = input(false)
   readonly completedCountryCodes = input<ReadonlySet<CountryCode>>(new Set())
   readonly submitted = output<CountryAnswers>()
   readonly randomPickRequested = output<void>()
   protected readonly LearningFact = LearningFact
   /** Starts empty again whenever another country is selected. */
   protected readonly choices = linkedSignal<CountryOption | null, CountryChoices>({
      source: this.selectedCountry,
      computation: () => ({}),
   })
   protected readonly answers = computed((): CountryAnswers | null => {
      const { [LearningFact.Flag]: flag, [LearningFact.Name]: name } = this.choices()
      return flag && name ? { [LearningFact.Flag]: flag, [LearningFact.Name]: name } : null
   })

   /** Shown while no country is selected; `null` once everything is complete. */
   protected readonly prompt = computed(() => {
      if (!this.allCountriesCompleted()) {
         return this.allSeasCompleted() ? 'TAP A COUNTRY' : 'TAP A COUNTRY OR SEA'
      }
      return this.allSeasCompleted() ? null : 'TAP A SEA TO FINISH'
   })

   protected choose({ fact, country }: CountryChoice): void {
      this.choices.update((choices) => ({ ...choices, [fact]: country }))
   }

   protected submitAnswers(): void {
      const answers = this.answers()
      if (answers) {
         this.submitted.emit(answers)
      }
   }
}
