import { Component, computed, inject, input, output, signal, viewChild } from '@angular/core'
import { ModalDialog } from '../../shared/modal-dialog'
import { NameList } from '../../shared/name-list'
import { Settings } from '../../shared/settings'
import { type CompletedSeas, SEA_OPTIONS, type SeaCode } from '../data/sea-options'

export interface SeaGuess {
   readonly sea: SeaCode
   readonly answer: SeaCode
}

/** Full-screen picker of every sea, in a searchable list. Choosing a name is the guess: there is no submit step. */
@Component({
   imports: [ModalDialog, NameList],
   selector: 'app-sea-picker',
   templateUrl: './sea-picker.html',
   styleUrl: '../../shared/picker.css',
})
export class SeaPicker {
   readonly completedSeas = input<CompletedSeas>({})
   readonly guessed = output<SeaGuess>()
   private readonly dialog = viewChild.required(ModalDialog)
   private readonly settings = inject(Settings)
   protected readonly seas = SEA_OPTIONS
   protected readonly openSea = signal<SeaCode | null>(null)
   protected readonly query = signal('')
   protected readonly unavailableCodes = computed(
      () => new Set(this.settings.keepGuessed() ? [] : Object.keys(this.completedSeas())),
   )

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
