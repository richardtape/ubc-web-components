// Moves the sign of a charge that stands on a line to a clear place near its atom.
import { bestPlace, boxOf, nearest, type Box } from './boxes.ts'
import type { Label, Raw, Text } from './letters.ts'

/** Changes `texts` and `boxes`, which have one entry for each label. */
export function moveCharges(raw: Raw, labels: readonly Label[], texts: Text[], boxes: Box[]) {
  // A plus on a line looks like another sign, and nobody sees a minus there. Beside another atom, it is the charge of that one. So the
  // sign goes to a place that is clear and near its own atom, on any side. It stays at the top right when it can.
  const isLettered = new Set(labels.map(({ atom }) => atom))
  const points = raw.at.flatMap(([x, y], atom) =>
    isLettered.has(atom) ? [] : [{ left: x, right: x, top: y, bottom: y }],
  )
  for (const [i, { what, atom }] of labels.entries())
    if (what === 'charge') {
      const text = texts[i]!
      const mine = boxes.filter((_, other) => labels[other]!.atom === atom && other !== i)
      // A sign goes less than 60 from here, so what is farther does not count.
      const others = [...boxes.filter((_, other) => labels[other]!.atom !== atom), ...points].filter(
        (each) => nearest(boxes[i]!, [each]) < 60,
      )
      const places: { text: Text; cost: number }[] = []
      for (let right = -26; right <= 26; right++)
        for (let lower = -20; lower <= 20; lower++) {
          const moved = { ...text, x: text.x + right - 8, y: text.y + lower }
          const gap = nearest(boxOf(moved), mine)
          if (gap < 9 && gap + 2 < nearest(boxOf(moved), others))
            places.push({ text: moved, cost: gap + Math.hypot(right - 8, lower) / 4 })
        }
      places.sort((a, b) => a.cost - b.cost)
      texts[i] = bestPlace(
        raw,
        [...places.map((each) => each.text), text],
        boxes.filter((_, other) => other !== i),
        2,
      )
      boxes[i] = boxOf(texts[i])
    }
}
