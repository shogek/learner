import { Component, computed, signal } from '@angular/core'
import { AnswerDockComponent } from './features/atlas/components/answer-dock/answer-dock'
import { CompletionModalComponent } from './features/atlas/components/completion-modal/completion-modal'
import { AtlasMapComponent } from './features/atlas/components/atlas-map/atlas-map'
import { COUNTRY_OPTIONS } from './features/atlas/data/country-options'
import type {
   CountryAnswerResult,
   CountryAnswerSubmission,
} from './features/atlas/data/country-options'
import {
   clearProgress,
   loadAllCountryCompletions,
   saveCountryCompletion,
} from './features/atlas/data/progress-storage'

@Component({
   imports: [AtlasMapComponent, AnswerDockComponent, CompletionModalComponent],
   selector: 'app-root',
   styleUrl: './app.css',
   templateUrl: './app.html',
})
export class App {
   protected readonly selectedCountryCode = signal<string | null>(null)
   protected readonly storedCompletions = signal(loadAllCountryCompletions())
   protected readonly completionModalVisible = signal(false)
   protected readonly totalCountries = COUNTRY_OPTIONS.length
   protected readonly selectedCountry = computed(
      () => COUNTRY_OPTIONS.find((country) => country.code === this.selectedCountryCode()) ?? null,
   )
   protected readonly completedResults = computed(() => {
      const completions = this.storedCompletions()
      return COUNTRY_OPTIONS.flatMap((targetCountry) => {
         const stored = completions[targetCountry.code]
         if (!stored) {
            return []
         }

         const flag = COUNTRY_OPTIONS.find((country) => country.code === stored.flagCode)
         const country = COUNTRY_OPTIONS.find((option) => option.code === stored.countryCode)
         if (!flag || !country) {
            return []
         }

         return [
            {
               targetCountry,
               flag,
               country,
               correctFlag: targetCountry,
               correctCountry: targetCountry,
               flagCorrect: flag.code === targetCountry.code,
               countryCorrect: country.code === targetCountry.code,
            } satisfies CountryAnswerResult,
         ]
      })
   })
   protected readonly allCountriesCompleted = computed(
      () => this.completedResults().length === this.totalCountries,
   )
   protected readonly completedCountryCodes = computed(
      () => new Set(this.completedResults().map((result) => result.targetCountry.code)),
   )

   protected selectCountry(countryCode: string): void {
      const isCompleted = this.completedResults().some(
         (result) => result.targetCountry.code === countryCode,
      )
      if (!isCompleted && COUNTRY_OPTIONS.some((country) => country.code === countryCode)) {
         this.selectedCountryCode.set(countryCode)
      }
   }

   protected completeCountry(countryCode: string, submission: CountryAnswerSubmission): void {
      if (!COUNTRY_OPTIONS.some((country) => country.code === countryCode)) {
         return
      }

      const completion = {
         flagCode: submission.flag.code,
         countryCode: submission.country.code,
      }
      saveCountryCompletion(countryCode, completion)
      this.storedCompletions.update((stored) => ({ ...stored, [countryCode]: completion }))
      this.selectedCountryCode.set(null)
      this.completionModalVisible.set(this.completedResults().length === this.totalCountries)
   }

   protected completeSelectedCountry(submission: CountryAnswerSubmission): void {
      const countryCode = this.selectedCountryCode()
      if (countryCode) {
         this.completeCountry(countryCode, submission)
      }
   }

   protected dismissCompletion(): void {
      this.completionModalVisible.set(false)
   }

   protected restart(): void {
      clearProgress()
      this.storedCompletions.set({})
      this.selectedCountryCode.set(null)
      this.completionModalVisible.set(false)
   }
}
