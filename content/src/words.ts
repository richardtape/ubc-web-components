// The same facts as a diagram, in words, for a person who cannot see the drawing. It reads the model that Mermaid makes of a source.
//
// The worst fault here is a list that leaves out or changes a fact and does not say so. So each value that this file does not know
// gives `missing`, and then the reader gets the source. `tests/words.spec.ts` has every field of every model, and says where it went.

import type classDiagram from '@mermaid-js/diagram-class'
import type erDiagram from '@mermaid-js/diagram-er'
import type flowchartDiagram from '@mermaid-js/diagram-flowchart'
import type sequenceDiagram from '@mermaid-js/diagram-sequence'
import type stateDiagram from '@mermaid-js/diagram-state'
import { inlineSpans, labelSource, layoutLabel, Style, type Measurer } from '@mermaid-js/core/text'
import { parseGenericTypes, REFERENCES } from '@mermaid-js/shared/parser/generic-types'
import { clean, escape, partsOf } from './safe.ts'

export type Type = 'flowchart' | 'sequence' | 'state' | 'class' | 'er'
export type Mark = 'important' | 'warning' | 'quiet'
export type Box = { id: string; name: string; number: number; marks: Mark[] }

type ModelOf<Diagram extends { parse: (...all: never[]) => { model?: unknown } }> = NonNullable<
  ReturnType<Diagram['parse']>['model']
>
type Flow = ModelOf<typeof flowchartDiagram>
type Sequence = ModelOf<typeof sequenceDiagram>
type State = ModelOf<typeof stateDiagram>
type Class = ModelOf<typeof classDiagram>
type Er = ModelOf<typeof erDiagram>
/** What Mermaid makes of a source of each type. */
export type Models = { flowchart: Flow; sequence: Sequence; state: State; class: Class; er: Er }

/** Something with no form in words. `wordsOf` catches it. */
class Missing extends Error {}
const missing = (what: string): never => {
  throw new Missing(what)
}

// ---- One label

/** We need the words of a label and not their size, so every word is 0 wide and no line breaks. */
const noSizes: Measurer = { id: 'none', width: () => 0, metrics: () => ({ ascent: 1, descent: 0, lineHeight: 1 }) }
const font = { family: '', size: 16, weight: 400 }
/** Characters that no text can have. They keep the place of a tag while `clean` and `escape` read the words. */
const tags: Record<string, [html: string, plain: string]> = {
  '\u{1fffe}': ['<sup>', '^'],
  '\u{1ffff}': ['</sup>', ''],
  '\u{2fffe}': ['<sub>', '_'],
  '\u{2ffff}': ['</sub>', ''],
}
const [supStart, supEnd, subStart, subEnd] = Object.keys(tags) as [string, string, string, string]
const tagMarks = /[\u{1fffe}\u{1ffff}\u{2fffe}\u{2ffff}]/gu
/** The same, and `split` keeps each one. */
const tagMark = new RegExp(`(${tagMarks.source})`, 'u')

/** The words of a label, read by the code of Mermaid that reads them for the drawing. So `<br>`, `**` and `&lt;` mean the same in both.
 * That is true only when the renderer sets `markdownAlwaysOn: false`: the packages of states and entities turn it on by themselves. */
function read(label: string, isMarkdown = false): string {
  const source = labelSource(label.replace(tagMarks, ''), { markdown: isMarkdown })
  const { lines } = layoutLabel(source.text, font, Infinity, noSizes, {
    markup: source.markup,
    inline: inlineSpans([], () => {}),
  })
  let all = ''
  for (const line of lines) {
    let isOut = false
    for (const { text, style } of line) {
      const isStruck = (style & Style.Strike) > 0
      if (isOut && !isStruck) all += ' (crossed out)'
      isOut = isStruck
      const words = text.replace(tagMarks, '')
      all += style & Style.Sup ? supStart + words + supEnd : style & Style.Sub ? subStart + words + subEnd : words
    }
    all += isOut ? ' (crossed out) ' : ' '
  }
  return clean(all)
}
/** Words of a person, each in its own `<bdi>`: a name in Arabic or Hebrew then moves nothing that stands beside it, such as its number. */
function toHtml(words: string): string {
  if (!words) return ''
  const inside = words
    .split(tagMark)
    .map((each) => tags[each]?.[0] ?? escape(each))
    .join('')
  return isLarge && !isRightToLeft.test(words) ? inside : `<bdi>${inside}</bdi>`
}
/** `draw` allows 10,000 tags, and the drawings can have 9,000 of them. */
const mostTags = 900
const isRightToLeft = /[\u0590-\u08ff\ufb1d-\ufdff\ufe70-\ufeff\u{10800}-\u{10fff}\u{1e800}-\u{1efff}]/u
/** A large list has `<bdi>` only where it changes something. It is known when the list is written, so it is written again then. */
let isLarge = false
function fitting(write: () => string): string {
  isLarge = false
  const list = write()
  if (partsOf(list) <= mostTags) return list
  isLarge = true
  try {
    return write()
  } finally {
    isLarge = false
  }
}
const toPlain = (words: string) => words.replace(tagMarks, (each) => tags[each]![1])
const html = (label: string, isMarkdown?: boolean) => toHtml(read(label, isMarkdown))
/** Mermaid keeps the backticks of some labels, and says beside them that they are markdown. */
const inTicks = (label: string, isMarkdown: boolean | undefined) =>
  isMarkdown ? read(label.trim().slice(1, -1), true) : read(label)
