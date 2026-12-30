// Reads over what Temml read, before it makes the MathML: it counts the parts, checks the signs and puts each label in its place.
import { Wrong } from '../physics.ts'
import { tooMany } from './reasons.ts'
import { checkSigns, type Part } from './signs.ts'

/** Temml repeats some parts for each level, so 100 characters can ask for more memory than a server has. */
export const most = 20_000

const repeats: Record<string, number> = { cancelto: 4, lap: 2 }

/** Puts a label where its command says: over or under its base, and never beside it as a power or an index. Temml does so only for some. */
function placeLabels(group: { stack?: boolean; base?: { type?: string } }): void {
  const { base } = group
  if (group.stack && base) base.type = 'op' // `\overset` over a letter was a power
  if (base?.type !== 'horizBracket') return // `\underbrace{a}^{b}`, and `\overbrace{a}_{b}`
  group.stack = true
  group.base = { type: 'op', limits: true, alwaysHandleSupSub: true, body: [base] } as object
}

/** Whether Temml read a `\\\\` here. */
export const isNewLine = (part?: Part) => part?.type === 'cr'

/** Takes a new line away from the end of each cell. The last one in `equation` does nothing. */
function dropLastLines(rows: Part[][]): void {
  for (const { body: cell } of rows.flat()) while (Array.isArray(cell) && isNewLine(cell.at(-1))) cell.pop()
}

/** How many cells a table has. Each short row becomes as long as the longest. A part that is no table has none. */
const cellsOf = (type: string | undefined, rows: unknown): number =>
  type === 'array' && Array.isArray(rows)
    ? rows.length * Math.max(0, ...(rows as unknown[][]).map((row) => row.length))
    : 0

/** Counts the parts that Temml will make from what it read, and stops at the limit. Temml can hold one part in two places, and then the
 * work doubles at each level, so the count must not wait for its end. `times` says how often Temml makes this part. On its way, it puts each
 * label in its place, and refuses what would be another equation. */
export function countParts(found: unknown, count: { left: number }, times = 1): void {
  if (typeof found !== 'object' || !found) return
  if (Array.isArray(found)) {
    checkSigns(found)
    for (const each of found) countParts(each, count, times)
    return
  }
  const { type, body } = found as Part
  if (type === 'cr') throw new Wrong('a new line works only in aligned, cases or a matrix')
  if (type === 'array') dropLastLines(body as Part[][])
  count.left -= times * (1 + cellsOf(type, body))
  if (count.left < 0) throw new Wrong(tooMany)
  for (const [name, value] of Object.entries(found))
    if (name !== 'loc' && name !== 'token') countParts(value, count, times * (repeats[type ?? ''] ?? 1))
  if (type === 'supsub') placeLabels(found)
}
