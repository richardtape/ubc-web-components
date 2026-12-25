// The additions of Temml look for a global with this name while they load. `temml.ts` puts back what was there.
import defineMacro from 'temml/src/defineMacro.js'

const all = globalThis as { temml?: unknown }
export const before = all.temml
all.temml = { __defineMacro: defineMacro }
