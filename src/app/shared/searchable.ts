/**
 * Lower case without accents, so a search matches however the player types it.
 * e.g. 'Türkiye' => 'turkiye'
 */
export function searchable(text: string): string {
   return text
      .normalize('NFD')
      .replace(/\p{Diacritic}/gu, '')
      .toLowerCase()
}
