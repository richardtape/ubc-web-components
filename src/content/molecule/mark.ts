// The numbers of the atoms that `mark` asks for.

/** "2-4 7" and "2,3" as places in the list. It says which words it cannot use, and the good ones still work. */
export function markOf(text: string, count: number, warnings: string[]): Set<number> {
  const marked = new Set<number>()
  const missing: string[] = []
  const odd: string[] = []
  for (const each of String(text ?? '')
    .replace(/\s*[-\u2013\u2212]\s*/g, '-')
    .split(/[\s,;]+/)
    .filter(Boolean)) {
    const [, first, last = first] = /^(\d{1,6})(?:-(\d{1,6}))?$/.exec(each) ?? []
    if (!first) {
      odd.push(each)
      continue
    }
    const [low, high] = [Number(first), Number(last)].sort((a, b) => a - b) as [number, number]
    if (low < 1 || high > count) missing.push(each)
    for (let at = Math.max(low, 1); at <= Math.min(high, count); at++) marked.add(at - 1)
  }
  if (missing.length)
    warnings.push(
      `has mark="${missing.slice(0, 5).join(' ')}", but its atoms have the numbers 1 to ${count}. Open "Read as text" to see them.`,
    )
  if (odd.length)
    warnings.push(
      `has a mark that we cannot read: "${odd.slice(0, 5).join(' ').slice(0, 60)}". Write the numbers of atoms, such as mark="2-4 7".`,
    )
  return marked
}
