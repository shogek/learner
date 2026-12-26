import { afterNextRender, Component, computed, input, output, viewChild } from '@angular/core'
import { type CountryAnswerResult } from '@features/data/country-options'
import { type CompletedSeas } from '@features/data/sea-options'
import { ScoreGrid } from '@features/score-grid/score-grid'
import { ModalDialog } from '@shared/modal-dialog'

const CONFETTI_COLORS = ['#c9774e', 'var(--accent)', '#e0b84c', '#7190ad', '#b7728a']

@Component({
   imports: [ModalDialog, ScoreGrid],
   selector: 'app-completion-modal',
   templateUrl: './completion-modal.html',
   styleUrl: './completion-modal.css',
})
export class CompletionModal {
   readonly results = input.required<readonly CountryAnswerResult[]>()
   readonly completedSeas = input.required<CompletedSeas>()
   readonly dismissed = output<void>()
   private readonly dialog = viewChild.required(ModalDialog)
   protected readonly seaCount = computed(() => Object.keys(this.completedSeas()).length)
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
