import { afterNextRender, Component, computed, input, output, viewChild } from '@angular/core'
import { ModalDialog } from '../../shared/modal-dialog'
import { type CountryAnswerResult, LearningFact } from '../data/country-options'
import { type CompletedSeas } from '../data/sea-options'

interface Score {
   readonly id: 'flag' | 'country' | 'sea'
   readonly title: string
   readonly right: number
   readonly wrong: number
}

function score(id: Score['id'], title: string, guesses: readonly boolean[]): Score {
   const right = guesses.filter((correct) => correct).length
   return { id, title, right, wrong: guesses.length - right }
}

const CONFETTI_COLORS = ['#c9774e', 'var(--accent)', '#e0b84c', '#7190ad', '#b7728a']

@Component({
   imports: [ModalDialog],
   selector: 'app-completion-modal',
   templateUrl: './completion-modal.html',
   styleUrl: './completion-modal.css',
})
export class CompletionModal {
   readonly results = input.required<readonly CountryAnswerResult[]>()
   readonly completedSeas = input.required<CompletedSeas>()
   readonly dismissed = output<void>()
   private readonly dialog = viewChild.required(ModalDialog)
   protected readonly seaGuesses = computed(() => Object.entries(this.completedSeas()))
   protected readonly scores = computed((): readonly Score[] => [
      score(
         'flag',
         'Flags',
         this.results().map((result) => result.correct[LearningFact.Flag]),
      ),
      score(
         'country',
         'Country names',
         this.results().map((result) => result.correct[LearningFact.Name]),
      ),
      score(
         'sea',
         'Seas',
         this.seaGuesses().map(([sea, answer]) => sea === answer),
      ),
   ])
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
