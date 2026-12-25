// For the server: whether a quotation stands in a source. A source with `checked` needs this first.
// Our sentence "This quotation is in the source." comes from here. So when it is not sure, the answer is no.

/** Signs with no width, and places where a word can be cut at the end of a line. Nobody sees them. */
const unseen = /[\u00ad\u200b-\u200f\u2060-\u2064\ufeff]/g
/** The same words with one kind of space, of dash and of each quotation mark. A minus is a dash only before a number. An accent in one character
 * or in two is the same, and so are "fi" in one character and in two. A raised number stays another sign: "10²" is not "102". */
const same = (text: string) =>
  // A pile of accents takes `normalize` minutes. No letter has 30.
  text.replace(unseen, '').replace(/(\p{M}{30})\p{M}+/gu, '$1').normalize('NFC').replace(/[\ufb00-\ufb06]+/g, (letters) => letters.normalize('NFKC'))
    .replace(/[‐-―]|−(?=\p{N})/gu, '-').replace(/[‘’‚‛`´′]/g, "'").replace(/[“”„‟«»″]/g, '"').replace(/\s+/g, ' ').trim()

/** The quotation as it is, and with the other size of its first letter: many people begin a quotation with a capital. "MW" and "US" stay as they are. */
function waysToWrite(quote: string): string[] {
  const [, start = '', first, rest = ''] = /^(["'([]*)(\p{L})(?!\p{Lu})(.*)$/su.exec(quote) ?? []
  if (!first) return [quote]
  const other = first === first.toLowerCase() ? first.toUpperCase() : first.toLowerCase()
  return other === first ? [quote] : [quote, start + other + rest]
}

/** Letters and digits. */
const inWord = String.raw`[\p{L}\p{M}\p{N}]`
/** Signs that join two words or two numbers when no space is there: "can't", "non-renewable", "0.5", "km/h", "US$5". */
const join = String.raw`['\-‐-―−_@.,:/&+*=~^٫٬．，：·×\p{Sc}]*`
const wordBefore = new RegExp(`(${inWord})${join}$`, 'u')
const wordAfter = new RegExp(`^${join}(${inWord})`, 'u')

/** Writings with no space between two words: nobody can see here where a word ends. */
const noSpaces = /[\p{Script_Extensions=Han}\p{Script_Extensions=Hiragana}\p{Script_Extensions=Katakana}\p{Script_Extensions=Thai}\p{Script_Extensions=Lao}\p{Script_Extensions=Khmer}\p{Script_Extensions=Myanmar}\p{Script_Extensions=Tibetan}]/u
/** A number still goes on there, and so does a word in Katakana. */
const goesOn = [/^[\p{N}〇零一二三四五六七八九十百千万萬亿億兆两兩点點]$/u, /^[\p{Script=Katakana}ー]$/u]

/** Before a number: what changes it. A sign with a space after it is a dash, or a new sentence, so only some of them count there. */
const changesNext = /[-‐-―−+.,:/^负負]$|分之$|[−±<>≤≥~≈∼√×\p{Sc}] ?$|(?:^|[^\p{L}])(?:minus|negative) $/iu
/** After a number: what is a part of it. */
const changesLast = /^ ?[%‰‱°℃℉±×^\p{Sc}\p{No}]|^\+|^ (?:hundred|thousand|million|billion|trillion|percent|per cent)(?!\p{L})/iu

/** Whether something that belongs together is on both sides of this place. */
function isCut(text: string, at: number): boolean {
  const before = text.slice(Math.max(0, at - 24), at)
  const after = text.slice(at, at + 24)
  if (/^\p{M}/u.test(after) || /\p{L}[)\]]$/u.test(before) && /^\p{L}/u.test(after)) return true // the second is "(non)renewable"
  const one = wordBefore.exec(before)?.[1]
  const other = wordAfter.exec(after)?.[1]
  if (one && other && (!noSpaces.test(one + other) || goesOn.some((each) => each.test(one) && each.test(other)))) return true
  if (/^\p{N}/u.test(after) && changesNext.test(before) || /\p{N}$/u.test(before) && changesLast.test(after)) return true
  return /\p{N} $/u.test(before) && /^\p{N}{3}(?!\p{N})/u.test(after) || /\p{N}$/u.test(before) && /^ \p{N}{3}(?!\p{N})/u.test(after) // "12 000"
}

/** The most characters of a quotation. */
const longest = 2000
/** After so many places where the words stand and are cut, the answer is no. */
const mostCuts = 1000

/**
 * Whether these words are in the source, one after the other. It ignores only the size of spaces, the ends of lines, the style of quotation
 * marks and dashes, and signs that nobody sees. Capitals count: "5 mW" is not "5 MW". Only the first letter of the quotation can have another size,
 * and one "…" at its start or its end is left out.
 *
 * The quotation must start and end where a word or a number starts and ends: "The model can" is not in "The model can't", and "5%" is not in
 * "0.5%". A quotation with no letter and no digit is in no source, and neither is one of more than 2,000 characters, or one that the source
 * splits with a hyphen at the end of a line.
 *
 * It does not know what the words mean. A "not" can stand just before or after the quotation. So ask the AI for whole sentences.
 *
 * Use it on your server, with the text of the source itself. Then give the place `checked: true`.
 */
export function quoteIsIn(quote: string, sourceText: string): boolean {
  if (typeof quote !== 'string' || typeof sourceText !== 'string' || quote.length > longest || !/[\p{L}\p{N}]/u.test(quote)) return false
  const all = same(sourceText)
  return waysToWrite(same(quote).replace(/^(?:…|\.{3}) ?/, '').replace(/ ?(?:…|\.{3})$/, '')).some((words) => stands(words, all))
}

/** Whether the words stand somewhere with no cut at their start and their end. */
function stands(words: string, all: string): boolean {
  // The search of Knuth, Morris and Pratt reads each character of the source once. `indexOf` can read a quotation again at each place.
  const back = [0]
  for (let i = 1, size = 0; i < words.length; i++) {
    while (size && words[i] !== words[size]) size = back[size - 1]!
    if (words[i] === words[size]) size++
    back[i] = size
  }
  let cuts = 0
  for (let i = 0, size = 0; i < all.length; i++) {
    while (size && all[i] !== words[size]) size = back[size - 1]!
    if (all[i] === words[size]) size++
    if (size < words.length) continue
    if (!isCut(all, i + 1 - size) && !isCut(all, i + 1)) return true
    if (++cuts >= mostCuts) return false
    size = back[size - 1]!
  }
  return false
}
