// Forgets the elements of an iframe that is gone, in each list that all drawings of a page share.
import type { Host } from './host.ts'

type Part = { readonly host: Host }
type List = { keys(): Iterable<Part>; delete(part: Part): boolean }
const lists: List[] = []

/** Gives the list back. From now on `forgetGone` looks at it too. */
export function forgetful<T extends List>(list: T): T {
  lists.push(list)
  return list
}

/** An iframe that is gone tells its elements nothing. Its document has no window then. */
export function forgetGone(): void {
  for (const list of lists)
    for (const part of list.keys()) if (!part.host.element.ownerDocument.defaultView) list.delete(part)
}
