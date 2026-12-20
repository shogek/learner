import { Component, input, output } from '@angular/core'

@Component({
   selector: 'app-atlas-map',
   templateUrl: './atlas-map.html',
   styleUrl: './atlas-map.css',
})
export class AtlasMapComponent {
   readonly selected = input(false)
   readonly countrySelected = output<void>()

   protected selectCountry(): void {
      this.countrySelected.emit()
   }

   protected activateFromKeyboard(event: Event): void {
      event.preventDefault()
      this.selectCountry()
   }
}