/** `List~int~` is `List<int>`. */
const generic = (label: string) => read(parseGenericTypes(label, REFERENCES))

// ---- The parts of a list

const bold = (words: string) => `<b>${words}</b>`
const ref = (number: number) => ` <span class="ubc-dia-ref">(${number})</span>`
const mark = (words: string) => ` <span class="ubc-dia-mark">(${words})</span>`
/** With no number, it has a class, or a browser gives it one. */
const item = (words: string, number?: number) =>
  number === undefined ? `<li class="ubc-dia-plain">${words}</li>` : `<li value="${number}">${words}</li>`
const listOf = (items: string[]) =>
  !items.length
    ? ''
    : items.some((each) => each.startsWith('<li value'))
      ? `<ol class="ubc-dia-list">${items.join('')}</ol>`
      : `<ul class="ubc-dia-list">${items.join('')}</ul>`
/** A sentence that ends in the words of the author has no second full stop. */
const stop = (words: string) => (/[.!?…。！？؟](?:<\/bdi>)?$/.test(words) ? words : `${words}.`)
/** What a person wrote, after a colon, or nothing. */
const after = (words: string) => (words ? `: ${stop(words)}` : '.')
const listed = (all: string[]) => (all.length < 2 ? all.join('') : `${all.slice(0, -1).join(', ')}, and ${all.at(-1)}`)
const heading = (words: string, depth: number) => `<h${Math.min(4 + depth, 6)}>${words}</h${Math.min(4 + depth, 6)}>`

const allMarks: readonly Mark[] = ['important', 'warning', 'quiet']
const marksOf = (classes: readonly string[]) => allMarks.filter((each) => classes.includes(each))
const markWords = (classes: readonly string[]) => marksOf(classes).map(mark).join('')

/** `means` is what the shape says beside the words: "a store". The list says it once, at the box itself. */
type Named = Box & { words: string; means?: string | undefined }
const ordinals = ['first', 'second', 'third', 'fourth', 'fifth', 'sixth', 'seventh', 'eighth', 'ninth', 'tenth']
/** "Sam (the first of 2)", when two things have the same words. The drawing tells them apart by their place.
 * An author can write such a name too, so it goes on until all are different. It ends, because each round makes the equal ones longer. */
function distinct(all: string[]): string[] {
  const totals = new Map<string, number>()
  for (const each of all) totals.set(each, (totals.get(each) ?? 0) + 1)
  if (totals.size === all.length) return all
  const met = new Map<string, number>()
  return distinct(
    all.map((each) => {
      const total = totals.get(each)!
      const at = met.get(each) ?? 0
      met.set(each, at + 1)
      return total === 1 ? each : `${each} (${ordinals[at] ? `the ${ordinals[at]}` : `number ${at + 1}`} of ${total})`
    }),
  )
}
/** The names as HTML. Only what the author wrote is in the `<bdi>`, and "(the first of 2)" is ours. `sign` is what the drawing shows in place of the words. */
function namesIn(all: { words: string; sign?: string | undefined }[]): string[] {
  const names = distinct(
    all.map(({ words, sign }) => words + (sign ? ` (${sign[0]!.toLowerCase()}${sign.slice(1)})` : '')),
  )
  return all.map(({ words }, i) => toHtml(words) + names[i]!.slice(words.length))
}
/** Groups in the order of their headings. Mermaid can list a group before the one around it. */
function byHeading<T extends { id: string }>(all: T[], parents: Map<string, string>): T[] {
  const under = (parent: string | undefined): T[] =>
    all.filter(({ id }) => parents.get(id) === parent).flatMap((each) => [each, ...under(each.id)])
  return under(undefined)
}
/** The words of groups or participants by their id. */
const namesOf = (all: { id: string; words: string }[]) => {
  const names = namesIn(all.map(({ words }) => ({ words })))
  return new Map(all.map(({ id }, i) => [id, names[i]!]))
}
/** The list says `sign`, and the plain name does not. */
const number = (
  all: {
    id: string
    words: string
    classes: readonly string[]
    sign?: string | undefined
    means?: string | undefined
  }[],
): Named[] => {
  const names = namesIn(all)
  return all.map(({ id, words, classes, means }, i) => ({
    id,
    means,
    name: toPlain(words),
    number: i + 1,
    marks: marksOf(classes),
    words: names[i]!,
  }))
}
const start = (box: Named, current: string) =>
  bold(box.words) +
  (box.means ? ` (${box.means})` : '') +
  (box.id === current ? mark('you are here') : '') +
  box.marks.map(mark).join('')

type Clause = { verb: string; rest: string }
/** "goes to B, and to C": the same verb stands there once. */
const sentenceOf = (clauses: Clause[]) =>
  !clauses.length
    ? 'nothing follows'
    : listed(clauses.map(({ verb, rest }, i) => (clauses[i - 1]?.verb === verb ? rest : `${verb} ${rest}`)))
/** Words that cannot follow "if". */
const noCase =
  /^(?:else|otherwise|then|when|while|until|unless|after|before|because|default|is|are|was|were|has|have)\b/i
