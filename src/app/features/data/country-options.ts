/** Learnable country names, keyed by ISO 3166-1 alpha-2 code. Insertion order is alphabetical by name. */
const COUNTRY_NAMES = {
   AL: 'Albania',
   AD: 'Andorra',
   AM: 'Armenia',
   AT: 'Austria',
   AZ: 'Azerbaijan',
   BY: 'Belarus',
   BE: 'Belgium',
   BA: 'Bosnia and Herzegovina',
   BG: 'Bulgaria',
   HR: 'Croatia',
   CZ: 'Czechia (Czech Republic)',
   DK: 'Denmark',
   EE: 'Estonia',
   FI: 'Finland',
   FR: 'France',
   GE: 'Georgia',
   DE: 'Germany',
   GR: 'Greece',
   HU: 'Hungary',
   IS: 'Iceland',
   IE: 'Ireland',
   IT: 'Italy',
   KZ: 'Kazakhstan',
   LV: 'Latvia',
   LI: 'Liechtenstein',
   LT: 'Lithuania',
   LU: 'Luxembourg',
   MT: 'Malta',
   MD: 'Moldova',
   MC: 'Monaco',
   ME: 'Montenegro',
   NL: 'Netherlands',
   MK: 'North Macedonia',
   NO: 'Norway',
   PL: 'Poland',
   PT: 'Portugal',
   RO: 'Romania',
   RU: 'Russia',
   SM: 'San Marino',
   RS: 'Serbia',
   SK: 'Slovakia',
   SI: 'Slovenia',
   ES: 'Spain',
   SE: 'Sweden',
   CH: 'Switzerland',
   TR: 'Türkiye',
   UA: 'Ukraine',
   GB: 'United Kingdom',
   VA: 'Vatican City',
} as const

// shortcut: a literal union, not an enum, so the generated country-boundaries.ts can keep plain 'AL' strings.
export type CountryCode = keyof typeof COUNTRY_NAMES

export enum LearningFact {
   Flag = 'flag',
   Name = 'name',
}

export const LEARNING_FACTS: readonly LearningFact[] = Object.values(LearningFact)

export interface CountryOption {
   readonly code: CountryCode
   readonly name: string
}

export type CountryAnswers = Readonly<Record<LearningFact, CountryOption>>

/** The answers picked so far for the selected country; complete once every fact has one. */
export type CountryChoices = Readonly<Partial<Record<LearningFact, CountryOption>>>

export interface CountryAnswerResult {
   readonly targetCountry: CountryOption
   readonly answers: CountryAnswers
   readonly correct: Readonly<Record<LearningFact, boolean>>
}

export const COUNTRY_OPTIONS: readonly CountryOption[] = Object.entries(COUNTRY_NAMES).map(
   ([code, name]) => ({ code: code as CountryCode, name }),
)

const COUNTRY_BY_CODE = new Map(COUNTRY_OPTIONS.map((country) => [country.code, country]))

export function isCountryCode(value: string): value is CountryCode {
   return Object.hasOwn(COUNTRY_NAMES, value)
}

export function getCountry(code: CountryCode): CountryOption {
   const country = COUNTRY_BY_CODE.get(code)
   if (!country) {
      throw new Error(`Unknown country code: ${code}`)
   }
   return country
}

/** Scores the answers for one country, each learning fact on its own. */
export function evaluateAnswers(
   targetCountry: CountryOption,
   answers: CountryAnswers,
): CountryAnswerResult {
   return {
      targetCountry,
      answers,
      correct: {
         [LearningFact.Flag]: answers[LearningFact.Flag].code === targetCountry.code,
         [LearningFact.Name]: answers[LearningFact.Name].code === targetCountry.code,
      },
   }
}
