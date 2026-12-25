// For the server: whether a quotation stands in a source. A source with `checked` needs this first.
/** The same words with one kind of space, one kind of each quotation mark, and small letters. An accent in one character or in two is the same. */
const same = (text: string) =>
  text.normalize('NFC').replace(/[‘’‚‛`´′]/g, "'").replace(/[“”„‟«»″]/g, '"').replace(/\s+/g, ' ').trim().toLowerCase()

/** Writings with no space between two words: nobody can see here where a word ends. */
const noSpaces = /[\p{Script_Extensions=Han}\p{Script_Extensions=Hiragana}\p{Script_Extensions=Katakana}\p{Script_Extensions=Thai}\p{Script_Extensions=Lao}\p{Script_Extensions=Khmer}\p{Script_Extensions=Myanmar}\p{Script_Extensions=Tibetan}]/u
const isPartOfWord = (letter: string | undefined) => !!letter && /[\p{L}\p{M}\p{N}]/u.test(letter) && !noSpaces.test(letter)

/**
 * Whether these words are in the source, one after the other. It ignores only the size of spaces, the ends of lines, the style of quotation
 * marks, and capitals. The quotation starts and ends with a whole word: "she can" is not in "she cannot". A quotation with no letter and no
 * digit is in no source.
 *
 * Use it on your server, with the text of the source itself. Then give the place `checked: true`.
 */
export function quoteIsIn(quote: string, sourceText: string): boolean {
  if (typeof quote !== 'string' || typeof sourceText !== 'string' || !/[\p{L}\p{N}]/u.test(quote)) return false
  const [words, all] = [same(quote), same(sourceText)]
  const cuts = (before: string, after: string) => isPartOfWord([...before.slice(-2)].at(-1)) && isPartOfWord([...after.slice(0, 2)][0])
  for (let at = all.indexOf(words); at >= 0; at = all.indexOf(words, at + 1)) {
    const end = at + words.length
    if (!cuts(all.slice(Math.max(0, at - 2), at), words) && !cuts(words, all.slice(end, end + 2))) return true
  }
  return false
}
