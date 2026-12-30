import { UbcElement, setText, type Setting } from '../base.ts'
import { makeVoice } from '../announce.ts'
import { figures, instant, inWords, makeClock, readTime, warningsFor } from '../clock.ts'
import { came } from '../extras.ts'
import type { Words } from '../language.ts'
import { quietButton } from '../quiet.ts'

export type TimerTime =
  | { now: string; ends: string; total?: number; round?: string | number }
  | { now: string; left: number; total?: number; round?: string | number }

type FocusBelow = { part: Element; distance: number; stripBottom: number }
/** The page before a drawing: how far it is scrolled, the focus, where the timer ends when that is above what the person reads, and whether the buttons of the app
 * are in a strip that stays. */
type Before = { focus: FocusBelow | undefined; end: number | undefined; isInStrip: boolean; y: number }

const minute = 60_000
const key = 'ubc-timer-hidden'
/** The height that the strip covers, and more. theme.css keeps it free for what gets the focus. A browser scrolls only to the small
 * input of a choice, so `extra` has room for a label of three lines and its ring. */
const room = '--ubc-timer-room'
const extra = 48
/** A part of the app with one of these in it always shows, because a person can be on it. All other parts are words. */
const controls = 'form, a, button, input, select, textarea, summary, iframe, [tabindex], [contenteditable], [controls]'
/** The end of a sentence, also inside quotation marks or brackets. */
const endMark = /[.!?:…][”’"')\]]*$/
/** Longer than any page is open, in ms. */
const long = 1e12
/** The words that a setting can have. */
const choices = {
  look: ['clock', 'line', 'sentence'],
  finish: ['large', 'quiet'],
  exception: ['live', 'essential', 'open'],
}

/** Whether the person hid the time, in every timer of this visit. */
let isHidden = false
/** The browser can keep nothing for this page. Then the choice is only for this page. */
const inStorage = (use: (storage: Storage) => void) => {
  try {
    use(sessionStorage)
  } catch {
    // nothing is lost: `isHidden` still has the choice for this page
  }
}

/** Puts these parts in a place, in this order and before the last one of it. What is there already does not move, so it keeps the focus. */
function fill(place: Element, parts: Element[], before: Element | null = null): void {
  let next = before
  for (const part of parts.toReversed()) {
    if (part.parentElement !== place || part.nextElementSibling !== next) place.insertBefore(part, next)
    next = part
  }
}

const make = <K extends keyof HTMLElementTagNameMap>(tag: K, className: string) =>
  Object.assign(document.createElement(tag), { className })

/**
 * The time that is left, for a class activity or a quiz. The clock of the server decides, so a wrong clock on the computer changes nothing.
 *
 * At the end it only says so. It sends no form, and locks no field: the app decides what closes.
 * A paragraph inside it, such as "Your time ends at 11:05 am.", shows while the time runs, and before the script loads. A form always shows.
 * Put `data-ubc-more` on the button of the app for more time. The warnings then name it, and it becomes the main button in the last minute.
 * @element ubc-timer
 * @attr {string} ends - When the time ends, with a zone: "2027-01-14T19:05:00Z".
 * @attr {string} now - The time of the server when it made the page. Give it with `ends`.
 * @attr {number} left - The seconds that are left, for a timer that is paused. Then leave out `ends`.
 * @attr {number} total - The whole time, in seconds. The line needs it.
 * @attr {"clock"|"line"|"sentence"} look - The default is "clock" in a `<ubc-stage>`, and "line" on other pages.
 * @attr {"large"|"quiet"} finish - How large "Time is up" is on a stage. The default is "large".
 * @attr {"live"|"essential"|"open"} exception - Why there is no form for more time. "open": nothing closes at the end.
 *   "live" and "essential" are the exceptions of WCAG 2.2.1: a real-time event, or a limit that the activity cannot be without.
 * @fires {CustomEvent<{}>} ubc-time-ask - The page shows again, the computer slept, the network is back, or the script came late. Get the time from your server, and set `time`.
 * @fires {CustomEvent<{}>} ubc-time-up - The time ended while the page was open.
 * @fires {CustomEvent<null>} ubc-refit - The timer needs more or less space than before. `<ubc-stage>` uses this.
 * @slot - The end in words, and forms.
 * @slot words - Do not use it. The timer puts your paragraphs here itself, and each other part without a link, button or field.
 * @slot up - Words for after the end. Write them with `hidden`: the timer shows them at the end.
 */
export class UbcTimer extends UbcElement {
  static tag = 'ubc-timer'
  static observedAttributes = ['ends', 'now', 'left', 'total', 'look', 'finish', 'exception']
  // The settings, as properties. `define` makes them from the attributes.
  declare ends: Setting
  declare now: Setting
  declare left: Setting<number>
  declare total: Setting<number>
  declare look: 'clock' | 'line' | 'sentence' | null | undefined
  declare finish: 'large' | 'quiet' | null | undefined
  declare exception: 'live' | 'essential' | 'open' | null | undefined
  // The forms and paragraphs belong to the page, so theme.css styles them.
  // The element has no box of its own, so the strip can stay at the top of the whole page. An open menu of ubc-app goes over it.
  // A quiet button of the app takes the colour of the strip while it is in it. The line is a border, which forced colours keep.
  static styles = `
    :host { display: contents }
    .strip {
      position: relative;
      margin-block-end: 0.75rem;
      border-block-end: 1px solid var(--ubc-color-line);
      background: var(--ubc-timer-background, var(--ubc-color-page));
      color: var(--ubc-timer-text, var(--ubc-color-text));
    }
    .stays { position: sticky; z-index: 5; inset-block-start: 0 }
    /* What gets the focus in the strip is in the room that the page keeps free, so the page need not move. theme.css reads this for the buttons of the app. */
    .stays .in { --_ubc-in-strip: calc(-1 * var(--ubc-timer-room, auto)) }
    button { scroll-margin-block-start: var(--_ubc-in-strip, 0) }
    .below { display: flow-root; margin-block-end: var(--ubc-space-3) }
    .time, .figures-box { display: contents }
    .line { --size: var(--ubc-timer-line-size, 0.5rem); block-size: var(--size); border: solid var(--ubc-timer-line, var(--ubc-color-action)); border-width: var(--size) 0 0 }
    :host(:state(last)) .line { --size: calc(1.5 * var(--ubc-timer-line-size, 0.5rem)); margin-block-end: calc(-0.5 * var(--ubc-timer-line-size, 0.5rem)) } /* it moves nothing */
    :host(:state(paused)) .line { border-width: min(2px, var(--size) / 2); border-inline-start: 0 }
    .row { display: flex; flex-wrap: wrap; align-items: baseline; align-content: center; column-gap: 0.6rem; min-block-size: 3.75rem; font-weight: 600 }
    .figures, :host(:state(up)) .words { font-size: var(--ubc-timer-size, 1.875rem); font-weight: var(--ubc-timer-weight, 750); font-variant-numeric: tabular-nums; line-height: 1.1 }
    :host(:state(last)) .figures { font-weight: calc(var(--ubc-timer-weight, 750) + 100) }
    .on-page .words { flex: 1 1 4rem; line-height: 1.2 } /* "1 minute added" can have two lines, so the strip does not grow on a phone */
    ${quietButton}
    button { margin-inline: auto -0.5rem; padding-inline: 0.5rem; border-color: transparent; font-weight: inherit; text-decoration: underline; text-underline-offset: 0.2em }
    :host(:state(up)) button:not(:focus) { display: none }
    :focus-visible { outline-color: currentColor }
    .in { --ubc-button-quiet-text: currentColor }
    @media print { .strip, .in { position: static; margin: 0 !important; padding: 0 !important } .below { block-size: auto !important } }

    /* "clock" on a page: large, with the parts of the app. When the page scrolls past it, it is the strip above, and .below keeps its room. */
    :host(:state(clock)) .on-page { margin-block-end: 0; border-color: transparent; overflow-anchor: none } /* the browser keeps the page in its place by what is after the clock */
    :host(:is(:state(clock), :state(sentence))) .line { display: none }
    :host(:state(clock)) .on-page .in { container-type: inline-size; padding-inline: 1.5rem }
    :host(:state(clock)) .on-page ~ .below { margin-block-end: 1.75rem; overflow: clip; overflow-anchor: none }
    /* The colours of the header, from theme.css. The words of the app in it are light in the light scheme too. */
    @media not print {
      :host(:state(clock)) .on-page { --ubc-color-page: var(--_ubc-back); --ubc-color-text: var(--_ubc-ink) }
      :host(:state(clock)) .on-page .in {
        color-scheme: dark;
        --ubc-color-action: currentColor;
        --ubc-color-focus: var(--ubc-timer-text, var(--ubc-color-text));
        --ubc-control-edge: currentColor;
        --ubc-button-background: var(--ubc-timer-text, var(--ubc-color-text));
        --ubc-button-text: var(--ubc-timer-background, var(--ubc-color-page));
      }
    }
    /* It has one height for all figures and words, so no button moves. The figures, or "Time is up" and the words for it, end just above the app's. */
    .face .in { --_ubc-big: min(4.8 * var(--ubc-timer-size, 1.875rem), 27cqi); padding-block: 1rem }
    .face .row { column-gap: 0.5rem }
    .face .time { flex-basis: 100%; display: flex; flex-direction: column; justify-content: end; min-block-size: calc(var(--_ubc-big) + 2.375rem) }
    .face .figures { font-size: var(--_ubc-big); font-weight: calc(var(--ubc-timer-weight, 750) - 250); letter-spacing: -0.03em; line-height: 1 }
    .face .long { font-size: min(4.8 * var(--ubc-timer-size, 1.875rem), 21cqi) }
    :host(:state(last)) .face .figures { font-weight: calc(var(--ubc-timer-weight, 750) + 50) }
    :host(:state(paused)) .face .figures { opacity: 0.72 }
    .face .words { flex: none; margin-block: 0.25rem 0.75rem; font-size: 1.25rem; line-height: 1.1 }
    :host(:state(up)) .face .words { margin-block-end: 0.5rem; font-size: calc(1.6 * var(--ubc-timer-size, 1.875rem)); letter-spacing: -0.02em }
    .face ::slotted(*) { font-weight: 400 }
    .face ::slotted([slot="words"]) { min-inline-size: 100%; margin-block: 0 0.5rem !important }
    .face ::slotted(form), :host(:state(sentence)) ::slotted(form) { margin-block: 0 !important } /* its buttons have their own space */
    .face button { margin-inline: -0.5rem 0 }

    /* "sentence": .usual has the words of the app and "4:12 left." When other words stand there, such as "Last minute. 0:48 left.",
       .usual is still under them and nobody sees it. So the height is the same, at each width, and nothing moves. */
    .lead:empty { display: none }
    :host(:state(sentence)) .strip { border: 0 }
    :host(:state(sentence)) .strip:not(.compact) ~ .below { display: block; margin: 0 } /* it is empty, and the margin after it counts as if it were not there */
    :host(:state(sentence)) .row { --_ubc-size: calc(var(--ubc-timer-size, 1.875rem) * 11 / 15); column-gap: 0.5rem; min-block-size: 0 }
    .sentence { flex: 1 1 100%; display: grid; font-size: var(--_ubc-size); font-weight: 400; line-height: 1.35 }
    .sentence > * { grid-area: 1 / 1 }
    .sentence .time { display: inline }
    .sentence > .time { display: block }
    .usual:not(:has(.time)) { visibility: hidden }
    .apart > :is(.time, .ghost) { display: block } /* the words of the app do not end with a mark */
    :host(:state(sentence)) :is(.figures, .words) { font-size: inherit; font-weight: inherit; line-height: inherit }
    .digits { font-variant-numeric: tabular-nums }
    .digits, :host(:state(sentence)) .figures, :host(:state(sentence):state(last)) :is(.time, .figures) { font-weight: var(--ubc-timer-weight, 750) }
    :host(:state(up)) .usual { display: none }
    :host(:state(sentence)) button { margin-inline: -0.5rem 0; font-weight: 600 }
    :host(:state(sentence)) ::slotted([slot="up"]) { min-inline-size: 100% }
    :host(:state(sentence)) .on-page { --_ubc-after: 1.75rem; margin-block-end: var(--_ubc-after) }
    :host(:state(sentence)) .on-page.compact { --_ubc-after: 0.75rem }
    :host(:state(sentence)) .on-page.compact ~ .below { margin-block-end: 1rem }
    :host(:state(sentence)) .on-page .sentence { margin-block-end: 0.5rem; align-items: end } /* an empty line is above our words: it can leave the window at the top */
    :host(:state(sentence):state(up)) .on-page .words { font-size: calc(1.2 * var(--ubc-timer-size, 1.875rem)); font-weight: 400; letter-spacing: -0.02em; line-height: 1.15 }
    /* The space around the words is taken from the space around the strip, so nothing on the page moves when it goes to the top. */
    :host(:state(sentence)) .stays { margin-block: -0.6rem calc(var(--_ubc-after) - 0.6rem - 2px); padding-block: 0.6rem; border-block-end: 2px solid }
    /* On a stage, it is a part of the question, with its colours. */
    :host(:state(sentence)) .on-stage { margin-block-end: 0; --ubc-color-page: transparent; --ubc-color-text: currentColor }
    :host(:state(sentence)) .on-stage .in { container-type: inline-size; padding-block-start: 0.35em }
    :host(:state(sentence)) .on-stage .row { --_ubc-size: max(24px, 1.15 * var(--ubc-stage-size, var(--ubc-text-m))) }
    :host(:state(sentence)) .on-stage .sentence { flex-basis: 0; line-height: 1.2 }
    :host(:state(sentence)) .on-stage button { min-block-size: 0; margin: -0.5rem -0.5rem -0.5rem auto; font-size: 20px; white-space: nowrap }
    :host(:state(sentence):state(large)) .words { display: block; margin-block-end: 0.12em; font-size: 16.3cqi; letter-spacing: -0.04em; line-height: 1 }
    @media (width >= 48rem) and (height >= 30rem) {
      :host(:state(sentence):state(large)) .in { padding-block: 0 }
      /* It becomes smaller when the stage is full: 60px where the answers have their least size, 24px. */
      :host(:state(sentence):state(large)) .words { font-size: min(16.3cqi, 30vh, 8 * var(--ubc-stage-size, var(--ubc-text-m)) - 132px) }
      :host(:state(sentence)) .alone, :host(:state(sentence)) .alone .in { display: grid; align-content: center }
      :host(:state(sentence)) .alone .in { padding-inline: 6vw }
      :host(:state(sentence)) .alone .row { --_ubc-size: min(12cqi, 24vh) }
      :host(:state(sentence)) .alone .sentence { letter-spacing: -0.035em; line-height: 1.04 }
      :host(:state(sentence)) .alone button { position: absolute; inset: auto auto 2.4vh 6vw; margin: 0 -0.5rem }
    }
    /* In a small window it is above the band of the question. */
    @media (width < 48rem) or (height < 30rem) {
      :host(:state(sentence)) .on-stage { --ubc-color-page: inherit; --ubc-color-text: inherit }
      :host(:state(sentence)) .on-stage .in { padding: 1.5rem 1.25rem 0 }
      :host(:state(sentence)) .on-stage .sentence { flex-basis: 100% }
      :host(:state(sentence)) .on-stage button { min-block-size: 2.75rem; margin: 0; padding-inline: 0 }
    }

    /* The looks "clock" and "line" on a stage: see #place. "placed" is both. "tall" is a column, with the figures over the words.
       "across" is a line at the top. Sizes follow the window here, so --ubc-timer-size and --ubc-timer-line-size are for a page only.
       The first rules are also for a small window, where a stage is an ordinary page. theme.css has the colours of a clock. */
    :host(:state(placed)) {
      --_ubc-word: clamp(24px, 10.4cqi, 4vw); /* the size of "left" */
      display: block;
      position: relative;
      isolation: isolate;
      container-type: inline-size;
      padding: 1.25rem;
      background: var(--ubc-timer-background, var(--ubc-color-page));
      color: var(--ubc-timer-text, var(--ubc-color-text));
      outline: 2px solid transparent; /* an edge, in forced colours only */
      outline-offset: -2px;
    }
    :host(:state(line):state(large)) { background: var(--ubc-color-action); color: var(--ubc-color-on-action); --ubc-color-focus: var(--ubc-color-on-action) }
    :host(:state(placed)) :is(.strip, .in) { display: contents; color: inherit }
    :host(:state(placed)) .line { position: absolute; z-index: -1; inset: 0 auto auto 0 }
    :host(:state(placed)) .below { margin: 0; --ubc-button-quiet-text: currentColor }
    :host(:state(placed)) button { max-inline-size: none; min-block-size: 44px; margin: 0 -0.5rem; padding-block: 0; font-size: max(20px, 1.5vw); white-space: nowrap }
    :host(:state(placed):state(up)) .words { font-weight: 800; line-height: 1; letter-spacing: -0.03em; white-space: nowrap }
    /* Until a large end, Hide the time keeps its room when it goes. theme.css does the same for the words of the app. So no button of
       the app moves, and the question does not. */
    :host(:state(placed):state(up):not(:state(large))) button:not(:focus) { display: block; visibility: hidden }

    /* A column: the time, the parts of the app, and Hide the time at the bottom. Only the box of the time gives up height, so the app can
       put more in the column. In that box the words take what they need, and the figures get the rest: with a second line of words they
       are smaller, and nothing below them moves. The box is as high for 10:00 as for 9:59, and stays when the time is hidden. */
    :host(:state(tall)) { display: flex; flex-direction: column }
    :host(:state(tall)) .row { display: contents }
    :host(:state(tall)) .time { display: flex; flex-direction: column; justify-content: center; flex: 0 1 calc(0.95 * min(43cqi, 90cqh - 24vh) + 1.5vh + 1.25 * var(--_ubc-word)) }
    :host(:state(tall):not(:state(up))) .time { min-block-size: calc(1.5vh + 1.25 * var(--_ubc-word)) } /* Safari would count the figures in its least height */
    :host(:state(tall)) .figures-box { flex: 1 1 0; container-type: size; display: grid; align-content: end }
    :host(:state(tall)) .figures { font-size: min(172cqi / var(--_ubc-count), 105cqh); line-height: 0.95; letter-spacing: -0.03em }
    :host(:state(tall):state(clock)) .figures { font-weight: 500 }
    :host(:state(tall):state(clock):state(last)) .figures { font-weight: 800 }
    :host(:state(tall):state(clock):state(paused)) .figures { color: color-mix(in srgb, currentColor 75%, transparent) }
    :host(:state(tall)) .words { flex: none; margin-block-start: 1.5vh; min-block-size: 1lh; font-size: var(--_ubc-word); line-height: 1.25 }
    :host(:state(tall)) .below { display: block; order: 1; flex: 1 1 0; padding-block-start: 0.5rem }
    :host(:state(tall)) button { order: 2; align-self: start }
    :host(:state(tall):state(clock)) :is(.strip, .below) { color-scheme: dark; --ubc-color-focus: var(--ubc-color-text) } /* for the buttons of the app */
    /* "Time is up" fits its part in any font: --_ubc-wide is how wide it is, in em. At a quiet end it is in the box of the time, with
       the words for the end below it. At a large end the box is as high as the words, and the space for the tail of the "p". */
    :host(:state(tall):state(up)) .figures-box { display: none }
    :host(:state(tall):state(up)) .words { align-self: start; margin: 0; font-size: min(18cqi, 95cqi / var(--_ubc-wide, 6)) }
    :host(:state(tall):state(up)) slot[name="up"] { display: block; margin-block-start: 0.5rem }
    :host(:state(tall):state(large)) .time { justify-content: start; flex: 0 1 min(1.15 * 95cqi / var(--_ubc-wide, 6), 82cqh); container-type: size }
    :host(:state(tall):state(large)) .words { font-size: min(95cqi / var(--_ubc-wide, 6), 100cqh / 1.15) }

    @media (width >= 48rem) and (height >= 30rem) {
      :host(:state(tall)) { container-type: size; padding: 1.5vh 2.5vw 2.4vh }
      :host(:state(alone)) { padding-inline: 6vw }
      :host(:state(half)) { block-size: 50vh; padding-inline: 4vw }
      /* With the space above it, as high as Hide the time and the space below it. So the time is in the middle, until the app puts much below it. */
      :host(:state(tall))::before { content: ""; flex: 1 1000 calc(44px + 0.9vh) }
      :host(:state(tall):state(large))::before { flex-basis: 0 }

      /* The strip has one height, also when the line is thicker. theme.css has the same height, for the time before the script comes.
         What the app puts in it can make it higher. */
      :host(:state(across)) {
        --_ubc-size: min(6.2vw, 11vh);
        --_ubc-word: max(24px, min(2.6vw, 4.6vh));
        display: grid;
        grid-template: 1fr auto / auto minmax(0, 1fr) auto;
        min-block-size: calc(4.8vh + 1.05 * var(--_ubc-size));
        padding: 4.8vh 4vw 0;
      }
      :host(:state(across)) .line { --size: 3.2vh }
      :host(:state(across):state(last)) .line { --size: 4.8vh }
      :host(:state(across):state(paused)) .line { border-width: min(0.5vh, var(--size) / 2) }
      :host(:state(across)) .row { display: contents }

      /* The parts of the app and Hide the time are at the right. They are at the left while the line ends in the right half ("far"), and
         always when the app has a control in the timer ("still"). */
      :host(:state(across)) .below { display: block; grid-area: 1 / 3; place-self: end; max-inline-size: 28vw; text-align: end }
      :host(:state(across)) button { grid-area: 2 / 3; justify-self: end; margin-block-start: -1.1rem }
      :host(:state(across)) :is(.far, .still) button, :host(:state(across)) :is(.far, .still) ~ .below { grid-column: 1; justify-self: start; text-align: start }
      :host(:state(across)) .still ~ .below { max-inline-size: 40vw }
      :host(:state(across)) .still button { margin-block-start: -0.5rem } /* a button of the app is above it */

      /* The word "left" ends where the line ends, and other words begin where "left" begins. So they do not move the figures.
         Left half: the box of the figures goes from the edge of the page to the word. With 40% left, the line ends 40vw from the edge of
         the window, so the box is 40vw, less 4vw for the edge of the page, 1.6vw for the gap and the 1.5em of "left".
         Right half: the box of the words goes from there to the other edge. With 84% left, the line ends 16vw from the edge of the
         window, so the box is 16vw, less 4vw, and the 1.5em of "left".
         0.62em is the room for one letter. "Last minute" has 11 of them, 6.8em, and the box of the words is never smaller in the right half.
         If there is no room, first the empty space goes, and then long words get a second line, over the first. */
      :host(:state(across)) .time { display: flex; align-items: last baseline; gap: 1.6vw; grid-area: 1 / 1 / -1 / 3; align-self: end; margin-inline-end: 2vw }
      :host(:state(across)) .figures-box { display: block; flex: 0 1000 calc(var(--_ubc-share) * 100vw - 4vw - 1.6vw - 1.5 * var(--_ubc-word)); min-inline-size: max-content; text-align: end }
      :host(:state(across)) .figures-box:has([hidden]) { display: none }
      :host(:state(across)) .figures { font-size: var(--_ubc-size); line-height: 1.05; letter-spacing: -0.03em }
      :host(:state(across)) .words { flex: 0 1 calc(0.62em * var(--_ubc-letters)); font-size: var(--_ubc-word) }
      :host(:state(across)) :is(.far, .still) .time { grid-column: 2 / -1; justify-content: end; margin-inline: 2vw 0 }
      :host(:state(across)) :is(.far, .still) .figures-box { flex: none }
      :host(:state(across)) .far .words { flex-basis: max(6.8em, 0.62em * var(--_ubc-letters), (1 - var(--_ubc-share)) * 100vw - 4vw + 1.5em) }
      :host(:state(across)) .still .words { flex-basis: max(6.8em, 0.62em * var(--_ubc-letters)) }

      /* A quiet end. The words for the end have the place between "Time is up" and the parts of the app, over the whole height. */
      :host(:state(across):state(up)) .words { flex: none; font-size: min(5.2vw, 9.2vh); line-height: 1.2 }
      :host(:state(across):state(up)) .time { grid-column: 1 }
      :host(:state(across):state(up)) slot[name="up"] { display: block; grid-area: 1 / 2 / -1 / -1; place-self: end; margin-block-end: -0.5rem; text-align: end }
      :host(:state(across):state(up)) .in:has(button:focus) slot[name="up"] { grid-row: 1 } /* the button shows while a person is on it */
      :host(:state(across):state(up)) .still .time { grid-column: 3 }
      :host(:state(across):state(up)) .still slot[name="up"] { grid-column: 2; justify-self: start; margin-inline-start: 2vw; text-align: start }

      /* A line alone: the whole window is the line. Its end goes behind the words, so they have an edge in the colour of the page. */
      :host(:state(alone)) .line { --size: 0.7vw; block-size: 100%; border-width: 0 var(--size) 0 0; background: var(--ubc-color-surface) }
      :host(:state(alone):state(paused)) .line { border-width: var(--size) var(--size) var(--size) 0; background: none }
      :host(:state(alone):state(line):not(:state(up))) { text-shadow: 0 0 3px var(--ubc-color-page), 0 0 3px var(--ubc-color-page), 0 0 6px var(--ubc-color-page) }
    }
  `
  #line = make('div', 'line')
  /** On a stage, this says how large the figures can be. */
  #figuresBox = make('span', 'figures-box')
  #figures = make('span', 'figures')
  #words = make('span', 'words')
  /** The words before the figures, in a sentence. */
  #lead = make('span', 'lead')
  /** The words of a sentence, the figures and the words. */
  #timeLeft = make('span', 'time')
  /** The whole sentence. `#usual` has the words of the app and "4:12 left.", and `#ghost` keeps the room of "4:12 left." when `#timeLeft` says something else. */
  #sentence = make('span', 'sentence')
  #usual = make('span', 'usual')
  #ghost = make('span', 'ghost')
  #digits = make('span', 'digits')
  #button = make('button', '')
  /** It stays at the top of the page. The line is as wide as the strip, and the rest is as wide as the content of the page. */
  #strip = make('div', 'strip')
  #inStrip = make('div', 'in')
  #row = make('div', 'row')
  #below = make('div', 'below')
  /** The words of the app, and its forms and buttons. */
  #texts = Object.assign(document.createElement('slot'), { name: 'words' })
  #controls = document.createElement('slot')
  #atEnd = Object.assign(document.createElement('slot'), { name: 'up' })
  #voice = makeVoice('status')
  #states = this.attachInternals().states
  // The server's clock decides, and nobody gets back time that has passed. This is the rule, in five parts:
  // 1. A `now` was true when the server wrote it. So when it arrives, the server's clock is at least there, and nobody can say how much
  //    farther. The timer keeps the latest that it knows, and lets it run on. An answer moves that clock forward only, and a slow one does not move it.
  // 2. The time left is `ends` less that clock. So only a new `ends` or `left` gives time.
  // 3. The page can be older than this script. Then the clock has run since the page came: see `came` in extras.ts.
  // 4. The computer slept, or somebody set its clock: nobody can say which. The timer counts it as a sleep, so it shows less time, not more, and asks.
  // 5. That part and the one of 3 are a guess. Only an answer to our question can take it back: the server wrote its `now` after we asked, so
  //    the server's clock is at most that `now` and the time since the question. When that time was long, much is still a guess, and it asks
  //    again. Each question must make the guess smaller, so the questions end.
  /** The server's clock is here less what `#since` has, in ms. That counts down from `long`. */
  #from = -Infinity
  #since = makeClock((jump) => {
    this.#guess += jump
    this.#ask()
  })
  /** How much of the server's clock is only a guess, in ms. */
  #guess = 0
  /** When the element came into the page, until the first drawing. An element that a script makes later has none. */
  #came = (this as { [came]?: number })[came]

  #time: TimerTime | undefined
  /** The time settings changed, so the next drawing reads the attributes. */
  #hasNewAttributes = true
  /** Only the whole time changed. The clock and the end stay as they are. */
  #hasNewTotal = false
  /** The latest `now` of the server, in ms. */
  #now = -Infinity
  /** When the time ends, on the server's clock. While it is paused, `#rest` is what is left. */
  #end = 0
  #rest = 0
  #isRunning = false
  /** The whole time in ms, as well as we know it. `#total` is the one that the app gave. */
  #whole = 0
  #total: number | undefined
  /** The warnings that are still to come, in ms before the end. */
  #warnings: number[] = []
  #isUp = false
  /** "1 minute added", for 4 s. */
  #news = ''
  #newsTimer: ReturnType<typeof setTimeout> | undefined
  #tick: ReturnType<typeof setTimeout> | undefined
  /** When it asked for the time last. */
  #asked = -Infinity
  /** The last that a screen reader heard is that the time is paused. */
  #saidPaused = false
  /** The button for more time went up or down: where it was, and when it went. */
  #wasAt!: DOMRect
  #movedAt = -Infinity
  /** When a press began that was meant for what was here before the button came. */
  #strayAt = -Infinity
  /** What decides how much room the timer needs. */
  #needs = ''
  /** The page around the timer is new, or has another size. */
  #isMoved = true
  #stays = false
  /** The strip would be too high with the buttons of the app, so they are below it. */
  #isCompact = false
  /** The page scrolled past the large clock, so its strip shows. */
  #isPast = false
  #scrolled: IntersectionObserver | undefined
  /** The heights of the large clock and of its strip, as each was when it showed. The strip has 0 until it did, after each change. */
  #tall = 0
  #thin = 0
  #sizes = new ResizeObserver(() => this.#move())
  #listening: AbortController | undefined

  constructor() {
    super()
    const row = this.#row
    row.lang = 'en'
    this.#figures.role = 'timer'
    this.#figures.ariaLive = 'off'
    this.#button.type = 'button'
    this.#button.addEventListener('click', () => {
      isHidden = !isHidden
      inStorage((storage) => (isHidden ? storage.setItem(key, '1') : storage.removeItem(key)))
      for (const each of this.#all()) each.changed()
      this.changed()
    })
    this.#figuresBox.append(this.#figures)
    this.#timeLeft.append(this.#lead, ' ', this.#figuresBox, ' ', this.#words)
    this.#ghost.append(this.#digits, ' left.')
    this.#sentence.append(this.#usual)
    row.append(this.#timeLeft, this.#button)
    this.#inStrip.append(row, this.#atEnd)
    this.#strip.append(this.#line, this.#inStrip, this.#voice.region)
    this.#below.append(this.#texts, this.#controls)
    this.shadowRoot.append(this.#strip, this.#below)
    this.shadowRoot.addEventListener('slotchange', () => this.changed())
    // A link that comes into a paragraph makes it a part that always shows.
    new MutationObserver(() => this.changed()).observe(this, { childList: true, subtree: true })
  }

  connectedCallback(): void {
    super.connectedCallback()
    inStorage((storage) => {
      isHidden = storage.getItem(key) !== null
    })
    this.#listening = new AbortController()
    const { signal } = this.#listening
    const wake = () => {
      this.#ask()
      this.changed()
    }
    document.addEventListener(
      'visibilitychange',
      () => {
        if (!document.hidden) wake()
      },
      { signal },
    )
    visualViewport!.addEventListener(
      'resize',
      () => {
        this.#thin = 0
        this.#move()
      },
      { signal },
    ) // the keyboard of a phone changes only this one
    for (const each of [this, this.#strip, this.#below]) this.#sizes.observe(each)
    this.#isMoved = true
    // A sentence can stay at the top only because a person is on a button in it.
    this.addEventListener(
      'focusout',
      () => {
        if (this.#stays && this.matches(':state(sentence)')) this.#move()
      },
      { signal },
    )
    addEventListener(
      'pageshow',
      (event) => {
        if (event.persisted) wake()
      },
      { signal },
    )
    addEventListener(
      'online',
      () => {
        // after a sleep the network can come later than the page
        this.#asked = -Infinity // a question of a moment ago had no network
        this.#ask()
      },
      { signal },
    )
    // In the last minute the button for more time can come under a finger that goes to a question. So for a moment, a press counts only where
    // the button was. A keyboard and a screen reader have no such place: a click without a pointer, or on the button with the focus, always counts.
    this.addEventListener(
      'pointerdown',
      ({ clientY: y, target }) => {
        const isStray =
          performance.now() - this.#movedAt < 500 &&
          (y < this.#wasAt.top || y > this.#wasAt.bottom) &&
          (target as Element).closest('[data-ubc-more]:not(:focus)')
        this.#strayAt = isStray ? performance.now() : -Infinity
      },
      { signal, capture: true },
    )
    this.addEventListener(
      'pointerup',
      () => {
        if (this.#strayAt > 0) this.#strayAt = performance.now()
      },
      { signal, capture: true },
    ) // a slow hand holds it longer
    this.addEventListener(
      'pointercancel',
      () => {
        this.#strayAt = -Infinity
      },
      { signal },
    ) // it became a scroll, so no click comes
    this.addEventListener(
      'click',
      (event) => {
        if (!event.detail || performance.now() - this.#strayAt > 500) return
        this.#strayAt = -Infinity
        event.preventDefault()
        event.stopImmediatePropagation()
      },
      { signal, capture: true },
    )
  }

  disconnectedCallback(): void {
    this.#listening?.abort()
    clearTimeout(this.#tick)
    clearTimeout(this.#newsTimer)
    this.#news = ''
    this.#voice.stop()
    this.#sizes.disconnect()
    this.#scrolled?.disconnect()
    this.#stays = this.#isPast = false
    document.documentElement.style.setProperty(room, '')
    for (const each of this.#all()) each.#move() // the next one can stay now
  }

  attributeChangedCallback(name: string, before: string | null, after: string | null): void {
    if (before !== after && !(name in choices)) {
      if (name === 'total' && this.#time) this.#hasNewTotal = true
      else this.#hasNewAttributes = true
    }
    super.attributeChangedCallback(name, before, after)
  }

  /** Sets `now`, `ends` or `left`, and `total` together. An end that is later says "1 minute added", when there was still time left, or in a pause.
   * Give a time for something else, such as the next question, another `round`. Then nothing was added. Each answer has the `round` of its time. */
  get time(): TimerTime | undefined {
    return this.#time
  }
  set time(value: TimerTime) {
    // A script can set `total` and then a time without one.
    const total = value?.total ?? (this.#hasNewTotal || this.#hasNewAttributes ? this.total : undefined)
    if (this.#take({ ...value, total } as TimerTime, true)) this.#hasNewAttributes = this.#hasNewTotal = false
    this.changed()
  }

  /** The timers of the page, in order. */
  #all(): UbcTimer[] {
    return [...document.querySelectorAll(UbcTimer.tag)].filter((each) => each instanceof UbcTimer) // one can come before it is ready
  }

  /** The server's clock, as far as this page can know it. */
  #server(): number {
    return this.#from - this.#since.left()
  }

  /** The server's clock runs from here. A part of it can be a guess. */
  #start(server: number, guess: number): void {
    this.#from = server + long
    this.#guess = guess
    this.#since.set(long, true)
  }

  /** The server's clock is at least at `now`, and at most this `wait` farther. See the rule above. */
  #hear(now: number, wait: number): void {
    const server = this.#server()
    const least = Math.max(server - this.#guess, now)
    const guess = Math.max(0, Math.min(server, now + wait) - least)
    const isSmaller = guess < this.#guess - 1000
    this.#start(least + guess, guess)
    // An answer that took long can leave as much to guess as before. A quick one to the next question does not.
    if (guess > 2000 && (isSmaller || wait > 10_000)) this.#ask()
  }

  #left(): number {
    return this.#isRunning ? Math.max(0, this.#end - this.#server()) : this.#rest
  }

  /** Starts from a new time. It returns false when the time is wrong, or an answer that comes late, and then the old one goes on. */
  #take(time: TimerTime, isAnswer = false): boolean {
    const read = readTime(time)
    if (typeof read !== 'object') {
      this.warn(read ?? 'has no time: give now and ends, or left.')
      return false
    }
    const end = (each: TimerTime) => Date.parse((each as { ends: string }).ends)
    const old = this.#time
    const now = Date.parse(time.now)
    // The server's later state is known already. But a script can change the time that the timer shows, whose `now` can be older.
    if (isAnswer && now < this.#now && time.now !== old?.now) return false
    const wait = Date.now() - this.#asked // first, because the next line can find a sleep, and ask
    const before = this.#left()
    const wasRunning = this.#isRunning
    const first = instant(this.now ?? time.now)
    if (this.#came !== undefined && first) {
      // The first HTML came with the answer to the request of the page.
      const waited =
        performance.now() -
        (this.#came ||
          (performance.getEntriesByType('navigation')[0] as PerformanceNavigationTiming | undefined)?.responseStart ||
          0)
      this.#start(first + waited, waited)
      if (waited > 2000) this.#ask()
    }
    this.#came = undefined
    // An older `now` is an attribute that did not change: its end still counts.
    if (now > this.#now) {
      this.#now = now
      this.#hear(now, wait)
    }
    const isNew = old !== undefined && time.round !== old.round
    this.#time = time
    if (read.isRunning) this.#end = end(time)
    else this.#rest = read.left
    this.#isRunning = read.isRunning
    this.#total = read.total ?? (isNew ? undefined : this.#total)
    const left = this.#left()
    this.#whole = Math.max(this.#total ?? (before && !isNew ? this.#whole : 0), left)

    // The server gives both ends, so what is added is exact. A pause has no end, but then the time that is left is exact.
    const moved = old ? end(time) - end(old) : 0
    const added = Number.isNaN(moved) ? left - before : moved
    const isMore = !isNew && before > 0 && added >= 5000 && wasRunning === this.#isRunning
    if (!before || isNew) this.#saidPaused = !this.#isRunning
    if (isMore) {
      this.#news = `${inWords(added)} added`
      this.#isMoved = true // these words can need another line
      this.#voice.say(() => [`${inWords(added)} added.`])
      clearTimeout(this.#newsTimer)
      this.#newsTimer = setTimeout(() => {
        this.#news = ''
        this.changed()
      }, 4000)
    } else if (!isNew && before && left && wasRunning !== this.#isRunning) {
      this.#news = ''
      this.#voice.say(() => {
        if (this.#saidPaused !== this.#isRunning) return [] // it changed back before anyone heard it
        this.#saidPaused = !this.#isRunning
        return [this.#isRunning ? `The time goes on. ${inWords(this.#left())} left.` : 'Paused.']
      })
    } else if (
      (isNew && wasRunning !== this.#isRunning) ||
      ((isNew || (old && !before)) && Math.abs(left - before) >= 5000)
    ) {
      // After the end nobody can say how much was added: one server counts from the old end, and another from now.
      this.#news = ''
      this.#voice.say(() => [`${this.#isRunning ? '' : 'Paused. '}${inWords(this.#left())} left.`])
    }
    // A correction does not say a warning again, and it does not lose one that the next drawing says.
    const isSame = before && !isMore && !isNew
    this.#warnings = warningsFor(this.#whole).filter(
      (warning) => warning < (isSame ? before : left) || (isSame && this.#warnings.includes(warning)),
    )
    if (!old) this.#isUp = !left // the page opened after the end, so that is not news
    return true
  }

  /** One waking can be reported in three ways, and one of them after the next look at the clock. */
  #ask(): void {
    if (Math.abs(Date.now() - this.#asked) < 2000) return
    this.#asked = Date.now()
    queueMicrotask(() => this.send('ubc-time-ask', {}))
  }

  protected render(): void {
    clearTimeout(this.#tick)
    if (this.#hasNewAttributes) {
      this.#hasNewAttributes = this.#hasNewTotal = false
      this.#take({
        now: this.now,
        ends: this.ends,
        left: this.left,
        total: this.total,
        round: this.#time?.round,
      } as TimerTime)
    } else if (this.#hasNewTotal) {
      this.#hasNewTotal = false
      this.#take({ ...this.#time, total: this.total } as TimerTime)
    }
    this.#came = undefined // what comes from now on is not older than this script
    const isOnStage = this.closest('ubc-stage') !== null
    const [chosenLook, finish] = Object.entries(choices).map(([name, words]) => {
      const word = this.getAttribute(name)
      if (word === null || words.includes(word)) return word
      this.warn(`has a wrong ${name}. Use "${words.join('", "')}".`)
      return null
    })
    const look = chosenLook ?? (isOnStage ? 'clock' : 'line')
    const looks = { clock: look === 'clock', line: look === 'line', sentence: look === 'sentence' }
    this.#sortParts()
    // On a stage it takes its place before it has a time, so nothing moves when the time comes.
    this.#strip.hidden = !this.#time && !isOnStage
    this.#strip.style.visibility = this.#time ? '' : 'hidden'
    if (!this.#time) {
      const isOther = look !== this.#needs
      if (isOnStage && (isOther || this.#isMoved)) {
        this.#needs = look
        this.#set(looks)
        this.#put(look, true, false, () => (looks.sentence ? this.#putSentence(true) : this.#putParts(true, false)))
        if (isOther) this.send('ubc-refit', null)
      }
      return
    }
    if (!isOnStage && this.#whole < 20 * 60 * minute && !this.exception && !this.querySelector('form, [data-ubc-more]'))
      this.warn(
        'has no form for more time (WCAG 2.2.1). Add one, or exception="open" when nothing closes. See "live" and "essential" in the docs.',
      )

    const left = this.#left()
    const isRunning = this.#isRunning
    const isUp = !left
    const isNewlyUp = isUp && !this.#isUp
    this.#isUp = isUp
    const isLast = !isUp && isRunning && left <= minute && this.#whole > minute
    const isHid = isHidden && !isUp
    const due = this.#warnings.filter((warning) => warning >= left)
    if (isNewlyUp) this.#voice.say(() => ['Time is up.'])
    else if (due.length && isRunning) {
      this.#warnings = this.#warnings.filter((warning) => warning < left)
      this.#voice.say(() => this.#warning(due.at(-1)!))
    }

    const states = {
      ...looks,
      last: isLast,
      paused: !isUp && !isRunning,
      up: isUp,
      hid: isHid,
      large: isUp && isOnStage && finish !== 'quiet',
    }
    // The page as it is before anything changes. A tick measures nothing.
    const isChange = this.#isMoved || !this.#needs.startsWith(`${Object.values(states)}`)
    const before: Before = {
      y: scrollY,
      focus: isChange ? this.#focusBelow() : undefined,
      // Before the first drawing the strip has no place yet, so its end says nothing. The page has the same height as before the script.
      end: isChange && this.#needs && !isOnStage ? this.#endAbove() : undefined,
      isInStrip: this.#strip.classList.contains('stays') && this.#strip.contains(this.#controls),
    }
    const more = this.querySelector('[data-ubc-more]')
    const moreFrom = isChange ? more?.getBoundingClientRect() : undefined
    this.#set(states)

    this.#figures.hidden = isUp || isHid
    setText(this.#figures, figures(left))
    this.#figures.ariaLabel = `${inWords(left)} left`
    this.#line.hidden = this.#figures.hidden || !this.#total
    this.#line.style.inlineSize = `${(left / this.#whole) * 100}%`
    const said = isUp
      ? 'Time is up'
      : this.#news ||
        (isLast
          ? 'Last minute'
          : isHid
            ? isRunning
              ? 'Time hidden'
              : 'Paused, time hidden'
            : isRunning
              ? 'left'
              : 'Paused')
    const isSentence = looks.sentence
    const hasFigures = !this.#figures.hidden
    setText(
      this.#lead,
      !isSentence || !hasFigures || said === 'left' ? '' : said === 'Paused' ? 'Paused, with' : `${said}.`,
    )
    setText(this.#words, !isSentence ? said : hasFigures ? 'left.' : `${said}.`)
    setText(this.#digits, this.#figures.textContent)
    setText(this.#button, isHid ? 'Show the time' : 'Hide the time')
    if (isOnStage) this.#tellStyles(this.#line.hidden ? 0 : left / this.#whole)

    for (const part of this.#atEnd.assignedElements() as HTMLElement[])
      if (part.hidden === isUp && (isUp || !part.matches(':focus-within'))) part.hidden = !isUp // each write is a change for the stage
    this.#figures.classList.toggle('long', this.#figures.textContent.length > 5)
    const isClock = looks.clock && !isOnStage
    if (!isClock) this.#isPast = false
    const isFace = isClock && !this.#isPast
    const place = () => {
      if (isSentence) this.#putSentence(said === 'left' || (isHid && isRunning))
      else this.#putParts(isOnStage, isFace)
    }
    place()

    if (isRunning && !isUp) this.#tick = setTimeout(() => this.changed(), left % 1000 || 1000)
    const needs = `${Object.values(states)}${said}${this.#figures.textContent.length}`
    const isOther = needs !== this.#needs
    this.#needs = needs
    if (isOther) this.#thin = 0
    if (isOther || this.#isMoved) this.#put(look, isOnStage, isFace, place, before)
    if (moreFrom?.height && Math.abs(more!.getBoundingClientRect().top - moreFrom.top) > 8) {
      this.#wasAt = moreFrom
      this.#movedAt = performance.now()
    }
    if (isOther) this.send('ubc-refit', null)
    if (isNewlyUp) this.send('ubc-time-up', {})
  }

  /** The styles of a stage read these. `share` is the part of the time that is left. It is 0 without a line, so hidden time does not
   * tell where it is. */
  #tellStyles(share: number): void {
    const hasControl = this.querySelector(controls) !== null
    this.#strip.classList.toggle('still', hasControl) // a button must not move away from a person who goes to it
    this.#strip.classList.toggle('far', !hasControl && share >= 0.5)
    for (const [name, value] of Object.entries({
      share,
      count: this.#figures.textContent.length,
      letters: this.#words.textContent.length,
    }))
      this.#strip.style.setProperty(`--_ubc-${name}`, String(value))
  }

  #set(states: Record<string, boolean>): void {
    for (const [state, isOn] of Object.entries(states)) this.#states[isOn ? 'add' : 'delete'](state)
  }

  #move(): void {
    this.#isMoved = true
    this.changed()
  }

  /** Finds the parts of the app that are only words. theme.css hides them while other words stand in the timer, and they have their own place. */
  #sortParts(): void {
    for (const part of this.children) {
      if (part.slot && part.slot !== 'words') continue
      const isText = !part.matches(controls) && !part.querySelector(controls)
      if (isText === (part.slot === 'words')) continue
      if (isText) part.slot = 'words'
      else part.removeAttribute('slot')
    }
  }

  // The places of the parts. The row always ends with "Hide the time", and it is always the first part of the strip.

  /** The parts of a clock and of a line. In a large clock on a page, all of them are in the row. Else the words of the app are below the strip.
   * Its buttons are too, until the button for more time matters: then they are in the strip. They do not leave it under a person who is on
   * one. On a stage they always stay below. */
  #putParts(isOnStage: boolean, isFace: boolean): void {
    const isOn = (state: string) => this.#states.has(state)
    const isInStrip =
      !isOnStage &&
      !isFace &&
      !this.#isCompact &&
      this.querySelector('[data-ubc-more]') !== null &&
      (isOn('last') ||
        isOn('up') ||
        (this.#controls.parentElement === this.#inStrip && this.querySelector(':focus') !== null))
    // In a column, the words for the end are in the box of the time, which has room. At a large end they are below it.
    const isInTime = isFace || (isOn('tall') && !isOn('large'))
    const parts = isInStrip ? [this.#texts] : [this.#texts, this.#controls]
    fill(isInTime ? this.#timeLeft : this.#inStrip, isInStrip ? [this.#atEnd, this.#controls] : [this.#atEnd])
    fill(this.#row, isFace ? [this.#timeLeft, ...parts] : [this.#timeLeft], this.#button)
    if (!isFace) fill(this.#below, parts)
    this.#sentence.remove()
  }

  /** The words of the app are the start of the sentence, or our words stand in place of them. */
  #putSentence(isUsual: boolean): void {
    fill(this.#usual, [this.#texts, isUsual ? this.#timeLeft : this.#ghost])
    if (isUsual) this.#ghost.remove()
    else fill(this.#sentence, [this.#usual, this.#timeLeft])
    fill(
      this.#row,
      this.#isCompact ? [this.#sentence, this.#atEnd] : [this.#sentence, this.#atEnd, this.#controls],
      this.#button,
    )
    if (this.#isCompact) fill(this.#below, [this.#controls])
    const last = (this.#texts.assignedElements() as HTMLElement[]).findLast((part) => !part.hidden)
    this.#usual.classList.toggle('apart', last !== undefined && !endMark.test(last.textContent.trim()))
  }

  /** Puts the strip at the edges of the window, when nothing of the page is beside it. A width of 100vw would be too wide by a
   * scrollbar. Then it finds whether the strip can stay: it must leave three quarters of the window for the page, and the window
   * must have 30rem. If it is too high only because of the buttons of the app, they go below it. `place` puts all parts in their places again. */
  #put(look: string, isOnStage: boolean, isFace: boolean, place: () => void, before?: Before): void {
    this.#isMoved = false
    this.#place(isOnStage)
    this.#scrolled?.disconnect()
    const [strip, below] = [this.#strip, this.#below]
    strip.classList.toggle('on-stage', isOnStage)
    strip.classList.toggle('on-page', !isOnStage)
    if (isOnStage) {
      // The stage gives the timer its place.
      strip.classList.toggle(
        'alone',
        this.matches('ubc-stage:not(:has(> :not([slot="timer"], [slot="side"], [slot="aside"], [hidden]))) > *'),
      )
      strip.classList.remove('stays', 'face', 'compact')
      strip.style.margin = strip.style.insetBlockStart = this.#inStrip.style.padding = below.style.blockSize = ''
      this.#isCompact = false
      return place()
    }
    const parent = this.parentElement
    // A timer can be in the form of the answers. Then its button for more time sends them too.
    const page = parent?.localName === 'form' ? parent.parentElement : parent
    const area =
      (page === document.body
        ? page
        : page?.localName === 'ubc-app' &&
          !page.querySelector(':scope > [slot="aside"]') &&
          page.shadowRoot?.querySelector('[part="content"]')) || this.#below
    const root = document.documentElement
    const isClock = look === 'clock'
    const isSentence = look === 'sentence'
    // The height of the strip of the clock. Until it has shown, this is its row alone. A guess that is too high would show the strip
    // too early, and then the large clock again.
    const { fontSize } = getComputedStyle(root)
    let bar = this.#thin || 3.75 * parseFloat(fontSize)
    strip.classList.toggle('face', isFace)
    // The strip and .below are together as high as the large clock, so the page does not move.
    const keepRoom = () => {
      below.style.blockSize = isClock && !isFace ? `${this.#tall - bar}px` : ''
    }
    keepRoom()

    const [outer, inner] = [area.getBoundingClientRect(), below.getBoundingClientRect()]
    const above = parseFloat(getComputedStyle(area).paddingTop)
    const [left, right] = [inner.left - outer.left, outer.right - inner.right]
    // Where the strip starts with no margin, also while it stays at the top. The margins of the app's
    // parts stay in .below (flow-root), so its top shows this. A margin that goes for a moment would scroll the page in Safari.
    const { marginTop, marginBottom } = getComputedStyle(strip)
    const start = inner.top - parseFloat(marginBottom) - strip.getBoundingClientRect().height - parseFloat(marginTop)
    // With nothing above it, it goes up to the header. A sentence is ordinary words of the page.
    const top = !isSentence && start - outer.top - above < 1 ? above : 0
    strip.style.marginTop = top ? `${-top}px` : ''
    strip.style.marginInline = `${-left}px ${-right}px`
    // A strip that is only as wide as the content brings its own space.
    this.#inStrip.style.paddingInline = area === below ? '' : `${left}px ${right}px`

    // Two strips would cover each other, so only the first timer that shows can stay.
    const first = this.#all().find((each) => !each.closest('ubc-stage') && each.#strip.getClientRects().length > 0)
    // A sentence stays in the last minute and at the end, and as long as a person is on a button in it.
    const canStay =
      first === this &&
      (!isSentence || this.matches(':is(:state(last), :state(up))') || (this.#stays && this.matches(':focus-within')))
    /** The height of the strip, with or without the buttons of the app. A sentence of more lines counts as one line, as in the last minute.
     * So the buttons have one place from the start. */
    const emptyAbove = (words: number) => Math.max(0, this.#usual.getBoundingClientRect().height - words)
    const measure = (isCompact: boolean) => {
      this.#isCompact = isCompact
      strip.classList.toggle('compact', isCompact)
      place()
      return (
        strip.getBoundingClientRect().height -
        (isSentence ? emptyAbove(parseFloat(getComputedStyle(this.#sentence).lineHeight)) : 0)
      )
    }
    strip.classList.toggle('stays', !isFace)
    // The window without the keyboard of a phone, which must not move the buttons.
    const most = innerHeight / 4
    if (measure(false) > most && !isFace && measure(true) > most) measure(false)
    const height = strip.getBoundingClientRect().height
    // The empty lines above our words go out of the window when the sentence stays.
    const empty =
      this.#timeLeft.parentElement === this.#sentence ? emptyAbove(this.#timeLeft.getBoundingClientRect().height) : 0
    if (isFace) this.#tall = height
    else {
      bar = height - empty
      if (isClock) this.#thin = height
      keepRoom()
    }
    const stays = canStay && bar <= most && visualViewport!.height >= Math.max(4 * bar, 30 * parseFloat(fontSize))
    strip.style.insetBlockStart = stays && empty ? `${-empty}px` : ''
    strip.classList.toggle('stays', stays && !isFace)
    if (!first || first === this) root.style.setProperty(room, stays ? `${bar + extra}px` : '')
    if (isClock) this.#watchScroll(stays, bar)
    if (stays !== this.#stays) {
      this.#stays = stays
      for (const each of this.#all()) if (each !== this) each.#move()
    }
    // A browser can move the page itself when something in it grows, and it does that after this frame.
    if (stays && before?.focus) requestAnimationFrame(() => this.#uncover(before.focus!))
    // The page stays in its place. Safari does nothing for this. Chrome does, but with a clock it goes wrong: the parts change places, the
    // height stays the same, and Chrome scrolled the page to its top. Firefox does when the timer is in sight: it follows each measure above, and
    // did not always come back, so a button with the focus went under the strip.
    const moved = !before
      ? 0
      : before.end === undefined
        ? before.y - scrollY
        : below.getBoundingClientRect().bottom - before.end
    if (moved && (isClock || before!.end === undefined || !CSS.supports('overflow-anchor', 'auto')))
      scrollBy({ top: moved, behavior: 'instant' })
    // The buttons left the strip that stays, under a person who is on one. A person who scrolls does not cause this.
    if (before?.isInStrip && !strip.contains(this.#controls))
      this.querySelector(':focus')?.scrollIntoView({ block: 'nearest', behavior: 'instant' })
  }

  /** Chooses the layout of a "clock" and a "line" in the slot of a stage. The stage gives the timer its place, so the styles do the rest.
   * The states `placed`, `tall`, `across`, `alone` and `half` are only for the styles above, and not for a page: they can change. */
  #place(isOnStage: boolean): void {
    const isPlaced = isOnStage && this.slot === 'timer' && !this.#states.has('sentence')
    // A tall part fills its place, so it shows how large the place is. `alone` waits until that is known: it has a padding, and Firefox can
    // keep the container sizes of a padding that was there for a moment.
    this.#set({ placed: isPlaced, tall: isPlaced, across: false, half: false })
    if (!isPlaced) return this.#set({ alone: false })
    // A clock beside a question is at most 64% of the window wide, and a line at most 50% high. With no question it is larger than both,
    // also with a line below it or a side. In a small window it is only as high as its words, and never alone.
    const isAlone =
      getComputedStyle(this).containerType === 'size' &&
      this.clientWidth > 0.7 * innerWidth &&
      this.clientHeight > 0.55 * innerHeight
    const isTall = isAlone || this.#states.has('clock') || this.#states.has('large')
    this.#set({ tall: isTall, across: !isTall, alone: isAlone, half: isTall && !isAlone && this.#states.has('line') })
    // A width in em is the same at each size.
    if (isTall && this.#isUp && this.#words.offsetWidth)
      this.#strip.style.setProperty(
        '--_ubc-wide',
        String(this.#words.offsetWidth / parseFloat(getComputedStyle(this.#words).fontSize)),
      )
  }

  /** The large clock shows while a part of it is in sight below a strip of this height. After that the strip shows, if it can stay. */
  #watchScroll(stays: boolean, bar: number): void {
    const show = (isPast: boolean) => {
      if (this.#isPast === isPast) return
      this.#isPast = isPast
      this.#move()
    }
    if (!stays) return show(false)
    // It looks at the end of the clock, and at all of the page below: a page can go from the top to the end in one step.
    this.#scrolled = new IntersectionObserver(([entry]) => show(!entry!.isIntersecting), {
      rootMargin: `${-Math.floor(bar)}px 0px 1000000px`,
    })
    this.#scrolled.observe(this.#below)
  }

  /** Where the timer ends in the window, when the page scrolled past it. */
  #endAbove(): number | undefined {
    const { bottom } = this.#below.getBoundingClientRect()
    return bottom < Math.max(0, this.#strip.getBoundingClientRect().bottom) ? bottom : undefined
  }

  /** The part of the page with the focus, when it is not wholly under the strip, and how far below the strip it starts. */
  #focusBelow(): FocusBelow | undefined {
    const part = document.activeElement
    if (!part || part === document.body || this.contains(part) || part.closest('dialog[open]')) return undefined
    const bottom = Math.max(0, this.#strip.getBoundingClientRect().bottom)
    const box = part.getBoundingClientRect()
    return box.bottom > bottom ? { part, distance: box.top - bottom, stripBottom: bottom } : undefined
  }

  /** The page scrolls by as much as the strip came over the part with the focus, and by no more than the strip grew: the rest is
   * the person, who scrolls. The browser would do this only when the focus moves. In a tall field, the line that a person writes in
   * stays in sight too. */
  #uncover({ part, distance, stripBottom }: FocusBelow): void {
    if (part !== document.activeElement) return
    const [box, strip] = [part.getBoundingClientRect(), this.#strip.getBoundingClientRect()]
    if (box.right <= strip.left || box.left >= strip.right) return
    const hidden = Math.min(Math.min(distance, extra) - (box.top - strip.bottom), strip.bottom - stripBottom)
    if (hidden > 0) scrollBy({ top: -hidden, behavior: 'instant' })
  }

  /** The words are asked for when they are said. In a tab that was in the background, that can be much later. */
  #warning(due: number): Words {
    const left = this.#left()
    const words = `${inWords(due - left < 2000 ? due : left)} left.`
    const more = this.querySelector('[data-ubc-more]')
    return more ? [`${words} To get more time, press “`, { theirs: more.textContent.trim() }, '”.'] : [words]
  }
}
