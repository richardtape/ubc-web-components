// Makes a part of a drawing from words.

/** A `<span>` with a class. Its words go in as text, never as HTML. */
export const span = (name: string, ...inside: (string | Node)[]) => {
  const made = document.createElement('span')
  made.className = name
  made.append(...inside)
  return made
}
