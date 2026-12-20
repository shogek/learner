import { Component, ElementRef, input, output, viewChildren } from '@angular/core'
import { COUNTRY_OPTIONS } from '../../data/country-options'
import { COUNTRY_MAP_GEOMETRIES } from '../../data/country-boundaries'
import type { CountryAnswerResult } from '../../data/country-options'
import { CountryFlagComponent } from '../country-flag/country-flag'
import { MapProgressPillComponent } from '../map-progress-pill/map-progress-pill'

@Component({
   imports: [CountryFlagComponent, MapProgressPillComponent],
   selector: 'app-atlas-map',
   templateUrl: './atlas-map.html',
   styleUrl: './atlas-map.css',
})
export class AtlasMapComponent {
   readonly selectedCountryCode = input<string | null>(null)
   readonly completedResults = input<readonly CountryAnswerResult[]>([])
   readonly countrySelected = output<string>()
   protected readonly countryCount = COUNTRY_OPTIONS.length
   protected readonly mapCountries = COUNTRY_MAP_GEOMETRIES
   protected readonly countryTargets = viewChildren<ElementRef<SVGGElement>>('countryTarget')

   protected resultFor(countryCode: string): CountryAnswerResult | undefined {
      return this.completedResults().find((result) => result.targetCountry.code === countryCode)
   }

   protected countryName(countryCode: string): string {
      return COUNTRY_OPTIONS.find((country) => country.code === countryCode)?.name ?? countryCode
   }

   protected widenedLabelX(labelX: number): number {
      return 640 + (labelX - 640) * 1.3225
   }

   protected accessibleCountryName(countryCode: string): string {
      const countryName = this.countryName(countryCode)
      const result = this.resultFor(countryCode)
      if (!result) {
         return this.selectedCountryCode() === countryCode
            ? `${countryName} selected`
            : `Select ${countryName}`
      }

      const flagResult = result.flagCorrect
         ? 'correct'
         : `incorrect; correct flag is ${result.correctFlag.name}`
      const countryResult = result.countryCorrect
         ? 'correct'
         : `incorrect; correct answer is ${result.correctCountry.name}`
      return `${countryName} completed. Flag answer: ${result.flag.name}, ${flagResult}. Country answer: ${result.country.name}, ${countryResult}.`
   }

   protected selectCountry(countryCode: string): void {
      if (!this.resultFor(countryCode)) {
         this.countrySelected.emit(countryCode)
      }
   }

   protected activateFromKeyboard(event: Event, countryCode: string): void {
      event.preventDefault()
      this.selectCountry(countryCode)
   }

   protected focusNextIncompleteCountry(): void {
      const country = this.mapCountries.find((candidate) => !this.resultFor(candidate.code))
      if (!country) {
         return
      }

      this.countryTargets()
         .find((target) => target.nativeElement.dataset['countryCode'] === country.code)
         ?.nativeElement.focus()
      this.countrySelected.emit(country.code)
   }
}
