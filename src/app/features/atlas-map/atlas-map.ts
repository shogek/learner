import {
   afterNextRender,
   Component,
   computed,
   DestroyRef,
   DOCUMENT,
   inject,
   input,
   linkedSignal,
   output,
   signal,
   viewChild,
} from '@angular/core'
import { CountryFlag } from '@features/country-flag/country-flag'
import {
   CONTEXT_REGION_GEOMETRIES,
   COUNTRY_MAP_GEOMETRIES,
   COUNTRY_MAP_VIEWBOX,
   type CountryMapGeometry,
   type MapRegionGeometry,
   OUTLINE_SCALE,
   SEA_MAP_GEOMETRIES,
   type SeaMapGeometry,
   UNLABELED_LAND_PATH,
} from '@features/data/country-boundaries'
import {
   type CountryAnswerResult,
   type CountryCode,
   LearningFact,
} from '@features/data/country-options'
import { type CompletedSeas, type SeaCode } from '@features/data/sea-options'
import { SeaMarker } from '@features/sea-marker/sea-marker'
import { LABEL_LAYOUT } from './label-layout'
import { labelScale, labelTransform, selectionWidth } from './label-scale'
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
}

/** Moving to a sea zooms in this much further than where its marker first shows. */
const SEA_ZOOM_MARGIN = 1.2

/** The sea is painted this far past the map's edges, for the strips a tall or wide screen shows around the map. */
const SEA_OVERFLOW = 2000
const SEA_PATH = `M${-SEA_OVERFLOW} ${-SEA_OVERFLOW}H${COUNTRY_MAP_VIEWBOX.width + SEA_OVERFLOW}V${COUNTRY_MAP_VIEWBOX.height + SEA_OVERFLOW}H${-SEA_OVERFLOW}Z`

/** The map of every country and sea, with the results so far. */
@Component({
   imports: [CountryFlag, MapPanZoom, SeaMarker],
   selector: 'app-atlas-map',
   templateUrl: './atlas-map.html',
   styleUrl: './atlas-map.css',
   host: { '[style]': 'labelCssVariables' },
})
export class AtlasMap {
   readonly selectedCountryCode = input<CountryCode | null>(null)
   readonly completedResults = input<readonly CountryAnswerResult[]>([])
   /** The country whose result is revealed step by step. */
   readonly justGuessed = input<CountryCode | null>(null)
   readonly completedSeas = input<CompletedSeas>({})
   /** `null` when the selected country is unselected. */
   readonly countrySelected = output<CountryCode | null>()
   /** A completed country was tapped. */
   readonly resultRequested = output<CountryAnswerResult>()
   readonly seaRequested = output<SeaCode>()
   private readonly panZoom = viewChild.required(MapPanZoom)
   protected readonly LearningFact = LearningFact
   private readonly resultsByCode = computed(
      () => new Map(this.completedResults().map((result) => [result.targetCountry.code, result])),
   )
   protected readonly mapCountries = COUNTRY_MAP_GEOMETRIES
   protected readonly mapSeas = SEA_MAP_GEOMETRIES
   protected readonly contextRegions = CONTEXT_REGION_GEOMETRIES
   protected readonly unlabeledLandPath = UNLABELED_LAND_PATH
   protected readonly outlineTransform = `scale(${OUTLINE_SCALE})`
   /** Stretches the sea's light, defined in a 1 × 1 box, over the map. */
   protected readonly seaLightTransform = `scale(${COUNTRY_MAP_VIEWBOX.width} ${COUNTRY_MAP_VIEWBOX.height})`
   protected readonly seaPath = SEA_PATH
   protected readonly viewBox = signal<MapViewBox>(COUNTRY_MAP_VIEWBOX)
   protected readonly labelCssVariables = LABEL_CSS_VARIABLES
   protected readonly flagCardWidth = LABEL_LAYOUT.flagCardWidth
   /** How far right of the flag card's left edge the name card starts. */
   protected readonly nameCardOffset = LABEL_LAYOUT.flagCardWidth + LABEL_LAYOUT.gap
   /** Labels are fitted to the label fonts' widths, so they wait for them instead of showing in a fallback font. */
   protected readonly labelFontsLoaded = signal(false)
   /** The view box's width on screen, in CSS pixels: a phone's until the map is measured. */
   private readonly mapPixelWidth = signal(366)
   protected readonly pixelsPerUnit = computed(() => this.mapPixelWidth() / this.viewBox().width)
   /** The sea tapped or picked at random last, until a sea is guessed or a country is selected. */
   protected readonly activeSea = linkedSignal<unknown, SeaCode | null>({
      source: () => [this.completedSeas(), this.selectedCountryCode()],
      computation: () => null,
   })

