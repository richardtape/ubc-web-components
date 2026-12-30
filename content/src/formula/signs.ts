// Looks at the signs beside each other, before Temml draws them: a script with no braces, and the commas of a number.
import { Wrong } from '../physics.ts'

/** What Temml reads: a sign, or a command with its parts. */
export type Part = {
  type?: string
  text?: string
  name?: string
  family?: string
  base?: Part
  sup?: Part
  sub?: Part
  body?: unknown
  loc?: { start: number; end: number; lexer: { input: string } }
}

const isDigit = (part?: Part) => part?.type === 'textord' && /^\d$/.test(part.text!)
const touch = (a?: Part, b?: Part) => !!a?.loc && a.loc.end === b?.loc?.start

/** The signs after a script that belong to it for a person: `10` after `^`, and `x` after `^-`. */
function restOf(sign: Part | undefined, text: string, base: Part | undefined): RegExp | null {
  if (isDigit(sign)) return /^\d+/
  if (/^[-−–]$/.test(text)) return /^(?:\d+|[a-zA-Z]|\\(?:lambda|alpha|beta|omega|Delta|[dt]?frac|sqrt)(?![a-zA-Z]))/
  return text === '+' && isDigit(base) ? /^\d+/ : null
}

/** Whether a digit under or over an orbital is followed by the next shell, as the second 2 of `1s^22s^2`. */
const isShell = (sign: Part | undefined, base: Part | undefined, before: Part | undefined, after: string): boolean =>
  isDigit(sign) && /^[spdf]$/.test(base?.text ?? '') && isDigit(before) && /^\d[spdf](?![a-zA-Z])/.test(after)

/** Refuses a `^` or `_` that takes only the first of the signs that a person means. `before` is the part before `base`. */
function checkScript(
  mark: '^' | '_',
  script: Part | undefined,
  base: Part | undefined,
  before: Part | undefined,
): void {
  const sign = script?.type === 'ordgroup' && !script.loc ? (script.body as Part[]).at(-1) : script // after a prime
  const { text = '', loc } = sign ?? {}
  const after = loc?.lexer.input.slice(loc.end) ?? ''
  if (loc && /^[([]$/.test(text))
    throw new Wrong(`a bracket after ${mark} needs braces: write e${mark}{(…)} or e${mark}{…}`)
  const more = isShell(sign, base, before, after) ? null : restOf(sign, text, base)?.exec(after)
  if (loc && more)
    throw new Wrong(
      `more than one sign after ${mark} needs braces: write x${mark}{${text.replace('–', '-')}${more[0]}}${isDigit(sign) ? `, or x${mark}${text} ${more[0]} with a space` : ''}`,
    )
}

/** What a part adds to a number: a digit, a comma or a point, or the digit under an index. */
function signOf(part: Part | undefined): string {
  if (isDigit(part) || (part && !part.base && /^[,.]$/.test(part.text ?? ''))) return part!.text!
  return isDigit(part?.base) ? part!.base!.text! : ''
}

/** Temml makes one number of `1,2`. We keep that only when three digits follow each comma of the run. */
function endNumber(all: Part[], run: string, commas: number[]): void {
  const isNumber = /^\d{1,3}(?:,\d{3})+(?:\.\d*)?,?$/.test(run)
  for (const at of commas)
    if (!isNumber) delete all[at]!.loc
    else if (isDigit(all[at + 1]) || isDigit(all[at + 1]?.base)) all[at] = { type: 'ordgroup', body: [all[at]] }
}

/** In the physics package, `\\div` is a divergence. */
function checkDivergence(part: Part | undefined): void {
  if (part?.text === '\\div' && part.family === 'open')
    throw new Wrong('a \\div needs something before it. For a divergence, write \\nabla\\cdot')
}

/** Looks at the signs beside each other. Temml makes one number of `1,2`, and we do so only when three digits follow each comma. */
export function checkSigns(all: Part[]): void {
  let run = ''
  let commas: number[] = []
  for (let i = 0; i <= all.length; i++) {
    const part = all[i]
    const { base, sup, sub } = part ?? {}
    // `x^10` is x¹0 in LaTeX, `e^-x` is e⁻x, and `e^(x)` has only a bracket up. Nobody means that. `e^-` before a space, a sign or
    // most commands is an electron. In `1s^22s^2`, the second 2 begins a shell.
    checkScript('^', sup, base, all[i - 1])
    checkScript('_', sub, base, all[i - 1])
    checkDivergence(part)
    const sign = signOf(part)
    if (!sign || (i && !touch(all[i - 1], base ?? part))) {
      endNumber(all, run, commas)
      run = ''
      commas = []
    }
    if (sign === ',' && run) commas.push(i)
    run += sign
  }
}
