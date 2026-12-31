// What the app put in the slots of ubc-app: which links there are, which landmark a part is, and which changes of the page count.

/** The links in this part of the `nav` slot: the part itself, or the links in a group. */
export const linksOf = (each: Element) => (each instanceof HTMLAnchorElement ? [each] : [...each.querySelectorAll('a')])

/** Whether this is or has a part that changes the frame when it arrives or goes: the main landmark, or a band. A text has no such methods. */
const isOrHasWanted = (node: Node & { matches?: Element['matches']; querySelector?: ParentNode['querySelector'] }) =>
  node.matches?.('main, [role="main"], [data-ubc-band]') || node.querySelector?.('main, [role="main"], [data-ubc-band]')

const isInHeader = (node: Node) =>
  (node instanceof Element ? node : node.parentElement)?.closest('[slot="nav"], [slot="bar"]') != null

/** Whether a change in the page can move the mark, the links, the app's thing in the bar, the main landmark or a band. Most changes of the content cannot, so they cost little. */
export const matters = ({ target, attributeName, addedNodes, removedNodes }: MutationRecord) =>
  ['role', 'data-ubc-band'].includes(attributeName!) ||
  isInHeader(target) ||
  [...addedNodes, ...removedNodes].some(isOrHasWanted)

/** Makes this part a landmark with a name, unless its slot is empty or the page put its own landmark of that kind there. */
export function landmark(part: Element, kind: string, name: string | null, slotted: Element[]): void {
  const selector = `${part.localName}, [role="${kind}"]`
  const isNone = !slotted.length || slotted.some((each) => each.matches(selector) || each.querySelector(selector))
  part.role = isNone ? 'none' : null
  part.ariaLabel = isNone ? null : name // a name would cancel the role "none"
}
