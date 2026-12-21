import { Component, computed, input } from '@angular/core'

@Component({
   selector: 'app-country-flag',
   template: ` <span class="flag-emoji" aria-hidden="true">{{ emoji() }}</span> `,
   styleUrl: './country-flag.css',
})
export class CountryFlag {
   readonly countryCode = input.required<string>()
   protected readonly emoji = computed(() => countryCodeToFlagEmoji(this.countryCode()))
}

/**
 * Maps each A–Z letter to its Unicode regional indicator; a pair of them renders as a flag.
 * e.g. 'LT' => '🇱🇹', 'gb' => '🇬🇧'
 */
export function countryCodeToFlagEmoji(countryCode: string): string {
   return Array.from(countryCode.toUpperCase(), (letter) => {
      const codePoint = letter.codePointAt(0)
      if (codePoint === undefined || codePoint < 65 || codePoint > 90) {
         return letter
      }
      return String.fromCodePoint(0x1f1e6 + codePoint - 65)
   }).join('')
}
