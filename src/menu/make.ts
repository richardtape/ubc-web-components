// Makes one part of the page for ubc-menu.

/** Makes a part, and puts these parts inside it. Its class is the name after `ubc-menu-`. */
export function make<K extends keyof HTMLElementTagNameMap>(
  tag: K,
  name: string,
  ...inside: Node[]
): HTMLElementTagNameMap[K] {
  const part = document.createElement(tag)
  if (name) part.className = `ubc-menu-${name}`
  part.append(...inside)
  return part
}