const withoutIf = (words: string) => words.replace(/^if\b\s*/i, '')
/** The words on an arrow. "if yes" is only for a short answer to a question. */
function answer(words: string, isQuestion: boolean): string {
  if (!words) return ''
  return isQuestion && !/[,;:.()?]/.test(words) && !noCase.test(words) && withoutIf(words)
    ? ` if ${toHtml(withoutIf(words))}`
    : ` (${toHtml(words)})`
}

/** Groups with their own things, and groups in them. `parent` is empty for a group on the outside. */
type Group = {
  id: string
  words: string
  parent: string | undefined
  before: string
  items: string[]
  isEmptyGood?: boolean
  isPart?: boolean
}
function inGroups(groups: Group[], outside: string[]): string {
  const under = (parent: string | undefined, depth: number): string =>
    groups
      .filter((each) => each.parent === parent)
      .map((group) => {
        const inside = under(group.id, depth + 1)
        const isEmpty = !inside && !group.items.length && !group.isEmptyGood
        const place = depth > 2 && !group.isPart ? groups.find(({ id }) => id === parent)?.words : ''
        return (
          heading(group.words + (place && `, in ${place}`), depth) +
          group.before +
          (isEmpty ? '<p>Nothing is in this group.</p>' : '') +
          listOf(group.items) +
          inside
        )
      })
      .join('')
  return (
    under(undefined, 0) + (groups.length && outside.length ? heading('Outside the groups', 0) : '') + listOf(outside)
  )
}
const noGroupName = 'A group'
const titleOf = (model: { title?: string }) =>
  model.title && read(model.title) ? `<p>${bold(html(model.title))}</p>` : ''

// ---- Flowchart

/** What the drawing shows for a shape that has no room for words. */
const signs: Record<string, string> = {}
for (const [words, names] of Object.entries({
  'A small circle': 'sm-circ start small-circle stateStart',
  'A filled circle': 'f-circ junction filled-circle',
  'A circle in a circle': 'fr-circ stop framed-circle stateEnd',
  'A bar': 'fork join forkJoin',
  'An hourglass': 'hourglass collate',
  'A lightning bolt': 'bolt com-link lightning-bolt',
  'A circle with a cross': 'cross-circ summary crossed-circle',
  'A choice': 'choice',
  'An anchor': 'anchor',
}))
  for (const name of names.split(' ')) signs[name] = words
const questions = /^(?:diam|decision|diamond|question|choice)$/
/** What a shape means, as `pages/diagrams.html` says it, or what it is a picture of. All others are only looks, and the page says so. */
const meanings: Record<string, string> = {}
for (const [words, names] of Object.entries({
  'a question': 'diam decision diamond question',
  'a start or an end': 'stadium terminal pill',
  'a store':
    'cyl db database cylinder h-cyl das horizontal-cylinder lin-cyl disk lined-cylinder bow-rect stored-data bow-tie-rectangle datastore data-store bucket',
  'a document': 'doc document tag-doc tagged-document lin-doc lined-document',
  documents: 'docs documents st-doc stacked-document',
  'a comment': 'brace comment brace-l brace-r braces',
  'a person': 'person',
  'a cloud': 'cloud',
  'a browser': 'browser',
  'a terminal': 'console',
  'a folder': 'folder directory',
}))
  for (const name of names.split(' ')) meanings[name] = words

function flowBoxes(model: Flow): Named[] {
  const groups = new Set(model.subgraphs.map(({ id }) => id))
  return number(
    model.vertices
      .filter(({ id }) => !groups.has(id))
      .map((each) => {
        const words = read(each.text, each.labelType === 'markdown')
        const sign = each.type && Object.hasOwn(signs, each.type) ? signs[each.type] : undefined
        if (sign && (!words || each.text === each.id)) return { id: each.id, words: sign, classes: each.classes }
        return {
          id: each.id,
          words: words || 'A box with no words',
          classes: each.classes,
          sign,
          means: each.type && Object.hasOwn(meanings, each.type) ? meanings[each.type] : undefined,
        }
      }),
  )
}

/** The group that each box and group stands in, as Mermaid draws it: the first group that names it, and never a circle. */
function flowParents(model: Flow): Map<string, string> {
  const groups = new Set(model.subgraphs.map(({ id }) => id))
  const parents = new Map<string, string>()
  const isInside = (id: string, of: string) => {
    for (let at: string | undefined = of; at !== undefined; at = parents.get(at)) if (at === id) return true
    return false
  }
  for (const { id, nodes } of [...model.subgraphs].reverse())
    for (const node of nodes) if (!groups.has(node) || !isInside(node, id)) parents.set(node, id)
  return parents
}

const heads: Record<string, 'arrow' | 'none' | 'circle' | 'cross'> = {
  arrow_point: 'arrow',
  arrow_open: 'none',
  arrow_circle: 'circle',
  arrow_cross: 'cross',
}

