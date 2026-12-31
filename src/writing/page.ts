// What the parts read in the page: the textarea, its words from the server, `max`, and whether a person speaks. It has no state.

/** The textarea of this element. An app can draw it again, so it is found each time. */
export const textareaOf = (writing: Element): HTMLTextAreaElement | null => writing.querySelector('textarea')

/** The server's words as `value` gives them: `defaultValue` can have `\r\n`, and `value` never has. */
export const fromServer = (textarea: HTMLTextAreaElement): string => textarea.defaultValue.replace(/\r\n?/g, '\n')

/** The setting `max`, or undefined when it is not a whole number above 0. */
export function maxOf(writing: Element): number | undefined {
  const max = Number(writing.getAttribute('max'))
  return Number.isInteger(max) && max > 0 ? max : undefined
}

/** ubc-speak locks the box, from the first word until the words are in it. */
export const isSpoken = (writing: Element): boolean => !!writing.querySelector('ubc-speak:state(locked)')
