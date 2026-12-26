import {
   afterNextRender,
   Component,
   computed,
   DestroyRef,
   DOCUMENT,
   ElementRef,
   inject,
   input,
   linkedSignal,
   output,
   signal,
   viewChild,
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
   type MapRegionGeometry,
   SEA_MAP_GEOMETRIES,
   type SeaMapGeometry,
   UNLABELED_LAND_PATH,
} from '../data/country-boundaries'
import { SEA_NAMES } from '../data/sea-names'
import { type CompletedSeas, type SeaCode } from '../data/sea-options'
import { CountryFlag } from '../country-flag/country-flag'
import { MapProgressPill } from '../map-progress-pill/map-progress-pill'
import { RestartPill } from '../restart-pill/restart-pill'
import { SettingsPill } from '../settings-pill/settings-pill'
import { LABEL_LAYOUT } from './label-layout'
import { labelScale, seaMarkerScale, seaNameScale } from './label-scale'
import { MapPanZoom } from './map-pan-zoom'
import { type MapViewBox, viewBoxPixelWidth, viewBoxShowing } from './map-view-box'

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

function labelTransform(x: number, y: number, scale: number): string {
   return `translate(${x} ${y}) scale(${scale})`
}

/** Moving to a sea zooms in this much further than where its marker first shows. */
const SEA_ZOOM_MARGIN = 1.2

/** The sea is painted this far past the map's edges, for the strips a tall or wide screen shows around the map. */
const SEA_OVERFLOW = 2000
const SEA_PATH = `M${-SEA_OVERFLOW} ${-SEA_OVERFLOW}H${COUNTRY_MAP_VIEWBOX.width + SEA_OVERFLOW}V${COUNTRY_MAP_VIEWBOX.height + SEA_OVERFLOW}H${-SEA_OVERFLOW}Z`

