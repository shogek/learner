import { Component, signal } from '@angular/core'
import { AnswerDockComponent } from './features/atlas/components/answer-dock/answer-dock'
import { AtlasMapComponent } from './features/atlas/components/atlas-map/atlas-map'

@Component({
   imports: [AtlasMapComponent, AnswerDockComponent],
   selector: 'app-root',
   styleUrl: './app.css',
   templateUrl: './app.html',
})
export class App {
   protected readonly lithuaniaSelected = signal(false)

   protected selectLithuania(): void {
      this.lithuaniaSelected.set(true)
   }
}
