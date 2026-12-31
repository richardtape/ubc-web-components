// The styles of ubc-writing in its shadow root. theme.css has the look of the textarea and of the tools.
import { quietButton } from '../quiet.ts'

/** The styles of the count, the frame and the offer. */
export const writingStyles = `
  :host { display: block; position: relative }
  .count { margin: 0; color: var(--ubc-color-muted); font-size: var(--ubc-text-s); font-variant-numeric: tabular-nums; text-align: end }
  .near { color: var(--ubc-color-text); font-weight: 700 }
  .over { color: var(--ubc-color-bad); font-weight: 700 }
  /* With no tools, the frame is not there for the page. theme.css has the look of the tools and of the textarea in it. */
  .frame:not(.tools) { display: contents }
  .tools, .tools slot { display: flex; flex-wrap: wrap; align-items: center; justify-content: end; gap: 0.125rem }
  /* ubc-speak sets --_writing-start, -end, -rest and -room while a person speaks. Then it has the whole row. */
  .tools [name="tools"] { display: var(--_writing-start, flex); justify-content: start; margin-inline-end: auto }
  .tools [name="tools-end"] { display: var(--_writing-end, flex) }
  .tools slot { flex: var(--_writing-room, 0 1 auto); min-inline-size: 0; max-inline-size: 100% }
  .tools .count { display: var(--_writing-rest, block); padding-inline: 0.25rem }
  .framed {
    padding: 0.25rem;
    border: var(--ubc-control-edge-width, 2px) solid var(--_writing-edge, var(--ubc-control-edge, var(--ubc-color-control)));
    border-radius: calc(var(--ubc-control-radius, var(--ubc-radius)) + 0.5rem);
    outline: var(--_writing-ring, none);
    outline-offset: 2px;
    background: var(--ubc-control-background, var(--ubc-color-page));
  }
  .framed :is([name="added"], [name="box"]) { display: block; flex: 1 0 100%; min-inline-size: 0 }
  .frame:not(.added) [name="added"] { display: none } /* or it is an empty row */
  .words [name="box"] { flex-basis: calc(100% + 0.5rem); max-inline-size: none; margin: -0.25rem -0.25rem 0.125rem; border-block-end: 1px solid var(--ubc-color-line) }
  .added [name="box"] { margin-block-start: 0 }
  .line { --_tool-radius: 2rem; border-radius: calc(var(--ubc-control-radius, var(--ubc-radius)) + 1.5rem) }
  .line:not(.long) { flex-wrap: nowrap }
  .line [name="box"] { display: var(--_writing-rest, block) }
  .line:not(.long) [name="box"] { flex: 1 1 0 }
  .line:not(.long) [name="tools"] { order: -1 }
  .line:not(.long) :is([name="tools"], [name="tools-end"]) { flex: var(--_writing-room, none); flex-wrap: nowrap }
  .line:not(.long) .count:not(.near, .over) { display: none }
  .offer { margin-block: var(--ubc-space-2) 0 }
  .offer p { margin: 0 0 var(--ubc-space-2) }
  .offer button { margin-block-end: var(--ubc-space-2); margin-inline-end: var(--ubc-space-2) }
  .offer button:disabled { opacity: 0.55; cursor: not-allowed }
  ${quietButton}
`
