import { booleanAttribute, Directive, ElementRef, inject, input, output } from '@angular/core'

/**
 * A native modal `<dialog>` that closes on Escape and, with `closeOnBackdrop`, on a click outside its
 * content. `closed` fires however it closes, including the system back gesture.
 */
@Directive({
   selector: 'dialog[appModalDialog]',
   exportAs: 'modalDialog',
   host: {
      tabindex: '-1',
      '(click)': 'closeIfBackdrop($event)',
      '(keydown.escape)': 'closeFromEscape($event)',
      '(close)': 'closed.emit()',
   },
})
export class ModalDialog {
   readonly closeOnBackdrop = input(false, { transform: booleanAttribute })
   readonly closed = output<void>()
   private readonly dialog = inject<ElementRef<HTMLDialogElement>>(ElementRef).nativeElement

   isOpen(): boolean {
      return this.dialog.open
   }

   open(): void {
      if (!this.dialog.open) {
         this.dialog.showModal()
      }
   }

   close(): void {
      if (this.dialog.open) {
         this.dialog.close()
      }
   }

   protected closeIfBackdrop(event: MouseEvent): void {
      // The content fills the dialog's box, so only backdrop clicks target the dialog itself.
      if (this.closeOnBackdrop() && event.target === this.dialog) {
         this.close()
      }
   }

   protected closeFromEscape(event: Event): void {
      // Handled here rather than by the browser's cancel, so Escape behaves the same everywhere.
      event.preventDefault()
      this.close()
   }
}
