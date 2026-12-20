import { Component } from '@angular/core'
import { AnswerCardComponent } from '../answer-card/answer-card'

@Component({
   imports: [AnswerCardComponent],
   selector: 'app-answer-dock',
   templateUrl: './answer-dock.html',
   styleUrl: './answer-dock.css',
})
export class AnswerDockComponent {}
