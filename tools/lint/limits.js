// The files of src/ and content/src/ that have more than 500 lines of code. Blank lines and comments do not count.
// Each has its own limit, which is its size now, and a reason. A limit only goes down: `npm run lint` refuses
// an entry that is larger than its file. When a file has 500 lines or less, take its entry out.
// `node tools/lint/run.js limits` prints the entries that the files need.

/** @type {Record<string, { lines: number, reason: string }>} */
export const limits = {
  'content/src/elements.ts': {
    lines: 655,
    reason: 'The three elements of the package are in one file, with the loading of their renderers and fonts.',
  },
  'content/src/formula.ts': {
    lines: 649,
    reason: 'The checks before Temml, the sizes of its result and the reasons for a refusal are together.',
  },
  'content/src/molecule.ts': {
    lines: 1204,
    reason: 'The places of the atoms, the check of the result and the drawing are together.',
  },
  'content/src/words.ts': { lines: 824, reason: 'The words for each of the five kinds of diagram are in one file.' },
  'src/elements/app.ts': {
    lines: 592,
    reason: 'The choice of a bar, the menu of a phone and the name of the person are together.',
  },
  'src/elements/chat.ts': {
    lines: 920,
    reason: 'The messages, the bar, the sending and what a screen reader says are together.',
  },
  'src/elements/menu.ts': {
    lines: 543,
    reason: 'The button, the keys, the question before Delete and the sending are together.',
  },
  'src/elements/notes.ts': {
    lines: 586,
    reason: 'The list of notes, the marks in the text and the buttons are together.',
  },
  'src/elements/pick.ts': {
    lines: 766,
    reason: 'The chosen values, the search and the drawing of the list are together.',
  },
  'src/elements/plot.ts': {
    lines: 528,
    reason: 'The settings, the panels and what a pointer or a key shows are together.',
  },
  'src/elements/record.ts': { lines: 514, reason: 'The recording, the form and the drawing are together.' },
  'src/elements/speak.ts': {
    lines: 758,
    reason: 'The microphone, the words that come back and the tools in the box are together.',
  },
  'src/elements/table.ts': {
    lines: 844,
    reason: 'The data, the sorting, the search and the look on a phone are together.',
  },
  'src/elements/timer.ts': {
    lines: 876,
    reason: 'The clock, the three looks and what keeps the page still are together.',
  },
  'src/elements/upload.ts': {
    lines: 1133,
    reason: 'The places, the sending, the form, the drawing and all of our words are together.',
  },
  'src/elements/writing.ts': {
    lines: 525,
    reason: 'The tools in the frame, the draft and the offer to put words back are together.',
  },
  'src/markdown.ts': {
    lines: 534,
    reason: 'The words in a line, the blocks and the writing of HTML are one reader, in one file.',
  },
  'src/notes/write.ts': { lines: 537, reason: 'One function makes the parts, finds the selection and sends the form.' },
  'src/question/lines.ts': {
    lines: 560,
    reason: 'The styles, the drawing of each kind and the marked result are together.',
  },
  'src/question/turns.ts': { lines: 704, reason: 'The styles, the turns, the focus and the movement are together.' },
}