function flowWords(model: Flow, current: string): string {
  if (model.swimlane) missing('lanes')
  for (const each of model.subgraphs) if (each.metadata?.['view'] === 'collapsed') missing('a closed group')
  for (const each of model.vertices) {
    if (each.img || each.icon) missing('a picture in a box')
    if (each.folded || each.type === 'embed') missing('a diagram in a box')
  }
  const boxes = flowBoxes(model)
  const byId = new Map(boxes.map((each) => [each.id, each]))
  const vertices = new Map(model.vertices.map((each) => [each.id, each]))
  const parents = flowParents(model)
  const groups = namesOf(
    byHeading(model.subgraphs, parents).map((each) => ({
      id: each.id,
      words: read(each.title, each.labelType === 'markdown') || noGroupName,
    })),
  )
  const target = (id: string, from: string) => {
    const box = byId.get(id)
    return id === from
      ? 'itself'
      : box
        ? box.words + ref(box.number)
        : `the group ${groups.get(id) ?? missing('an arrow to something that is not there')}`
  }
  const seen = model.edges.filter(
    (each) => each.stroke !== 'invisible' || (read(each.text) && missing('words on a hidden arrow')),
  )
  const isMixed = new Set(seen.map(({ stroke }) => stroke)).size > 1
  const clauses = new Map<string, Clause[]>()
  const add = (id: string, clause: Clause) => void (clauses.get(id)?.push(clause) ?? clauses.set(id, [clause]))
  for (const { type, stroke, start: from, end: to, text, labelType, step } of seen) {
    const isBoth = type.startsWith('double_')
    const name = type.replace('double_', '')
    const head = Object.hasOwn(heads, name) ? heads[name] : undefined
    if (!head || !/^(?:normal|dotted|thick)$/.test(stroke)) missing('a kind of arrow')
    const vertex = vertices.get(from)
    const words = read(text, labelType === 'markdown')
    const look = isMixed && stroke !== 'normal' ? `${stroke} ` : ''
    const after =
      answer(words, questions.test(vertex?.type ?? '') || /[?？؟]$/.test(byId.get(from)?.name ?? '')) +
      (step === undefined ? '' : `, as step ${step}`)
    const there = target(to, from)
    if (head === 'arrow') {
      add(from, {
        verb: `goes${look && ` by a ${look}arrow`}`,
        rest: `to ${there}${isBoth ? ' and back' : ''}${after}`,
      })
      if (isBoth && from !== to)
        add(to, { verb: `goes back${look && ` by a ${look}arrow`}`, rest: `to ${target(from, to)}` })
      continue
    }
    // Such a line has no direction, so it is said at both of its ends. Only the first one has the words on it.
    const sign = (place: string) => (head === 'none' ? '' : ` with a ${head} at ${isBoth ? 'each' : place} end`)
    add(from, { verb: `has a ${look}line`, rest: `to ${there}${sign('that')}${after}` })
    if (from !== to) add(to, { verb: `has a ${look}line`, rest: `from ${target(from, to)}${sign('this')}` })
  }
  const itemsOf = (group: string | undefined) =>
    boxes
      .filter(({ id }) => parents.get(id) === group)
      .map((box) => item(`${start(box, current)}: ${sentenceOf(clauses.get(box.id) ?? [])}.`, box.number))
  return (
    titleOf(model) +
    inGroups(
      model.subgraphs.map(({ id, classes }) => ({
        id,
        words: groups.get(id)! + markWords([...classes, ...(vertices.get(id)?.classes ?? [])]),
        parent: parents.get(id),
        items: itemsOf(id),
        before: clauses.has(id) ? `<p>The group ${bold(groups.get(id)!)}: ${sentenceOf(clauses.get(id)!)}.</p>` : '',
      })),
      itemsOf(undefined),
    )
  )
}

// ---- Sequence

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

function* messagesIn(statements: readonly Statement[]): Generator<Message> {
  for (const each of statements) {
    if (each.kind === 'message') yield each
    else if (each.kind === 'fragment') for (const section of each.sections) yield* messagesIn(section.statements)
    else if (each.kind === 'rect') yield* messagesIn(each.statements)
  }
}

