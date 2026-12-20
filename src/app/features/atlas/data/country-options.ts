export type AnswerKind = 'flag' | 'country'

export interface CountryOption {
   readonly code: string
   readonly name: string
}

export interface CountryAnswerSubmission {
   readonly flag: CountryOption
   readonly country: CountryOption
}

export interface CountryAnswerResult extends CountryAnswerSubmission {
   readonly targetCountry: CountryOption
   readonly flagCorrect: boolean
   readonly countryCorrect: boolean
   readonly correctFlag: CountryOption
   readonly correctCountry: CountryOption
}

export const COUNTRY_OPTIONS: readonly CountryOption[] = [
   { code: 'DK', name: 'Denmark' },
   { code: 'EE', name: 'Estonia' },
   { code: 'FI', name: 'Finland' },
   { code: 'IS', name: 'Iceland' },
   { code: 'LV', name: 'Latvia' },
   { code: 'LT', name: 'Lithuania' },
   { code: 'NO', name: 'Norway' },
   { code: 'SE', name: 'Sweden' },
]
