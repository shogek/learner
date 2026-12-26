import { booleanAttribute, Directive, ElementRef, inject, input, output } from '@angular/core'

/**
 * A native modal `<dialog>` that, with `closeOnBackdrop`, also closes on a tap outside its content. `closed` fires
 * however it closes, including the system back gesture, and after its exit animation if its CSS has one.
 */
@Directive({
   selector: 'dialog[appModalDialog]',
   exportAs: 'modalDialog',
   host: {
      '(click)': 'closeIfBackdrop($event)',
      '(close)': 'emitClosedOnceOutOfSight()',
   },
})
export class ModalDialog {
   readonly closeOnBackdrop = input(false, { transform: booleanAttribute })
   readonly closed = output<void>()
   private readonly dialog = inject<ElementRef<HTMLDialogElement>>(ElementRef).nativeElement

   open(): void {
      if (!this.dialog.open) {
         this.dialog.showModal()
      }
   }

   close(): void {
      this.dialog.close()
   }

   protected emitClosedOnceOutOfSight(): void {
      const exitAnimations = this.dialog.getAnimations()
      if (exitAnimations.length === 0) {
         this.closed.emit()
         return
      }
      void Promise.allSettled(exitAnimations.map(({ finished }) => finished)).then(() => {
         // It may have been opened again on its way out.
         if (!this.dialog.open) {
            this.closed.emit()
         }
      })
   }

   protected closeIfBackdrop(event: MouseEvent): void {
      // The content fills the dialog's box, so only backdrop clicks target the dialog itself.
      if (this.closeOnBackdrop() && event.target === this.dialog) {
         this.close()
      }
   }
}
