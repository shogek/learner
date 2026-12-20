import { Component, input, output } from '@angular/core'
import { CountryFlagComponent } from '../country-flag/country-flag'
import { AnswerKind, CountryOption } from '../../data/country-options'

@Component({
   imports: [CountryFlagComponent],
   selector: 'app-answer-card',
   templateUrl: './answer-card.html',
   styleUrl: './answer-card.css',
})
export class AnswerCardComponent {
   readonly kind = input.required<AnswerKind>()
   readonly title = input.required<string>()
   readonly choice = input<CountryOption | null>(null)
   readonly enabled = input(false)
   readonly choose = output<void>()
}