function sequenceWords(model: Sequence): string {
  const people = namesOf(
    model.participants.map((each) => ({ id: each.id, words: read(each.label) || 'Somebody with no name' })),
  )
  const name = (id: string) => bold(people.get(id) ?? toHtml(read(id)))
  const taking = (box: number | undefined) =>
    model.participants
      .filter((each) => each.box === box)
      .map((each) => {
        const kind = Object.hasOwn(kinds, each.kind) ? kinds[each.kind]! : missing('a kind of participant')
        if ((each.createAst && !each.createdBy) || (each.destroyAst && !each.destroyedBy))
          missing('a participant that comes or goes with no message')
        return name(each.id) + (kind && ` (${kind})`)
      })
      .join(', ')
  const outside = taking(undefined)
  const intro =
    (outside && `<p>Taking part: ${outside}.</p>`) +
    model.boxes
      .map((box, i) => {
        const words = html(box.label)
        return `<p>Taking part, in ${words ? `the group ${bold(words)}` : 'a group'}: ${taking(i) || 'nobody'}.</p>`
      })
      .join('')

  const isMixed = new Set([...messagesIn(model.statements)].map(({ arrow }) => arrow.includes('dotted'))).size > 1
  // The numbers of the drawing: `sequenceNumbers` in Mermaid.
  let next = 1
  let step = 1
  const say = (statements: readonly Statement[]): string =>
    listOf(
      statements.flatMap((each) => {
        if (each.kind === 'message') return message(each)
        if (each.kind === 'note')
          return item(`Note on ${each.participants.map(name).join(' and ')}${after(html(each.text))}`)
        if (each.kind === 'activation')
          return item(`${name(each.participant)} ${each.active ? 'starts' : 'stops'} work.`)
        if (each.kind === 'rect') return item(`In a coloured area:${say(each.statements) || ' nothing.'}`)
        if (each.kind === 'fragment') return fragment(each)
        if (each.kind !== 'autonumber') return missing('a kind of line')
        next = each.start || next
        step = (each.step ?? (each.start === undefined ? undefined : 1)) || step
        return []
      }),
    )
  const message = (each: Message): string[] => {
    const { look, isBoth, isReverse } = arrowOf(each.arrow, isMixed)
    const [from, to] = isReverse ? [each.to, each.from] : [each.from, each.to]
    const circles = each.central && { to: [each.to], from: [each.from], both: [each.from, each.to] }[each.central]
    const looks = [look, circles && `with a circle at ${circles.map(name).join(' and at ')}`].filter(Boolean).join(', ')
    const text = html(each.text)
    const words = `${name(from)} to ${from === to ? 'itself' : name(to)}${isBoth ? ' and back' : ''}${looks && ` (${looks})`}${after(text)}`
    const isPlain = Number.isInteger(next) && next >= 0 && next <= 9999
    const items = [isPlain ? item(words, next) : item(`Message ${next}: ${words}`)]
    next = Math.round((next + step) * 100) / 100
    for (const one of model.participants)
      if (one.createdBy === each.ast) items.push(item(`${name(one.id)} joins here.`))
    if (each.activation === 'deactivate') items.push(item(`${name(each.from)} stops work.`))
    // Mermaid also starts work for a circle, inside its layout, but the source does not say it and the drawing does not show it.
    if (each.activation === 'activate') items.push(item(`${name(each.to)} starts work.`))
    for (const one of model.participants)
      if (one.destroyedBy === each.ast) items.push(item(`${name(one.id)} leaves here.`))
    return items
  }
  const fragment = ({ fragment: kind, sections }: Extract<Statement, { kind: 'fragment' }>): string[] =>
    sections.map(({ label, statements }, i) => {
      const words = read(label)
      const more = words && `, ${toHtml(words)}`
      const isCase = noCase.test(words)
      const when = toHtml(withoutIf(words))
      /** "If ok", or "In this case, is sick". */
      const given = (yes: string, no: string, none: string) =>
        !when ? none : isCase ? `${no}, ${when}` : `${yes} ${when}`
      let begin: string
      if (kind === 'loop') begin = `Repeat${more}`
      else if (kind === 'alt') begin = i ? `Otherwise${more}` : given('If', 'In this case', 'In one case')
      else if (kind === 'opt') begin = given('Only if', 'Only in this case', 'Only in some cases')
      else if (kind === 'par' || kind === 'par_over') begin = `${i ? 'And at' : 'At'} the same time${more}`
      else if (kind === 'critical')
        begin = i ? given('But if', 'But in this case', 'But in another case') : `This must happen${more}`
      else if (kind === 'break')
        begin = `${given('If', 'In this case', 'In some cases')}, this happens and then it stops`
      else return missing('a kind of frame')
      return item(`${begin}:${say(statements) || ' nothing.'}`)
    })
  return titleOf(model) + intro + say(model.statements)
}

// ---- State

type StateNode = State['states'][number]
const stateSigns: Record<string, string> = { choice: 'Choice', fork: 'Fork', join: 'Join' }
const stateLine = (each: StateNode, i: number) => inTicks(each.descriptions[i] ?? '', each.markdown?.includes(i))
const stateName = (each: StateNode) =>
  (each.descriptions.length ? stateLine(each, 0) : (stateSigns[each.kind] ?? read(each.id))) || 'A state with no words'

/** What a state is that has words of its own, when the source says `<<choice>>`, `<<fork>>` or `<<join>>`. mermaid.ts finds it. */
const meantOf = (each: StateNode | undefined) => (each as { meant?: 'choice' | 'fork' | 'join' } | undefined)?.meant

const stateBoxes = (model: State) =>
  number(
    model.states
      .filter(({ kind }) => !/^(?:start|end|composite)$/.test(kind))
      .map((each) => ({
        id: each.id,
        words: stateName(each),
        classes: each.classes,
        means: meantOf(each) && `a ${meantOf(each)}`,
      })),
  )

