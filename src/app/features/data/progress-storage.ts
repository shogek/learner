import {
   type CountryAnswers,
   type CountryCode,
   getCountry,
   isCountryCode,
   LearningFact,
} from './country-options'

export type CompletedCountries = Partial<Record<CountryCode, CountryAnswers>>

/** The saved format of one completed country. Renaming a field would discard every player's saved progress. */
interface StoredCountryCompletion {
   readonly flagCode: CountryCode
   readonly countryCode: CountryCode
}

interface StoredProgress {
   readonly version: 1
   readonly completedCountries: Partial<Record<CountryCode, StoredCountryCompletion>>
}

const STORAGE_KEY = 'country-atlas.progress.v1'

export function loadCompletedCountries(): CompletedCountries {
   if (typeof localStorage === 'undefined') {
      return {}
   }

   try {
      const serialized = localStorage.getItem(STORAGE_KEY)
      if (!serialized) {
         return {}
      }

      const parsed: unknown = JSON.parse(serialized)
      if (!isRecord(parsed) || parsed['version'] !== 1 || !isRecord(parsed['completedCountries'])) {
         return {}
      }

      const completed: CompletedCountries = {}
      for (const [countryCode, value] of Object.entries(parsed['completedCountries'])) {
         const answers = readAnswers(value)
         if (isCountryCode(countryCode) && answers) {
            completed[countryCode] = answers
         }
      }
      return completed
   } catch {
      return {}
   }
}

export function saveCompletedCountries(completed: CompletedCountries): void {
   const completedCountries: Partial<Record<CountryCode, StoredCountryCompletion>> = {}
   for (const [countryCode, answers] of Object.entries(completed)) {
      if (isCountryCode(countryCode) && answers) {
         completedCountries[countryCode] = {
            flagCode: answers[LearningFact.Flag].code,
            countryCode: answers[LearningFact.Name].code,
         }
      }
   }

   try {
      const storedProgress: StoredProgress = { version: 1, completedCountries }
      localStorage.setItem(STORAGE_KEY, JSON.stringify(storedProgress))
   } catch {
      // The completed state remains available in memory when browser storage is unavailable.
   }
}

export function clearProgress(): void {
   if (typeof localStorage === 'undefined') {
      return
   }

   try {
      localStorage.removeItem(STORAGE_KEY)
   } catch {
      // The visible state can still restart when browser storage is unavailable.
   }
}

function readAnswers(value: unknown): CountryAnswers | null {
   if (!isRecord(value)) {
      return null
   }

   const flagCode = value['flagCode']
   const countryCode = value['countryCode']
   return typeof flagCode === 'string' &&
      typeof countryCode === 'string' &&
      isCountryCode(flagCode) &&
      isCountryCode(countryCode)
      ? { [LearningFact.Flag]: getCountry(flagCode), [LearningFact.Name]: getCountry(countryCode) }
      : null
}

function isRecord(value: unknown): value is Record<string, unknown> {
   return typeof value === 'object' && value !== null && !Array.isArray(value)
}
