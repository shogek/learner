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

describe('ModalDialog', () => {
   it('should open as a modal and report it', async () => {
      // Act
      const { host, element } = await renderOpenDialog()

      // Assert
      expect(element.open).toBe(true)
      expect(host.dialog().isOpen()).toBe(true)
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

   it('should close on Escape and stop the browser handling it too', async () => {
      // Arrange
      const { host, element } = await renderOpenDialog()
      const escape = new KeyboardEvent('keydown', { key: 'Escape', cancelable: true })

      // Act
      element.dispatchEvent(escape)

      // Assert
      expect(element.open).toBe(false)
      expect(escape.defaultPrevented).toBe(true)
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
})
