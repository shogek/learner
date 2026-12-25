import { Component, computed, input, output, signal, viewChild } from '@angular/core'
import { ModalDialog } from '../../shared/modal-dialog'
import { searchable } from '../../shared/searchable'
import { type CompletedSeas, SEA_OPTIONS, type SeaCode } from '../data/sea-options'

export interface SeaGuess {
   readonly sea: SeaCode
   readonly answer: SeaCode
}

/** Full-screen picker of every sea, in a searchable list. Choosing a name is the guess: there is no submit step. */
@Component({
   imports: [ModalDialog],
   selector: 'app-sea-picker',
   templateUrl: './sea-picker.html',
   styleUrl: '../country-picker/country-picker.css',
})
export class SeaPicker {
   readonly completedSeas = input<CompletedSeas>({})
   readonly guessed = output<SeaGuess>()
   private readonly dialog = viewChild.required(ModalDialog)
   protected readonly openSea = signal<SeaCode | null>(null)
   protected readonly query = signal('')
   protected readonly matchingSeas = computed(() => {
      const query = searchable(this.query().trim())
      return SEA_OPTIONS.filter((sea) =>
         [sea.name, sea.lithuanianName].some((name) => searchable(name).includes(query)),
      )
   })

   open(sea: SeaCode): void {
      this.query.set('')
      this.openSea.set(sea)
      this.dialog().open()
   }

   protected guess(answer: SeaCode): void {
      const sea = this.openSea()
      if (sea !== null) {
         this.guessed.emit({ sea, answer })
      }
      this.dialog().close()
   }
}
