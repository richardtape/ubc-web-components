export type Use = { name: string; fallback: string | undefined }

const tidy = (css: string) => css.replace(/\s+/g, ' ').trim()

/** Every `var(--ubc-…)`, or with the prefix of an extra, in the text, the ones inside a fallback included. */
export function uses(text: string): Use[] {
  const found: Use[] = []
  for (const match of text.matchAll(/var\(\s*(--[a-z]+-[\w-]+)\s*/g)) {
    const start = match.index + match[0].length
    let depth = 1
    let end = start
    while (end < text.length && depth > 0) {
      if (text[end] === '(') depth++
      if (text[end] === ')') depth--
      end++
    }
    const rest = text.slice(start, end - 1)
    found.push({ name: match[1]!, fallback: rest.startsWith(',') ? tidy(rest.slice(1)) : undefined })
  }
  return found
}

/** The names that are used but can end with no value. `uses` also returns the ones inside a fallback, so each is checked. */
export const undefinedUses = (text: string, base: Set<string>) =>
  uses(text)
    .filter((use) => !base.has(use.name) && !use.fallback)
    .map((use) => use.name)

/** The names that a stylesheet declares. */
export const declared = (css: string) =>
  [...css.replace(/\/\*[\s\S]*?\*\//g, '').matchAll(/(?<=[{;]\s*)(--[\w-]+)\s*:/g)].map((m) => m[1]!)

/** The list of values in the comment of theme.css: `--ubc-name | fallback | what it is`. */
export const documented = (css: string) =>
  new Map([...css.matchAll(/^\s*(--[a-z]+-[\w-]+) \| (.+?) \| (.+)$/gm)].map((m) => [m[1]!, tidy(m[2]!)]))
