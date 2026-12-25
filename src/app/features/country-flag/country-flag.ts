import { Component, computed, input } from '@angular/core'

@Component({
   selector: 'app-country-flag',
   templateUrl: './country-flag.html',
   styleUrl: './country-flag.css',
})
export class CountryFlag {
   readonly countryCode = input.required<string>()
   protected readonly emoji = computed(() => countryCodeToFlagEmoji(this.countryCode()))
}

const REGIONAL_INDICATOR_A = 0x1f1e6

/**
 * Maps each A–Z letter to its Unicode regional indicator; a pair of them renders as a flag.
 * e.g. 'LT' => '🇱🇹', 'gb' => '🇬🇧'
 */
export function countryCodeToFlagEmoji(countryCode: string): string {
   return countryCode
      .toUpperCase()
      .replace(/[A-Z]/g, (letter) =>
         String.fromCodePoint(REGIONAL_INDICATOR_A + letter.charCodeAt(0) - 'A'.charCodeAt(0)),
      )
}
