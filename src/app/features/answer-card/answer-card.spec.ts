import { type ComponentFixture, TestBed } from '@angular/core/testing'
import { getCountry, LearningFact } from '../data/country-options'
import { AnswerCard } from './answer-card'

async function renderCard(inputs: Record<string, unknown>): Promise<{
   fixture: ComponentFixture<AnswerCard>
   chooseCount: () => number
}> {
   const fixture = TestBed.createComponent(AnswerCard)
   let chooseCount = 0
   fixture.componentInstance.choose.subscribe(() => chooseCount++)
   for (const [name, value] of Object.entries(inputs)) {
      fixture.componentRef.setInput(name, value)
   }
   await fixture.whenStable()
   return { fixture, chooseCount: () => chooseCount }
}

function query(fixture: ComponentFixture<AnswerCard>, selector: string) {
   return fixture.nativeElement.querySelector(selector) as HTMLElement | null
}

describe('AnswerCard', () => {
   it('should show the title and the flag placeholder when no flag is chosen', async () => {
      // Act
      const { fixture } = await renderCard({ fact: LearningFact.Flag, title: 'Flag' })

      // Assert
      expect(query(fixture, 'h2')?.textContent).toBe('Flag')
      expect(query(fixture, '.flag-card')).not.toBeNull()
      expect(query(fixture, 'button')?.textContent).toContain('Click to choose flag')
      expect(query(fixture, 'button')?.getAttribute('aria-label')).toBe('Choose flag')
   })

   it('should show the name placeholder when no name is chosen', async () => {
      // Act
      const { fixture } = await renderCard({ fact: LearningFact.Name, title: 'Country' })

      // Assert
      expect(query(fixture, '.name-card')).not.toBeNull()
      expect(query(fixture, 'button')?.textContent).toContain('Click to choose name')
      expect(query(fixture, 'button')?.getAttribute('aria-label')).toBe('Choose country')
   })

   it('should show only the flag, without the country name, when a flag is chosen', async () => {
      // Act
      const { fixture } = await renderCard({
         fact: LearningFact.Flag,
         title: 'Flag',
         choice: getCountry('LT'),
      })

      // Assert
      expect(query(fixture, 'app-country-flag')).not.toBeNull()
      expect(query(fixture, 'button')?.textContent).not.toContain('Lithuania')
      expect(query(fixture, 'button')?.textContent).not.toContain('Click to choose')
      expect(query(fixture, 'button')?.getAttribute('aria-label')).toBe(
         'Change flag. Current selection: Lithuania',
      )
   })

   it('should show the country name when a name is chosen', async () => {
      // Act
      const { fixture } = await renderCard({
         fact: LearningFact.Name,
         title: 'Country',
         choice: getCountry('LT'),
      })

      // Assert
      expect(query(fixture, '.answer-value')?.textContent).toBe('Lithuania')
      expect(query(fixture, 'app-country-flag')).toBeNull()
      expect(query(fixture, '.has-choice')).not.toBeNull()
   })

   it('should emit choose when clicked', async () => {
      // Arrange
      const { fixture, chooseCount } = await renderCard({
         fact: LearningFact.Name,
         title: 'Country',
      })

      // Act
      query(fixture, 'button')?.click()

      // Assert
      expect(chooseCount()).toBe(1)
   })
})
