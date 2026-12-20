import {
   Component,
   ElementRef,
   afterNextRender,
   computed,
   input,
   output,
   viewChild,
} from '@angular/core'
import type { CountryAnswerResult } from '../../data/country-options'

const CONFETTI_COLORS = ['#c9774e', '#6a9484', '#e0b84c', '#7190ad', '#b7728a']

@Component({
   selector: 'app-completion-modal',
   templateUrl: './completion-modal.html',
   styleUrl: './completion-modal.css',
})
export class CompletionModalComponent {
   readonly results = input.required<readonly CountryAnswerResult[]>()
   readonly totalCountries = input.required<number>()
   readonly dismissed = output<void>()
   private readonly dialog = viewChild.required<ElementRef<HTMLDialogElement>>('dialog')
   protected readonly flagsRight = computed(
      () => this.results().filter((result) => result.flagCorrect).length,
   )
   protected readonly flagsWrong = computed(() => this.results().length - this.flagsRight())
   protected readonly countriesRight = computed(
      () => this.results().filter((result) => result.countryCorrect).length,
   )
   protected readonly countriesWrong = computed(() => this.results().length - this.countriesRight())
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
      afterNextRender(() => this.dialog().nativeElement.showModal())
   }

   protected handleBackdropClick(event: MouseEvent): void {
      if (event.target === this.dialog().nativeElement) {
         this.dismiss()
      }
   }

   protected handleEscape(event: Event): void {
      event.preventDefault()
      this.dismiss()
   }

   private dismiss(): void {
      const dialog = this.dialog().nativeElement
      if (dialog.open) {
         dialog.close()
      }
      this.dismissed.emit()
   }
}
