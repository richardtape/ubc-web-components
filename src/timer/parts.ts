// The parts of ubc-timer in its shadow root, and what finds a control of the app.

/** A part of the app with one of these in it always shows, because a person can be on it. All other parts are words. */
export const controls =
  'form, a, button, input, select, textarea, summary, iframe, [tabindex], [contenteditable], [controls]'

const make = <K extends keyof HTMLElementTagNameMap>(tag: K, className: string) =>
  Object.assign(document.createElement(tag), { className })

/** The parts in the shadow root, by name. */
export type Parts = ReturnType<typeof makeParts>

/** Makes the parts of one timer, and puts them together as they are before the first drawing. `voice` is what a screen reader reads. */
export function makeParts(voice: HTMLElement) {
  const parts = {
    line: make('div', 'line'),
    /** On a stage, this says how large the figures can be. */
    figuresBox: make('span', 'figures-box'),
    figures: make('span', 'figures'),
    words: make('span', 'words'),
    /** The words before the figures, in a sentence. */
    lead: make('span', 'lead'),
    /** The words of a sentence, the figures and the words. */
    timeLeft: make('span', 'time'),
    /** The whole sentence. `usual` has the words of the app and "4:12 left.", and `ghost` keeps the room of "4:12 left." when `timeLeft` says something else. */
    sentence: make('span', 'sentence'),
    usual: make('span', 'usual'),
    ghost: make('span', 'ghost'),
    digits: make('span', 'digits'),
    button: make('button', ''),
    /** It stays at the top of the page. The line is as wide as the strip, and the rest is as wide as the content of the page. */
    strip: make('div', 'strip'),
    inStrip: make('div', 'in'),
    row: make('div', 'row'),
    below: make('div', 'below'),
    /** The words of the app, and its forms and buttons. */
    texts: Object.assign(document.createElement('slot'), { name: 'words' }),
    controls: document.createElement('slot'),
    atEnd: Object.assign(document.createElement('slot'), { name: 'up' }),
  }
  const { row, figures, button, timeLeft, strip, inStrip } = parts
  row.lang = 'en'
  figures.role = 'timer'
  figures.ariaLive = 'off'
  button.type = 'button'
  parts.figuresBox.append(figures)
  timeLeft.append(parts.lead, ' ', parts.figuresBox, ' ', parts.words)
  parts.ghost.append(parts.digits, ' left.')
  parts.sentence.append(parts.usual)
  row.append(timeLeft, button)
  inStrip.append(row, parts.atEnd)
  strip.append(parts.line, inStrip, voice)
  parts.below.append(parts.texts, parts.controls)
  return parts
}
