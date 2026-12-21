import { type ComponentFixture, TestBed } from '@angular/core/testing'
import { RestartPill } from './restart-pill'

async function renderPill(disabled = false) {
   const fixture = TestBed.createComponent(RestartPill)
   let confirmations = 0
   fixture.componentInstance.confirmed.subscribe(() => confirmations++)
   fixture.componentRef.setInput('disabled', disabled)
   await fixture.whenStable()
   return { fixture, confirmations: () => confirmations }
}

function query(fixture: ComponentFixture<RestartPill>, selector: string) {
   return fixture.nativeElement.querySelector(selector) as HTMLElement
}

function getDialog(fixture: ComponentFixture<RestartPill>): HTMLDialogElement {
   return query(fixture, 'dialog') as HTMLDialogElement
}

async function openDialog(fixture: ComponentFixture<RestartPill>) {
   query(fixture, '.restart-pill').click()
   await fixture.whenStable()
}

describe('RestartPill', () => {
   it('should disable the button when disabled', async () => {
      // Act
      const { fixture } = await renderPill(true)

      // Assert
      expect((query(fixture, '.restart-pill') as HTMLButtonElement).disabled).toBe(true)
   })

   it('should open the confirm dialog on click', async () => {
      // Arrange
      const { fixture } = await renderPill()

      // Act
      await openDialog(fixture)

      // Assert
      expect(getDialog(fixture).open).toBe(true)
      expect(query(fixture, 'h2').textContent).toBe('Start over?')
   })

   it('should close without confirming on Cancel', async () => {
      // Arrange
      const { fixture, confirmations } = await renderPill()
      await openDialog(fixture)

      // Act
      query(fixture, '.cancel-button').click()

      // Assert
      expect(getDialog(fixture).open).toBe(false)
      expect(confirmations()).toBe(0)
   })

   it('should confirm and close on Start over', async () => {
      // Arrange
      const { fixture, confirmations } = await renderPill()
      await openDialog(fixture)

      // Act
      query(fixture, '.confirm-button').click()

      // Assert
      expect(getDialog(fixture).open).toBe(false)
      expect(confirmations()).toBe(1)
   })

   it('should close without confirming on Escape', async () => {
      // Arrange
      const { fixture, confirmations } = await renderPill()
      await openDialog(fixture)

      // Act
      getDialog(fixture).dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' }))

      // Assert
      expect(getDialog(fixture).open).toBe(false)
      expect(confirmations()).toBe(0)
   })

   it('should close when the backdrop is clicked', async () => {
      // Arrange
      const { fixture, confirmations } = await renderPill()
      await openDialog(fixture)

      // Act
      getDialog(fixture).click()

      // Assert
      expect(getDialog(fixture).open).toBe(false)
      expect(confirmations()).toBe(0)
   })

   it('should stay open when the dialog content is clicked', async () => {
      // Arrange
      const { fixture } = await renderPill()
      await openDialog(fixture)

      // Act
      query(fixture, '.confirm-card').click()

      // Assert
      expect(getDialog(fixture).open).toBe(true)
   })
})
