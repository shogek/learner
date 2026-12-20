import { Component, input } from '@angular/core'

type AnswerKind = 'flag' | 'country'

@Component({
   selector: 'app-answer-card',
   templateUrl: './answer-card.html',
   styleUrl: './answer-card.css',
})
export class AnswerCardComponent {
   readonly kind = input.required<AnswerKind>()
   readonly title = input.required<string>()
}
