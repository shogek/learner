import { Component, input, output } from '@angular/core'
import { CountryFlag } from '@features/country-flag/country-flag'
import { type CountryOption, LearningFact } from '@features/data/country-options'
import { CountryIcon } from '@icons/country-icon'
import { FlagIcon } from '@icons/flag-icon'

@Component({
   imports: [CountryFlag, CountryIcon, FlagIcon],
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
