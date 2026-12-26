import { readStorage, writeStorage } from '../../shared/storage'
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
      const parsed: unknown = JSON.parse(readStorage(STORAGE_KEY) ?? 'null')
      if (!isRecord(parsed) || parsed['version'] !== 1 || !isRecord(parsed['completedCountries'])) {
         return NO_PROGRESS
      }

      return {
         countries: readCountries(parsed['completedCountries']),
         seas: readSeas(parsed['completedSeas']),
      }
   } catch {
      // The saved text is damaged.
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

   const storedProgress: StoredProgress = { version: 1, completedCountries, completedSeas: seas }
   writeStorage(STORAGE_KEY, JSON.stringify(storedProgress))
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
