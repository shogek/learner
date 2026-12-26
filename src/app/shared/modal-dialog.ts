import { booleanAttribute, Directive, ElementRef, inject, input, output } from '@angular/core'

/**
 * A native modal `<dialog>` that closes on Escape and, with `closeOnBackdrop`, on a click outside its
 * content. `closed` fires however it closes, including the system back gesture, and after its exit animation if its
 * CSS has one.
 */
@Directive({
   selector: 'dialog[appModalDialog]',
   exportAs: 'modalDialog',
   host: {
      tabindex: '-1',
      '(click)': 'closeIfBackdrop($event)',
      '(keydown.escape)': 'closeFromEscape($event)',
      '(close)': 'emitClosedOnceOutOfSight()',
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
         ignoreSecondClick()
      }
   }

   close(): void {
      if (this.dialog.open) {
         this.dialog.close()
         ignoreSecondClick()
      }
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

   protected closeFromEscape(event: Event): void {
      // Handled here rather than by the browser's cancel, so Escape behaves the same everywhere.
      event.preventDefault()
      this.close()
   }
}

/** The longest that browsers wait for the second click of a double-click. */
export const DOUBLE_CLICK_MS = 500

/**
 * When a click opens or closes a dialog, the second click of a double-click lands on whatever is then under the
 * pointer: the backdrop, which would close the dialog, or the page behind it. Keeps that click from doing anything.
 */
function ignoreSecondClick(): void {
   const ignore = (event: MouseEvent) => {
      if (event.detail > 1) {
         event.stopPropagation()
      }
   }
   document.addEventListener('click', ignore, { capture: true })
   setTimeout(
      () => document.removeEventListener('click', ignore, { capture: true }),
      DOUBLE_CLICK_MS,
   )
}
