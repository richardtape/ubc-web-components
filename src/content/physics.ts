// The commands of the physics package that we draw. One can take one, two or three groups in braces, and `\dv{x}` is not `\dv{f}{x}`: so
// each looks at how many there are. Temml's own physics.js does not, and it drew wrong equations. A form that is not here is refused.

type Token = { text: string }
/** The reader of the source. The tokens of `consumeArgs` and `pushTokens` are in reverse order. */
export type Reader = {
  future(): Token
  popToken(): Token
  consumeSpaces(): void
  consumeArgs(count: number): Token[][]
  pushTokens(tokens: Token[]): void
}
/** A mistake with a reason in our words. */
export class Wrong {
  mistake: string
  constructor(mistake: string) {
    this.mistake = mistake
  }
}

const fence = (left: string, inside: string, right: string) => `{\\left${left} ${inside}\\right${right} }`
const bar = '\\vert'
const angles = (...all: string[]) =>
  fence('\\langle', all.map((each) => `{${each}}`).join(`\\middle${bar} `), '\\rangle')
const bra = (inside: string) => fence('\\langle', inside, bar)
const ket = (inside: string) => fence(bar, inside, '\\rangle')
const expected = [angles('#1'), angles('#2', '#1', '#2')]
const outer = [ket('#1') + bra('#1'), ket('#1') + bra('#2')]

/** What each command draws with one, two and three groups. '' is a form that it does not have. */
const forms: Record<string, string[]> = {
  abs: [fence(bar, '#1', bar)],
  vqty: [fence(bar, '#1', bar)],
  norm: [fence('\\Vert', '#1', '\\Vert')],
  pqty: [fence('(', '#1', ')')],
  bqty: [fence('[', '#1', ']')],
  Bqty: [fence('\\{', '#1', '\\}')],
  bra: [bra('#1')],
  ket: [ket('#1')],
  braket: ['', angles('#1', '#2')],
  ev: expected,
  expval: expected,
  mel: ['', '', angles('#1', '#2', '#3')],
  ketbra: outer,
  dyad: outer,
  comm: ['', fence('[', '#1,#2', ']')],
  acomm: ['', fence('\\{', '#1,#2', '\\}')],
  pb: ['', fence('\\{', '#1,#2', '\\}')],
  order: [`\\mathcal{O}${fence('(', '#1', ')')}`],
  eval: [fence('.', '#1', bar)],
  vb: ['\\mathbf{#1}'],
  va: ['\\vec{\\mathbf{#1}}'],
  vu: ['\\hat{\\mathbf{#1}}'],
  qq: ['\\quad\\text{#1}\\quad '],
  dd: [''],
  dv: ['', ''],
  odv: ['', ''],
  fdv: ['', ''],
  pdv: ['', '', ''],
}
/** The sign of each derivative. */
const signs: Record<string, string> = {
  dd: '\\mathrm{d}',
  dv: '\\mathrm{d}',
  odv: '\\mathrm{d}',
  pdv: '\\partial ',
  fdv: '\\delta ',
}

const textOf = (tokens: Token[] = []) =>
  tokens
    .map((each) => each.text)
    .reverse()
    .join('')

/** What stands between `(` and its `)`, or `[` and its `]`. */
function readBrackets(reader: Reader, wrong: Wrong): Token[] {
  const open = reader.popToken().text
  const close = open === '(' ? ')' : ']'
  const all: Token[] = []
  for (let depth = 0, braces = 0; ; ) {
    const token = reader.popToken()
    const { text } = token
    if (text === 'EOF') throw wrong
    if (text === '{') braces++
    if (text === '}') braces--
    if (!braces && text === open) depth++
    if (!braces && text === close && !depth--) return all.reverse()
    all.push(token)
  }
}

