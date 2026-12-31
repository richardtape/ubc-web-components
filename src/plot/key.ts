// The key of ubc-plot: the name of each series, with its line and its shape.
import { setLanguage } from '../language.ts'
import { isPlot, type Kind, type Series } from './data.ts'
import type { View } from './desk.ts'
import { add, addLine, addMark, lookOf } from './draw.ts'

function itemOf(each: Series, i: number, kind: Kind): HTMLElement {
  const [item, name] = [document.createElement('li'), document.createElement('bdi')]
  const svg = add(item, 'svg', {
    viewBox: '0 0 34 16',
    class: `${kind === 'scatter' ? 'clear ' : ''}${lookOf(i)}`,
    'aria-hidden': 'true',
  })
  if (kind === 'line') addLine(svg, i, 'M0 8H34', 14)
  addMark(svg, i, 17, 8, 5)
  name.textContent = each.name
  setLanguage(name, each.lang)
  item.append(name)
  return item
}

/** Fills the key. It hides when the names stand at another place. */
export function drawKey(key: HTMLElement, { kind, layout, series }: View): void {
  // In the reader, the names of the lines are with their values.
  const hasNames = isPlot(kind) && series.length > 1 && layout !== 'panels' && !(layout === 'reader' && kind === 'line')
  key.replaceChildren(...(hasNames ? series.map((each, i) => itemOf(each, i, kind)) : []))

  key.hidden = !key.childElementCount
}
