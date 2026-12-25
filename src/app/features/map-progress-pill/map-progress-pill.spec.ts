import { type ComponentFixture, TestBed } from '@angular/core/testing'
import { MapProgressPill } from './map-progress-pill'

async function renderPill(completedCount: number, totalCount: number) {
   const fixture = TestBed.createComponent(MapProgressPill)
   let activations = 0
   fixture.componentInstance.activate.subscribe(() => activations++)
   fixture.componentRef.setInput('completedCount', completedCount)
   fixture.componentRef.setInput('totalCount', totalCount)
   await fixture.whenStable()
   return { fixture, activations: () => activations }
}

function getButton(fixture: ComponentFixture<MapProgressPill>): HTMLButtonElement {
   return fixture.nativeElement.querySelector('button')
}

describe('MapProgressPill', () => {
   it('should show the completed and total counts', async () => {
      // Act
      const { fixture } = await renderPill(3, 45)

      // Assert
      expect(getButton(fixture).textContent?.trim()).toBe('3 / 45 COMPLETE')
      expect(getButton(fixture).getAttribute('aria-label')).toBe(
         '3 of 45 countries and seas complete. Focus the next incomplete one.',
      )
   })

   it('should emit activate on click', async () => {
      // Arrange
      const { fixture, activations } = await renderPill(3, 45)

      // Act
      getButton(fixture).click()

      // Assert
      expect(activations()).toBe(1)
   })

   it('should be disabled once every country is complete', async () => {
      // Act
      const { fixture } = await renderPill(45, 45)

      // Assert
      expect(getButton(fixture).disabled).toBe(true)
      expect(getButton(fixture).getAttribute('aria-label')).toBe(
         '45 of 45 countries and seas complete.',
      )
   })
})