@Component({
   imports: [CountryFlag, MapPanZoom, MapProgressPill, RestartPill, SettingsPill],
   selector: 'app-atlas-map',
   templateUrl: './atlas-map.html',
   styleUrl: './atlas-map.css',
   host: { '[style]': 'labelCssVariables' },
})
export class AtlasMap {
   readonly selectedCountryCode = input<CountryCode | null>(null)
   readonly completedResults = input<readonly CountryAnswerResult[]>([])
   readonly completedSeas = input<CompletedSeas>({})
   /** `null` when the selected country is unselected. */
   readonly countrySelected = output<CountryCode | null>()
   readonly seaRequested = output<SeaCode>()
   readonly restartRequested = output<void>()
   private readonly mapSvg = viewChild.required<MapPanZoom, ElementRef<SVGSVGElement>>(MapPanZoom, {
      read: ElementRef,
   })
   private readonly panZoom = viewChild.required(MapPanZoom)
   protected readonly LearningFact = LearningFact
   protected readonly completedCount = computed(
      () => this.completedResults().length + Object.keys(this.completedSeas()).length,
   )
   private readonly resultsByCode = computed(
      () => new Map(this.completedResults().map((result) => [result.targetCountry.code, result])),
   )
   /** The country guessed last, whose result is revealed step by step; `null` for results saved earlier. */
   protected readonly justGuessed = linkedSignal<
      readonly CountryAnswerResult[],
      CountryCode | null
   >({
      source: this.completedResults,
      computation: (results, previous) => {
         const known = new Set((previous?.source ?? results).map((r) => r.targetCountry.code))
         return results.find((r) => !known.has(r.targetCountry.code))?.targetCountry.code ?? null
      },
   })
   protected readonly mapCountries = COUNTRY_MAP_GEOMETRIES
   protected readonly contextRegions = CONTEXT_REGION_GEOMETRIES
   protected readonly unlabeledLandPath = UNLABELED_LAND_PATH
   /** Stretches the sea's light, defined in a 1 × 1 box, over the map. */
   protected readonly seaLightTransform = `scale(${COUNTRY_MAP_VIEWBOX.width} ${COUNTRY_MAP_VIEWBOX.height})`
   protected readonly seaPath = SEA_PATH
   protected readonly viewBox = signal<MapViewBox>(COUNTRY_MAP_VIEWBOX)
   protected readonly labelCssVariables = LABEL_CSS_VARIABLES
   protected readonly flagCardWidth = LABEL_LAYOUT.flagCardWidth
   /** How far right of the flag card's left edge the name card starts. */
   protected readonly nameCardOffset = LABEL_LAYOUT.flagCardWidth + LABEL_LAYOUT.gap
   protected readonly seaMarkerRadius = LABEL_LAYOUT.seaMarkerSize / 2
   protected readonly seaCrossGap = LABEL_LAYOUT.seaCrossGap
   /** Labels are fitted to the label font's widths, so they wait for it instead of showing in a fallback font. */
   private readonly labelFontLoaded = signal(false)
   /** The view box's width on screen, in CSS pixels: a phone's until the map is measured. */
   private readonly mapPixelWidth = signal(366)
   /** Every sea's round marker or, once guessed and large enough to read at this zoom, its name. */
   protected readonly seaMarkers = computed(() => {
      const pixelsPerUnit = this.mapPixelWidth() / this.viewBox().width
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
            geometry,
            accessibleName: guessed
               ? `${SEA_NAMES[code]} completed. Your guess was ${correct ? 'correct' : 'incorrect'}.`
               : `Guess sea: ${SEA_NAMES[code]}`,
            guessed,
            correct,
            shown: scale !== null && this.labelFontLoaded(),
            transform: labelTransform(x, y, scale ?? marker.fitScale),
            nameLines: nameScale === null ? null : centredLines(label.lines),
         }
      })
   })

   constructor() {
      this.showLabelsOnceFontsLoad()
      this.measureMap()
   }

   protected resultFor(countryCode: CountryCode): CountryAnswerResult | undefined {
      return this.resultsByCode().get(countryCode)
   }

   /** Places and scales a region's label, or `null` while it is hidden. */
   protected regionLabelTransform({ label, focusWidth }: MapRegionGeometry): string | null {
      const scale = this.labelFontLoaded()
         ? labelScale(this.viewBox().width, focusWidth, label.fitScale)
         : null
      return scale === null ? null : labelTransform(label.x, label.y, scale)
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

   private selectCountry(countryCode: CountryCode): void {
      const country = this.mapCountries.find((candidate) => candidate.code === countryCode)
      if (!country || this.resultFor(countryCode)) {
         return
      }

      this.moveTo(country.bounds, country.focusWidth)
      this.focusTarget(`[data-country-code="${countryCode}"]`)
      this.countrySelected.emit(countryCode)
   }

   protected toggleCountry(countryCode: CountryCode): void {
      if (this.selectedCountryCode() === countryCode) {
         this.countrySelected.emit(null)
      } else {
         this.selectCountry(countryCode)
      }
   }

   protected toggleCountryFromKeyboard(event: Event, countryCode: CountryCode): void {
      event.preventDefault()
      if (!(event as KeyboardEvent).repeat) {
         this.toggleCountry(countryCode)
      }
   }

   protected requestSea(sea: SeaMapGeometry): void {
      if (!this.completedSeas()[sea.code]) {
         this.seaRequested.emit(sea.code)
      }
   }

   protected requestSeaFromKeyboard(event: Event, sea: SeaMapGeometry): void {
      event.preventDefault()
      this.requestSea(sea)
   }

   /** Keyboard focus can land on a sea that is off screen or too small to show: zooms or pans to it. */
   protected revealFocusedSea(sea: SeaMapGeometry): void {
      const { x, y, width, height } = this.panZoom().destination()
      const shown = seaMarkerScale(this.mapPixelWidth() / width, sea.marker.fitScale) !== null
      const { x: seaX, y: seaY } = sea.marker
      if (!shown || seaX < x || seaX > x + width || seaY < y || seaY > y + height) {
         this.showSea(sea)
      }
   }

   /** Selects a random incomplete country or moves to a random unguessed sea. */
   focusRandomIncomplete(): void {
      const countries = COUNTRY_OPTIONS.filter(({ code }) => !this.resultFor(code))
      const seas = SEA_MAP_GEOMETRIES.filter(({ code }) => !this.completedSeas()[code])
      const index = Math.floor(Math.random() * (countries.length + seas.length))
      const country = countries.at(index)
      if (country) {
         this.selectCountry(country.code)
         return
      }

      const sea = seas.at(index - countries.length)
      if (sea) {
         this.showSea(sea)
         this.focusTarget(`[data-sea-code="${sea.code}"]`)
      }
   }

   private showLabelsOnceFontsLoad(): void {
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
   }

   private measureMap(): void {
      const destroyRef = inject(DestroyRef)
      afterNextRender(() => {
         // jsdom has no ResizeObserver.
         if (typeof ResizeObserver === 'undefined') {
            return
         }
         const observer = new ResizeObserver(([entry]) =>
            this.mapPixelWidth.set(viewBoxPixelWidth(entry.contentRect)),
         )
         observer.observe(this.mapSvg().nativeElement)
         destroyRef.onDestroy(() => observer.disconnect())
      })
   }

   private showSea({ marker }: SeaMapGeometry): void {
      this.moveTo(
         { x: marker.x, y: marker.y, width: 0, height: 0 },
         (this.mapPixelWidth() * marker.fitScale) / SEA_ZOOM_MARGIN,
      )
   }

   /** Centres the area, zooming in to `focusWidth` from further out. */
   private moveTo(area: MapViewBox, focusWidth: number): void {
      const rect = this.mapSvg().nativeElement.getBoundingClientRect()
      const panZoom = this.panZoom()
      panZoom.glideTo(viewBoxShowing(rect, panZoom.destination(), area, focusWidth))
   }

   private focusTarget(selector: string): void {
      this.mapSvg().nativeElement.querySelector<SVGGElement>(selector)?.focus()
   }
}
