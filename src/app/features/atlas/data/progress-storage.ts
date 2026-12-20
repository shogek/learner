import { COUNTRY_OPTIONS } from './country-options'

export interface StoredCountryCompletion {
   readonly flagCode: string
   readonly countryCode: string
}

interface StoredProgress {
   readonly version: 1
   readonly completedCountries: Record<string, StoredCountryCompletion>
}

const STORAGE_KEY = 'country-atlas.progress.v1'

export function loadCountryCompletion(countryCode: string): StoredCountryCompletion | null {
   return readProgress()[countryCode] ?? null
}

export function loadAllCountryCompletions(): Record<string, StoredCountryCompletion> {
   return readProgress()
}

export function saveCountryCompletion(
   countryCode: string,
   completion: StoredCountryCompletion,
): void {
   if (!isKnownCountry(countryCode)) {
      return
   }

   try {
      const completedCountries = readProgress()
      completedCountries[countryCode] = completion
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

function readProgress(): Record<string, StoredCountryCompletion> {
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

      const completedCountries: Record<string, StoredCountryCompletion> = {}
      for (const [countryCode, value] of Object.entries(parsed['completedCountries'])) {
         const completion = readCompletion(value)
         if (isKnownCountry(countryCode) && completion) {
            completedCountries[countryCode] = completion
         }
      }
      return completedCountries
   } catch {
      return {}
   }
}

function readCompletion(value: unknown): StoredCountryCompletion | null {
   if (!isRecord(value)) {
      return null
   }

   const flagCode = value['flagCode']
   const countryCode = value['countryCode']
   return typeof flagCode === 'string' &&
      typeof countryCode === 'string' &&
      isKnownCountry(flagCode) &&
      isKnownCountry(countryCode)
      ? { flagCode, countryCode }
      : null
}

function isKnownCountry(code: string): boolean {
   return COUNTRY_OPTIONS.some((country) => country.code === code)
}

function isRecord(value: unknown): value is Record<string, unknown> {
   return typeof value === 'object' && value !== null && !Array.isArray(value)
}
