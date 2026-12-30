// The same facts as a diagram, in words, for a person who cannot see the drawing. It reads the model that Mermaid makes of a source.
//
// The worst fault here is a list that leaves out or changes a fact and does not say so. So each value that the files of `words/` do not know
// gives `missing`, and then the reader gets the source. `tests/words.spec.ts` has every field of every model, and says where it went.

import type classDiagram from '@mermaid-js/diagram-class'
import type erDiagram from '@mermaid-js/diagram-er'
import type flowchartDiagram from '@mermaid-js/diagram-flowchart'
import type sequenceDiagram from '@mermaid-js/diagram-sequence'
import type stateDiagram from '@mermaid-js/diagram-state'
import type { Named } from './words/boxes.ts'
import { classBoxes, classWords } from './words/class.ts'
import { erBoxes, erWords } from './words/er.ts'
import { flowBoxes, flowWords } from './words/flowchart.ts'
import { fitting } from './words/label.ts'
import { Missing } from './words/missing.ts'
import { messagesIn, sequenceWords } from './words/sequence.ts'
import { stateBoxes, stateWords } from './words/state.ts'

/** The types of diagram that have words. */
export type Type = 'flowchart' | 'sequence' | 'state' | 'class' | 'er'
/** A class of a box that the list says in words. */
export type Mark = 'important' | 'warning' | 'quiet'
/** A box with a number, as the drawing and the list know it. */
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
