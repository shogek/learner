/**
 * Learnable seas, in alphabetical order by English name. The keys are saved in players' progress: never rename one.
 * Also read by scripts/generate-country-boundaries.mjs, which runs this file in Node: keep it free of
 * imports and of TypeScript that Node cannot strip, such as enums.
 */
export const SEA_NAMES = {
   adriatic: 'Adriatic Sea',
   aegean: 'Aegean Sea',
   andaman: 'Andaman Sea',
   arabian: 'Arabian Sea',
   baltic: 'Baltic Sea',
   banda: 'Banda Sea',
   barents: 'Barents Sea',
   bengal: 'Bay of Bengal',
   black: 'Black Sea',
   caspian: 'Caspian Sea',
   celebes: 'Celebes Sea',
   eastChina: 'East China Sea',
   ionian: 'Ionian Sea',
   irish: 'Irish Sea',
   java: 'Java Sea',
   mediterranean: 'Mediterranean Sea',
   north: 'North Sea',
   norwegian: 'Norwegian Sea',
   persianGulf: 'Persian Gulf',
   philippine: 'Philippine Sea',
   red: 'Red Sea',
   azov: 'Sea of Azov',
   japan: 'Sea of Japan',
   okhotsk: 'Sea of Okhotsk',
   southChina: 'South China Sea',
   sulu: 'Sulu Sea',
   tyrrhenian: 'Tyrrhenian Sea',
   white: 'White Sea',
   yellow: 'Yellow Sea',
} as const
