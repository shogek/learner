import { Component, model } from '@angular/core'

/** A pill-shaped search box with a magnifying glass. */
@Component({
   selector: 'app-search-field',
   templateUrl: './search-field.html',
   styleUrl: './search-field.css',
})
export class SearchField {
   readonly query = model.required<string>()
}
