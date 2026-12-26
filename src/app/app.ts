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
import { clearProgress, loadProgress, saveProgress } from './features/data/progress-storage'
import { SEA_OPTIONS } from './features/data/sea-options'
import { type SeaGuess, SeaPicker } from './features/sea-picker/sea-picker'

@Component({
   imports: [AtlasMap, AnswerDock, CompletionModal, SeaPicker],
   selector: 'app-root',
   styleUrl: './app.css',
   templateUrl: './app.html',
})
export class App {
   private readonly savedProgress = loadProgress()
   protected readonly selectedCountryCode = signal<CountryCode | null>(null)
   protected readonly completedCountries = signal(this.savedProgress.countries)
   protected readonly completedSeas = signal(this.savedProgress.seas)
   /** The country guessed last, whose result is revealed step by step; `null` for results saved earlier. */
   protected readonly justGuessed = signal<CountryCode | null>(null)
   protected readonly completionModalVisible = signal(false)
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
      () => this.completedResults().length === COUNTRY_OPTIONS.length,
   )
   protected readonly allSeasCompleted = computed(
      () => Object.keys(this.completedSeas()).length === SEA_OPTIONS.length,
   )
   protected readonly allCompleted = computed(
      () => this.allCountriesCompleted() && this.allSeasCompleted(),
   )
   protected readonly completedCountryCodes = computed(
      () => new Set(this.completedResults().map((result) => result.targetCountry.code)),
   )

   protected selectCountry(countryCode: CountryCode | null): void {
      if (countryCode === null || !this.completedCountries()[countryCode]) {
         this.selectedCountryCode.set(countryCode)
      }
   }

   protected completeSelectedCountry(answers: CountryAnswers): void {
      const countryCode = this.selectedCountryCode()
      if (countryCode === null) {
         return
      }

      this.completedCountries.update((completed) => ({ ...completed, [countryCode]: answers }))
      this.justGuessed.set(countryCode)
      this.selectedCountryCode.set(null)
      this.saveAndCelebrateCompletion()
   }

   protected completeSea({ sea, answer }: SeaGuess): void {
      this.completedSeas.update((completed) => ({ ...completed, [sea]: answer }))
      this.saveAndCelebrateCompletion()
   }

   protected dismissCompletion(): void {
      this.completionModalVisible.set(false)
   }

   protected restart(): void {
      clearProgress()
      this.completedCountries.set({})
      this.justGuessed.set(null)
      this.completedSeas.set({})
      this.selectedCountryCode.set(null)
      this.completionModalVisible.set(false)
   }

   private saveAndCelebrateCompletion(): void {
      saveProgress({ countries: this.completedCountries(), seas: this.completedSeas() })
      this.completionModalVisible.set(this.allCompleted())
   }
}
