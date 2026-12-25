// What a server imports from the package. It is built as node.js, one file.
export { markdownToHtml, notesToHtml } from './markdown.ts'
export { quoteIsIn } from './quote.ts'
export { startReply } from './reply.ts'
export { turnsToHtml } from './turns.ts'

/** The folder to serve. It holds theme.css, ubc.js and the scripts of the extras. */
export const assetsDir: string = import.meta.dirname

export { joinCode } from './join.ts'

export { readNumber, type Reading } from './number.ts'
