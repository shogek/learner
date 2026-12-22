// Also read by scripts/generate-country-boundaries.mjs, which fits each label inside its country from these
// sizes and runs this file in Node: keep it free of imports and of TypeScript that Node cannot strip, such as enums.

/** A label's laid-out size in its own units, before any scaling. */
export interface LabelSize {
   readonly width: number
   readonly height: number
}

/** Map label sizes in CSS pixels. The map draws labels with them (as CSS variables) and the generator fits them. */
export const LABEL_LAYOUT = {
   /** Bundled with the app (@fontsource/arimo), so every device draws labels at the same widths. */
   fontFamily: 'Arimo',
   fontWeight: 700,
   fontSize: 15,
   lineHeight: 17,
   cardHeight: 24,
   cardPaddingX: 4,
   cardBorderWidth: 1,
   /** Fits the compact 22 px flag with the card's padding and borders. */
   flagCardWidth: 32,
   gap: 4,
} as const

/**
 * A country label: its flag card and its name card side by side.
 * e.g. a 60.84 px name => { width: 106.84, height: 24 }
 */
export function countryLabelSize(textWidth: number): LabelSize {
   const nameCardWidth = textWidth + 2 * (LABEL_LAYOUT.cardPaddingX + LABEL_LAYOUT.cardBorderWidth)
   return {
      width: LABEL_LAYOUT.flagCardWidth + LABEL_LAYOUT.gap + nameCardWidth,
      height: LABEL_LAYOUT.cardHeight,
   }
}

/** A label of land outside the game: its name alone. */
export function contextLabelSize(textWidth: number): LabelSize {
   return { width: textWidth, height: LABEL_LAYOUT.lineHeight }
}
