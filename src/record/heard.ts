// The words of the recording, after it is sent: a heading, the `data-heard` of the app, and a warning that a computer wrote it.
import { setWords } from '../language.ts'
import { make } from './file.ts'
import type { Note } from './parts.ts'

/** Makes the section for the words that a computer heard. Its `draw` shows it when the app put them in the element. */
export function makeHeard(record: HTMLElement, note: Note): { part: HTMLElement; draw(): void } {
  const title = make('h2')
  const wrong = make('p', 'muted')
  const part = make('section', '', title, Object.assign(make('slot'), { name: 'heard' }), wrong)
  return {
    part,
    draw() {
      const heard = record.querySelector<HTMLElement>(':scope > [data-heard]')
      if (heard) heard.slot = 'heard'
      part.hidden = !heard
      note.write(title, 'heardTitle')
      setWords(wrong, [
        note.word('computer'),
        ...(heard?.querySelector('[data-unsure]') ? [' ', note.word('unsure')] : []),
      ])
    },
  }
}
