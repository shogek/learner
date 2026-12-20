export type AnswerKind = 'flag' | 'country'

export interface CountryOption {
   readonly code: string
   readonly name: string
   readonly flag: string
}

export interface CountryAnswerSubmission {
   readonly flag: CountryOption
   readonly country: CountryOption
}

export interface CountryAnswerResult extends CountryAnswerSubmission {
   readonly flagCorrect: boolean
   readonly countryCorrect: boolean
   readonly correctFlag: CountryOption
   readonly correctCountry: CountryOption
}

export const COUNTRY_OPTIONS: readonly CountryOption[] = [
   { code: 'AL', name: 'Albania', flag: '🇦🇱' },
   { code: 'AD', name: 'Andorra', flag: '🇦🇩' },
   { code: 'AM', name: 'Armenia', flag: '🇦🇲' },
   { code: 'AT', name: 'Austria', flag: '🇦🇹' },
   { code: 'AZ', name: 'Azerbaijan', flag: '🇦🇿' },
   { code: 'BY', name: 'Belarus', flag: '🇧🇾' },
   { code: 'BE', name: 'Belgium', flag: '🇧🇪' },
   { code: 'BA', name: 'Bosnia and Herzegovina', flag: '🇧🇦' },
   { code: 'BG', name: 'Bulgaria', flag: '🇧🇬' },
   { code: 'HR', name: 'Croatia', flag: '🇭🇷' },
   { code: 'CZ', name: 'Czechia (Czech Republic)', flag: '🇨🇿' },
   { code: 'DK', name: 'Denmark', flag: '🇩🇰' },
   { code: 'EE', name: 'Estonia', flag: '🇪🇪' },
   { code: 'FI', name: 'Finland', flag: '🇫🇮' },
   { code: 'FR', name: 'France', flag: '🇫🇷' },
   { code: 'GE', name: 'Georgia', flag: '🇬🇪' },
   { code: 'DE', name: 'Germany', flag: '🇩🇪' },
   { code: 'GR', name: 'Greece', flag: '🇬🇷' },
   { code: 'HU', name: 'Hungary', flag: '🇭🇺' },
   { code: 'IS', name: 'Iceland', flag: '🇮🇸' },
   { code: 'IE', name: 'Ireland', flag: '🇮🇪' },
   { code: 'IT', name: 'Italy', flag: '🇮🇹' },
   { code: 'KZ', name: 'Kazakhstan', flag: '🇰🇿' },
   { code: 'LV', name: 'Latvia', flag: '🇱🇻' },
   { code: 'LI', name: 'Liechtenstein', flag: '🇱🇮' },
   { code: 'LT', name: 'Lithuania', flag: '🇱🇹' },
   { code: 'LU', name: 'Luxembourg', flag: '🇱🇺' },
   { code: 'MT', name: 'Malta', flag: '🇲🇹' },
   { code: 'MD', name: 'Moldova', flag: '🇲🇩' },
   { code: 'MC', name: 'Monaco', flag: '🇲🇨' },
   { code: 'ME', name: 'Montenegro', flag: '🇲🇪' },
   { code: 'NL', name: 'Netherlands', flag: '🇳🇱' },
   { code: 'MK', name: 'North Macedonia', flag: '🇲🇰' },
   { code: 'NO', name: 'Norway', flag: '🇳🇴' },
   { code: 'PL', name: 'Poland', flag: '🇵🇱' },
   { code: 'PT', name: 'Portugal', flag: '🇵🇹' },
   { code: 'RO', name: 'Romania', flag: '🇷🇴' },
   { code: 'RU', name: 'Russia', flag: '🇷🇺' },
   { code: 'SM', name: 'San Marino', flag: '🇸🇲' },
   { code: 'RS', name: 'Serbia', flag: '🇷🇸' },
   { code: 'SK', name: 'Slovakia', flag: '🇸🇰' },
   { code: 'SI', name: 'Slovenia', flag: '🇸🇮' },
   { code: 'ES', name: 'Spain', flag: '🇪🇸' },
   { code: 'SE', name: 'Sweden', flag: '🇸🇪' },
   { code: 'CH', name: 'Switzerland', flag: '🇨🇭' },
   { code: 'TR', name: 'Türkiye', flag: '🇹🇷' },
   { code: 'UA', name: 'Ukraine', flag: '🇺🇦' },
   { code: 'GB', name: 'United Kingdom', flag: '🇬🇧' },
   { code: 'VA', name: 'Vatican City (Holy See)', flag: '🇻🇦' },
]
