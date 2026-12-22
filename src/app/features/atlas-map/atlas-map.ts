import {
   Component,
   computed,
   DOCUMENT,
   ElementRef,
   inject,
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
import { LABEL_LAYOUT } from './label-layout'
import { labelScale } from './label-scale'
import { MapPanZoom } from './map-pan-zoom'
import { type MapViewBox, viewBoxShowing } from './map-view-box'

/** Where a shown label sits on the map and how much it is scaled. */
interface LabelLayout {
   readonly x: number
   readonly y: number
   readonly scale: number
}

/** The label layout as CSS variables, so atlas-map.css draws labels at the sizes they were fitted for. */
const LABEL_CSS_VARIABLES = {
   '--label-font-family': LABEL_LAYOUT.fontFamily,
   '--label-font-weight': `${LABEL_LAYOUT.fontWeight}`,
   '--label-font-size': `${LABEL_LAYOUT.fontSize}px`,
   '--label-line-height': `${LABEL_LAYOUT.lineHeight}px`,
   '--label-card-height': `${LABEL_LAYOUT.cardHeight}px`,
   '--label-card-padding-x': `${LABEL_LAYOUT.cardPaddingX}px`,
   '--label-card-border-width': `${LABEL_LAYOUT.cardBorderWidth}px`,
   '--label-flag-card-width': `${LABEL_LAYOUT.flagCardWidth}px`,
   '--label-gap': `${LABEL_LAYOUT.gap}px`,
}

@Component({
   imports: [CountryFlag, MapPanZoom, MapProgressPill, RestartPill],
   selector: 'app-atlas-map',
   templateUrl: './atlas-map.html',
   styleUrl: './atlas-map.css',
   host: { '[style]': 'labelCssVariables' },
})
export class AtlasMap {
   readonly selectedCountryCode = input<CountryCode | null>(null)
   readonly completedResults = input<readonly CountryAnswerResult[]>([])
   readonly countrySelected = output<CountryCode>()
   readonly restartRequested = output<void>()
   private readonly countryTargets = viewChildren<ElementRef<SVGGElement>>('countryTarget')
   private readonly panZoom = viewChild.required(MapPanZoom)
   private readonly mapSvg = viewChild.required(MapPanZoom, { read: ElementRef<SVGSVGElement> })
   protected readonly LearningFact = LearningFact
   protected readonly countryCount = COUNTRY_OPTIONS.length
   protected readonly mapCountries = COUNTRY_MAP_GEOMETRIES
   protected readonly contextRegions = CONTEXT_REGION_GEOMETRIES
   protected readonly viewBox = signal<MapViewBox>(COUNTRY_MAP_VIEWBOX)
   protected readonly labelCssVariables = LABEL_CSS_VARIABLES
   /** Labels are fitted to the label font's widths, so they wait for it instead of showing in a fallback font. */
   private readonly labelFontLoaded = signal(false)
   /** Each region's label layout; missing or `null` while hidden. */
   protected readonly labelLayouts = computed(() => {
      if (!this.labelFontLoaded()) {
         return new Map<MapRegionGeometry, LabelLayout | null>()
      }
      const viewBoxWidth = this.viewBox().width
      return new Map(
         [...this.mapCountries, ...this.contextRegions].map(
            (region): [MapRegionGeometry, LabelLayout | null] => {
               const scale = labelScale(viewBoxWidth, region.focusWidth, region.label.fitScale)
               return [
                  region,
                  scale === null ? null : { x: region.label.x, y: region.label.y, scale },
               ]
            },
         ),
      )
   })
   private readonly resultsByCode = computed(
      () => new Map(this.completedResults().map((result) => [result.targetCountry.code, result])),
   )

   constructor() {
      // jsdom has no FontFaceSet.
      const fonts = inject(DOCUMENT).fonts as FontFaceSet | undefined
      const showLabels = () => this.labelFontLoaded.set(true)
      if (fonts) {
         const { fontWeight, fontSize, fontFamily } = LABEL_LAYOUT
         void fonts.load(`${fontWeight} ${fontSize}px ${fontFamily}`).then(showLabels, showLabels)
      } else {
         showLabels()
      }
   }

   protected resultFor(countryCode: CountryCode): CountryAnswerResult | undefined {
      return this.resultsByCode().get(countryCode)
   }

   protected labelTransform(layout: LabelLayout | null): string | null {
      return layout ? `translate(${layout.x} ${layout.y}) scale(${layout.scale})` : null
   }

   /** Room for the whole label, plus a pixel each side so subpixel layout never clips its border. */
   protected labelBoxWidth(region: MapRegionGeometry): number {
      return Math.ceil(region.label.width) + 2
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

   private focusCountry(country: CountryMapGeometry): void {
      this.viewBox.set(
         viewBoxShowing(
            this.mapSvg().nativeElement.getBoundingClientRect(),
            this.viewBox(),
            country.bounds,
            country.focusWidth,
         ),
      )
      this.countryTargets()
         .find((target) => target.nativeElement.dataset['countryCode'] === country.code)
         ?.nativeElement.focus()
   }
}
