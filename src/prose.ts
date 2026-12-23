// The script of a page with long text. It is built as prose.js. It has its own copy of the base, so it needs no other file.
import { define } from './base.ts'
import { UbcProse } from './elements/prose.ts'

define(UbcProse)

// chat.js imports these from here, so do not take a name away.
export { UbcElement, arrange, childrenFor, define, setText } from './base.ts'
export { languageOf, plain, setLanguage, setWords } from './language.ts'
export { makeVoice } from './announce.ts'
export { quietButton } from './quiet.ts'
