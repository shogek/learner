import { Component, computed, input, linkedSignal, output, signal } from '@angular/core'
import { AnswerCardComponent } from '../answer-card/answer-card'
import { CountryFlagComponent } from '../country-flag/country-flag'
import { COUNTRY_OPTIONS } from '../../data/country-options'
import type { AnswerKind, CountryAnswerSubmission, CountryOption } from '../../data/country-options'

@Component({
   imports: [AnswerCardComponent, CountryFlagComponent],
   selector: 'app-answer-dock',
   templateUrl: './answer-dock.html',
   styleUrl: './answer-dock.css',
})
export class AnswerDockComponent {
   readonly selectedCountry = input<CountryOption | null>(null)
   readonly unavailableCountryCodes = input<ReadonlySet<string>>(new Set())
   readonly submitted = output<CountryAnswerSubmission>()
   protected readonly countryOptions = COUNTRY_OPTIONS
   protected readonly pickerKind = signal<AnswerKind | null>(null)
   protected readonly flagChoice = linkedSignal<CountryOption | null>(() => {
      this.selectedCountry()
      return null
   })
   protected readonly countryChoice = linkedSignal<CountryOption | null>(() => {
      this.selectedCountry()
      return null
   })
   protected readonly answerCount = computed(
      () => Number(this.flagChoice() !== null) + Number(this.countryChoice() !== null),
   )
   protected readonly canSubmit = computed(
      () => this.flagChoice() !== null && this.countryChoice() !== null,
   )

   protected openPicker(kind: AnswerKind, dialog: HTMLDialogElement): void {
      if (dialog.open) {
         return
      }

      this.pickerKind.set(kind)
      dialog.showModal()
   }

   protected chooseCountry(country: CountryOption, dialog: HTMLDialogElement): void {
      if (this.pickerKind() === 'flag') {
         this.flagChoice.set(country)
      } else if (this.pickerKind() === 'country') {
         this.countryChoice.set(country)
      }

      this.closePicker(dialog)
   }

   protected submitAnswers(): void {
      const flag = this.flagChoice()
      const country = this.countryChoice()
      if (flag && country) {
         this.submitted.emit({ flag, country })
      }
   }

   protected cancelPicker(event: Event, dialog: HTMLDialogElement): void {
      event.preventDefault()
      this.closePicker(dialog)
   }

   protected closePicker(dialog: HTMLDialogElement): void {
      this.pickerKind.set(null)
      if (dialog.open) {
         dialog.close()
      }
   }
}
