// The layout reader of ubc-plot: the values of one place in large type, and a slider that goes through the places.
import { plain, setWords, type Words } from '../language.ts'
import type { Plotted } from './data.ts'
import {
  add,
  addMark,
  dotsOf,
  lookOf,
  nameOf,
  spreadOf,
  valueAt,
  valueWriter,
  widthOf,
  xsOf,
  xWriter,
  type Settings,
} from './draw.ts'
import { makePart } from './parts.ts'
import { binsOfEach, binWords, numberWords, sumOf } from './sums.ts'

/** `at` is where the place is, when it is a number. */
type Reading = { id: string; at?: number; now: Words; values: [name: Words, value: Words, i?: number][] }

/** Each place, from left to right. The order is the one of `at` in `drawPanel`. */
function readingsOf(p: Plotted, { kind, bins, isTukey, unit, x, y }: Settings): Reading[] {
  const write = valueWriter(unit)
  const writeX = xWriter(p)
  const { series } = p
  if (kind === 'line')
    return xsOf(p).map((x) => ({
      ...(p.x === 'word' ? { id: p.words[x]! } : { id: String(x), at: x }),
      now: [{ theirs: writeX(x) }],
      values: series.map((each, i) => [
        [each.name ? nameOf(each) : 'Value'],
        [valueAt(each, x, write) || 'no value'],
        i,
      ]),
    }))
  if (kind === 'scatter')
    return dotsOf(series).map(({ series: each, x: at, y: value }) => ({
      id: [at, value, each.name].join(),
      at,
      now: [...(x ? [x, ' '] : []), writeX(at)],
      values: [
        [[y ?? 'Value'], [write(value)]],
        ...(series.length > 1 ? [[['Group'], [nameOf(each)]] as [Words, Words]] : []),
      ],
    }))
  if (kind === 'histogram') {
    const bars = sumOf(binsOfEach(series, bins))
    const all = bars.reduce((sum, { count }) => sum + count, 0)
    return bars.map((bar, i) => ({
      id: String(bar.from),
      at: bar.from,
      now: [binWords(bar, i === bars.length - 1)],
      values: [
        [[unit ? { theirs: unit[0]!.toUpperCase() + unit.slice(1) } : 'Count'], [numberWords(bar.count)]],
        [['Part of all'], [`${Math.round((bar.count / (all || 1)) * 100)}%`]],
      ],
    }))
  }
  return series.map((each) => {
    const spread = spreadOf(each, isTukey)
    const words = (say: (spread: NonNullable<ReturnType<typeof spreadOf>>) => string): Words => [
      spread ? say(spread) : 'no value',
    ]
    const range = (from: number, to: number) => `${numberWords(from)} to ${write(to)}`
    return {
      id: each.name,
      now: [nameOf(each)],
      values: [
        [['Middle'], words(({ five }) => write(five[2]))],
        [['Half of the group'], words(({ five }) => range(five[1], five[3]))],
        [['All'], words(({ five }) => range(five[0], five[4]))],
        ...(isTukey
          ? [[['Beyond'], words(({ beyond }) => beyond.map(write).join(', ') || 'none')] as [Words, Words]]
          : []),
      ],
    }
  })
}

/** Makes the parts once, so the slider keeps the focus and a drag goes on. `onStep` draws the picture. */
export function makeReader(onStep: () => void) {
  const [read, large, list, slide, status] = [
    makePart('read', 'div'),
    makePart('now'),
    makePart('', 'dl'),
    makePart('slide', 'div'),
    makePart('voice', 'div'),
  ]
  const input = document.createElement('input')
  const name = document.createElement('label')
  let readings: Reading[] = []
  /** The name of the place, and then each value. */
  let parts: HTMLElement[] = []
  let at = 0

  /** Such as "July: Vancouver 18 °C, Winnipeg 20 °C". */
  const sentence = ({ now, values }: Reading): Words => [
    ...now,
    ': ',
    ...values.flatMap(([name, value], i) => [i ? ', ' : '', ...name, ' ', ...value]),
  ]
  const wordsOf = ({ now, values }: Reading) => [now, ...values.map(([, value]) => value)]
  const show = () => {
    const reading = readings[at]!
    wordsOf(reading).forEach((words, i) => setWords(parts[i]!, words))
    input.value = String(at)
    input.ariaValueText = plain(sentence(reading))
    // A button that is disabled loses the focus, so these only say it.
    for (const [button, step] of buttons) button.ariaDisabled = String(!readings[at + step])
  }
  const go = (to: number) => {
    at = to
    show()
    onStep()
  }
  const buttons = (
    [
      ['‹', -1],
      ['›', 1],
    ] as const
  ).map(([words, step]) => {
    const button = document.createElement('button')
    setWords(button, [words])
    button.addEventListener('click', () => {
      if (!readings[at + step]) return
      go(at + step)
      setWords(status, sentence(readings[at]!)) // the slider says its own words, and a button does not
    })
    return [button, step] as const
  })
  const [[before], [after]] = buttons as [[HTMLButtonElement, number], [HTMLButtonElement, number]]
  Object.assign(input, { type: 'range', id: 'at' })
  name.htmlFor = 'at'
  input.addEventListener('input', () => {
    status.textContent = ''
    go(Number(input.value))
  })
  status.role = 'status'
  read.append(large, list)
  slide.append(before, name, input, after, status)

  return {
    read,
    slide,
    get at() {
      return at
    },
    /** Takes new data, and stays at the same place or goes to the nearest one. `place` is what the places are, such as "Month". */
    update(p: Plotted, options: Settings, place: Words, font: string) {
      const was = readings[at]
      status.textContent = '' // the words of the last press are old
      readings = readingsOf(p, options)
      if (was && readings[at]?.id !== was.id) {
        const far = ({ id, at: x }: Reading, i: number) => (id === was.id ? -1 : Math.abs((x ?? i) - (was.at ?? at)))
        const all = readings.map(far)
        at = all.indexOf(Math.min(...all))
      }
      setWords(name, place)
      before.ariaLabel = `${plain(place)} before`
      after.ariaLabel = `${plain(place)} after`
      const rows = readings[0]!.values.map(([title, , i]) => {
        const [row, term, value, words] = [
          makePart('', 'div'),
          makePart('', 'dt'),
          makePart('', 'dd'),
          makePart('', 'span'),
        ]
        if (i !== undefined)
          addMark(add(term, 'svg', { viewBox: '0 0 18 16', class: lookOf(i), 'aria-hidden': 'true' }), i, 9, 8, 5)
        term.append(words)
        row.append(term, value)
        return { row, words, title, value }
      })
      list.replaceChildren(...rows.map(({ row }) => row))
      for (const { words, title } of rows) setWords(words, title)
      // Each part has the room of its longest words, so the page does not move from one place to the next.
      parts = [large, ...rows.map(({ value }) => value)].map((holder, i) => {
        const all = readings.map((reading) => plain(wordsOf(reading)[i]!))
        const wide = all.map((words) => widthOf(words, font))
        holder.dataset.most = all[wide.indexOf(Math.max(...wide))]
        const part = makePart('', 'span')
        holder.replaceChildren(part)
        return part
      })
      input.max = String(readings.length - 1)
      show()
    },
  }
}

/** The reader of one ubc-plot. */
export type Reader = ReturnType<typeof makeReader>
