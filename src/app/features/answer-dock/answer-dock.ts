import { Component, computed, input, linkedSignal, output } from '@angular/core'
import { AnswerCard } from '../answer-card/answer-card'
import { type CountryChoice, CountryPicker } from '../country-picker/country-picker'
import {
   type CountryAnswers,
   type CountryChoices,
   type CountryCode,
   type CountryOption,
   LearningFact,
} from '../data/country-options'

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
   readonly unavailableCountryCodes = input<ReadonlySet<CountryCode>>(new Set())
   readonly submitted = output<CountryAnswers>()
   protected readonly LearningFact = LearningFact
   protected readonly choices = linkedSignal<CountryChoices>(() => {
      this.selectedCountry()
      return {}
   })
   protected readonly answers = computed((): CountryAnswers | null => {
      const { [LearningFact.Flag]: flag, [LearningFact.Name]: name } = this.choices()
      return flag && name ? { [LearningFact.Flag]: flag, [LearningFact.Name]: name } : null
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
