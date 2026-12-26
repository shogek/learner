import { Component, computed, input } from '@angular/core'
import { type CountryAnswerResult, LearningFact } from '@features/data/country-options'
import { type CompletedSeas } from '@features/data/sea-options'

function score(title: string, guesses: readonly boolean[]) {
   const right = guesses.filter((correct) => correct).length
   return { title, right, wrong: guesses.length - right }
}

/** How many flags, country names and seas were guessed right and wrong. */
@Component({
   selector: 'app-score-grid',
   templateUrl: './score-grid.html',
   styleUrl: './score-grid.css',
})
export class ScoreGrid {
   readonly results = input.required<readonly CountryAnswerResult[]>()
   readonly completedSeas = input.required<CompletedSeas>()
   protected readonly scores = computed(() => [
      score(
         'Flags',
         this.results().map((result) => result.correct[LearningFact.Flag]),
      ),
      score(
         'Countries',
         this.results().map((result) => result.correct[LearningFact.Name]),
      ),
      score(
         'Seas',
         Object.entries(this.completedSeas()).map(([sea, answer]) => sea === answer),
      ),
   ])
}
