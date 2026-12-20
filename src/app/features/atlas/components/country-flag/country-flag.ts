import { Component, input } from '@angular/core'

@Component({
   selector: 'app-country-flag',
   template: `
      <svg
         [attr.viewBox]="countryCode() === 'LV' ? '0 0 30 15' : '0 0 30 20'"
         preserveAspectRatio="none"
         aria-hidden="true"
         focusable="false"
      >
         @switch (countryCode()) {
            @case ('EE') {
               <rect width="30" height="6.67" fill="#4891d4" />
               <rect y="6.67" width="30" height="6.66" fill="#171717" />
               <rect y="13.33" width="30" height="6.67" fill="#fff" />
            }
            @case ('LV') {
               <rect width="30" height="6" fill="#9e3039" />
               <rect y="6" width="30" height="3" fill="#fff" />
               <rect y="9" width="30" height="6" fill="#9e3039" />
            }
            @case ('LT') {
               <rect width="30" height="6.67" fill="#fdb913" />
               <rect y="6.67" width="30" height="6.66" fill="#006a44" />
               <rect y="13.33" width="30" height="6.67" fill="#c1272d" />
            }
         }
      </svg>
   `,
   styleUrl: './country-flag.css',
   host: {
      '[class.latvia]': "countryCode() === 'LV'",
   },
})
export class CountryFlagComponent {
   readonly countryCode = input.required<string>()
}
