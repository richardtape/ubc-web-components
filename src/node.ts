// What a server imports from the package. It is built as node.js, one file.

/** The folder to serve. It holds theme.css and ubc.js. */
export const assetsDir: string = import.meta.dirname

export { joinCode } from './join.ts'
