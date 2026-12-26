import { bootstrapApplication } from '@angular/platform-browser'
import { polyfillCountryFlagEmojis } from 'country-flag-emoji-polyfill'
import { appConfig } from './app/app.config'
import { App } from './app/app'

// Windows has no flag emoji, so Chrome and Edge show two letters there. This adds a font of flags where they are missing.
polyfillCountryFlagEmojis('Twemoji Country Flags', 'fonts/TwemojiCountryFlags.woff2')

bootstrapApplication(App, appConfig).catch((err) => console.error(err))
