// The words of an entity relationship diagram: each entity with its attributes, and each link.

import type { Models } from '../words.ts'
import { byHeading, namesOf, number, start, type Named } from './boxes.ts'
import { generic, html, inTicks, toHtml } from './label.ts'
import { heading, inGroups, item, listOf, markWords, noGroupName, ref, titleOf } from './list.ts'
import { missing } from './missing.ts'

type Er = Models['er']

const amounts: Record<string, string> = {
  onlyOne: 'one',
  zeroOrOne: 'zero or one',
  oneOrMore: 'one or more',
  zeroOrMore: 'zero or more',
  mdParent: 'the parent',
}
const keys: Record<string, string> = { PK: 'primary key', FK: 'foreign key', UK: 'unique' }

/** The entities, with their numbers. The id is what the author wrote. */
export const erBoxes = (model: Er) =>
  number(
    model.entities.map((each) => ({
      id: each.name,
      words:
        (each.alias ? inTicks(each.alias, each.aliasMarkdown) : inTicks(each.name, each.nameMarkdown)) ||
        'An entity with no name',
      classes: each.classes,
    })),
  )

/** The group that each entity and group stands in. An entity has the key `n NAME`. */
function erParents(model: Er, byName: Map<string, Named>): Map<string, string> {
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
  return parents
}

/** One attribute of an entity. */
function rowWords(row: Er['entities'][number]['attributes'][number]): string {
  const comment = toHtml(inTicks(row.comment, row.commentMarkdown))
  const notes = [
    ...row.keys.map((key) => keys[key.toUpperCase()] ?? missing('a kind of key')),
    ...(comment ? [`&quot;${comment}&quot;`] : []),
  ].join(', ')
  return `${toHtml(generic(row.type))} ${html(row.name)}${notes && ` (${notes})`}`
}

/** The entities with their attributes, then the links. `current` is the id of the entity where the reader is. */
export function erWords(model: Er, current: string): string {
  const boxes = erBoxes(model)
  const byName = new Map(boxes.map((each) => [each.id, each]))
  // A name can open two groups. A link goes to the last one.
  const groupIds = new Map(model.subgraphs.map((each) => [each.name, each.id]))
  const parents = erParents(model, byName)
  const titles = namesOf(
    byHeading(model.subgraphs, parents).map((each) => ({
      id: each.id,
      words: inTicks(each.title, each.titleMarkdown) || noGroupName,
    })),
  )
  const itemsOf = (group: string | undefined) =>
    model.entities.flatMap((each, i) => {
      if (parents.get(`n ${each.name}`) !== group) return []
      const rows = each.attributes.map(rowWords).join('; ')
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
