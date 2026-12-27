/** Which sides of a box hide more: what the attribute `data-more` says while the box scrolls. `start` is the left side, and the right side in a box that reads from right to left. */
export function moreOf(box: HTMLElement): '' | 'start' | 'end' | 'both' {
  // From right to left, a browser counts down from 0. So the distance from the start has no sign.
  const before = Math.abs(box.scrollLeft)
  const after = box.scrollWidth - box.clientWidth - before
  return before > 1 ? (after > 1 ? 'both' : 'start') : after > 1 ? 'end' : ''
}

/** Writes it on the box, for the fade. The same value again changes nothing. */
export function setMore(box: HTMLElement, more: string): void {
  if (!more) delete box.dataset.more
  else if (box.dataset.more !== more) box.dataset.more = more
}

/** The size in px of maths that is too wide for a projector, for the styles. fit.ts finds it. */
export const fitName = '--_formula-fit'

/** On an ordinary page wide maths scrolls. So an equation that left a stage has its own size again. */
export function unfit(box: HTMLElement): void {
  if (box.style.getPropertyValue(fitName)) box.style.removeProperty(fitName)
}

/** The size in px for paper. Only the rules for print read it, so nothing on the screen changes. */
export const paperName = '--_formula-paper'
/** The room for maths on paper, in px. A4 and Letter have about 700 between ordinary margins, and a number needs some of it. */
const paper = 600

/** Paper cannot scroll, so wide maths becomes smaller there. The window can be a phone, where a look is smaller than on paper. So this
 * begins under 600 px, and gives such maths the size that it has now.
 * Firefox does not draw an index under 10.7 px, so half the size is not half the width. So it tries each size, and measures again. It
 * all happens at once, so nobody sees it. In each step it reads all, and then writes. */
export function fitPaper(boxes: HTMLElement[]): void {
  const all = boxes
    .map((box) => {
      const line = box.firstElementChild as HTMLElement
      return {
        box,
        line,
        left: box.scrollLeft,
        width: line.offsetWidth,
        size: parseFloat(getComputedStyle(line).fontSize),
      }
    })
    .filter(({ width }) => width > 450)
  for (let step = 0; step < 5; step++) {
    for (const each of all) if (each.width > paper) each.line.style.fontSize = `${(each.size *= paper / each.width)}px`
    for (const each of all) each.width = each.line.offsetWidth
  }
  for (const { box, line, size } of all) {
    line.style.fontSize = ''
    box.style.setProperty(paperName, `${size}px`)
  }
  for (const { box, left } of all) box.scrollLeft = left // smaller maths had less to scroll
}
