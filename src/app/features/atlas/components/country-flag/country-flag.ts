import { Component, computed, input } from '@angular/core'

@Component({
   selector: 'app-country-flag',
   template: ` <span class="flag-emoji" aria-hidden="true">{{ emoji() }}</span> `,
   styleUrl: './country-flag.css',
})
export class CountryFlagComponent {
   readonly countryCode = input.required<string>()
   protected readonly emoji = computed(() => countryCodeToFlagEmoji(this.countryCode()))
}

function countryCodeToFlagEmoji(countryCode: string): string {
   return Array.from(countryCode.toUpperCase(), (letter) => {
      const codePoint = letter.codePointAt(0)
      if (codePoint === undefined || codePoint < 65 || codePoint > 90) return letter
      return String.fromCodePoint(0x1f1e6 + codePoint - 65)
   }).join('')
}
