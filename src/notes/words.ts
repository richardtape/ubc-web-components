// All our words of ubc-notes, and of its layouts. An app can give its own for each one, with the property `words`.
import type { Theirs } from '../language.ts'

/** A second one is for one note, or for a note with no `kind`. A name in `{}` is filled in. */
export const defaults = {
  add: 'Add a note',
  goOn: 'Go on with your note',
  openAll: 'Open all notes',
  closeAll: 'Close all notes',
  count: ['{count} notes', '1 note'],
  none: 'No notes yet',
  number: 'Note {number}, on: {quote}',
  from: ['from {by}', 'From {by}'],
  close: 'Close',
  gone: 'Words that are gone',
  whyGone: 'The text changed. These notes stay, but they have no place now.',
  // The layout "one".
  step: 'Note {number} of {count}',
  before: 'Before',
  next: 'Next note',
  finish: 'Finish',
  // Adding a note.
  addHere: 'Add a note to these words',
  choose: 'Choose the sentence that your note is about. You can make it shorter next.',
  sentenceBefore: 'Sentence before',
  nextSentence: 'Next sentence',
  chooseThis: 'Choose this sentence',
  stop: 'Stop',
  about: 'Your note on',
  unfinished: 'This note is not finished.',
  startLater: 'Start one word later',
  endEarlier: 'End one word earlier',
  cancel: 'Do not add it',
  notThere: 'These words are not in the text now. Choose them again.',
  chooseAgain: 'Choose the words again',
} as const
export type WordName = keyof typeof defaults
export type NoteWords = Partial<Record<WordName, string>>
/** Our words with this name, or those of the app. */
export type Word = (name: WordName, values?: Record<string, string | number>, isSecond?: boolean) => string | Theirs

export const wordOf =
  (own: NoteWords): Word =>
  (name, values = {}, isSecond = false) => {
    const theirs = own[name]
    const ours = defaults[name]
    const text = (theirs ?? (typeof ours === 'string' ? ours : ours[isSecond ? 1 : 0])).replace(
      /\{(\w+)\}/g,
      (all, key: string) => String(Object.hasOwn(values, key) ? values[key] : all),
    )
    return theirs === undefined ? text : { theirs: text }
  }
