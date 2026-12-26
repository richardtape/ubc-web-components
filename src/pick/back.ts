/** Scrolls the page, and each box around the element that scrolls, until the part is where it was. It returns how far it still is from there. */
export function back(host: Element, part: Element, top: number): number {
  const moved = () => part.getBoundingClientRect().top - top
  for (let each: Element | null = host; each; each = each.parentElement) {
    each.scrollBy({ top: Math.round(moved()), behavior: 'instant' }) // Safari scrolls by whole pixels
    if (getComputedStyle(each).position === 'fixed') break // the page behind a dialog does not move it
  }
  return moved()
}
