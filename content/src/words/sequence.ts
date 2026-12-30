// The words of a sequence: who takes part, and each message, note and frame in its order.

import type { Models } from '../words.ts'
import { namesOf } from './boxes.ts'
import { html, read, toHtml } from './label.ts'
import { after, bold, item, listOf, noCase, titleOf, withoutIf } from './list.ts'
import { missing } from './missing.ts'

type Sequence = Models['sequence']

const kinds: Record<string, string> = {
  participant: '',
  actor: 'a person',
  boundary: 'a boundary',
  control: 'a control',
  entity: 'an entity',
  database: 'a database',
  collections: 'a collection',
  queue: 'a queue',
}
type Statement = Sequence['statements'][number]
type Message = Extract<Statement, { kind: 'message' }>

/** How an arrow looks, when it is not a plain one. A reverse arrow has its head at the first participant, so the message goes the other way. */
function arrowOf(arrow: string, isMixed: boolean): { look: string; isBoth: boolean; isReverse: boolean } {
  const isDotted = arrow.includes('dotted')
  const shape = arrow
    .replace(/^bidirectional_(?:solid|dotted)$/, 'both')
    .replace(/_dotted$/, '')
    .replace(/^dotted/, 'solid')
  const dots = isDotted && isMixed ? 'dotted ' : ''
  const half = /^(solid|stick)(?:_arrow)?_(top|bottom)(_reverse)?$/.exec(shape)
  const an = dots ? 'a dotted' : 'an'
  if (half)
    return {
      look: `the ${half[2]} half of ${an} ${half[1] === 'stick' ? 'open ' : ''}arrow`,
      isBoth: false,
      isReverse: !!half[3],
    }
  const looks: Record<string, string> = {
    solid: dots && `${an} arrow`,
    both: dots && `${an} arrow`,
    solid_open: `a ${dots}line with no arrow`,
    solid_cross: `${an} arrow that ends in a cross`,
    solid_point: `${an} open arrow`,
  }
  return {
    look: Object.hasOwn(looks, shape) ? looks[shape]! : missing('a kind of arrow'),
    isBoth: shape === 'both',
    isReverse: false,
  }
}

/** Each message, also those in frames and coloured areas, in the order of the source. */
export function* messagesIn(statements: readonly Statement[]): Generator<Message> {
  for (const each of statements) {
    if (each.kind === 'message') yield each
    else if (each.kind === 'fragment') for (const section of each.sections) yield* messagesIn(section.statements)
    else if (each.kind === 'rect') yield* messagesIn(each.statements)
  }
}

type Participant = Sequence['participants'][number]
type Fragment = Extract<Statement, { kind: 'fragment' }>
/** What the words of one sequence need while they are written. `next` and `step` are the numbers of the drawing. */
type Talk = { model: Sequence; name: (id: string) => string; isMixed: boolean; next: number; step: number }

function kindOf(each: Participant): string {
  const kind = Object.hasOwn(kinds, each.kind) ? kinds[each.kind]! : missing('a kind of participant')
  if ((each.createAst && !each.createdBy) || (each.destroyAst && !each.destroyedBy))
    missing('a participant that comes or goes with no message')
  return kind
}

/** Who takes part, outside all groups, and then in each group. */
function introOf(model: Sequence, name: Talk['name']): string {
  const taking = (box: number | undefined) =>
    model.participants
      .filter((each) => each.box === box)
      .map((each) => {
        const kind = kindOf(each)
        return name(each.id) + (kind && ` (${kind})`)
      })
      .join(', ')
  const outside = taking(undefined)
  return (
    (outside && `<p>Taking part: ${outside}.</p>`) +
    model.boxes
      .map((box, i) => {
        const words = html(box.label)
        return `<p>Taking part, in ${words ? `the group ${bold(words)}` : 'a group'}: ${taking(i) || 'nobody'}.</p>`
      })
      .join('')
  )
}

const say = (statements: readonly Statement[], talk: Talk): string =>
  listOf(statements.flatMap((each) => statementItems(each, talk)))

