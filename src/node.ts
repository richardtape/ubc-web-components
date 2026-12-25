// What a server imports from the package. It is built as node.js, one file.
export { markdownToHtml, notesToHtml } from './markdown.ts'
export { quoteIsIn } from './quote.ts'

/** The folder to serve. It holds theme.css, ubc.js and prose.js. */
export const assetsDir: string = import.meta.dirname

export { joinCode } from './join.ts'
