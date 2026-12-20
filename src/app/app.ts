import { Component } from '@angular/core'
import { AnswerDockComponent } from './features/atlas/components/answer-dock/answer-dock'
import { AtlasHeaderComponent } from './features/atlas/components/atlas-header/atlas-header'
import { AtlasMapComponent } from './features/atlas/components/atlas-map/atlas-map'

@Component({
   imports: [AtlasHeaderComponent, AtlasMapComponent, AnswerDockComponent],
   selector: 'app-root',
   styleUrl: './app.css',
   templateUrl: './app.html',
})
export class App {}
