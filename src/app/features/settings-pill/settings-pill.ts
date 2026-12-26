import { Component, computed, DestroyRef, effect, inject, signal } from '@angular/core'
import { ModalDialog } from '../../shared/modal-dialog'
import { Settings } from '../../shared/settings'

const THEMES = [
   { value: 'light', label: 'Light' },
   { value: 'dark', label: 'Dark' },
   { value: 'system', label: 'System' },
] as const

type Theme = (typeof THEMES)[number]['value']

/** `index.html` reads this key too, to show the right theme before the app has loaded. */
const STORAGE_KEY = 'country-atlas.theme'

/** Opens the settings dialog, and keeps the page in the chosen theme. */
@Component({
   imports: [ModalDialog],
   selector: 'app-settings-pill',
   templateUrl: './settings-pill.html',
   styleUrls: ['../../shared/pill-dialog.css', './settings-pill.css'],
})
export class SettingsPill {
   protected readonly settings = inject(Settings)
   private readonly systemDark = matchMedia('(prefers-color-scheme: dark)')
   private readonly isSystemDark = signal(this.systemDark.matches)
   protected readonly themes = THEMES
   protected readonly theme = signal(loadTheme())
   private readonly isDark = computed(() =>
      this.theme() === 'system' ? this.isSystemDark() : this.theme() === 'dark',
   )

   constructor() {
      const followSystem = () => this.isSystemDark.set(this.systemDark.matches)
      this.systemDark.addEventListener('change', followSystem)
      inject(DestroyRef).onDestroy(() =>
         this.systemDark.removeEventListener('change', followSystem),
      )

      effect(() => {
         document.documentElement.dataset['theme'] = this.isDark() ? 'dark' : 'light'
         // Phone browsers tint their address bar with this.
         document
            .querySelector('meta[name="theme-color"]')
            ?.setAttribute('content', getComputedStyle(document.body).backgroundColor)
      })
   }

   protected chooseTheme(theme: Theme): void {
      this.theme.set(theme)
      try {
         localStorage.setItem(STORAGE_KEY, theme)
      } catch {
         // The theme still applies until the page is closed.
      }
   }
}

function loadTheme(): Theme {
   try {
      const saved = localStorage.getItem(STORAGE_KEY)
      return THEMES.find(({ value }) => value === saved)?.value ?? 'system'
   } catch {
      return 'system'
   }
}
