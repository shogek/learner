import { Component, input, output } from '@angular/core'

@Component({
   selector: 'app-map-progress-pill',
   templateUrl: './map-progress-pill.html',
   styleUrl: './map-progress-pill.css',
})
export class MapProgressPill {
   readonly completedCount = input.required<number>()
   readonly totalCount = input.required<number>()
   readonly activate = output<void>()

   protected accessibleLabel(): string {
      const completedCount = this.completedCount()
      const totalCount = this.totalCount()
      return completedCount < totalCount
         ? `${completedCount} of ${totalCount} countries and seas complete. Focus the next incomplete one.`
         : `${totalCount} of ${totalCount} countries and seas complete.`
   }
}