function stateWords(model: State, current: string): string {
  for (const { kind } of model.states)
    if (!/^(?:plain|choice|fork|join|start|end|composite)$/.test(kind))
      missing(kind === 'embed' ? 'a diagram in a box' : 'a kind of state')
  const boxes = new Map(stateBoxes(model).map((each) => [each.id, each]))
  const states = new Map(model.states.map((each) => [each.id, each]))
  const composites = model.states.filter(({ kind }) => kind === 'composite')
  const isGroup = new Set([...composites, ...model.regions].map(({ id }) => id))
  const parents = new Map(
    [...composites, ...model.regions].flatMap(({ id, parent }) =>
      parent !== undefined && isGroup.has(parent) ? [[id, parent] as const] : [],
    ),
  )
  const inOrder = byHeading<{ id: string }>([...composites, ...model.regions], parents).flatMap(({ id }) =>
    composites.filter((each) => each.id === id),
  )
  const groupNames = namesOf(inOrder.map((each) => ({ id: each.id, words: stateName(each) })))
  const parts = new Map<string, number>()
  for (const { id, parent } of model.regions) {
    const count = (parts.get(parent) ?? 0) + 1
    parts.set(parent, count)
    groupNames.set(id, `part ${count} of ${groupNames.get(parent) ?? missing('a part of something that is not there')}`)
  }
  const place = (id: string | undefined) => (id !== undefined && groupNames.has(id) ? id : undefined)
  const nameOf = (id: string): string => {
    const state = states.get(id) ?? missing('an arrow to something that is not there')
    if (state.kind === 'start' || state.kind === 'end')
      return `the ${state.kind}${place(state.parent) === undefined ? '' : ` of ${groupNames.get(state.parent!)}`}`
    const box = boxes.get(id)
    return box ? box.words + ref(box.number) : `the group ${groupNames.get(id)}`
  }
  const clauses = new Map<string, Clause[]>()
  for (const { from, to, label } of model.transitions) {
    const clause = {
      verb: 'goes',
      rest: `to ${from === to ? 'itself' : nameOf(to)}${answer(read(label), [states.get(from)?.kind, meantOf(states.get(from))].includes('choice'))}`,
    }
    const own = clauses.get(from)
    if (own) own.push(clause)
    else clauses.set(from, [clause])
    nameOf(from)
  }
  const notesOf = (id: string) =>
    model.notes
      .filter((each) => each.target === id)
      .map((each) => item(`Note on ${nameOf(id)}${after(html(each.text))}`))
  for (const { target } of model.notes) nameOf(target)

  // The start stands first, also when Mermaid met another state before it.
  const inList = [
    ...model.states.filter(({ kind }) => kind === 'start'),
    ...model.states.filter(({ kind }) => kind !== 'start' && kind !== 'composite'),
  ]
  const itemsOf = (group: string | undefined) =>
    inList
      .filter(({ parent }) => place(parent) === group)
      .flatMap((each) => {
        const own = clauses.get(each.id) ?? []
        const box = boxes.get(each.id)
        if (!box) {
          // Nothing goes on from an end, so it needs no line: the arrows to it say it.
          const isSaid = each.kind === 'end' && !own.length && model.transitions.some(({ to }) => to === each.id)
          return [
            ...(isSaid
              ? []
              : [
                  item(
                    `${bold(each.kind === 'start' ? 'Start' : 'End')}${markWords(each.classes)}: ${sentenceOf(own)}.`,
                  ),
                ]),
            ...notesOf(each.id),
          ]
        }
        const rows = each.descriptions
          .map((_, i) => stateLine(each, i))
          .slice(1)
          .filter(Boolean)
          .map((row) => `&quot;${toHtml(row)}&quot;`)
        const more = rows.length ? `, with the words ${listed(rows)}` : ''
        return [
          item(
            `${start(box, current)}${more}: ${sentenceOf(own)}${[each.kind, meantOf(each)].includes('fork') && own.length > 1 ? ', at the same time' : ''}.`,
            box.number,
          ),
          ...notesOf(each.id),
        ]
      })
  const groups: Group[] = composites.map((each) => {
    const count = parts.get(each.id) ?? 0
    const own = clauses.get(each.id)
    return {
      id: each.id,
      words: groupNames.get(each.id)! + markWords(each.classes),
      parent: place(each.parent),
      items: [...notesOf(each.id), ...itemsOf(each.id)],
      isEmptyGood: count > 0,
      before:
        (own ? `<p>The group ${bold(groupNames.get(each.id)!)}: ${sentenceOf(own)}.</p>` : '') +
        (count ? `<p>It has ${count} ${count > 1 ? 'parts, at the same time' : 'part'}.</p>` : ''),
    }
  })
  for (const { id, parent } of model.regions)
    groups.push({ id, words: `P${groupNames.get(id)!.slice(1)}`, parent, before: '', items: itemsOf(id), isPart: true })
  return titleOf(model) + inGroups(groups, itemsOf(undefined))
}

// ---- Class

type Member = Class['classes'][number]['methods'][number]
const visibilities: Record<string, string> = { '': '', '+': 'public', '-': 'private', '#': 'protected', '~': 'package' }
const classifiers: Record<string, string> = { '': '', $: 'static', '*': 'abstract' }

const classBoxes = (model: Class) =>
  number(
    model.classes.map((each) => ({
      id: each.id,
      words: (inTicks(each.label, each.markdown) || 'A class with no name') + (each.type && `<${read(each.type)}>`),
      classes: each.classes,
    })),
  )

