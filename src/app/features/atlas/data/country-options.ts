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
   { code: 'AL', name: 'Albania' },
   { code: 'AD', name: 'Andorra' },
   { code: 'AM', name: 'Armenia' },
   { code: 'AT', name: 'Austria' },
   { code: 'AZ', name: 'Azerbaijan' },
   { code: 'BY', name: 'Belarus' },
   { code: 'BE', name: 'Belgium' },
   { code: 'BA', name: 'Bosnia and Herzegovina' },
   { code: 'BG', name: 'Bulgaria' },
   { code: 'HR', name: 'Croatia' },
   { code: 'CZ', name: 'Czechia (Czech Republic)' },
   { code: 'DK', name: 'Denmark' },
   { code: 'EE', name: 'Estonia' },
   { code: 'FI', name: 'Finland' },
   { code: 'FR', name: 'France' },
   { code: 'GE', name: 'Georgia' },
   { code: 'DE', name: 'Germany' },
   { code: 'GR', name: 'Greece' },
   { code: 'HU', name: 'Hungary' },
   { code: 'IS', name: 'Iceland' },
   { code: 'IE', name: 'Ireland' },
   { code: 'IT', name: 'Italy' },
   { code: 'KZ', name: 'Kazakhstan' },
   { code: 'LV', name: 'Latvia' },
   { code: 'LI', name: 'Liechtenstein' },
   { code: 'LT', name: 'Lithuania' },
   { code: 'LU', name: 'Luxembourg' },
   { code: 'MT', name: 'Malta' },
   { code: 'MD', name: 'Moldova' },
   { code: 'MC', name: 'Monaco' },
   { code: 'ME', name: 'Montenegro' },
   { code: 'NL', name: 'Netherlands' },
   { code: 'MK', name: 'North Macedonia' },
   { code: 'NO', name: 'Norway' },
   { code: 'PL', name: 'Poland' },
   { code: 'PT', name: 'Portugal' },
   { code: 'RO', name: 'Romania' },
   { code: 'RU', name: 'Russia' },
   { code: 'SM', name: 'San Marino' },
   { code: 'RS', name: 'Serbia' },
   { code: 'SK', name: 'Slovakia' },
   { code: 'SI', name: 'Slovenia' },
   { code: 'ES', name: 'Spain' },
   { code: 'SE', name: 'Sweden' },
   { code: 'CH', name: 'Switzerland' },
   { code: 'TR', name: 'Türkiye' },
   { code: 'UA', name: 'Ukraine' },
   { code: 'GB', name: 'United Kingdom' },
   { code: 'VA', name: 'Vatican City (Holy See)' },
]
