import { type CountryCode } from './country-options'

/** Names that the pickers do not show, but that a search finds too: other, older or shorter ones, in both languages. */
export const OTHER_COUNTRY_NAMES: Readonly<Partial<Record<CountryCode, readonly string[]>>> = {
   CZ: ['Czechia'],
   GE: ['Gruzija'],
   KG: ['Kirgizstanas'],
   MD: ['Moldavia', 'Moldavija'],
   MM: ['Burma', 'Birma'],
   NL: ['Holland', 'Olandija'],
   TL: ['East Timor'],
   TR: ['Turkey'],
   AE: ['UAE', 'JAE'],
   GB: ['UK', 'Great Britain', 'England', 'Didžioji Britanija', 'Anglija', 'JK'],
}
