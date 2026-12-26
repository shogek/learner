import { Service, signal } from '@angular/core'

const HARD_MODE_KEY = 'country-atlas.hard-mode'

/** The player's choices about how to play. Saved apart from the progress, so a restart keeps them. */
@Service()
export class Settings {
   private readonly isHardMode = signal(loadHardMode())
   /** Whether the country pickers offer every country instead of only the nearby ones. */
   readonly hardMode = this.isHardMode.asReadonly()

   setHardMode(on: boolean): void {
      this.isHardMode.set(on)
      try {
         localStorage.setItem(HARD_MODE_KEY, String(on))
      } catch {
         // The choice still applies until the page is closed.
      }
   }
}

function loadHardMode(): boolean {
   try {
      return localStorage.getItem(HARD_MODE_KEY) === 'true'
   } catch {
      return false
   }
}
