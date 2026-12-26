import { Component, signal, viewChild } from '@angular/core'
import { ModalDialog } from '../../shared/modal-dialog'
import { CountryFlag } from '../country-flag/country-flag'
import { type CountryAnswerResult, LearningFact } from '../data/country-options'

/** Shows what the player guessed for a completed country, under its real flag and name. */
@Component({
   imports: [CountryFlag, ModalDialog],
   selector: 'app-guess-dialog',
   templateUrl: './guess-dialog.html',
   styleUrls: ['../../shared/pill-dialog.css', './guess-dialog.css'],
})
export class GuessDialog {
   private readonly dialog = viewChild.required(ModalDialog)
   protected readonly LearningFact = LearningFact
   protected readonly result = signal<CountryAnswerResult | null>(null)

   open(result: CountryAnswerResult): void {
      this.result.set(result)
      this.dialog().open()
   }
}