function memberWords(each: Member): string {
  const notes = [
    visibilities[each.visibility] ?? missing('a kind of member'),
    classifiers[each.classifier] ?? missing('a kind of member'),
  ]
    .filter(Boolean)
    .join(', ')
  // A whole method can be one markdown string, with its brackets and its type inside the ticks.
  if (each.kind === 'method' && each.name.startsWith('"`') && each.returnType.endsWith('`"')) {
    const type = each.returnType.slice(0, -2).trim()
    const whole = `${each.name.slice(2)}(${each.parameters})${type && ` : ${type}`}`
    if (!whole.includes('`')) return toHtml(read(parseGenericTypes(whole, REFERENCES), true)) + (notes && ` (${notes})`)
  }
  const type = generic(each.returnType)
  return (
    toHtml(generic(each.name)) +
    (each.kind === 'method' ? `(${toHtml(generic(each.parameters))})${type && `: ${toHtml(type)}`}` : '') +
    (notes && ` (${notes})`)
  )
}

function classWords(model: Class, current: string): string {
  const boxes = new Map(classBoxes(model).map((each) => [each.id, each]))
  const items = (parent: string | undefined) =>
    model.classes
      .filter((each) => each.parent === parent)
      .map((each) => {
        const box = boxes.get(each.id)!
        const notes = each.annotations
          .map((one) => html(one))
          .filter(Boolean)
          .join(', ')
        const members = [...each.attributes, ...each.methods].map(memberWords).join('; ')
        return item(`${start(box, current)}${notes && ` (${notes})`}${members && ` has: ${members}`}.`, box.number)
      })
  const notes = (parent: string | undefined) =>
    model.notes
      .filter((each) => each.parent === parent)
      .map((each) => {
        const box = each.class === undefined ? undefined : boxes.get(each.class)
        return item(
          `Note${each.class === undefined ? '' : ` on ${box ? box.words + ref(box.number) : html(each.class)}`}${after(toHtml(inTicks(each.text, each.markdown)))}`,
        )
      })
  const relations = model.relations.map((each) => item(relationWords(model, boxes, each)))
  const links = [...relations, ...notes(undefined)]
  const groups = model.namespaces.map((each) => ({
    id: each.id,
    words: toHtml(inTicks(each.label, each.markdown)) || noGroupName,
    parent: each.parent,
    before: '',
    items: [...items(each.id), ...notes(each.id)],
  }))
  return (
    titleOf(model) +
    inGroups(groups, items(undefined)) +
    (groups.length && links.length ? heading('Links', 0) : '') +
    listOf(links)
  )
}

function relationWords(
  model: Class,
  boxes: Map<string, Named>,
  { start: a, end: b, line, label }: Class['relations'][number],
): string {
  type End = typeof a
  const offers = (end: End, other: End) =>
    end.type === 'lollipop' && other.type === 'none' ? model.interfaces.find(({ id }) => id === end.id) : undefined
  const text = label === undefined ? '' : html(label)
  // Mermaid does not draw the word "none" at an end.
  const manyOf = (end: End) =>
    end.multiplicity === undefined || end.multiplicity === 'none' ? '' : html(end.multiplicity)
  const name = (end: End) => {
    const box = boxes.get(end.id) ?? missing('a link to something that is not there')
    const many = manyOf(end)
    return `${many && `${many} `}${box.words}${ref(box.number)}`
  }
  const isDotted = line === 'dotted' || (line !== 'solid' && missing('a kind of line'))
  let isSaid = false
  /** The sign at `end` says what the other one is to it. */
  const say = (end: End, other: End): string[] => {
    const [it, that] = end === a || end === b ? [name(end), name(other)] : missing('a link')
    if (end.type === 'none') return []
    if (end.type === 'extension') {
      isSaid = true
      return [isDotted ? `${that} does what ${it} says (realization)` : `${that} is a kind of ${it}`]
    }
    if (end.type === 'dependency') {
      isSaid = true
      return [`${that} ${isDotted ? 'depends on' : 'points to'} ${it}`]
    }
    if (end.type === 'composition') return [`${that} is a part of ${it} (composition)`]
    if (end.type === 'aggregation') return [`${it} has ${that} (aggregation)`]
    return missing('a kind of link')
  }
  const dots = isDotted ? ' by a dotted line' : ''
  let words: string
  const [first, second] = [offers(a, b), offers(b, a)]
  if (first || second) {
    const many = manyOf(first ? a : b)
    words = `${name(first ? b : a)} offers ${many && `${many} of `}the interface ${html((first ?? second)!.label)}${dots && `,${dots}`}`
  } else if (a.type === 'none' && b.type === 'none') words = `${name(a)} is linked${dots} to ${name(b)}`
  else {
    words = [...say(a, b), ...say(b, a)].join(', and ')
    if (dots && !isSaid) words += `,${dots}`
  }
  return words + after(text)
}

// ---- Entity relationship

const amounts: Record<string, string> = {
  onlyOne: 'one',
  zeroOrOne: 'zero or one',
  oneOrMore: 'one or more',
  zeroOrMore: 'zero or more',
  mdParent: 'the parent',
}
const keys: Record<string, string> = { PK: 'primary key', FK: 'foreign key', UK: 'unique' }

const erBoxes = (model: Er) =>
  number(
    model.entities.map((each) => ({
      id: each.name,
      words:
        (each.alias ? inTicks(each.alias, each.aliasMarkdown) : inTicks(each.name, each.nameMarkdown)) ||
        'An entity with no name',
      classes: each.classes,
    })),
  )

