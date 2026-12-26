import { Component, computed, input, model, output } from '@angular/core'
import { filterByName, type NamedOption } from './filter-by-name'
import { SearchField } from './search-field'

/** The searchable list of countries or seas in a full-screen picker: each name with its Lithuanian one underneath. */
@Component({
   imports: [SearchField],
   selector: 'app-name-list',
   templateUrl: './name-list.html',
   styleUrls: ['./picker-choices.css', './name-list.css'],
})
export class NameList<T extends NamedOption> {
   readonly options = input.required<readonly T[]>()
   /** The codes of the options that are listed but cannot be chosen. */
   readonly unavailable = input<ReadonlySet<string>>(new Set())
   readonly selected = input<T | null>(null)
   /** Shown before the search text that nothing matches, e.g. 'No sea matches'. */
   readonly noMatchText = input.required<string>()
   readonly query = model('')
   readonly chosen = output<T>()
   protected readonly matches = computed(() => filterByName(this.options(), this.query()))
}
