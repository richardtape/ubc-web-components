// The blanks of the look "lines". The fields of the page stay in their sentence, and what touches a blank stays on its line.
import { make } from './draw.ts'
import type { Question } from './model.ts'

// Chinese, Japanese, Thai and some others write no spaces between words. There only the nearest letter stays with a blank. In other
// languages it is the word that touches it, such as j’ or a prefix, but not a very long one. With a mark of punctuation, all such marks stay.
const word = String.raw`(?:[^\s\p{sc=Han}\p{sc=Hiragana}\p{sc=Katakana}\p{sc=Bopomofo}\p{sc=Yi}\p{sc=Thai}\p{sc=Lao}\p{sc=Khmer}\p{sc=Myanmar}\p{sc=Tibetan}]{1,12}|[^\s\p{M}]\p{M}*)`
const [wordBefore, wordAfter] = [
  new RegExp(`${word}[\\u00a0\\u202f]?$`, 'u'),
  new RegExp(`^[\\u00a0\\u202f]?${word}`, 'u'),
]

/** What touches a blank stays on its line. */
export function keepTogether({ parts, own }: Question): void {
  for (const { field } of parts) {
    const { previousSibling: before, nextSibling: after } = field
    const start = before?.nodeType === 3 ? (wordBefore.exec(before.textContent!)?.[0] ?? '') : '',
      end = after?.nodeType === 3 ? (wordAfter.exec(after.textContent!)?.[0] ?? '') : ''
    // A person can type here before the script comes. A field that moves in the page loses the place in its words.
    if ((!start && !end) || field.matches(':focus')) continue
    const whole = own(make('span', ''))
    if (start) before!.textContent = before!.textContent!.slice(0, -start.length)
    if (end) after!.textContent = after!.textContent!.slice(end.length)
    field.replaceWith(whole)
    whole.append(start, field, end)
  }
}
