/**
 * Lower case without accents, so a search matches however the player types it.
 * e.g. 'Türkiye' => 'turkiye'
 */
function searchable(text: string): string {
   return text
      .normalize('NFD')
      .replace(/\p{Diacritic}/gu, '')
      .toLowerCase()
}

/**
 * The options whose English or Lithuanian name contains the search text.
 * e.g. 'juodoji jura' => the Black Sea (Juodoji jūra)
 */
export function filterByName<T extends { readonly name: string; readonly lithuanianName: string }>(
   options: readonly T[],
   text: string,
): T[] {
   const wanted = searchable(text.trim())
   return options.filter((option) =>
      [option.name, option.lithuanianName].some((name) => searchable(name).includes(wanted)),
   )
}
