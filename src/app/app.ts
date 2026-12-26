import { Component, computed, signal } from '@angular/core'
import { AnswerDock } from './features/answer-dock/answer-dock'
import { AtlasMap } from './features/atlas-map/atlas-map'
import { CompletionModal } from './features/completion-modal/completion-modal'
import {
   COUNTRY_OPTIONS,
   type CountryAnswers,
   type CountryCode,
   evaluateAnswers,
   getCountry,
} from './features/data/country-options'
import { loadProgress, type Progress, saveProgress } from './features/data/progress-storage'
import { SEA_OPTIONS } from './features/data/sea-options'
import { GuessDialog } from './features/guess-dialog/guess-dialog'
import { MapProgressPill } from './features/map-progress-pill/map-progress-pill'
import { RestartPill } from './features/restart-pill/restart-pill'
import { type SeaGuess, SeaPicker } from './features/sea-picker/sea-picker'
import { SettingsPill } from './features/settings-pill/settings-pill'

@Component({
   imports: [
      AnswerDock,
      AtlasMap,
      CompletionModal,
      GuessDialog,
      MapProgressPill,
      RestartPill,
      SeaPicker,
      SettingsPill,
   ],
   selector: 'app-root',
   styleUrl: './app.css',
   templateUrl: './app.html',
})
export class App {
   protected readonly progress = signal(loadProgress())
   protected readonly selectedCountryCode = signal<CountryCode | null>(null)
   /** The country guessed last, whose result is revealed step by step; `null` for results saved earlier. */
   protected readonly justGuessed = signal<CountryCode | null>(null)
   protected readonly completionModalVisible = signal(false)
   protected readonly selectedCountry = computed(() => {
      const code = this.selectedCountryCode()
      return code === null ? null : getCountry(code)
   })
   protected readonly completedResults = computed(() =>
      COUNTRY_OPTIONS.flatMap((country) => {
         const answers = this.progress().countries[country.code]
         return answers ? [evaluateAnswers(country, answers)] : []
      }),
   )
   protected readonly completedCountryCodes = computed(
      () => new Set(this.completedResults().map((result) => result.targetCountry.code)),
   )
   private readonly completedSeaCount = computed(() => Object.keys(this.progress().seas).length)
   protected readonly allCountriesCompleted = computed(
      () => this.completedResults().length === COUNTRY_OPTIONS.length,
   )
   protected readonly allSeasCompleted = computed(
      () => this.completedSeaCount() === SEA_OPTIONS.length,
   )
   protected readonly allCompleted = computed(
      () => this.allCountriesCompleted() && this.allSeasCompleted(),
   )
   protected readonly nothingCompleted = computed(
      () => this.completedResults().length + this.completedSeaCount() === 0,
   )
   private readonly rightResults = computed(() =>
      this.completedResults().filter(({ correct }) => Object.values(correct).every(Boolean)),
   )
   private readonly rightSeas = computed(() =>
      Object.entries(this.progress().seas).filter(([sea, answer]) => sea === answer),
   )
   protected readonly hasWrongGuesses = computed(
      () =>
         this.rightResults().length < this.completedResults().length ||
         this.rightSeas().length < this.completedSeaCount(),
   )

   protected completeSelectedCountry(answers: CountryAnswers): void {
      const countryCode = this.selectedCountryCode()
      if (countryCode === null) {
         return
      }

      const { countries, seas } = this.progress()
      this.changeProgress({ countries: { ...countries, [countryCode]: answers }, seas })
      this.justGuessed.set(countryCode)
      this.selectedCountryCode.set(null)
      this.completionModalVisible.set(this.allCompleted())
   }

   protected completeSea({ sea, answer }: SeaGuess): void {
      const { countries, seas } = this.progress()
      this.changeProgress({ countries, seas: { ...seas, [sea]: answer } })
      this.completionModalVisible.set(this.allCompleted())
   }

   protected restart(): void {
      this.changeProgress({ countries: {}, seas: {} })
      this.selectedCountryCode.set(null)
   }

   /** Makes every country and sea with a wrong guess incomplete again. */
   protected retryWrongGuesses(): void {
      this.changeProgress({
         countries: Object.fromEntries(
            this.rightResults().map(({ targetCountry, answers }) => [targetCountry.code, answers]),
         ),
         seas: Object.fromEntries(this.rightSeas()),
      })
   }

   private changeProgress(progress: Progress): void {
      this.progress.set(progress)
      saveProgress(progress)
   }
}
