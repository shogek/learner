import { effect, Service, signal, type WritableSignal } from '@angular/core'
import { readStorage, writeStorage } from './storage'

export const THEMES = ['light', 'dark', 'system'] as const
export type Theme = (typeof THEMES)[number]

/** `index.html` reads this key too, to show the right theme before the app has loaded. */
const THEME_KEY = 'country-atlas.theme'

/** The player's choices, saved apart from the progress, so a restart keeps them. Keeps the page in the chosen theme. */
@Service()
export class Settings {
   /** Whether the country pickers offer every country instead of only the nearby ones. */
   readonly hardMode = savedSwitch('country-atlas.hard-mode')
   /** Whether guessed countries and seas stay in the pickers, as wrong answers. */
   readonly keepGuessed = savedSwitch('country-atlas.keep-guessed')
   readonly theme = signal(loadTheme())

   constructor() {
      const systemDark = matchMedia('(prefers-color-scheme: dark)')
      const isSystemDark = signal(systemDark.matches)
      systemDark.addEventListener('change', () => isSystemDark.set(systemDark.matches))

      effect(() => {
         const theme = this.theme()
         const isDark = theme === 'system' ? isSystemDark() : theme === 'dark'
         writeStorage(THEME_KEY, theme)
         document.documentElement.dataset['theme'] = isDark ? 'dark' : 'light'
         // Phone browsers tint their address bar with this.
         document
            .querySelector('meta[name="theme-color"]')
            ?.setAttribute('content', getComputedStyle(document.body).backgroundColor)
      })
   }
}

/** A setting that is off until the player turns it on, and is saved whenever it changes. */
function savedSwitch(key: string): WritableSignal<boolean> {
   const on = signal(readStorage(key) === 'true')
   effect(() => writeStorage(key, String(on())))
   return on
}

function loadTheme(): Theme {
   const saved = readStorage(THEME_KEY)
   return THEMES.find((theme) => theme === saved) ?? 'system'
}
