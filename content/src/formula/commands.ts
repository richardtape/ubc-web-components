// The commands that work in another way here: those that we refuse, chemistry, `\mathrm` and physics.
import { chemistry, wordsOf } from '../chemistry.ts'
import { physics, Wrong, type Reader as Tokens } from '../physics.ts'
import { tooMany } from './reasons.ts'

type Reader = Tokens & {
  mode: string
  macros: {
    builtins: Record<string, (reader: { consumeArgs(): object[][] }) => string>
    set(name: string, value: string): void
  }
}

const tagPlace = 'a number goes at the end, as \\tag{2.2}'

/** Each command that makes a command. With one, a short source can grow without an end, so only the space between rows can change. */
function definitions(): Record<string, unknown> {
  const made: Record<string, unknown> = {}
  for (const name of [
    '\\def',
    '\\gdef',
    '\\edef',
    '\\xdef',
    '\\let',
    '\\futurelet',
    '\\global',
    '\\long',
    '\\newcommand',
    '\\renewcommand',
    '\\providecommand',
  ])
    made[name] = (reader: Reader) => {
      let command = reader.popToken()
      if (command.text === '{') {
        command = reader.popToken()
        reader.popToken()
      }
      const value =
        command.text === '\\arraystretch'
          ? reader
              .consumeArgs(1)[0]!
              .map((each) => each.text)
              .reverse()
              .join('')
          : ''
      if (!/^\d*\.?\d+$/.test(value)) throw new Wrong(`it has ${name}, and an equation cannot make commands of its own`)
      reader.macros.set('\\arraystretch', value)
      return ''
    }
  return made
}

/** `\\ce` and `\\pu`, which chemistry.ts reads first. `count` stops a source that writes too much. */
function chemistryCommands(warnings: Set<string>, count: (signs: number) => void): Record<string, unknown> {
  const made: Record<string, unknown> = {}
  for (const name of ['\\ce', '\\pu'])
    made[name] = (reader: Reader) => {
      const words = wordsOf(reader.consumeArgs(1)[0]!)
      // Each `//` doubles the text. Two are enough for each unit that we know.
      if (words.split('//').length > 3) throw new Wrong(tooMany)
      const text = chemistry(
        name,
        words,
        (text) => reader.macros.builtins[name]!({ consumeArgs: () => [[{ text, loc: { start: 0 } }]] }),
        (warning) => warnings.add(warning),
      )
      count(text.length)
      return text
    }
  return made
}

/** `\mathrm{m s^{-2}}` is metres per second squared. With no space it would be milliseconds. */
const mathrm = (reader: Reader) => {
  const all = reader.consumeArgs(1)[0]!
  const isWord = (token?: { text: string }) => /^[a-zA-Z}]$/.test(token?.text ?? '')
  return {
    tokens: [
      { text: '}' },
      ...all.map((each, i) => (each.text === ' ' && isWord(all[i - 1]) && isWord(all[i + 1]) ? { text: '\\,' } : each)),
      { text: '{' },
      { text: '\\mathrm', noexpand: true },
    ],
    numArgs: 0,
  }
}

/** Commands that work in another way here. They are new for each drawing, because Temml changes the object. */
export function commands(warnings: Set<string>): Record<string, unknown> {
  let written = 0
  const count = (signs: number) => {
    if ((written += signs) > 50_000) throw new Wrong(tooMany)
  }
  return {
    // Each equation has its number in one way only. A label has no use without a link to it.
    '\\tag': () => {
      throw new Wrong(tagPlace)
    },
    '\\nonumber': '',
    '\\mbox': '\\text{#1}',
    '\\label': (reader: Reader) => {
      reader.consumeArgs(1)
      return ''
    },
    // It hides the next command from this list.
    '\\noexpand': '',
    // `√25` has no line, so nobody knows where the root ends.
    '√': ({ mode }: Reader) => {
      if (mode === 'math') throw new Wrong('a √ does not say where it ends. Write \\sqrt{…}')
      return { tokens: [{ text: '√', noexpand: true }], numArgs: 0 }
    },
    ...definitions(),
    ...chemistryCommands(warnings, count),
    '\\mathrm': mathrm,
    ...physics(count),
  }
}
