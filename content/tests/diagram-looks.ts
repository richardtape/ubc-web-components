// Real diagrams in the exact HTML of `draw`, for the tests of the looks and for pictures of them.
import diagram from '../../src/content/diagram.ts'
import type { Drawing } from '../../src/content/draw.ts'

const marked = (way: string) => `flowchart ${way}
  A([Request arrives]):::quiet --> B{Token valid?}
  B -->|yes| C[Read the class list]
  B -->|no| D[Send 401]:::warning
  subgraph Store
    C --> E[(Database)]:::important
  end
  E --> F[Send the page]`
/** `flow` has two drawings. In `wide` the written one is over 60em. In `three` each of the three has its own widths. */
export const drawn = {
  flow: marked('TD'),
  wide: marked('LR'),
  three: 'flowchart LR\n  A[Read] --> B{Is it good?}\n  B --> C[Send it]',
  sequence: `sequenceDiagram
  participant S as Student
  participant P as Server
  participant D as Database
  S->>+P: Send answer
  P->>D: Save it
  D-->>P: Saved
  loop Every minute
    alt Feedback is ready
      P-->>S: Here it is
    else Not yet
      P-->>-S: Try again later
    end
  end
  Note over S,P: The page stays open`,
  state: `stateDiagram-v2
  [*] --> Ready
  Ready --> choice
  state choice <<choice>>
  choice --> Blocked: wait
  choice --> Work
  state Work {
    First --> Second
  }
  Work --> [*]: exit
  note right of Ready : It waits`,
  class: `classDiagram
  class Animal {
    +int age
    +move(distance) bool
  }
  note for Animal "All of them move"
  Animal <|-- Dog
  Dog "1" --> "0..*" Toy : owns`,
  er: `erDiagram
  CUSTOMER ||--o{ ORDER : places
  CUSTOMER {
    int id PK
    string email UK "work address"
  }`,
  shapes: `flowchart TD
  A{{Hexagon}} --> B[[Steps inside]]:::important --> C(((Double)))
  D@{shape: docs, label: "Papers"} --> E[Both]:::important --> F@{shape: braces, label: "A comment"}
  F --> G@{shape: text, label: "Only words"}
  class D warning`,
  tall: `flowchart TD\n${Array.from({ length: 24 }, (_, i) => `  A${i}[Step ${i}] --> A${i + 1}`).join('\n')}`,
  groups: `flowchart TD
  ${['Plain', 'Main:::important', 'Bad:::warning', 'Less:::quiet'].map((each) => `subgraph ${each.split(':')[0]}\n  in${each.split(':')[0]}\n  end\n  ${each}`).join('\n  ')}`,
  states: `stateDiagram-v2
  ${['Plain', 'Main', 'Bad', 'Less'].map((each) => `state ${each} {\n  in${each}\n  }`).join('\n  ')}
  class Main important
  class Bad warning
  class Less quiet`,
  entities: `erDiagram
  ${['Plain', 'Main', 'Bad', 'Less'].map((each) => `subgraph ${each}\n  in${each}\n  end`).join('\n  ')}
  class Main important
  class Bad warning
  class Less quiet`,
} as const
export type Is = keyof typeof drawn
export const kinds = Object.keys(drawn) as Is[]
/** The box where the reader is. */
const here: Partial<Record<Is, string>> = { flow: 'C', wide: 'C', shapes: 'E' }

export const optionsOf = (is: Is) => ({ block: false, brief: false, direction: '' as const, current: here[is] ?? '' })
const made = Object.fromEntries(
  await Promise.all(
    kinds.map(async (is) => {
      const drawing = await diagram(drawn[is], optionsOf(is))
      if ('mistake' in drawing) throw new Error(`${is}: ${drawing.mistake}`)
      return [is, drawing] as const
    }),
  ),
) as Record<Is, Drawing>
export const drawingOf = (is: Is) => made[is]

export const name = 'How a request is answered'
export type Settings = {
  id?: string
  is?: Is
  look?: string
  fit?: string
  caption?: boolean
  first?: boolean
  brief?: boolean
  words?: 'open' | 'closed' | 'none'
  describe?: string
}

/** What `draw` puts in the element. A test compares the two. */
export function insideOf({
  is = 'flow',
  caption = true,
  first = false,
  brief = false,
  words = 'open',
  describe = '',
}: Settings = {}): string {
  const scroll = `<div class="ubc-scroll"><div class="ubc-drawing" role="img" aria-label="${name}">${made[is].html}</div></div>`
  const details =
    words === 'none'
      ? ''
      : `<details class="ubc-words"${words === 'open' ? ' open=""' : ''}><summary><span lang="en">Read as text:</span> ${name}</summary><p class="ubc-made" lang="en">This text was made from the drawing&#39;s source. No person has checked it.</p>${made[is].words}</details>`
  const side = brief
    ? `<div class="ubc-voice">${describe || `<p class="ubc-made" lang="en">This text was made from the drawing&#39;s source. No person has checked it.</p>${made[is].words}`}</div>`
    : details || describe
      ? `<div class="ubc-side">${describe && `<p class="ubc-describe">${describe}</p>`}${details}</div>`
      : ''
  return `<div class="ubc-diagram-all">${caption ? `<p class="ubc-caption">${name}</p>` : ''}${first ? side + scroll : scroll + side}</div>`
}
/** The element, as the server writes it. */
export const element = (settings: Settings = {}): string => {
  const { id = 'a', look, fit, brief } = settings
  return `<ubc-diagram id="${id}"${look === undefined ? '' : ` look="${look}"`}${fit ? ` fit="${fit}"` : ''}${brief ? ' brief=""' : ''}>${insideOf(settings)}</ubc-diagram>`
}
