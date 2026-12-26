import { Component, model } from '@angular/core'
import { SearchIcon } from '@icons/search-icon'

/** A pill-shaped search box with a magnifying glass. */
@Component({
   imports: [SearchIcon],
   selector: 'app-search-field',
   templateUrl: './search-field.html',
   styleUrl: './search-field.css',
})
export class SearchField {
   readonly query = model.required<string>()
}
