// The words of a diagram of classes: each class with its members, the links and the notes.

import { parseGenericTypes, REFERENCES } from '@mermaid-js/shared/parser/generic-types'
import type { Models } from '../words.ts'
import { number, start, type Named } from './boxes.ts'
import { generic, html, inTicks, read, toHtml } from './label.ts'
import { after, heading, inGroups, item, listOf, noGroupName, ref, titleOf } from './list.ts'
import { missing } from './missing.ts'

type Class = Models['class']

type Member = Class['classes'][number]['methods'][number]
const visibilities: Record<string, string> = { '': '', '+': 'public', '-': 'private', '#': 'protected', '~': 'package' }
const classifiers: Record<string, string> = { '': '', $: 'static', '*': 'abstract' }

/** The classes of a diagram, with their numbers. */
export const classBoxes = (model: Class) =>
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

/** The classes with their members, then the links and notes. `current` is the id of the class where the reader is. */
export function classWords(model: Class, current: string): string {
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

const isDottedLine = (line: string) => line === 'dotted' || (line !== 'solid' && missing('a kind of line'))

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
  const isDotted = isDottedLine(line)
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
