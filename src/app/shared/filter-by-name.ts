/** A country or a sea. */
export interface NamedOption {
   readonly code: string
   readonly name: string
   readonly lithuanianName: string
   /** More names to find it by. */
   readonly otherNames?: readonly string[]
}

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
 * The options with a name that contains the search text.
 * e.g. 'juodoji jura' => the Black Sea (Juodoji jūra)
 */
export function filterByName<T extends NamedOption>(options: readonly T[], text: string): T[] {
   const wanted = searchable(text.trim())
   return options.filter(({ name, lithuanianName, otherNames = [] }) =>
      [name, lithuanianName, ...otherNames].some((name) => searchable(name).includes(wanted)),
   )
}
