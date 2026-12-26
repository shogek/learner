import { Component, computed, input, output } from '@angular/core'
import { LABEL_LAYOUT } from '@features/atlas-map/label-layout'
import { labelTransform, seaMarkerScale, seaNameScale } from '@features/atlas-map/label-scale'
import { type SeaMapGeometry } from '@features/data/country-boundaries'
import { type SeaCode } from '@features/data/sea-options'
import { CheckIcon } from '@icons/check-icon'
import { CrossIcon } from '@icons/cross-icon'
import { SeaIcon } from '@icons/sea-icon'

/** The label layout as CSS variables, so sea-marker.css draws names at the sizes they were fitted for. */
const NAME_CSS_VARIABLES = {
   '--sea-name-font-family': LABEL_LAYOUT.seaNameFontFamily,
   '--sea-name-font-size': `${LABEL_LAYOUT.seaNameFontSize}px`,
   '--sea-name-letter-spacing': `${LABEL_LAYOUT.seaNameLetterSpacing}px`,
   '--sea-cross-font': `${LABEL_LAYOUT.fontWeight} ${LABEL_LAYOUT.seaCrossFontSize}px ${LABEL_LAYOUT.fontFamily}`,
}

/** How far below a line's centre its text's baseline sits, so capitals and descenders both fit the line. */
const NAME_BASELINE = 4.7

/** A name's lines with the baseline of each, so that together they are centred on 0. */
function centredLines(lines: readonly string[]) {
   return lines.map((text, index) => ({
      text,
      y: NAME_BASELINE + (index - (lines.length - 1) / 2) * LABEL_LAYOUT.seaNameLineHeight,
   }))
}

/**
 * A sea on the map: a round marker to tap or, once guessed and large enough to read at this zoom, its name. It draws
 * nothing while the sea is too small on screen to hold the marker.
 */
@Component({
   imports: [CheckIcon, CrossIcon, SeaIcon],
   selector: 'g[appSeaMarker]',
   templateUrl: './sea-marker.html',
   styleUrl: './sea-marker.css',
   host: {
      '[style]': 'nameCssVariables',
      '[class.active]': 'active()',
      '[class.guessed]': 'answer() !== undefined',
      '[class.answer-correct]': 'answer() !== undefined && correct()',
      '[class.answer-wrong]': 'answer() !== undefined && !correct()',
      '[attr.transform]': 'drawing()?.transform',
      '(click)': 'requestGuess()',
   },
})
export class SeaMarker {
   readonly geometry = input.required<SeaMapGeometry>()
   /** The sea that the player took this one for; `undefined` until it is guessed. */
   readonly answer = input<SeaCode>()
   /** The size of a map unit on screen. */
   readonly pixelsPerUnit = input.required<number>()
   /** Outlines the marker, so the player sees which sea a random pick landed on. */
   readonly active = input(false)
   readonly guessRequested = output<void>()
   protected readonly nameCssVariables = NAME_CSS_VARIABLES
   protected readonly radius = LABEL_LAYOUT.seaMarkerSize / 2
   protected readonly crossGap = LABEL_LAYOUT.seaCrossGap
   protected readonly correct = computed(() => this.answer() === this.geometry().code)

   /** What fits inside the sea at this zoom: its name's lines, only the marker (no `lines`), or nothing. */
   protected readonly drawing = computed(() => {
      const { marker, label, wrongLabel } = this.geometry()
      if (this.answer() !== undefined) {
         const name = this.correct() ? label : wrongLabel
         const scale = seaNameScale(this.pixelsPerUnit(), name.fitScale)
         if (scale !== null) {
            return { lines: centredLines(name.lines), transform: labelTransform(name, scale) }
         }
      }
      const scale = seaMarkerScale(this.pixelsPerUnit(), marker.fitScale)
      return scale === null ? null : { lines: null, transform: labelTransform(marker, scale) }
   })

   protected requestGuess(): void {
      if (this.answer() === undefined) {
         this.guessRequested.emit()
      }
   }
}
