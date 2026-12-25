import {
   afterNextRender,
   Component,
   computed,
   DestroyRef,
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
   SEA_MAP_GEOMETRIES,
   type SeaMapGeometry,
   UNLABELED_LAND_PATH,
} from '../data/country-boundaries'
import { SEA_NAMES } from '../data/sea-names'
import { type CompletedSeas, SEA_OPTIONS, type SeaCode } from '../data/sea-options'
import { CountryFlag } from '../country-flag/country-flag'
import { MapProgressPill } from '../map-progress-pill/map-progress-pill'
import { RestartPill } from '../restart-pill/restart-pill'
import { LABEL_LAYOUT } from './label-layout'
import { labelScale, seaMarkerScale, seaNameScale } from './label-scale'
import { MapPanZoom } from './map-pan-zoom'
import { type MapViewBox, viewBoxPixels, viewBoxShowing } from './map-view-box'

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
   '--sea-name-font-family': LABEL_LAYOUT.seaNameFontFamily,
   '--sea-name-font-size': `${LABEL_LAYOUT.seaNameFontSize}px`,
   '--sea-name-letter-spacing': `${LABEL_LAYOUT.seaNameLetterSpacing}px`,
   '--sea-cross-font-size': `${LABEL_LAYOUT.seaCrossFontSize}px`,
}

/** How far below a line's centre its text's baseline sits, so capitals and descenders both fit the line. */
const SEA_NAME_BASELINE = 4.7

