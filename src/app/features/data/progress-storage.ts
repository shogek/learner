import {
   type CompletedCountries,
   type CountryAnswers,
   type CountryCode,
   getCountry,
   isCountryCode,
   LearningFact,
} from './country-options'
import { type CompletedSeas, isSeaCode, type SeaCode } from './sea-options'

export interface Progress {
   readonly countries: CompletedCountries
   readonly seas: CompletedSeas
}

/** The saved format of one completed country. Renaming a field would discard every player's saved progress. */
interface StoredCountryCompletion {
   readonly flagCode: CountryCode
   readonly countryCode: CountryCode
}

interface StoredProgress {
   readonly version: 1
   readonly completedCountries: Partial<Record<CountryCode, StoredCountryCompletion>>
   /** Missing in progress saved before the game had seas. */
   readonly completedSeas?: CompletedSeas
}

const STORAGE_KEY = 'country-atlas.progress.v1'
const NO_PROGRESS: Progress = { countries: {}, seas: {} }

export function loadProgress(): Progress {
   try {
      // Even reading `localStorage` throws while the browser blocks site data.
      const serialized = localStorage.getItem(STORAGE_KEY)
      if (!serialized) {
         return NO_PROGRESS
      }

      const parsed: unknown = JSON.parse(serialized)
      if (!isRecord(parsed) || parsed['version'] !== 1 || !isRecord(parsed['completedCountries'])) {
         return NO_PROGRESS
      }

      return {
         countries: readCountries(parsed['completedCountries']),
         seas: readSeas(parsed['completedSeas']),
      }
   } catch {
      return NO_PROGRESS
   }
}

export function saveProgress({ countries, seas }: Progress): void {
   const completedCountries: Partial<Record<CountryCode, StoredCountryCompletion>> = {}
   for (const [countryCode, answers] of Object.entries(countries)) {
      if (isCountryCode(countryCode) && answers) {
         completedCountries[countryCode] = {
            flagCode: answers[LearningFact.Flag].code,
            countryCode: answers[LearningFact.Name].code,
         }
      }
   }

   try {
      const storedProgress: StoredProgress = {
         version: 1,
         completedCountries,
         completedSeas: seas,
      }
      localStorage.setItem(STORAGE_KEY, JSON.stringify(storedProgress))
   } catch {
      // The completed state remains available in memory when browser storage is unavailable.
   }
}

export function clearProgress(): void {
   try {
      localStorage.removeItem(STORAGE_KEY)
   } catch {
      // The visible state can still restart when browser storage is unavailable.
   }
}

function readCountries(value: Record<string, unknown>): CompletedCountries {
   const countries: Partial<Record<CountryCode, CountryAnswers>> = {}
   for (const [countryCode, storedAnswers] of Object.entries(value)) {
      const answers = readAnswers(storedAnswers)
      if (isCountryCode(countryCode) && answers) {
         countries[countryCode] = answers
      }
   }
   return countries
}

function readAnswers(value: unknown): CountryAnswers | null {
   if (!isRecord(value)) {
      return null
   }

   const flagCode = value['flagCode']
   const countryCode = value['countryCode']
   return isCountryCode(flagCode) && isCountryCode(countryCode)
      ? { [LearningFact.Flag]: getCountry(flagCode), [LearningFact.Name]: getCountry(countryCode) }
      : null
}

function readSeas(value: unknown): CompletedSeas {
   const seas: Partial<Record<SeaCode, SeaCode>> = {}
   for (const [seaCode, answer] of Object.entries(isRecord(value) ? value : {})) {
      if (isSeaCode(seaCode) && isSeaCode(answer)) {
         seas[seaCode] = answer
      }
   }
   return seas
}

function isRecord(value: unknown): value is Record<string, unknown> {
   return typeof value === 'object' && value !== null && !Array.isArray(value)
}
