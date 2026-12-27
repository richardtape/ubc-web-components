// The words of ubc-upload: ours, those of the app, and the sentence for each state of a file. It knows no page and no other part.
import type { Theirs, Words } from '../language.ts'
import { isWrong, storedOf, type Row } from './rows.ts'

/** Our words. A second one is for one file, for a limit of one, or for a place. A name in `{}` is filled in. */
export const defaults = {
  choose: ['Choose files', 'Choose a file'],
  more: ['Choose more files', 'Choose another file'],
  remove: 'Remove',
  again: 'Try again',
  ready: 'Not sent yet',
  sending: 'Sending, {percent}%',
  stored: 'Stored',
  notStored: 'Not stored.',
  tooLarge: 'This file is too large. It can have at most {max} MB.',
  wrongKind: ['This page does not take this kind of file.', 'This place does not take this kind of file.'],
  empty: 'This file is empty.',
  changed: 'This file changed, or cannot be read. Remove it, and choose it again.',
  folder: 'This is a folder. Choose the files in it.',
  tooMany: ['You can add at most {max} files. Remove one first.', 'You can add only one file here.'],
  lost: 'The connection is slow or lost, you are signed out, or this file changed. Your file is still here.',
  server:
    'We could not store this file. You may need to sign in again, in a new tab. Then try again. If this file changed, remove it, and choose it again.',
  large: 'This file is too large.',
  notRemoved: 'Not removed. Try again.',
  mayStay: 'The server did not confirm this. It may have this file. To take it off this list, choose Remove again.',
  detailsKept: 'Hidden details were not removed.',
  keepOpen: 'Keep this page open until your files are stored.',
  none: 'No file chosen yet.',
  nothing: 'Nothing yet.',
  missed: 'Nothing was added. Drop each file on its own place.',
  full: '{count} of {max} files stored. To add another, remove one first.',
  missing: 'Choose a file first.',
  start: ['Sending {count} files.', 'Sending 1 file.'],
  progress: '{stored} of {count} stored.',
  allStored: ['{count} files stored', '1 file stored'],
  // The layouts "sheets" and "line".
  drop: ['Drop your files here', 'Drop your file here'],
  photos: ['Photos or files', 'A photo or a file'],
  orChoose: ['Or choose files', 'Or choose a file'],
  add: 'Add',
  files: ['{count} files', '1 file'],
  sendingFile: 'Sending {name}, {percent}%',
  stopped: 'Sending has stopped.',
} as const
/** The name of one of our words. */
export type WordName = keyof typeof defaults
/** The words of an app, by the name of ours. */
export type UploadWords = Partial<Record<WordName, string>>

/** The words of the app that have one of our names and are text. It warns about each other one. */
export function readWords(words: UploadWords | null | undefined, warn: (text: string) => void): UploadWords {
  const read: UploadWords = {}
  for (const [name, text] of Object.entries(words ?? {})) {
    if (!Object.hasOwn(defaults, name))
      warn(`has no words with the name "${name}". It has: ${Object.keys(defaults).join(', ')}.`)
    else if (typeof text !== 'string') warn(`has words.${name}, and it is not text.`)
    else read[name as WordName] = text
  }
  return read
}

/** The name of a file, as it is spoken. */
export const shortName = ({ name }: Row): Theirs => ({ theirs: name.slice(0, 80) })

/** The sentences of one upload. Each is ours, or that of the app. */
export type Sentences = {
  /** One word or sentence. `values` fill the names in `{}`. `isOne` takes our second form: for one file, a limit of one, or a place. */
  word(name: WordName, values?: Record<string, string | number>, isOne?: boolean): string | Theirs
  /** What is wrong with a file, without *Not stored*. */
  why(row: Row): Words
  /** Where a file is: not sent yet, on its way, stored or not stored. */
  state(row: Row): Words
  /** For a screen reader, while `row` is sent: how many of `rows` are stored, and how far this one is. */
  progress(row: Row, rows: readonly Row[]): Words
  /** "Sending report.pdf, 40%", for the layout "line". */
  sendingFile(row: Row): Words
}

/**
 * Makes the sentences. `own` gives the words of the app, `maxMb` the limit of one file, and `isPlaces` says whether
 * the layout is "places".
 */
export function makeSentences(needs: { own(): UploadWords; maxMb(): number; isPlaces(): boolean }): Sentences {
  const word: Sentences['word'] = (name, values = {}, isOne = false) => {
    const own = needs.own()[name]
    const ours = defaults[name]
    const text = (own ?? (typeof ours === 'string' ? ours : ours[isOne ? 1 : 0])).replace(
      /\{(\w+)\}/g,
      (all, key: string) => String(Object.hasOwn(values, key) ? values[key] : all),
    )
    return own === undefined ? text : { theirs: text }
  }
  return {
    word,
    why({ why, said, place, limit = place.max }) {
      if (said) return [{ theirs: said }]
      if (!why) return []
      const max = why === 'tooLarge' ? needs.maxMb() : limit
      return [word(why, { max }, why === 'wrongKind' ? needs.isPlaces() : limit === 1)]
    },
    state: ({ state, percent }) => [isWrong(state) ? word('notStored') : word(state, { percent })],
    progress(row, rows) {
      const stored = storedOf(rows)
      const count = rows.filter(({ state }) => state !== 'refused').length
      return [word('progress', { stored, count }), ' ', shortName(row), `, ${row.percent}%.`]
    },
    // The name of a file is not our word, and has a direction of its own.
    sendingFile({ name, percent }) {
      const sentence = word('sendingFile', { percent })
      const isOurs = typeof sentence === 'string'
      const ofApp = (part: string) => (isOurs ? part : { theirs: part })
      return (isOurs ? sentence : sentence.theirs)
        .split(/(\{name\})/)
        .map((part) => (part === '{name}' ? { theirs: name } : ofApp(part)))
    },
  }
}
