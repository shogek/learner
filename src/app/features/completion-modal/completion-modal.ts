import { afterNextRender, Component, computed, input, output, viewChild } from '@angular/core'
import { ModalDialog } from '../../shared/modal-dialog'
import { type CountryAnswerResult, LEARNING_FACTS, LearningFact } from '../data/country-options'
import { type CompletedSeas } from '../data/sea-options'

interface FactScore {
   readonly right: number
   readonly wrong: number
}

const CONFETTI_COLORS = ['#c9774e', '#6a9484', '#e0b84c', '#7190ad', '#b7728a']

@Component({
   imports: [ModalDialog],
   selector: 'app-completion-modal',
   templateUrl: './completion-modal.html',
   styleUrl: './completion-modal.css',
})
export class CompletionModal {
   readonly results = input.required<readonly CountryAnswerResult[]>()
   readonly completedSeas = input.required<CompletedSeas>()
   readonly totalCountries = input.required<number>()
   readonly dismissed = output<void>()
   private readonly dialog = viewChild.required(ModalDialog)
   protected readonly LearningFact = LearningFact
   protected readonly scores = computed(() => {
      const results = this.results()
      const scores = {} as Record<LearningFact, FactScore>
      for (const fact of LEARNING_FACTS) {
         const right = results.filter((result) => result.correct[fact]).length
         scores[fact] = { right, wrong: results.length - right }
      }
      return scores
   })
   protected readonly seaScore = computed((): FactScore => {
      const guesses = Object.entries(this.completedSeas())
      const right = guesses.filter(([sea, answer]) => sea === answer).length
      return { right, wrong: guesses.length - right }
   })
   protected readonly confettiPieces = Array.from({ length: 42 }, (_, index) => ({
      left: `${(index * 41 + 5) % 100}%`,
      delay: `${(index % 12) * 70}ms`,
      duration: `${2200 + (index % 7) * 180}ms`,
      color: CONFETTI_COLORS[index % CONFETTI_COLORS.length],
      width: `${6 + (index % 3) * 2}px`,
      height: `${9 + (index % 4) * 2}px`,
      rotation: `${540 + (index % 5) * 160}deg`,
   }))

   constructor() {
      afterNextRender(() => this.dialog().open())
   }
}