function erWords(model: Er, current: string): string {
  const boxes = erBoxes(model)
  const byName = new Map(boxes.map((each) => [each.id, each]))
  // A name can open two groups. A link goes to the last one.
  const groupIds = new Map(model.subgraphs.map((each) => [each.name, each.id]))
  // Mermaid puts a thing in the first group that names it, and never makes a circle.
  const parents = new Map<string, string>()
  const isInside = (id: string, of: string) => {
    for (let at: string | undefined = of; at !== undefined; at = parents.get(at)) if (at === id) return true
    return false
  }
  for (const { id, members } of model.subgraphs) {
    for (const member of members) {
      const all = byName.has(member)
        ? [`n ${member}`]
        : model.subgraphs.filter(({ name }) => name === member).map((each) => each.id)
      for (const each of all) if (!parents.has(each) && !isInside(each, id)) parents.set(each, id)
    }
  }
  const titles = namesOf(
    byHeading(model.subgraphs, parents).map((each) => ({
      id: each.id,
      words: inTicks(each.title, each.titleMarkdown) || noGroupName,
    })),
  )
  const itemsOf = (group: string | undefined) =>
    model.entities.flatMap((each, i) => {
      if (parents.get(`n ${each.name}`) !== group) return []
      const rows = each.attributes
        .map((row) => {
          const comment = toHtml(inTicks(row.comment, row.commentMarkdown))
          const notes = [
            ...row.keys.map((key) => keys[key.toUpperCase()] ?? missing('a kind of key')),
            ...(comment ? [`&quot;${comment}&quot;`] : []),
          ].join(', ')
          return `${toHtml(generic(row.type))} ${html(row.name)}${notes && ` (${notes})`}`
        })
        .join('; ')
      return [item(`${start(boxes[i]!, current)}${rows && ` has: ${rows}`}.`, i + 1)]
    })
  const amount = (cardinality: string) =>
    Object.hasOwn(amounts, cardinality) ? amounts[cardinality]! : missing('a kind of end')
  const name = (id: string) => {
    const box = byName.get(id)
    return box
      ? box.words + ref(box.number)
      : `group ${titles.get(groupIds.get(id) ?? '') ?? missing('a link to something that is not there')}`
  }
  const links = model.relationships.map(({ from, to, label, labelMarkdown, identifying }) => {
    const first = amount(from.cardinality)
    return item(
      `${first[0]!.toUpperCase()}${first.slice(1)} ${name(from.name)} ${toHtml(inTicks(label, labelMarkdown)) || 'is linked to'} ${amount(to.cardinality)} ${name(to.name)}${identifying ? '' : ', by a dotted line'}.`,
    )
  })
  const groups = model.subgraphs.map((each) => ({
    id: each.id,
    words: titles.get(each.id)! + markWords(each.classes),
    parent: parents.get(each.id),
    before: '',
    items: itemsOf(each.id),
  }))
  return (
    titleOf(model) +
    inGroups(groups, itemsOf(undefined)) +
    (groups.length && links.length ? heading('Links', 0) : '') +
    listOf(links)
  )
}

// ---- What the renderer calls. `model` is `(await mermaid.prepare(source)).parse.model`, and it is never changed.

type Reader<Model> = {
  name: string
  one: string
  many: string
  boxes: (model: Model) => Named[]
  words: (model: Model, current: string) => string
}
const readers: { [Each in Type]: Reader<Models[Each]> } = {
  flowchart: { name: 'Flowchart', one: 'box', many: 'boxes', boxes: flowBoxes, words: flowWords },
  sequence: { name: 'Sequence diagram', one: 'message', many: 'messages', boxes: () => [], words: sequenceWords },
  state: { name: 'State diagram', one: 'state', many: 'states', boxes: stateBoxes, words: stateWords },
  class: { name: 'Class diagram', one: 'class', many: 'classes', boxes: classBoxes, words: classWords },
  er: { name: 'Entity relationship diagram', one: 'entity', many: 'entities', boxes: erBoxes, words: erWords },
}

/** The boxes with a number, in the order of the model, from 1. Not the start or the end of states, and not a group. A sequence has none: Mermaid numbers its messages.
 * `id` is what the author wrote, also for an entity: `CUSTOMER`, where the model has `n:CUSTOMER`. */
export const boxesOf = <Each extends Type>(type: Each, model: unknown): Box[] =>
  readers[type].boxes(model as Models[Each]).map(({ id, name, number, marks }) => ({ id, name, number, marks }))

/** The list in words, or what has no form in words. Then the reader gets the source and not a list with a hole. */
export function wordsOf<Each extends Type>(
  type: Each,
  model: unknown,
  { current }: { current: string },
): { html: string } | { missing: string } {
  try {
    return { html: fitting(() => readers[type].words(model as Models[Each], current)) }
  } catch (error) {
    if (error instanceof Missing) return { missing: error.message }
    throw error
  }
}

/** A name for a diagram that has none: "Flowchart, 6 boxes". With only groups, it has no number. */
export function madeNameOf(type: Type, model: unknown): string {
  const { name, one, many } = readers[type]
  const count =
    type === 'sequence' ? [...messagesIn((model as Sequence).statements)].length : boxesOf(type, model).length
  return count || type === 'sequence' ? `${name}, ${count} ${count === 1 ? one : many}` : name
}
