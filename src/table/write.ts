// The small changes that several parts make in the table of a page.

/** Sets an attribute only when it is new, so the page and a screen reader see no change that is not one. */
export function setAttribute(part: Element, name: string, value: string | undefined): void {
  if (value === undefined) part.removeAttribute(name)
  else if (part.getAttribute(name) !== value) part.setAttribute(name, value)
}

/** Puts all that is in a cell into a part, and the part into the cell. */
export function wrap(cell: Element, part: Element): void {
  part.append(...cell.childNodes)
  cell.append(part)
}
