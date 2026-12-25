import { LITHUANIAN_SEA_NAMES } from './lithuanian-names'
import { SEA_NAMES } from './sea-names'

export type SeaCode = keyof typeof SEA_NAMES

export interface SeaOption {
   readonly code: SeaCode
   readonly name: string
   readonly lithuanianName: string
}

/** The sea the player named for each guessed sea; the guess was correct when the two are the same. */
export type CompletedSeas = Readonly<Partial<Record<SeaCode, SeaCode>>>

export const SEA_OPTIONS: readonly SeaOption[] = Object.entries(SEA_NAMES).map(([code, name]) => ({
   code: code as SeaCode,
   name,
   lithuanianName: LITHUANIAN_SEA_NAMES[code as SeaCode],
}))

export function isSeaCode(value: unknown): value is SeaCode {
   return typeof value === 'string' && Object.hasOwn(SEA_NAMES, value)
}
