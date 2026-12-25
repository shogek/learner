import { Component, input, output, viewChild } from '@angular/core'
import { ModalDialog } from '../../shared/modal-dialog'

@Component({
   imports: [ModalDialog],
   selector: 'app-restart-pill',
   templateUrl: './restart-pill.html',
   styleUrls: ['../../shared/pill-dialog.css', './restart-pill.css'],
})
export class RestartPill {
   readonly disabled = input(false)
   readonly confirmed = output<void>()
   private readonly dialog = viewChild.required(ModalDialog)

   protected confirm(): void {
      this.dialog().close()
      this.confirmed.emit()
   }
}
