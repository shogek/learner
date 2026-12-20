import { Component, input, output } from '@angular/core'
import type { CountryAnswerResult } from '../../data/country-options'

@Component({
   selector: 'app-atlas-map',
   templateUrl: './atlas-map.html',
   styleUrl: './atlas-map.css',
})
export class AtlasMapComponent {
   readonly selected = input(false)
   readonly completion = input<CountryAnswerResult | null>(null)
   readonly countrySelected = output<void>()

   protected selectCountry(): void {
      if (!this.completion()) {
         this.countrySelected.emit()
      }
   }

   protected activateFromKeyboard(event: Event): void {
      event.preventDefault()
      this.selectCountry()
   }
}
