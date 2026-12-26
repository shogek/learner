import { Component, computed, input } from '@angular/core'
import { ModalDialog } from '../../shared/modal-dialog'
import { COUNTRY_OPTIONS, type CountryAnswerResult } from '../data/country-options'
import { type CompletedSeas, SEA_OPTIONS } from '../data/sea-options'
import { ScoreGrid } from '../score-grid/score-grid'

@Component({
   imports: [ModalDialog, ScoreGrid],
   selector: 'app-map-progress-pill',
   templateUrl: './map-progress-pill.html',
   styleUrls: ['../../shared/pill-dialog.css', './map-progress-pill.css'],
})
export class MapProgressPill {
   readonly results = input.required<readonly CountryAnswerResult[]>()
   readonly completedSeas = input.required<CompletedSeas>()
   protected readonly counts = computed(() => [
      { label: 'Countries', completed: this.results().length, total: COUNTRY_OPTIONS.length },
      {
         label: 'Seas',
         completed: Object.keys(this.completedSeas()).length,
         total: SEA_OPTIONS.length,
      },
   ])
   protected readonly percentage = computed(() => {
      const [countries, seas] = this.counts()
      const completed = countries.completed + seas.completed
      return Math.round((100 * completed) / (countries.total + seas.total))
   })
}
