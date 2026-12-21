import {
   afterRenderEffect,
   Component,
   computed,
   ElementRef,
   input,
   output,
   signal,
   viewChild,
   viewChildren,
} from '@angular/core'
import {
   COUNTRY_OPTIONS,
   type CountryAnswerResult,
   type CountryCode,
   getCountry,
   LearningFact,
} from '../data/country-options'
import {
   CONTEXT_REGION_GEOMETRIES,
   COUNTRY_MAP_GEOMETRIES,
   COUNTRY_MAP_VIEWBOX,
   type CountryMapGeometry,
   type MapRegionGeometry,
} from '../data/country-boundaries'
import { CountryFlag } from '../country-flag/country-flag'
import { MapProgressPill } from '../map-progress-pill/map-progress-pill'
import { RestartPill } from '../restart-pill/restart-pill'
import { labelScale, type LabelSize } from './label-scale'
import { MapPanZoom } from './map-pan-zoom'
import { type MapViewBox, viewBoxCenteredOn } from './map-view-box'

@Component({
   imports: [CountryFlag, MapPanZoom, MapProgressPill, RestartPill],
   selector: 'app-atlas-map',
   templateUrl: './atlas-map.html',
   styleUrl: './atlas-map.css',
})
export class AtlasMap {
   readonly selectedCountryCode = input<CountryCode | null>(null)
   readonly completedResults = input<readonly CountryAnswerResult[]>([])
   readonly countrySelected = output<CountryCode>()
   readonly restartRequested = output<void>()
   private readonly countryTargets = viewChildren<ElementRef<SVGGElement>>('countryTarget')
   private readonly panZoom = viewChild.required(MapPanZoom)
   private readonly labelRows = viewChildren<ElementRef<HTMLElement>>('labelRow')
   protected readonly LearningFact = LearningFact
   protected readonly countryCount = COUNTRY_OPTIONS.length
   protected readonly mapCountries = COUNTRY_MAP_GEOMETRIES
   protected readonly contextRegions = CONTEXT_REGION_GEOMETRIES
   protected readonly viewBox = signal<MapViewBox>(COUNTRY_MAP_VIEWBOX)
   /**
    * Each rendered label's unscaled size, by country code or context region name. A label's content
    * never changes, so it is measured once.
    */
   private readonly labelSizes = signal<ReadonlyMap<string, LabelSize>>(new Map())
   protected readonly labelScales = computed(() => {
      const viewBoxWidth = this.viewBox().width
      const sizes = this.labelSizes()
      const regions: readonly (readonly [string, MapRegionGeometry])[] = [
         ...this.mapCountries.map((country) => [country.code, country] as const),
         ...this.contextRegions.map((region) => [region.name, region] as const),
      ]
      return new Map(
         regions.map(([key, region]) => {
            const size = sizes.get(key)
            return [key, size ? labelScale(viewBoxWidth, region, size) : null]
         }),
      )
   })
   private readonly resultsByCode = computed(
      () => new Map(this.completedResults().map((result) => [result.targetCountry.code, result])),
   )

   constructor() {
      afterRenderEffect({ read: () => this.measureNewLabels() })
   }

   protected resultFor(countryCode: CountryCode): CountryAnswerResult | undefined {
      return this.resultsByCode().get(countryCode)
   }

   protected labelTransform(region: MapRegionGeometry, scale: number | null): string {
      return `translate(${region.labelX} ${region.labelY}) scale(${scale ?? 1})`
   }

   protected accessibleCountryName(countryCode: CountryCode): string {
      const countryName = getCountry(countryCode).name
      const result = this.resultFor(countryCode)
      if (!result) {
         return this.selectedCountryCode() === countryCode
            ? `${countryName} selected`
            : `Select ${countryName}`
      }

      const flagResult = result.correct[LearningFact.Flag] ? 'correct' : 'incorrect'
      const nameResult = result.correct[LearningFact.Name] ? 'correct' : 'incorrect'
      return `${countryName} completed. Flag identification was ${flagResult}. Country name identification was ${nameResult}.`
   }

   protected selectCountryUnlessDragged(countryCode: CountryCode): void {
      if (!this.panZoom().isDragClick()) {
         this.selectCountry(countryCode)
      }
   }

   protected selectCountry(countryCode: CountryCode): void {
      const country = this.mapCountries.find((candidate) => candidate.code === countryCode)
      if (!country || this.resultFor(countryCode)) {
         return
      }

      this.focusCountry(country)
      this.countrySelected.emit(countryCode)
   }

   protected activateFromKeyboard(event: Event, countryCode: CountryCode): void {
      event.preventDefault()
      this.selectCountry(countryCode)
   }

   protected focusNextIncompleteCountry(): void {
      const country = COUNTRY_OPTIONS.find((candidate) => !this.resultFor(candidate.code))
      if (country) {
         this.selectCountry(country.code)
      }
   }

   private measureNewLabels(): void {
      const sizes = this.labelSizes()
      const newSizes = this.labelRows()
         .map((row) => row.nativeElement)
         .filter((row) => row.dataset['labelKey'] && !sizes.has(row.dataset['labelKey']))
         // offsetWidth and offsetHeight are layout sizes, so the label's current scale does not affect them.
         .map(
            (row) =>
               [
                  row.dataset['labelKey'] ?? '',
                  { width: row.offsetWidth, height: row.offsetHeight },
               ] as const,
         )
         .filter(([, size]) => size.width > 0 && size.height > 0)
      if (newSizes.length > 0) {
         this.labelSizes.set(new Map([...sizes, ...newSizes]))
      }
   }

   private focusCountry(country: CountryMapGeometry): void {
      this.viewBox.set(
         viewBoxCenteredOn({ x: country.labelX, y: country.labelY }, country.focusWidth),
      )
      this.countryTargets()
         .find((target) => target.nativeElement.dataset['countryCode'] === country.code)
         ?.nativeElement.focus()
   }
}
