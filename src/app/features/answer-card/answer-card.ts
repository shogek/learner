import { Component, input, output } from '@angular/core'
import { CountryFlag } from '../country-flag/country-flag'
import { type CountryOption, LearningFact } from '../data/country-options'

@Component({
   imports: [CountryFlag],
   selector: 'app-answer-card',
   templateUrl: './answer-card.html',
   styleUrl: './answer-card.css',
})
export class AnswerCard {
   readonly fact = input.required<LearningFact>()
   readonly title = input.required<string>()
   readonly choice = input<CountryOption | null>(null)
   readonly choose = output<void>()
   protected readonly LearningFact = LearningFact
}