/** The commands. `count` hears how many signs each one reads, because a form can double what is in it. */
export function physics(count: (signs: number) => void): Record<string, unknown> {
  const made: Record<string, unknown> = {
    vdot: '\\cdot ',
    cross: '\\times ',
    cp: '\\times ',
    grad: '\\nabla ',
    divergence: '\\nabla\\cdot ',
    curl: '\\nabla\\times ',
    laplacian: '{\\nabla^2}',
    pv: '\\mathcal{P}',
    PV: '\\operatorname{P.V.}',
    qc: ',\\quad ',
    qcc: '\\quad\\text{c.c.}\\quad ',
  }
  for (const name of ['tr', 'Tr', 'rank', 'erf', 'Res']) made[name] = `\\operatorname{${name}}`
  for (const word of [
    'if',
    'then',
    'else',
    'otherwise',
    'unless',
    'given',
    'using',
    'assume',
    'since',
    'let',
    'for',
    'all',
    'even',
    'odd',
    'integer',
    'and',
    'or',
    'as',
    'in',
  ])
    made[`q${word}`] = `\\quad\\text{${word}}\\quad `
  const next = (reader: Reader) => {
    reader.consumeSpaces()
    return reader.future().text
  }
  /** Puts what was read back, each in braces. Then Temml writes it in the places of the form. */
  const give = (reader: Reader, groups: Token[][], form: string) => {
    for (const group of groups.reverse()) {
      count(group.length)
      reader.pushTokens([{ text: '}' }, ...group, { text: '{' }])
    }
    return form
  }
  for (const [name, all] of Object.entries(forms))
    made[name] = (reader: Reader) => {
      const sign = signs[name]
      const shapes = all.flatMap((form, i) => (form || sign ? `\\${name}${'{…}'.repeat(i + 1)}` : []))
      const wrong = new Wrong(`write \\${name} as ${shapes.join(' or ')}`)
      // A star changes only a size.
      while (next(reader) === '*') reader.popToken()
      const times = sign && next(reader) === '[' ? textOf(readBrackets(reader, wrong)) : ''
      const groups: Token[][] = []
      while (next(reader) === '{') groups.push(reader.consumeArgs(1)[0]!)
      // `\ket0` and `\ket\psi`
      if (!sign && !groups.length && /^(?:[a-zA-Z\d]|\\[a-zA-Z]+)$/.test(next(reader)))
        groups.push(reader.consumeArgs(1)[0]!)
      const [first, second, third] = groups
      const power = times && `^{${times}}`
      if (name === 'dd' && groups.length < 2) return give(reader, groups, `${sign}${power}${first ? '{#1}' : ''}`)
      // The bar of `\braket{a|b}`, and `\bra{a}\ket{b}` has one bar, not two.
      if (name === 'braket' && !second && /\||\\mid|\\vert/.test(textOf(first)))
        return give(reader, groups, '\\Braket{#1}')
      if (name === 'bra' && first && next(reader) === '\\ket') {
        reader.popToken()
        return give(reader, groups, '\\braket{#1}')
      }
      if (groups.length > all.length) throw wrong
      const form = all[groups.length - 1]
      if (form) return give(reader, groups, form)
      if (!sign || !first) throw wrong
      // `\pdv{f}{x,y}` has another meaning in another package.
      if (/,/.test(textOf(second ?? first).replace(/\{[^{}]*\}/g, '')) || (third && times && times !== '2')) throw wrong
      return give(
        reader,
        groups,
        third
          ? `\\frac{${sign}^2{#1}}{${sign}{#2}${sign}{#3}}`
          : second
            ? `\\frac{${sign}${power}{#1}}{${sign}{#2}${power}}`
            : `\\frac{${sign}${power}}{${sign}{#1}${power}}`,
      )
    }
  made.qty = (reader: Reader) => {
    const wrong = new Wrong('write \\qty as \\qty(…) or \\qty[…] or \\qty{…}')
    while (next(reader) === '*') reader.popToken()
    const open = next(reader)
    const close = ({ '(': ')', '[': ']', '{': '\\}' } as Record<string, string>)[open]
    if (!close) throw wrong
    const inside = open === '{' ? reader.consumeArgs(1)[0]! : readBrackets(reader, wrong)
    // The package siunitx has another `\qty`.
    if (next(reader) === '{') throw new Wrong('for a number with a unit, write \\pu{5 kg}')
    return give(reader, [inside], fence(open === '{' ? '\\{' : open, '#1', close))
  }
  return Object.fromEntries(Object.entries(made).map(([name, value]) => [`\\${name}`, value]))
}
