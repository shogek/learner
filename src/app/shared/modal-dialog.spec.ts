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
      await vi.advanceTimersByTimeAsync(0)
   }
}

/** The click counts of the clicks that reach the page behind the dialog. */
function listenForClicks(): () => number[] {
   const counts: number[] = []
   const listener = (event: MouseEvent) => counts.push(event.detail)
   document.body.addEventListener('click', listener)
   onTestFinished(() => document.body.removeEventListener('click', listener))
   return () => counts
}

describe('ModalDialog', () => {
   // Test files can share a page. A dialog in an earlier file may have left it ignoring double-clicks for half a second.
   beforeAll(() => new Promise((resolve) => setTimeout(resolve, 500)))

   beforeEach(() => {
      vi.useFakeTimers({ shouldAdvanceTime: true })
   })

   afterEach(() => {
      // Ends the wait for a second click, so it does not reach into the next test.
      vi.runOnlyPendingTimers()
      vi.useRealTimers()
   })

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

   it('should stay open on the second click of the double-click that opened it', async () => {
      // Arrange
      const { element } = await renderOpenDialog(true)

      // Act
      element.dispatchEvent(new MouseEvent('click', { bubbles: true, detail: 2 }))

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

   it('should keep the second click of a double-click from what it uncovers when it closes', async () => {
      // Arrange
      const { host } = await renderOpenDialog()
      const clicks = listenForClicks()

      // Act
      host.dialog().close()
      document.body.dispatchEvent(new MouseEvent('click', { bubbles: true, detail: 2 }))
      document.body.dispatchEvent(new MouseEvent('click', { bubbles: true, detail: 1 }))

      // Assert
      expect(clicks()).toEqual([1])
   })

   it('should let double-clicks through again half a second after it closed', async () => {
      // Arrange
      const { host } = await renderOpenDialog()
      const clicks = listenForClicks()

      // Act
      host.dialog().close()
      vi.advanceTimersByTime(500)
      document.body.dispatchEvent(new MouseEvent('click', { bubbles: true, detail: 2 }))

      // Assert
      expect(clicks()).toEqual([2])
   })
})
