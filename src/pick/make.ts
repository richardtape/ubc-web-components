// Makes one part of the page for ubc-pick.

/** Makes a part with its class, and puts these parts inside it. */
export function make<K extends keyof HTMLElementTagNameMap>(
  tag: K,
  name: string,
  ...inside: Node[]
): HTMLElementTagNameMap[K] {
  const part = document.createElement(tag)
  part.className = name
  part.append(...inside)
  return part
}
