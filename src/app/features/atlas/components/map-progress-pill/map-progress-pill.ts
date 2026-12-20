import { Component, input, output } from '@angular/core'

@Component({
   selector: 'app-map-progress-pill',
   templateUrl: './map-progress-pill.html',
   styleUrl: './map-progress-pill.css',
})
export class MapProgressPillComponent {
   readonly completedCount = input.required<number>()
   readonly totalCount = input.required<number>()
   readonly activate = output<void>()

   protected accessibleLabel(): string {
      const completedCount = this.completedCount()
      const totalCount = this.totalCount()
      return completedCount < totalCount
         ? `${completedCount} of ${totalCount} countries complete. Focus an incomplete country.`
         : `${totalCount} of ${totalCount} countries complete.`
   }
}
