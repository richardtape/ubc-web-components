// The words of a diagram of states: each state and group, and where it goes.

import type { Models } from '../words.ts'
import { byHeading, namesOf, number, start, type Named } from './boxes.ts'
import { html, inTicks, read, toHtml } from './label.ts'
import {
  after,
  answer,
  bold,
  inGroups,
  item,
  listed,
  markWords,
  ref,
  sentenceOf,
  titleOf,
  type Clause,
  type Group,
} from './list.ts'
import { missing } from './missing.ts'

type State = Models['state']

type StateNode = State['states'][number]
const stateSigns: Record<string, string> = { choice: 'Choice', fork: 'Fork', join: 'Join' }
const stateLine = (each: StateNode, i: number) => inTicks(each.descriptions[i] ?? '', each.markdown?.includes(i))
const stateName = (each: StateNode) =>
  (each.descriptions.length ? stateLine(each, 0) : (stateSigns[each.kind] ?? read(each.id))) || 'A state with no words'

/** What a state is that has words of its own, when the source says `<<choice>>`, `<<fork>>` or `<<join>>`. mermaid.ts finds it. */
const meantOf = (each: StateNode | undefined) => (each as { meant?: 'choice' | 'fork' | 'join' } | undefined)?.meant

/** The states with a number: not a start, an end or a group. */
export const stateBoxes = (model: State) =>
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

/** What the words of one diagram of states need. `clauses` are the arrows that go on from each state, by its id. */
type Machine = {
  model: State
  current: string
  boxes: Map<string, Named>
  states: Map<string, StateNode>
  groupNames: Map<string, string>
  /** How many parts each group with parts has. */
  parts: Map<string, number>
  clauses: Map<string, Clause[]>
}

function checkStates(model: State): void {
  for (const { kind } of model.states)
    if (!/^(?:plain|choice|fork|join|start|end|composite)$/.test(kind))
      missing(kind === 'embed' ? 'a diagram in a box' : 'a kind of state')
}

/** The names of the groups, and of the parts of a group, by their ids. */
function groupsOf(model: State, composites: StateNode[]): Pick<Machine, 'groupNames' | 'parts'> {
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
  return { groupNames, parts }
}

const placeOf = (id: string | undefined, { groupNames }: Machine) =>
  id !== undefined && groupNames.has(id) ? id : undefined

function nameOf(id: string, machine: Machine): string {
  const { states, boxes, groupNames } = machine
  const state = states.get(id) ?? missing('an arrow to something that is not there')
  if (state.kind === 'start' || state.kind === 'end')
    return `the ${state.kind}${placeOf(state.parent, machine) === undefined ? '' : ` of ${groupNames.get(state.parent!)}`}`
  const box = boxes.get(id)
  return box ? box.words + ref(box.number) : `the group ${groupNames.get(id)}`
}

/** Fills `clauses`. Each end of each arrow has a name, or there is no list. */
function sayTransitions(machine: Machine): void {
  const { model, states, clauses } = machine
  for (const { from, to, label } of model.transitions) {
    const clause = {
      verb: 'goes',
      rest: `to ${from === to ? 'itself' : nameOf(to, machine)}${answer(read(label), [states.get(from)?.kind, meantOf(states.get(from))].includes('choice'))}`,
    }
    const own = clauses.get(from)
    if (own) own.push(clause)
    else clauses.set(from, [clause])
    nameOf(from, machine)
  }
}

const notesOf = (id: string, machine: Machine) =>
  machine.model.notes
    .filter((each) => each.target === id)
    .map((each) => item(`Note on ${nameOf(id, machine)}${after(html(each.text))}`))

/** The line of a start or an end, which has no number. */
function endItems(each: StateNode, machine: Machine): string[] {
  const own = machine.clauses.get(each.id) ?? []
  // Nothing goes on from an end, so it needs no line: the arrows to it say it.
  const isSaid = each.kind === 'end' && !own.length && machine.model.transitions.some(({ to }) => to === each.id)
  return [
    ...(isSaid
      ? []
      : [item(`${bold(each.kind === 'start' ? 'Start' : 'End')}${markWords(each.classes)}: ${sentenceOf(own)}.`)]),
    ...notesOf(each.id, machine),
  ]
}

function boxItems(each: StateNode, box: Named, machine: Machine): string[] {
  const own = machine.clauses.get(each.id) ?? []
  const rows = each.descriptions
    .map((_, i) => stateLine(each, i))
    .slice(1)
    .filter(Boolean)
    .map((row) => `&quot;${toHtml(row)}&quot;`)
  const more = rows.length ? `, with the words ${listed(rows)}` : ''
  return [
    item(
      `${start(box, machine.current)}${more}: ${sentenceOf(own)}${[each.kind, meantOf(each)].includes('fork') && own.length > 1 ? ', at the same time' : ''}.`,
      box.number,
    ),
    ...notesOf(each.id, machine),
  ]
}

/** The lines of the states of one group, or of those outside all groups. */
function itemsOf(group: string | undefined, machine: Machine): string[] {
  const { model } = machine
  // The start stands first, also when Mermaid met another state before it.
  const inList = [
    ...model.states.filter(({ kind }) => kind === 'start'),
    ...model.states.filter(({ kind }) => kind !== 'start' && kind !== 'composite'),
  ]
  return inList
    .filter(({ parent }) => placeOf(parent, machine) === group)
    .flatMap((each) => {
      const box = machine.boxes.get(each.id)
      return box ? boxItems(each, box, machine) : endItems(each, machine)
    })
}

function groupOf(each: StateNode, machine: Machine): Group {
  const { groupNames } = machine
  const count = machine.parts.get(each.id) ?? 0
  const own = machine.clauses.get(each.id)
  return {
    id: each.id,
    words: groupNames.get(each.id)! + markWords(each.classes),
    parent: placeOf(each.parent, machine),
    items: [...notesOf(each.id, machine), ...itemsOf(each.id, machine)],
    isEmptyGood: count > 0,
    before:
      (own ? `<p>The group ${bold(groupNames.get(each.id)!)}: ${sentenceOf(own)}.</p>` : '') +
      (count ? `<p>It has ${count} ${count > 1 ? 'parts, at the same time' : 'part'}.</p>` : ''),
  }
}

/** The list of a diagram of states. `current` is the id of the state where the reader is. */
export function stateWords(model: State, current: string): string {
  checkStates(model)
  const boxes = new Map(stateBoxes(model).map((each) => [each.id, each]))
  const states = new Map(model.states.map((each) => [each.id, each]))
  const composites = model.states.filter(({ kind }) => kind === 'composite')
  const { groupNames, parts } = groupsOf(model, composites)
  const machine: Machine = { model, current, boxes, states, groupNames, parts, clauses: new Map() }
  sayTransitions(machine)
  for (const { target } of model.notes) nameOf(target, machine)

  const groups = composites.map((each) => groupOf(each, machine))
  for (const { id, parent } of model.regions)
    groups.push({
      id,
      words: `P${groupNames.get(id)!.slice(1)}`,
      parent,
      before: '',
      items: itemsOf(id, machine),
      isPart: true,
    })
  return titleOf(model) + inGroups(groups, itemsOf(undefined, machine))
}
