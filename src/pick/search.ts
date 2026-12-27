// What a search finds, and where the words are. It needs no page.
import type { Choice } from '../elements/pick.ts'

/** Letters that Unicode does not split into a letter and a mark. They are in many names. */
const letters: Record<string, string> = { đ: 'd', ł: 'l', ø: 'o', ı: 'i', ß: 'ss', æ: 'ae', œ: 'oe' }

/**
 * Words without what does not matter: capitals, accents, the vowels of Arabic and Hebrew, and the curly quotes of a phone.
 * "CO₂" is "co2". Marks of other scripts stay, because they can make another word.
 */
const fold = (text: string) =>
  text
    .toLowerCase()
    .normalize('NFKD')
    .replace(/[\u0300-\u036f\u0591-\u05c7\u064b-\u065f\u0670]/g, '')
    .replace(/[‘’]/g, "'")
    .replace(/[đłøıßæœ]/g, (letter) => letters[letter]!)
const wordsOf = (typed: string) => fold(typed).split(/\s+/).filter(Boolean)

/** Whether all the words that a person typed are in the choice, in any order. */
export function matches(typed: string, { label, group, note }: Pick<Choice, 'label' | 'group' | 'note'>): boolean {
  const text = fold(`${label} ${group} ${note}`)
  return wordsOf(typed).every((word) => text.includes(word))
}

/** The label in pieces, with each piece that a search found. All the pieces together are the label. Put them in the page as text. */
export function parts(typed: string, label: string): { text: string; hit: boolean }[] {
  // Each letter by itself, because a letter can be longer or shorter without its accent.
  const pieces = [...label].map((letter) => [letter, fold(letter)] as const)
  const text = pieces.map(([, plain]) => plain).join('')
  const hits = new Uint8Array(text.length)
  for (const word of wordsOf(typed))
    for (let at = text.indexOf(word); at >= 0; at = text.indexOf(word, at + 1)) hits.fill(1, at, at + word.length)
  const all: { text: string; hit: boolean }[] = []
  let at = 0
  for (const [letter, plain] of pieces) {
    const last = all.at(-1)
    const hit = plain ? hits.subarray(at, (at += plain.length)).includes(1) : !!last?.hit // an accent belongs to the letter before it
    if (last?.hit === hit) last.text += letter
    else all.push({ text: letter, hit })
  }
  return all
}
