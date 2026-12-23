// The script of a page with long text. It is built as prose.js. It has its own copy of the base, so it needs no other file.
// chat.js imports the parts of the base from here, so do not take a name away.
export { UbcElement, arrange, childrenFor, define, setText } from './base.ts'
export { languageOf, plain, setLanguage, setWords } from './language.ts'
export { makeVoice } from './announce.ts'
export { quietButton } from './quiet.ts'
