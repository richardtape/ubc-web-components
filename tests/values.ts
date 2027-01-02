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

/** The list of values, as in src/theme/values.txt: `--ubc-name | fallback | what it is`. */
export const documented = (css: string) =>
  new Map([...css.matchAll(/^\s*(--[a-z]+-[\w-]+) \| (.+?) \| (.+)$/gm)].map((m) => [m[1]!, tidy(m[2]!)]))

/** Splits at each comma that is in no bracket. */
function splitArguments(text: string): string[] {
  const parts = ['']
  let depth = 0
  for (const sign of text) {
    if (sign === '(') depth++
    if (sign === ')') depth--
    if (sign === ',' && !depth) parts.push('')
    else parts[parts.length - 1] += sign
  }
  return parts.map(tidy)
}

/**
 * A fallback of content.css as it is with the default look, and with theme.css. Each private value is its own fallback, or what `css` gives it.
 * A colour of the page needs no fallback, and 0% of a colour in another one leaves the other one.
 */
export function withoutLooks(text: string, css: string): string {
  const call = /([\w-]+)\(/.exec(text)
  if (!call) return text
  const start = call.index + call[0].length
  let end = start
  for (let depth = 1; depth; end++) depth += text[end] === '(' ? 1 : text[end] === ')' ? -1 : 0
  const parts = splitArguments(text.slice(start, end - 1))
  const [name = '', fallback] = parts
  const settled = (part: string) => withoutLooks(part, css)
  let made = `${call[1]}(${parts.map(settled).join(', ')})`
  if (call[1] === 'var' && name.startsWith('--_'))
    made = settled(fallback ?? new RegExp(`[{;]\\s*${name}:\\s*([^;}]+)`).exec(css)![1]!)
  else if (call[1] === 'var' && name.startsWith('--ubc-color-')) made = `var(${name})`
  else if (call[1] === 'color-mix' && settled(parts[1]!).endsWith(' 0%')) made = settled(parts[2]!)
  return text.slice(0, call.index) + made + settled(text.slice(end))
}
