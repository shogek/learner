import { Component, computed, signal } from '@angular/core'
import { AnswerDock } from './features/answer-dock/answer-dock'
import { CompletionModal } from './features/completion-modal/completion-modal'
import { AtlasMap } from './features/atlas-map/atlas-map'
import {
   COUNTRY_OPTIONS,
   type CountryAnswers,
   type CountryCode,
   evaluateAnswers,
   getCountry,
} from './features/data/country-options'
import {
   clearProgress,
   loadCompletedCountries,
   saveCompletedCountries,
} from './features/data/progress-storage'

@Component({
   imports: [AtlasMap, AnswerDock, CompletionModal],
   selector: 'app-root',
   styleUrl: './app.css',
   templateUrl: './app.html',
})
export class App {
   protected readonly selectedCountryCode = signal<CountryCode | null>(null)
   protected readonly completedCountries = signal(loadCompletedCountries())
   protected readonly completionModalVisible = signal(false)
   protected readonly totalCountries = COUNTRY_OPTIONS.length
   protected readonly selectedCountry = computed(() => {
      const code = this.selectedCountryCode()
      return code === null ? null : getCountry(code)
   })
   protected readonly completedResults = computed(() =>
      COUNTRY_OPTIONS.flatMap((country) => {
         const answers = this.completedCountries()[country.code]
         return answers ? [evaluateAnswers(country, answers)] : []
      }),
   )
   protected readonly allCountriesCompleted = computed(
      () => this.completedResults().length === this.totalCountries,
   )
   protected readonly completedCountryCodes = computed(
      () => new Set(this.completedResults().map((result) => result.targetCountry.code)),
   )

   protected selectCountry(countryCode: CountryCode): void {
      if (!this.completedCountries()[countryCode]) {
         this.selectedCountryCode.set(countryCode)
      }
   }

   protected completeSelectedCountry(answers: CountryAnswers): void {
      const countryCode = this.selectedCountryCode()
      if (countryCode === null) {
         return
      }

      this.completedCountries.update((completed) => ({ ...completed, [countryCode]: answers }))
      saveCompletedCountries(this.completedCountries())
      this.selectedCountryCode.set(null)
      this.completionModalVisible.set(this.allCountriesCompleted())
   }

   protected dismissCompletion(): void {
      this.completionModalVisible.set(false)
   }

   protected restart(): void {
      clearProgress()
      this.completedCountries.set({})
      this.selectedCountryCode.set(null)
      this.completionModalVisible.set(false)
   }
}
