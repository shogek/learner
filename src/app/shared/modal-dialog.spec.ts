import { Component, signal, viewChild } from '@angular/core'
import { TestBed } from '@angular/core/testing'
import { ModalDialog } from './modal-dialog'

@Component({
   imports: [ModalDialog],
   template: `
      <dialog
         appModalDialog
         [closeOnBackdrop]="closeOnBackdrop()"
         (closed)="closedCount = closedCount + 1"
      >
         <p class="content">Content</p>
      </dialog>
   `,
})
class TestHost {
   readonly closeOnBackdrop = signal(false)
   readonly dialog = viewChild.required(ModalDialog)
   closedCount = 0
}

async function renderOpenDialog(closeOnBackdrop = false) {
   const fixture = TestBed.createComponent(TestHost)
   fixture.componentInstance.closeOnBackdrop.set(closeOnBackdrop)
   await fixture.whenStable()
   fixture.componentInstance.dialog().open()
   const element: HTMLDialogElement = fixture.nativeElement.querySelector('dialog')
   return { host: fixture.componentInstance, element }
}

/** Gives the dialog an exit animation, and returns a function that ends it. */
function animateExit(element: HTMLDialogElement): () => Promise<void> {
   let end: () => void = () => undefined
   const finished = new Promise<void>((resolve) => (end = resolve))
   element.getAnimations = () => [{ finished } as unknown as Animation]
   return async () => {
      end()
      await new Promise((resolve) => setTimeout(resolve))
   }
}

describe('ModalDialog', () => {
   it('should open as a modal', async () => {
      // Arrange
      const showModal = vi.spyOn(HTMLDialogElement.prototype, 'showModal')
      onTestFinished(() => showModal.mockRestore())

      // Act
      const { element } = await renderOpenDialog()

      // Assert
      expect(element.open).toBe(true)
      expect(showModal).toHaveBeenCalledOnce()
   })

   it('should close and emit closed once', async () => {
      // Arrange
      const { host, element } = await renderOpenDialog()

      // Act
      host.dialog().close()
      host.dialog().close()

      // Assert
      expect(element.open).toBe(false)
      expect(host.closedCount).toBe(1)
   })

   it('should emit closed when the browser closes it, such as on the back gesture', async () => {
      // Arrange
      const { host, element } = await renderOpenDialog()

      // Act
      element.close()

      // Assert
      expect(host.closedCount).toBe(1)
   })

   it('should stay open on a backdrop click by default', async () => {
      // Arrange
      const { element } = await renderOpenDialog()

      // Act
      element.click()

      // Assert
      expect(element.open).toBe(true)
   })

   it('should close on a backdrop click when asked to', async () => {
      // Arrange
      const { element } = await renderOpenDialog(true)

      // Act
      element.click()

      // Assert
      expect(element.open).toBe(false)
   })

   it('should stay open on a click inside its content', async () => {
      // Arrange
      const { element } = await renderOpenDialog(true)

      // Act
      element.querySelector<HTMLElement>('.content')?.click()

      // Assert
      expect(element.open).toBe(true)
   })

   it('should emit closed only once its exit animation has ended, so its content stays until then', async () => {
      // Arrange
      const { host, element } = await renderOpenDialog()
      const endExit = animateExit(element)

      // Act
      host.dialog().close()
      const closedDuringExit = host.closedCount
      await endExit()

      // Assert
      expect(element.open).toBe(false)
      expect(closedDuringExit).toBe(0)
      expect(host.closedCount).toBe(1)
   })

   it('should not emit closed when it is opened again during its exit animation', async () => {
      // Arrange
      const { host, element } = await renderOpenDialog()
      const endExit = animateExit(element)

      // Act
      host.dialog().close()
      host.dialog().open()
      await endExit()

      // Assert
      expect(host.closedCount).toBe(0)
   })
})
