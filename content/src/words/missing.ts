// What has no form in words. Then the reader gets the source and not a list with a hole.

/** Something with no form in words. `wordsOf` catches it. */
export class Missing extends Error {}
/** Throws `Missing`. It says what has no form in words. */
export const missing = (what: string): never => {
  throw new Missing(what)
}
