import { Component, input, output, viewChild } from '@angular/core'
import { ModalDialog } from '../../shared/modal-dialog'

/** Opens a dialog that starts the game over or, after wrong guesses, lets the player retry only those. */
@Component({
   imports: [ModalDialog],
   selector: 'app-restart-pill',
   templateUrl: './restart-pill.html',
   styleUrls: ['../../shared/pill-dialog.css', './restart-pill.css'],
})
export class RestartPill {
   readonly disabled = input(false)
   readonly hasWrongGuesses = input(false)
   readonly confirmed = output<void>()
   readonly retryRequested = output<void>()
   private readonly dialog = viewChild.required(ModalDialog)

   open(): void {
      this.dialog().open()
   }

   protected confirm(): void {
      this.dialog().close()
      this.confirmed.emit()
   }

   protected retry(): void {
      this.dialog().close()
      this.retryRequested.emit()
   }
}
