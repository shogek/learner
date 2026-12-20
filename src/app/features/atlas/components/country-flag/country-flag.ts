import { NgOptimizedImage } from '@angular/common'
import { Component, input } from '@angular/core'

@Component({
   imports: [NgOptimizedImage],
   selector: 'app-country-flag',
   template: `
      <img
         class="flag-art"
         [ngSrc]="'/flags/' + countryCode().toLowerCase() + '.svg'"
         width="200"
         height="150"
         alt=""
         aria-hidden="true"
      />
   `,
   styleUrl: './country-flag.css',
})
export class CountryFlagComponent {
   readonly countryCode = input.required<string>()
}
