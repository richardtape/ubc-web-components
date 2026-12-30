// The styles of ubc-timer: the strip, the large clock, the sentence, and the three looks on a stage.
import { quietButton } from '../quiet.ts'

// The forms and paragraphs belong to the page, so theme.css styles them.
// The element has no box of its own, so the strip can stay at the top of the whole page. An open menu of ubc-app goes over it.
// A quiet button of the app takes the colour of the strip while it is in it. The line is a border, which forced colours keep.
/** All styles in the shadow root of ubc-timer. */
export const timerStyles = `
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

    /* The looks "clock" and "line" on a stage: see stage.ts. "placed" is both. "tall" is a column, with the figures over the words.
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