function statementItems(each: Statement, talk: Talk): string | string[] {
  const { name } = talk
  if (each.kind === 'message') return messageItems(each, talk)
  if (each.kind === 'note') return item(`Note on ${each.participants.map(name).join(' and ')}${after(html(each.text))}`)
  if (each.kind === 'activation') return item(`${name(each.participant)} ${each.active ? 'starts' : 'stops'} work.`)
  if (each.kind === 'rect') return item(`In a coloured area:${say(each.statements, talk) || ' nothing.'}`)
  if (each.kind === 'fragment') return fragmentItems(each, talk)
  if (each.kind !== 'autonumber') return missing('a kind of line')
  talk.next = each.start || talk.next
  talk.step = (each.step ?? (each.start === undefined ? undefined : 1)) || talk.step
  return []
}

/** Who says what to whom, and how the arrow looks. */
function messageWords(each: Message, { name, isMixed }: Talk): string {
  const { look, isBoth, isReverse } = arrowOf(each.arrow, isMixed)
  const [from, to] = isReverse ? [each.to, each.from] : [each.from, each.to]
  const circles = each.central && { to: [each.to], from: [each.from], both: [each.from, each.to] }[each.central]
  const looks = [look, circles && `with a circle at ${circles.map(name).join(' and at ')}`].filter(Boolean).join(', ')
  const text = html(each.text)
  return `${name(from)} to ${from === to ? 'itself' : name(to)}${isBoth ? ' and back' : ''}${looks && ` (${looks})`}${after(text)}`
}

/** A message with its number, and then who comes, goes, starts or stops with it. */
function messageItems(each: Message, talk: Talk): string[] {
  const { model, name, next } = talk
  const words = messageWords(each, talk)
  const isPlain = Number.isInteger(next) && next >= 0 && next <= 9999
  const items = [isPlain ? item(words, next) : item(`Message ${next}: ${words}`)]
  talk.next = Math.round((next + talk.step) * 100) / 100
  for (const one of model.participants) if (one.createdBy === each.ast) items.push(item(`${name(one.id)} joins here.`))
  if (each.activation === 'deactivate') items.push(item(`${name(each.from)} stops work.`))
  // Mermaid also starts work for a circle, inside its layout, but the source does not say it and the drawing does not show it.
  if (each.activation === 'activate') items.push(item(`${name(each.to)} starts work.`))
  for (const one of model.participants)
    if (one.destroyedBy === each.ast) items.push(item(`${name(one.id)} leaves here.`))
  return items
}

/** How a part of a frame begins: "Repeat", "If ok" or "Otherwise". `i` is the place of the part in its frame. */
function beginOf(kind: Fragment['fragment'], label: string, i: number): string {
  const words = read(label)
  const more = words && `, ${toHtml(words)}`
  const isCase = noCase.test(words)
  const when = toHtml(withoutIf(words))
  /** "If ok", or "In this case, is sick". */
  const given = (yes: string, no: string, none: string) => {
    if (!when) return none
    return isCase ? `${no}, ${when}` : `${yes} ${when}`
  }
  if (kind === 'loop') return `Repeat${more}`
  if (kind === 'alt') return i ? `Otherwise${more}` : given('If', 'In this case', 'In one case')
  if (kind === 'opt') return given('Only if', 'Only in this case', 'Only in some cases')
  if (kind === 'par' || kind === 'par_over') return `${i ? 'And at' : 'At'} the same time${more}`
  if (kind === 'critical')
    return i ? given('But if', 'But in this case', 'But in another case') : `This must happen${more}`
  if (kind === 'break') return `${given('If', 'In this case', 'In some cases')}, this happens and then it stops`
  return missing('a kind of frame')
}

const fragmentItems = ({ fragment, sections }: Fragment, talk: Talk): string[] =>
  sections.map(({ label, statements }, i) => {
    const begin = beginOf(fragment, label, i)
    return item(`${begin}:${say(statements, talk) || ' nothing.'}`)
  })

/** Who takes part in a sequence, and then each thing in its order. */
export function sequenceWords(model: Sequence): string {
  const people = namesOf(
    model.participants.map((each) => ({ id: each.id, words: read(each.label) || 'Somebody with no name' })),
  )
  const name = (id: string) => bold(people.get(id) ?? toHtml(read(id)))
  const intro = introOf(model, name)
  const isMixed = new Set([...messagesIn(model.statements)].map(({ arrow }) => arrow.includes('dotted'))).size > 1
  // The numbers of the drawing: `sequenceNumbers` in Mermaid.
  const talk: Talk = { model, name, isMixed, next: 1, step: 1 }
  return titleOf(model) + intro + say(model.statements, talk)
}
