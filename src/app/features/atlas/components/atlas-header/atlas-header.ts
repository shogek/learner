import { Component } from '@angular/core'

@Component({
   selector: 'app-atlas-header',
   template: `
      <header class="masthead" aria-label="Country Atlas">
         <div class="brand">
            <span class="brand-mark" aria-hidden="true">
               <svg viewBox="0 0 40 40" focusable="false">
                  <circle cx="20" cy="20" r="17" />
                  <path d="m22.7 12.2-2.1 8.5-8.5 2.1 2.1-8.5 8.5-2.1Z" />
                  <path d="m20.6 20.7 5.2 7.1" />
               </svg>
            </span>
            <span class="brand-copy">
               <span class="brand-kicker">FIELD NOTES</span>
               <span class="brand-name">Country Atlas</span>
            </span>
         </div>

         <div class="edition-tag">
            <span class="edition-dot" aria-hidden="true"></span>
            <span>LEARNING MODE</span>
         </div>
      </header>
   `,
   styleUrl: './atlas-header.css',
})
export class AtlasHeaderComponent {}
