// The room that the page keeps free at its top for the strip of ubc-timer.

/** The height that the strip covers, and `extra`. theme.css keeps it free for what gets the focus. */
const room = '--ubc-timer-room'
/** The free space below the strip, in px. A browser scrolls only to the small input of a choice, so this has room for a label of three
 * lines and its ring. */
export const extra = 48

/** Keeps room for a strip of this height, in px. Without a height, the page keeps none. */
export const keepRoom = (height?: number): void =>
  document.documentElement.style.setProperty(room, height === undefined ? '' : `${height + extra}px`)
