import { COUNTRY_NAMES } from './country-names'
import { LITHUANIAN_COUNTRY_NAMES } from './lithuanian-names'
import { OTHER_COUNTRY_NAMES } from './other-country-names'

/** shortcut: a literal union, not an enum, so the generated country-boundaries.ts can keep plain 'AL' strings. */
export type CountryCode = keyof typeof COUNTRY_NAMES

export enum LearningFact {
   Flag = 'flag',
   Name = 'name',
}

export interface CountryOption {
   readonly code: CountryCode
   readonly name: string
   readonly lithuanianName: string
   readonly otherNames?: readonly string[]
}

export type CountryAnswers = Readonly<Record<LearningFact, CountryOption>>

/** The answers picked so far for the selected country; complete once every fact has one. */
export type CountryChoices = Readonly<Partial<Record<LearningFact, CountryOption>>>

/** The answers given for each completed country. */
export type CompletedCountries = Readonly<Partial<Record<CountryCode, CountryAnswers>>>

export interface CountryAnswerResult {
   readonly targetCountry: CountryOption
   readonly answers: CountryAnswers
   readonly correct: Readonly<Record<LearningFact, boolean>>
}

export const COUNTRY_OPTIONS: readonly CountryOption[] = Object.entries(COUNTRY_NAMES).map(
   ([code, name]) => ({
      code: code as CountryCode,
      name,
      lithuanianName: LITHUANIAN_COUNTRY_NAMES[code as CountryCode],
      otherNames: OTHER_COUNTRY_NAMES[code as CountryCode],
   }),
)

const COUNTRY_BY_CODE = new Map(COUNTRY_OPTIONS.map((country) => [country.code, country]))

export function isCountryCode(value: unknown): value is CountryCode {
   return typeof value === 'string' && Object.hasOwn(COUNTRY_NAMES, value)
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