   constructor() {
      this.showLabelsOnceFontsLoad()
      this.measureMap()
   }

   /** Selects a random incomplete country, or moves to a random unguessed sea. */
   pickRandomIncomplete(): void {
      const targets = [
         ...this.mapCountries.filter(({ code }) => !this.resultFor(code)),
         ...this.mapSeas.filter(({ code }) => !this.completedSeas()[code]),
      ]
      const target = targets.at(Math.floor(Math.random() * targets.length))
      if (!target) {
         return
      }

      if ('marker' in target) {
         this.showSea(target)
      } else {
         this.selectCountry(target)
      }
   }

   protected resultFor(countryCode: CountryCode): CountryAnswerResult | undefined {
      return this.resultsByCode().get(countryCode)
   }

   /** Places and scales a region's label, or `null` while it is too small to read. */
   protected regionLabelTransform({ label, focusWidth }: MapRegionGeometry): string | null {
      const { width } = this.viewBox()
      const scale = labelScale(width, focusWidth, label.fitScale, this.mapPixelWidth())
      return scale === null ? null : labelTransform(label, scale)
   }

   /** Room for the whole label, plus a pixel each side so subpixel layout never clips its border. */
   protected labelBoxWidth(region: MapRegionGeometry): number {
      return Math.ceil(region.label.width) + 2
   }

   /** Selects the country, unselects it when it already is, or asks to show its result once it is complete. */
   protected tapCountry(country: CountryMapGeometry): void {
      const result = this.resultFor(country.code)
      if (result) {
         this.resultRequested.emit(result)
      } else if (this.selectedCountryCode() === country.code) {
         this.countrySelected.emit(null)
      } else {
         this.selectCountry(country)
      }
   }

   protected requestSea(sea: SeaCode): void {
      this.activeSea.set(sea)
      this.seaRequested.emit(sea)
   }

   private selectCountry({ code, bounds, focusWidth, label }: CountryMapGeometry): void {
      this.moveTo(bounds, selectionWidth(focusWidth, label.fitScale, this.mapPixelWidth()))
      this.countrySelected.emit(code)
   }

   private showSea({ code, marker }: SeaMapGeometry): void {
      this.activeSea.set(code)
      this.moveTo(
         { x: marker.x, y: marker.y, width: 0, height: 0 },
         (this.mapPixelWidth() * marker.fitScale) / SEA_ZOOM_MARGIN,
      )
   }

   /** Centres the area, zooming in to `focusWidth` from further out. */
   private moveTo(area: MapViewBox, focusWidth: number): void {
      const panZoom = this.panZoom()
      const rect = panZoom.svg.getBoundingClientRect()
      panZoom.glideTo(viewBoxShowing(rect, panZoom.destination(), area, focusWidth))
   }

   private showLabelsOnceFontsLoad(): void {
      /** jsdom has no FontFaceSet. */
      const fonts = inject(DOCUMENT).fonts as FontFaceSet | undefined
      const showLabels = () => this.labelFontsLoaded.set(true)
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
         observer.observe(this.panZoom().svg)
         destroyRef.onDestroy(() => observer.disconnect())
      })
   }
}
