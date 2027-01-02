// The words of a flowchart: its boxes and groups, and where each arrow goes.

import type { Models } from '../words.ts'
import { byHeading, namesOf, number, start, type Named } from './boxes.ts'
import { read } from './label.ts'
import { answer, bold, inGroups, item, markWords, noGroupName, ref, sentenceOf, titleOf, type Clause } from './list.ts'
import { missing } from './missing.ts'

type Flow = Models['flowchart']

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
/** What a shape means, as `pages/ubc-diagram.html` says it, or what it is a picture of. All others are only looks, and the page says so. */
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

/** The boxes of a flowchart, with no groups. */
export function flowBoxes(model: Flow): Named[] {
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

/** What a flowchart can show that has no form in words. */
function checkFlow(model: Flow): void {
  if (model.swimlane) missing('lanes')
  for (const each of model.subgraphs) if (each.metadata?.['view'] === 'collapsed') missing('a closed group')
  for (const each of model.vertices) {
    if (each.img || each.icon) missing('a picture in a box')
    if (each.folded || each.type === 'embed') missing('a diagram in a box')
  }
}

/** What the arrows of one flowchart need, and what they say: `clauses` of each box and group, by its id. */
type Arrows = {
  byId: Map<string, Named>
  vertices: Map<string, Flow['vertices'][number]>
  groups: Map<string, string>
  isMixed: boolean
  clauses: Map<string, Clause[]>
}

/** An arrow from `from` to `id`, as its words name the place that it goes to. */
function targetOf(id: string, from: string, { byId, groups }: Arrows): string {
  if (id === from) return 'itself'
  const box = byId.get(id)
  return box
    ? box.words + ref(box.number)
    : `the group ${groups.get(id) ?? missing('an arrow to something that is not there')}`
}

const add = ({ clauses }: Arrows, id: string, clause: Clause) =>
  void (clauses.get(id)?.push(clause) ?? clauses.set(id, [clause]))

/** The words on an arrow from a question are its answer. */
const isQuestion = (from: string, { vertices, byId }: Arrows) =>
  questions.test(vertices.get(from)?.type ?? '') || /[?？؟]$/.test(byId.get(from)?.name ?? '')

/** The head of an arrow, and if it has one at both ends. */
function arrowKind(type: string, stroke: string) {
  const isBoth = type.startsWith('double_')
  const name = type.replace('double_', '')
  const head = Object.hasOwn(heads, name) ? heads[name] : undefined
  if (!head || !/^(?:normal|dotted|thick)$/.test(stroke)) missing('a kind of arrow')
  return { head, isBoth }
}

/** Adds what one arrow says to the clauses of the boxes at its ends. */
function sayArrow({ type, stroke, start: from, end: to, text, labelType, step }: Flow['edges'][number], all: Arrows) {
  const { head, isBoth } = arrowKind(type, stroke)
  const look = all.isMixed && stroke !== 'normal' ? `${stroke} ` : ''
  const words = read(text, labelType === 'markdown')
  const after = answer(words, isQuestion(from, all)) + (step === undefined ? '' : `, as step ${step}`)
  const there = targetOf(to, from, all)
  if (head === 'arrow') {
    add(all, from, {
      verb: `goes${look && ` by a ${look}arrow`}`,
      rest: `to ${there}${isBoth ? ' and back' : ''}${after}`,
    })
    if (isBoth && from !== to)
      add(all, to, { verb: `goes back${look && ` by a ${look}arrow`}`, rest: `to ${targetOf(from, to, all)}` })
    return
  }
  // Such a line has no direction, so it is said at both of its ends. Only the first one has the words on it.
  const sign = (place: string) => (head === 'none' ? '' : ` with a ${head} at ${isBoth ? 'each' : place} end`)
  add(all, from, { verb: `has a ${look}line`, rest: `to ${there}${sign('that')}${after}` })
  if (from !== to) add(all, to, { verb: `has a ${look}line`, rest: `from ${targetOf(from, to, all)}${sign('this')}` })
}

/** The list of a flowchart. `current` is the id of the box where the reader is. */
export function flowWords(model: Flow, current: string): string {
  checkFlow(model)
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
  const seen = model.edges.filter(
    (each) => each.stroke !== 'invisible' || (read(each.text) && missing('words on a hidden arrow')),
  )
  const isMixed = new Set(seen.map(({ stroke }) => stroke)).size > 1
  const clauses = new Map<string, Clause[]>()
  for (const edge of seen) sayArrow(edge, { byId, vertices, groups, isMixed, clauses })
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
