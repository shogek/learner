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
   loadCountryCompletion,
   saveCountryCompletion,
} from './features/atlas/data/progress-storage'

const LITHUANIA_CODE = 'LT'
const LITHUANIA = COUNTRY_OPTIONS.find((country) => country.code === LITHUANIA_CODE)

@Component({
   imports: [AtlasMapComponent, AnswerDockComponent, CompletionModalComponent],
   selector: 'app-root',
   styleUrl: './app.css',
   templateUrl: './app.html',
})
export class App {
   protected readonly lithuaniaSelected = signal(false)
   protected readonly storedCompletion = signal(loadCountryCompletion(LITHUANIA_CODE))
   protected readonly completionModalVisible = signal(false)
   protected readonly completedResult = computed(() => {
      const completion = this.storedCompletion()
      const flag = COUNTRY_OPTIONS.find((country) => country.code === completion?.flagCode)
      const country = COUNTRY_OPTIONS.find((option) => option.code === completion?.countryCode)

      if (!completion || !flag || !country || !LITHUANIA) {
         return null
      }

      return {
         flag,
         country,
         correctFlag: LITHUANIA,
         correctCountry: LITHUANIA,
         flagCorrect: flag.code === LITHUANIA_CODE,
         countryCorrect: country.code === LITHUANIA_CODE,
      } satisfies CountryAnswerResult
   })
   protected readonly isLithuaniaSelected = computed(
      () => this.lithuaniaSelected() || this.completedResult() !== null,
   )

   protected selectLithuania(): void {
      if (!this.completedResult()) {
         this.lithuaniaSelected.set(true)
      }
   }

   protected completeLithuania(submission: CountryAnswerSubmission): void {
      const completion = {
         flagCode: submission.flag.code,
         countryCode: submission.country.code,
      }
      saveCountryCompletion(LITHUANIA_CODE, completion)
      this.storedCompletion.set(completion)
      this.completionModalVisible.set(true)
   }

   protected dismissCompletion(): void {
      this.completionModalVisible.set(false)
   }

   protected restart(): void {
      clearProgress()
      this.storedCompletion.set(null)
      this.lithuaniaSelected.set(false)
      this.completionModalVisible.set(false)
   }
}