/** A sea name's lines with the baseline of each, so that together they are centred on 0. */
function centredLines(lines: readonly string[]) {
   return lines.map((text, index) => ({
      text,
      y: SEA_NAME_BASELINE + (index - (lines.length - 1) / 2) * LABEL_LAYOUT.seaNameLineHeight,
   }))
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
   readonly completedSeas = input<CompletedSeas>({})
   readonly countrySelected = output<CountryCode>()
   readonly seaRequested = output<SeaCode>()
   readonly restartRequested = output<void>()
   private readonly countryTargets = viewChildren<ElementRef<SVGGElement>>('countryTarget')
   private readonly seaTargets = viewChildren<ElementRef<SVGGElement>>('seaTarget')
   private readonly panZoom = viewChild.required(MapPanZoom)
   private readonly mapSvg = viewChild.required(MapPanZoom, { read: ElementRef<SVGSVGElement> })
   protected readonly LearningFact = LearningFact
   protected readonly totalCount = COUNTRY_OPTIONS.length + SEA_OPTIONS.length
   protected readonly completedCount = computed(
      () => this.completedResults().length + Object.keys(this.completedSeas()).length,
   )
   protected readonly mapCountries = COUNTRY_MAP_GEOMETRIES
   protected readonly contextRegions = CONTEXT_REGION_GEOMETRIES
   protected readonly unlabeledLandPath = UNLABELED_LAND_PATH
   /** Stretches the sea's light, defined in a 1 × 1 box, over the map. */
   protected readonly seaLightTransform = `scale(${COUNTRY_MAP_VIEWBOX.width} ${COUNTRY_MAP_VIEWBOX.height})`
   protected readonly viewBox = signal<MapViewBox>(COUNTRY_MAP_VIEWBOX)
   protected readonly labelCssVariables = LABEL_CSS_VARIABLES
   protected readonly seaMarkerRadius = LABEL_LAYOUT.seaMarkerSize / 2
   protected readonly seaCrossGap = LABEL_LAYOUT.seaCrossGap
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
   /** The view box's width on screen, in CSS pixels: a phone's until the map is measured. */
   private readonly mapPixels = signal(366)
   /** Every sea's round marker or, once guessed and large enough to read at this zoom, its name. */
   protected readonly seaMarkers = computed(() => {
      const pixelsPerUnit = this.mapPixels() / this.viewBox().width
      return SEA_MAP_GEOMETRIES.map((geometry) => {
         const { code, marker } = geometry
         const answer = this.completedSeas()[code]
         const guessed = answer !== undefined
         const correct = answer === code
         const label = correct ? geometry.label : geometry.wrongLabel
         const nameScale = guessed ? seaNameScale(pixelsPerUnit, label.fitScale) : null
         const scale = nameScale ?? seaMarkerScale(pixelsPerUnit, marker.fitScale)
         const { x, y } = nameScale === null ? marker : label
         return {
            name: SEA_NAMES[code],
            geometry,
            guessed,
            correct,
            shown: scale !== null && this.labelFontLoaded(),
            layout: { x, y, scale: scale ?? marker.fitScale },
            nameLines: nameScale === null ? null : centredLines(label.lines),
         }
      })
   })
   private readonly resultsByCode = computed(
      () => new Map(this.completedResults().map((result) => [result.targetCountry.code, result])),
   )

   constructor() {
      // jsdom has no FontFaceSet.
      const fonts = inject(DOCUMENT).fonts as FontFaceSet | undefined
      const showLabels = () => this.labelFontLoaded.set(true)
      if (fonts) {
         const { fontWeight, fontSize, fontFamily, seaNameFontSize, seaNameFontFamily } =
            LABEL_LAYOUT
         void Promise.all([
            fonts.load(`${fontWeight} ${fontSize}px ${fontFamily}`),
            fonts.load(`italic ${seaNameFontSize}px ${seaNameFontFamily}`),
         ]).then(showLabels, showLabels)
      } else {
         showLabels()
      }

      const destroyRef = inject(DestroyRef)
      afterNextRender(() => {
         // jsdom has no ResizeObserver.
         if (typeof ResizeObserver === 'undefined') {
            return
         }
         const observer = new ResizeObserver(([entry]) =>
            this.mapPixels.set(viewBoxPixels(entry.contentRect)),
         )
         observer.observe(this.mapSvg().nativeElement)
         destroyRef.onDestroy(() => observer.disconnect())
      })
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

   protected requestSeaUnlessDragged(sea: SeaMapGeometry): void {
      if (!this.panZoom().isDragClick()) {
         this.requestSea(sea)
      }
   }

   protected requestSeaFromKeyboard(event: Event, sea: SeaMapGeometry): void {
      event.preventDefault()
      this.requestSea(sea)
   }

   /** Keyboard focus can land on a sea that is off screen or too small to show: zooms or pans to it. */
   protected revealFocusedSea(sea: SeaMapGeometry, shown: boolean): void {
      const { x, y, width, height } = this.viewBox()
      const { x: seaX, y: seaY } = sea.marker
      if (!shown || seaX < x || seaX > x + width || seaY < y || seaY > y + height) {
         this.showSea(sea)
      }
   }

   /** Selects the first incomplete country or, once there is none, moves to the first unguessed sea. */
   protected focusNextIncomplete(): void {
      const country = COUNTRY_OPTIONS.find((candidate) => !this.resultFor(candidate.code))
      if (country) {
         this.selectCountry(country.code)
         return
      }

      const sea = SEA_MAP_GEOMETRIES.find((candidate) => !this.completedSeas()[candidate.code])
      if (sea) {
         this.showSea(sea)
         this.seaTargets()
            .find((target) => target.nativeElement.dataset['seaCode'] === sea.code)
            ?.nativeElement.focus()
      }
   }

   private requestSea(sea: SeaMapGeometry): void {
      if (!this.completedSeas()[sea.code]) {
         this.seaRequested.emit(sea.code)
      }
   }

   /** Centres the sea's marker and, from further out, zooms in to a little past where it first shows. */
   private showSea({ marker }: SeaMapGeometry): void {
      const rect = this.mapSvg().nativeElement.getBoundingClientRect()
      const area = { x: marker.x, y: marker.y, width: 0, height: 0 }
      const focusWidth = (this.mapPixels() * marker.fitScale) / 1.2
      this.viewBox.set(viewBoxShowing(rect, this.viewBox(), area, focusWidth))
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
