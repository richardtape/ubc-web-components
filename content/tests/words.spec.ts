import { readFileSync } from 'node:fs'
import { expect, test } from '@playwright/test'
import { createMermaid } from '@mermaid-js/mermaid-base'
import flowchart from '@mermaid-js/diagram-flowchart'
import sequence from '@mermaid-js/diagram-sequence'
import state from '@mermaid-js/diagram-state'
import classes from '@mermaid-js/diagram-class'
import er from '@mermaid-js/diagram-er'
import { notAllowed, partsOf, unescape } from '../../src/content/safe.ts'
import { boxesOf, madeNameOf, wordsOf, type Models, type Type } from '../../src/content/words.ts'

const mermaid = createMermaid()
const ready = mermaid.registerPlugins([flowchart, sequence, state, classes, er])
// The renderer writes this too. Without it, the packages of states and entities read every label as markdown.
mermaid.initialize({ markdownAlwaysOn: false })
const modelOf = async (source: string): Promise<unknown> => {
  await ready
  const { parse } = await mermaid.prepare(source)
  return parse.model
}
const typeOf = (source: string): Type =>
  /^\s*flowchart/m.test(source)
    ? 'flowchart'
    : /^\s*sequenceDiagram/m.test(source)
      ? 'sequence'
      : /^\s*stateDiagram/m.test(source)
        ? 'state'
        : /^\s*classDiagram/m.test(source)
          ? 'class'
          : 'er'

const htmlOf = async (source: string, current = ''): Promise<string> => {
  const model = await modelOf(source)
  const before = JSON.stringify(model)
  const words = wordsOf(typeOf(source), model, { current })
  expect(JSON.stringify(model), 'the model is not changed').toBe(before)
  if ('missing' in words) throw new Error(`missing: ${words.missing}`)
  expect(notAllowed(words.html, 'diagram')).toEqual([])
  // Each word of the source is alone in a <bdi>, and nothing of ours is in one with it.
  expect(words.html).not.toMatch(/<bdi>(?:(?!<\/bdi>).)*<(?!\/?su[bp]>|\/bdi>)/)
  expect(words.html).not.toContain('<bdi></bdi>')
  return words.html
}
/** The list as lines of plain text: headings with #, and items with their number or -. */
const linesOf = async (source: string, current = ''): Promise<string[]> =>
  unescape(
    (await htmlOf(source, current))
      .replace(/<h(\d)>/g, (_, depth) => `\n${'#'.repeat(depth - 3)} `)
      .replace(/<li value="(\d+)">/g, '\n$1. ')
      .replace(/<li class="ubc-dia-plain">/g, '\n- ')
      .replace(/<p>/g, '\n')
      .replace(/<\/?(?:sub|sup)>/g, (tag) => `[${tag.slice(1, -1)}]`)
      .replace(/<[^>]*>/g, ''),
  )
    .split('\n')
    .map((each) => each.trim())
    .filter(Boolean)
const missingOf = async (source: string): Promise<string> => {
  const words = wordsOf(typeOf(source), await modelOf(source), { current: '' })
  return 'missing' in words ? words.missing : `not missing: ${words.html}`
}

test.describe('flowchart', () => {
  test('says where each box goes, in the HTML of the contract', async () => {
    expect(
      await htmlOf(`flowchart TD
      A[Request] -->|token| B{Valid?}
      B -->|yes| C[Store]:::important
      B -->|no| D[Client]:::warning`),
    ).toBe(
      '<ol class="ubc-dia-list">' +
        '<li value="1"><b><bdi>Request</bdi></b>: goes to <bdi>Valid?</bdi> <span class="ubc-dia-ref">(2)</span> (<bdi>token</bdi>).</li>' +
        '<li value="2"><b><bdi>Valid?</bdi></b> (a question): goes to <bdi>Store</bdi> <span class="ubc-dia-ref">(3)</span> if <bdi>yes</bdi>, and to <bdi>Client</bdi> <span class="ubc-dia-ref">(4)</span> if <bdi>no</bdi>.</li>' +
        '<li value="3"><b><bdi>Store</bdi></b> <span class="ubc-dia-mark">(important)</span>: nothing follows.</li>' +
        '<li value="4"><b><bdi>Client</bdi></b> <span class="ubc-dia-mark">(warning)</span>: nothing follows.</li></ol>',
    )
  })

  test('marks a box, and says where the reader is', async () => {
    expect(await linesOf('flowchart TD\n A:::quiet --> B:::other\n class A important', 'A')).toEqual([
      '1. A (you are here) (important) (quiet): goes to B (2).',
      '2. B: nothing follows.',
    ])
    expect((await linesOf('flowchart TD\n A --> B', 'nobody')).join()).not.toContain('here')
  })

  test('a group is a heading over its own boxes, also in a group', async () => {
    expect(
      await linesOf(`flowchart LR
      subgraph cloud [Cloud]
        subgraph server [Server]
          a --> b
        end
        c
      end
      subgraph empty [Nobody]
      end
      b --> d
      d --> server
      cloud -->|copy| d`),
    ).toEqual([
      '# Cloud',
      'The group Cloud: goes to d (4) (copy).',
      '3. c: nothing follows.',
      '## Server',
      '1. a: goes to b (2).',
      '2. b: goes to d (4).',
      '# Nobody',
      'Nothing is in this group.',
      '# Outside the groups',
      '4. d: goes to the group Server.',
    ])
  })

  test('says every kind of link, at both of its ends', async () => {
    expect(
      await linesOf(`flowchart TD
      a --> z
      b --- z
      c --o z
      d --x z
      e <--> z
      f o--o z
      g x--x z
      h -.-> z
      i ==> z
      j -.- z
      k ==x z
      l <-.->|both| z
      m --> m`),
    ).toEqual([
      '1. a: goes to z (2).',
      '2. z: has a line from b (3), from c (4) with a circle at this end, from d (5) with a cross at this end, goes back to e (6), has a line from f (7) with a circle at each end, from g (8) with a cross at each end, has a dotted line from j (11), has a thick line from k (12) with a cross at this end, and goes back by a dotted arrow to l (13).',
      '3. b: has a line to z (2).',
      '4. c: has a line to z (2) with a circle at that end.',
      '5. d: has a line to z (2) with a cross at that end.',
      '6. e: goes to z (2) and back.',
      '7. f: has a line to z (2) with a circle at each end.',
      '8. g: has a line to z (2) with a cross at each end.',
      '9. h: goes by a dotted arrow to z (2).',
      '10. i: goes by a thick arrow to z (2).',
      '11. j: has a dotted line to z (2).',
      '12. k: has a thick line to z (2) with a cross at that end.',
      '13. l: goes by a dotted arrow to z (2) and back (both).',
      '14. m: goes to itself.',
    ])
  })

  test('says nothing of dots when all links have them, or of a link that nobody sees', async () => {
    expect(await linesOf('flowchart TD\n a -.-> b -.->|x| c\n a ~~~ c')).toEqual([
      '1. a: goes to b (2).',
      '2. b: goes to c (3) (x).',
      '3. c: nothing follows.',
    ])
  })

  test('two links between the same boxes are two facts', async () => {
    expect((await linesOf('flowchart TD\n a -->|x| b\n a -->|y| b'))[0]).toBe(
      '1. a: goes to b (2) (x), and to b (2) (y).',
    )
  })

  test('"if" stands only before a short answer to a question', async () => {
    expect((await linesOf('flowchart TD\n a{Size} -->|if large| b\n a -->|small, or none| c\n a -->|10| d'))[0]).toBe(
      '1. Size (a question): goes to b (2) if large, to c (3) (small, or none), and to d (4) if 10.',
    )
  })

  test('reads a label as the drawing does', async () => {
    expect(
      await linesOf(
        [
          'flowchart TD',
          'a["`**Bold** and _thin_`"] --> b["One<br/>two\\nthree"]',
          'b --> c["x<sup>2</sup> H<sub>2</sub>O"]',
          'c --> d["#lt;b#gt; &amp; <s>old</s> new"]',
          'd --> e["<img src=x onerror=alert(1)>"]',
          'e --> f["**not bold**"]',
          'f --> g[" "]',
        ].join('\n'),
      ),
    ).toEqual([
      '1. Bold and thin: goes to One two three (2).',
      '2. One two three: goes to x[sup]2[/sup] H[sub]2[/sub]O (3).',
      '3. x[sup]2[/sup] H[sub]2[/sub]O: goes to <b> & old (crossed out) new (4).',
      '4. <b> & old (crossed out) new: goes to <img src=x onerror=alert(1)> (5).',
      '5. <img src=x onerror=alert(1)>: goes to **not bold** (6).',
      '6. **not bold**: goes to A box with no words (7).',
      '7. A box with no words: nothing follows.',
    ])
  })

  test('names a sign that the drawing shows with no words', async () => {
    expect(
      await linesOf(
        'flowchart TD\n a@{ shape: sm-circ } --> b@{ shape: fork }\n b --> c@{ shape: fr-circ, label: "The end" }',
      ),
    ).toEqual([
      '1. A small circle: goes to A bar (2).',
      '2. A bar: goes to The end (a circle in a circle) (3).',
      '3. The end (a circle in a circle): nothing follows.',
    ])
  })

  test('says each shape that has a meaning, once, at its own box', async () => {
    expect(
      await linesOf(
        `flowchart TD
      a([Begin]):::important --> b{Ok?}
      b --> c[(Save the answer)]
      c --> d@{ shape: doc, label: "Report" }
      d --> e@{ shape: docs, label: "Papers" }
      e --> f@{ shape: comment, label: "Later" }
      f --> g@{ shape: person, label: "Kim" }`,
        'a',
      ),
    ).toEqual([
      '1. Begin (a start or an end) (you are here) (important): goes to Ok? (2).',
      '2. Ok? (a question): goes to Save the answer (3).',
      '3. Save the answer (a store): goes to Report (4).',
      '4. Report (a document): goes to Papers (5).',
      '5. Papers (documents): goes to Later (6).',
      '6. Later (a comment): goes to Kim (7).',
      '7. Kim (a person): nothing follows.',
    ])
    expect(boxesOf('flowchart', await modelOf('flowchart TD\n a[(Store)]'))[0]!.name).toBe('Store')
    // The three that the page tells people to write have the same words for each way to write them.
    for (const [shapes, words] of [
      ['stadium terminal pill', 'a start or an end'],
      ['cyl db database cylinder disk datastore', 'a store'],
      ['diam decision diamond question', 'a question'],
    ] as const)
      for (const shape of shapes.split(' '))
        expect(await linesOf(`flowchart TD\n a@{ shape: ${shape}, label: "x" }`), shape).toEqual([
          `1. x (${words}): nothing follows.`,
        ])
  })

  test('we know what each shape of Mermaid is: a meaning, a sign, or only a look', async () => {
    // A new shape of Mermaid is in none of these. Then a person decides. The page names the looks.
    const looks = new Set(
      (
        'rect rounded circle hex lean-r lean-l trap-b trap-t dbl-circ notch-rect lin-rect fr-rect delay curv-trap div-rect tri notch-pent flip-tri sl-rect st-rect tag-rect flag odd win-pane ' +
        'bang text composite rectWithTitle labelRect block_arrow collapsedGroup iconSquare iconCircle icon iconRounded imageSquare kanbanItem mindmapCircle defaultMindmapNode classBox erBox requirementBox ' +
        'usecaseActor usecaseActorHollow usecaseActorAwesome usecaseActorIcon usecaseBusiness usecaseEllipse usecaseJsonTable bpmn-start bpmn-intermediate bpmn-boundary bpmn-end bpmn-gateway bpmn-activity bpmn-data bpmn-data-store bpmn-annotation'
      ).split(' '),
    )
    const text = read('shared/dist/parser/flow-shapes.js')
    const groups = [...text.slice(text.indexOf('SHAPE_GROUPS'), text.indexOf(']);')).matchAll(/\[('[^\]]*)\]/g)].map(
      ([, each]) => each!.match(/[^', ]+/g)!,
    )
    const others = [.../UNDOCUMENTED = ([^;]*);/.exec(text)![1]!.matchAll(/[\w-]+/g)].map(([each]) => [each])
    expect(groups.length).toBeGreaterThan(40)
    expect(others.length).toBeGreaterThan(30)
    const model = (await modelOf('flowchart TD\n a[Kim]')) as Models['flowchart']
    for (const names of [...groups, ...others])
      for (const type of names) {
        const words = wordsOf('flowchart', { ...model, vertices: [{ ...model.vertices[0], type }] }, { current: '' })
        if (!('html' in words)) throw new Error(type)
        expect(/ \(an? |documents\)/.test(words.html), type).toBe(!looks.has(names[0]!))
      }
  })

  test('has no list for a picture, a closed group, or a diagram in a box', async () => {
    expect(await missingOf('flowchart TD\n a@{ img: "https://example.com/a.png", label: "Cat" } --> b')).toBe(
      'a picture in a box',
    )
    expect(await missingOf('flowchart TD\n a@{ icon: "fa:user", label: "Me" } --> b')).toBe('a picture in a box')
    expect(await missingOf('flowchart TD\n subgraph s\n a\n end\n s@{ view: collapsed }')).toBe('a closed group')
  })
})

test.describe('sequence', () => {
  test('says each message with its number, and who takes part', async () => {
    expect(
      await htmlOf(`sequenceDiagram
      participant S as Student
      actor T as Tutor
      participant P as Server
      S->>P: Send answer
      P->>P: Check`),
    ).toBe(
      '<p>Taking part: <b><bdi>Student</bdi></b>, <b><bdi>Tutor</bdi></b> (a person), <b><bdi>Server</bdi></b>.</p><ol class="ubc-dia-list">' +
        '<li value="1"><b><bdi>Student</bdi></b> to <b><bdi>Server</bdi></b>: <bdi>Send answer</bdi>.</li><li value="2"><b><bdi>Server</bdi></b> to itself: <bdi>Check</bdi>.</li></ol>',
    )
  })

  test('says each fragment, in its place', async () => {
    expect(
      (
        await linesOf(`sequenceDiagram
      loop every minute
        A->>B: Any news?
        alt ok
          B->>A: Yes
        else bad
          B->>A: No
        else
          B->>A: Later
        end
      end
      opt if tired
        A->>A: Sleep
      end
      par one
        A->>B: x
      and two
        A->>B: y
      end
      critical save
        A->>B: s
      option no disk
        A->>B: t
      end
      break too late
        A->>B: Stop!
      end
      rect rgb(1,2,3)
        A->>B: z
      end`)
      ).slice(1),
    ).toEqual([
      '- Repeat, every minute:',
      '1. A to B: Any news?',
      '- If ok:',
      '2. B to A: Yes.',
      '- Otherwise, bad:',
      '3. B to A: No.',
      '- Otherwise:',
      '4. B to A: Later.',
      '- Only if tired:',
      '5. A to itself: Sleep.',
      '- At the same time, one:',
      '6. A to B: x.',
      '- And at the same time, two:',
      '7. A to B: y.',
      '- This must happen, save:',
      '8. A to B: s.',
      '- But if no disk:',
      '9. A to B: t.',
      '- If too late, this happens and then it stops:',
      '10. A to B: Stop!',
      '- In a coloured area:',
      '11. A to B: z.',
    ])
  })

  test('says notes, work, and who comes and goes, in their place', async () => {
    expect(
      await linesOf(`sequenceDiagram
      participant A
      box Aqua Cloud
        participant B as Server
        participant D@{ "type": "database" } as Store
      end
      A->>+B: Ask
      Note over A,B: Both wait
      Note right of B: Busy
      create participant C as Copy
      B->>C: Make
      destroy C
      C->>B: Done
      B-->>-A: Answer
      activate A
      deactivate A`),
    ).toEqual([
      'Taking part: A, Copy.',
      'Taking part, in the group Cloud: Server, Store (a database).',
      '1. A to Server: Ask.',
      '- Server starts work.',
      '- Note on A and Server: Both wait.',
      '- Note on Server: Busy.',
      '2. Server to Copy: Make.',
      '- Copy joins here.',
      '3. Copy to Server: Done.',
      '- Copy leaves here.',
      '4. Server to A (a dotted arrow): Answer.',
      '- Server stops work.',
      '- A starts work.',
      '- A stops work.',
    ])
  })

  test('says every kind of arrow', async () => {
    expect(
      (
        await linesOf(`sequenceDiagram
      A->>B: a
      A->B: b
      A-xB: c
      A-)B: d
      A<<->>B: e
      A-->>B: f
      A--xB: g
      A-|\\B: h
      A/|-B: i
      A->>()B: j
      A->>B:`)
      ).slice(1),
    ).toEqual([
      '1. A to B: a.',
      '2. A to B (a line with no arrow): b.',
      '3. A to B (an arrow that ends in a cross): c.',
      '4. A to B (an open arrow): d.',
      '5. A to B and back: e.',
      '6. A to B (a dotted arrow): f.',
      '7. A to B (a dotted arrow that ends in a cross): g.',
      '8. A to B (the top half of an arrow): h.',
      '9. B to A (the top half of an arrow): i.',
      '10. A to B (with a circle at B): j.',
      '11. A to B.',
    ])
  })

  test('uses the numbers that the drawing shows', async () => {
    expect(
      (await linesOf('sequenceDiagram\n autonumber 10 5\n A->>B: a\n A->>B: b\n autonumber 1.5\n A->>B: c')).slice(1),
    ).toEqual(['10. A to B: a.', '15. A to B: b.', '- Message 1.5: A to B: c.'])
  })
})

test.describe('state', () => {
  test('says the start, the end and each state', async () => {
    expect(
      await linesOf(
        `stateDiagram-v2
      [*] --> Ready
      Ready --> Running: start
      Running --> Ready: timeout
      Running --> [*]
      note right of Ready: It waits
      Late: A long name`,
        'Running',
      ),
    ).toEqual([
      '- Start: goes to Ready (1).',
      '1. Ready: goes to Running (2) (start).',
      '- Note on Ready (1): It waits.',
      '2. Running (you are here): goes to Ready (1) (timeout), and to the end.',
      '3. A long name: nothing follows.',
    ])
  })

  test('says states in states, parts at the same time, choices and forks', async () => {
    expect(
      await linesOf(`stateDiagram-v2
      state Pick <<choice>>
      state Split <<fork>>
      state Meet <<join>>
      state "Hard work" as Work {
        [*] --> Read
        Read --> [*]
        --
        [*] --> Write
      }
      [*] --> Pick
      Pick --> Work: n > 1
      Pick --> Split: else
      Split --> X
      Split --> Y
      X --> Meet
      Y --> Meet
      Meet --> [*]
      Work --> [*]: done
      X: First
      X: more words
      X: last words`),
    ).toEqual([
      '# Hard work',
      'The group Hard work: goes to the end (done).',
      'It has 2 parts, at the same time.',
      '## Part 1 of Hard work',
      '- Start: goes to Read (4).',
      '4. Read: goes to the end of part 1 of Hard work.',
      '## Part 2 of Hard work',
      '- Start: goes to Write (5).',
      '5. Write: nothing follows.',
      '# Outside the groups',
      '- Start: goes to Choice (1).',
      '1. Choice: goes to the group Hard work if n > 1, and to Fork (2) (else).',
      '2. Fork: goes to First (6), and to Y (7), at the same time.',
      '3. Join: goes to the end.',
      '6. First, with the words "more words", and "last words": goes to Join (3).',
      '7. Y: goes to Join (3).',
    ])
  })
})

test.describe('class', () => {
  test('says members, and what each class is to the others', async () => {
    expect(
      await linesOf(`classDiagram
      class Animal {
        <<abstract>>
        +int age
        -List~String~ names
        #move(distance, to) bool*
        ~count()$ int
        plain
      }
      class Box~T~
      Animal <|-- Dog
      Dog "1" --> "0..*" Toy : owns
      note for Dog "It barks"
      note "All of it"`),
    ).toEqual([
      '1. Animal (abstract) has: int age (public); List<String> names (private); plain; move(distance, to): bool (protected, abstract); count(): int (package, static).',
      '2. Box<T>.',
      '3. Dog.',
      '4. Toy.',
      '- Dog (3) is a kind of Animal (1).',
      '- 1 Dog (3) points to 0..* Toy (4): owns.',
      '- Note on Dog (3): It barks.',
      '- Note: All of it.',
    ])
  })

  test('says every relation', async () => {
    expect(
      (
        await linesOf(`classDiagram
      A <|-- B
      A *-- B
      A o-- B
      A <-- B
      A -- B
      A <|.. B
      A *.. B
      A o.. B
      A <.. B
      A .. B
      B --|> A
      A <|--* B
      A "1" -- "none" B
      Fly ()-- A`)
      ).slice(2),
    ).toEqual(
      [
        'B (2) is a kind of A (1).',
        'B (2) is a part of A (1) (composition).',
        'A (1) has B (2) (aggregation).',
        'B (2) points to A (1).',
        'A (1) is linked to B (2).',
        'B (2) does what A (1) says (realization).',
        'B (2) is a part of A (1) (composition), by a dotted line.',
        'A (1) has B (2) (aggregation), by a dotted line.',
        'B (2) depends on A (1).',
        'A (1) is linked by a dotted line to B (2).',
        'B (2) is a kind of A (1).',
        'B (2) is a kind of A (1), and A (1) is a part of B (2) (composition).',
        '1 A (1) is linked to B (2).',
        'A (1) offers the interface Fly.',
      ].map((each) => `- ${each}`),
    )
  })

  test('a namespace is a heading, also in another one', async () => {
    expect(
      await linesOf(`classDiagram
      namespace School.Room {
        class Desk
      }
      class Sky
      Desk --> Sky`),
    ).toEqual([
      '# School',
      '## Room',
      '1. Desk.',
      '# Outside the groups',
      '2. Sky.',
      '# Links',
      '- Desk (1) points to Sky (2).',
    ])
  })
})

test.describe('entity relationship', () => {
  test('says entities, keys, comments and links', async () => {
    expect(
      await linesOf(`erDiagram
      CUSTOMER ||--o{ ORDER : places
      CUSTOMER:::important {
        int id PK
        string email UK, FK "work address"
        List~int~ marks
      }
      p[Person]`),
    ).toEqual([
      '1. CUSTOMER (important) has: int id (primary key); string email (unique, foreign key, "work address"); List<int> marks.',
      '2. ORDER.',
      '3. Person.',
      '- One CUSTOMER (1) places zero or more ORDER (2).',
    ])
  })

  test('says how many, at both ends', async () => {
    expect(
      (
        await linesOf(`erDiagram
      A ||--|| B : a
      A |o--o| B : b
      A }|--|{ B : c
      A }o..o{ B : d
      A ||--|| B : ""`)
      ).slice(2),
    ).toEqual([
      '- One A (1) a one B (2).',
      '- Zero or one A (1) b zero or one B (2).',
      '- One or more A (1) c one or more B (2).',
      '- Zero or more A (1) d zero or more B (2), by a dotted line.',
      '- One A (1) is linked to one B (2).',
    ])
  })
})

test.describe('two things with the same words', () => {
  test('boxes and groups', async () => {
    expect(
      await linesOf(
        'flowchart TD\n subgraph a [Same]\n x[Box]\n end\n subgraph b [Same]\n y[Box]\n end\n x --> b\n y --> z\n z --> a',
      ),
    ).toEqual([
      '# Same (the first of 2)',
      '1. Box (the first of 2): goes to the group Same (the second of 2).',
      '# Same (the second of 2)',
      '2. Box (the second of 2): goes to z (3).',
      '# Outside the groups',
      '3. z: goes to the group Same (the first of 2).',
    ])
    expect(boxesOf('flowchart', await modelOf('flowchart TD\n a[Box] --> b[Box]')).map(({ name }) => name)).toEqual([
      'Box',
      'Box',
    ])
    expect(
      (await linesOf(`flowchart TD\n${Array.from({ length: 12 }, (_, i) => ` n${i}[Box]`).join('\n')}`)).slice(9),
    ).toEqual([
      '10. Box (the tenth of 12): nothing follows.',
      '11. Box (number 11 of 12): nothing follows.',
      '12. Box (number 12 of 12): nothing follows.',
    ])
  })
  test('participants', async () => {
    expect(
      await linesOf('sequenceDiagram\n participant A as Sam\n actor B as Sam\n A->>B: hi\n B->>A: ho\n Note over B: x'),
    ).toEqual([
      'Taking part: Sam (the first of 2), Sam (the second of 2) (a person).',
      '1. Sam (the first of 2) to Sam (the second of 2): hi.',
      '2. Sam (the second of 2) to Sam (the first of 2): ho.',
      '- Note on Sam (the second of 2): x.',
    ])
  })
  test('states and groups of states', async () => {
    expect(
      await linesOf(
        'stateDiagram-v2\n state "G" as x {\n [*] --> a\n a --> [*]\n }\n state "G" as y {\n b\n }\n x --> y\n a: Same\n b: Same',
      ),
    ).toEqual([
      '# G (the first of 2)',
      'The group G (the first of 2): goes to the group G (the second of 2).',
      '- Start: goes to Same (the first of 2) (1).',
      '1. Same (the first of 2): goes to the end of G (the first of 2).',
      '# G (the second of 2)',
      '2. Same (the second of 2): nothing follows.',
    ])
  })
  test('classes', async () => {
    expect((await linesOf('classDiagram\n class A["Same"]\n class B["Same"]\n A <|-- B')).at(-1)).toBe(
      '- Same (the second of 2) (2) is a kind of Same (the first of 2) (1).',
    )
  })
  test('entities and their groups', async () => {
    expect(
      await linesOf(
        'erDiagram\n subgraph s [G]\n a[Same]\n end\n subgraph t [G]\n b[Same]\n end\n s ||--o{ t : has\n a ||--|| b : is',
      ),
    ).toEqual([
      '# G (the first of 2)',
      '1. Same (the first of 2).',
      '# G (the second of 2)',
      '2. Same (the second of 2).',
      '# Links',
      '- One group G (the first of 2) has zero or more group G (the second of 2).',
      '- One Same (the first of 2) (1) is one Same (the second of 2) (2).',
    ])
  })
})

test('a made name is never one that the author wrote', async () => {
  expect(
    await linesOf(
      'sequenceDiagram\n participant A as Sam\n participant B as Sam\n participant C as Sam (the first of 2)\n A->>B: x\n C->>B: y',
    ),
  ).toEqual([
    'Taking part: Sam (the first of 2) (the first of 2), Sam (the second of 2), Sam (the first of 2) (the second of 2).',
    '1. Sam (the first of 2) (the first of 2) to Sam (the second of 2): x.',
    '2. Sam (the first of 2) (the second of 2) to Sam (the second of 2): y.',
  ])
  const groups = await linesOf(
    'flowchart TD\n subgraph a [G]\n x\n end\n subgraph b [G]\n y\n end\n subgraph c ["G (the first of 2)"]\n z\n end',
  )
  expect(new Set(groups.filter((each) => each.startsWith('#'))).size).toBe(3)
})

test('groups with the same words are counted in the order of their headings', async () => {
  const headings = async (source: string) => (await linesOf(source)).filter((each) => /^#+ Lab/.test(each))
  const both = ['# Lab (the first of 2)', '## Lab (the second of 2)']
  expect(
    await headings('flowchart TD\n subgraph out [Lab]\n subgraph in [Lab]\n x\n end\n y\n end\n z --> out'),
  ).toEqual(both)
  expect(await headings('erDiagram\n subgraph out [Lab]\n subgraph in [Lab]\n x\n end\n y\n end')).toEqual(both)
  expect(
    await headings(
      'stateDiagram-v2\n state "Lab" as c\n a --> c\n state "Lab" as b {\n state "Lab" as d {\n x\n }\n }\n state c {\n y\n }',
    ),
  ).toEqual(['# Lab (the first of 3)', '# Lab (the second of 3)', '## Lab (the third of 3)'])
})

test('a label that is only "if", and a sign that asks', async () => {
  expect((await linesOf('flowchart TD\n a{Q} -->|if| b'))[0]).toBe('1. Q (a question): goes to b (2) (if).')
  expect((await linesOf('sequenceDiagram\n alt if\n A->>B: x\n end'))[1]).toBe('- In one case:')
  const sign = 'flowchart TD\n h@{ shape: bolt, label: "Go?" } -->|yes| a'
  expect((await linesOf(sign))[0]).toBe('1. Go? (a lightning bolt): goes to a (2) if yes.')
  expect(boxesOf('flowchart', await modelOf(sign))[0]!.name).toBe('Go?')
})

test('an amount at an interface is said', async () => {
  expect(await linesOf('classDiagram\n foo "1" --() "2" qux\n many "1..n" ()-- foo')).toEqual([
    '1. foo.',
    '- 1 foo (1) offers 2 of the interface qux.',
    '- foo (1) offers 1..n of the interface many.',
  ])
})

test('states and entities have markdown only where the author asks for it', async () => {
  expect(await linesOf('stateDiagram-v2\n a: **bold** x\n b: x*2*y\n state "`**yes**`" as c\n __d__')).toEqual([
    '1. **bold** x: nothing follows.',
    '2. x*2*y: nothing follows.',
    '3. yes: nothing follows.',
    '4. __d__: nothing follows.',
  ])
  expect(await linesOf('erDiagram\n A["**bold**"] {\n int a "x*2*y"\n int b "`**yes**`"\n }')).toEqual([
    '1. **bold** has: int a ("x*2*y"); int b ("yes").',
  ])
})

test('"you are here" takes the name that the author wrote', async () => {
  expect((await linesOf('erDiagram\n CUSTOMER ||--|| "Big Thing" : has', 'CUSTOMER'))[0]).toBe(
    '1. CUSTOMER (you are here).',
  )
  expect((await linesOf('erDiagram\n p[Person]\n CUSTOMER ||--|| p : has', 'p'))[0]).toBe('1. Person (you are here).')
  expect((await linesOf('classDiagram\n class A["Label"]', 'A'))[0]).toBe('1. Label (you are here).')
})

test('a case that does not follow "if" stands behind a comma or in brackets', async () => {
  expect(
    (
      await linesOf(
        'sequenceDiagram\n alt is sick\n A->>B: a\n else is well\n A->>B: b\n end\n opt When late\n A->>B: c\n end',
      )
    ).filter((each) => each.startsWith('- ')),
  ).toEqual(['- In this case, is sick:', '- Otherwise, is well:', '- Only in this case, When late:'])
  expect((await linesOf('flowchart TD\n a{Ok} -->|otherwise| b\n a -->|elsewhere| c'))[0]).toBe(
    '1. Ok (a question): goes to b (2) (otherwise), and to c (3) if elsewhere.',
  )
})

test('empty notes, methods in markdown, and parts deep inside', async () => {
  expect((await linesOf('sequenceDiagram\n A->>B: x\n Note over A: <br>')).at(-1)).toBe('- Note on A.')
  expect(await linesOf('classDiagram\n class C {\n +"`run **c**()`"\n }')).toEqual(['1. C has: run c() (public).'])
  expect(await linesOf('classDiagram\n class C {\n +"`run **c**(int x) List~int~`"\n }')).toEqual([
    '1. C has: run c(int x) : List<int> (public).',
  ])
  expect(await linesOf('stateDiagram-v2\n state A {\n state B {\n state Q {\n x\n --\n y\n }\n }\n }')).toContain(
    '### Part 1 of Q',
  )
})

test('counts and names the boxes', async () => {
  const flow = await modelOf('flowchart TD\n subgraph g\n a:::quiet --> b\n end\n g --> c["x<sup>2</sup>"]:::important')
  expect(boxesOf('flowchart', flow)).toEqual([
    { id: 'a', name: 'a', number: 1, marks: ['quiet'] },
    { id: 'b', name: 'b', number: 2, marks: [] },
    { id: 'c', name: 'x^2', number: 3, marks: ['important'] },
  ])
  expect(madeNameOf('flowchart', flow)).toBe('Flowchart, 3 boxes')
  expect(madeNameOf('flowchart', await modelOf('flowchart TD\n a'))).toBe('Flowchart, 1 box')
  const steps = await modelOf('sequenceDiagram\n A->>B: x\n loop y\n B->>A: z\n end')
  expect(boxesOf('sequence', steps)).toEqual([])
  expect(madeNameOf('sequence', steps)).toBe('Sequence diagram, 2 messages')
  const states = await modelOf('stateDiagram-v2\n [*] --> a\n state b {\n c\n }\n a --> [*]')
  expect(boxesOf('state', states).map(({ id, number }) => [id, number])).toEqual([
    ['a', 1],
    ['c', 2],
  ])
  expect(madeNameOf('state', states)).toBe('State diagram, 2 states')
  expect(madeNameOf('class', await modelOf('classDiagram\n class A'))).toBe('Class diagram, 1 class')
  expect(madeNameOf('state', await modelOf('stateDiagram-v2\n [*] --> [*]'))).toBe('State diagram')
  expect(madeNameOf('er', await modelOf('erDiagram\n A ||--|| B : x'))).toBe('Entity relationship diagram, 2 entities')
})

// ---- Never a list with a hole

// Each field of each model of Mermaid 13.0.0. A new version with a field that is not here fails the test: then a person decides.
// `words`: it is in the list, and the test after this one changes it to prove that. `twice`: another field has it too. `no`: it is not a fact, and the reason stands beside it. `missing`: no list, and the reader sees the source.
const same = {
  ast: 'no: a place in the source',
  id: 'no: the list has the name',
  accTitle: 'no: the renderer makes it the name',
  accDescr: 'no: the renderer makes it the description',
  warnings: 'no: for the author',
  title: 'words',
  direction: 'no: the way it is laid out',
  classes: 'words: the three marks',
  styles: 'no: a colour',
}
const link = 'no: a place to go to, which we do not draw, and the renderer warns'
const fields: Record<string, Record<string, Record<string, string>>> = {
  flowchart: {
    FlowModel: {
      ...same,
      vertices: 'words',
      edges: 'words',
      subgraphs: 'words',
      defaultInterpolate: 'no: the form of a line',
      defaultStyle: 'no: a colour',
      tooltips: link,
      links: link,
      callbacks: link,
      swimlane: 'missing',
      classes: 'no: colours',
      styles: '',
    },
    FlowVertex: {
      ...same,
      text: 'words',
      labelType: 'words: how the text is read',
      type: 'words: a shape with a meaning, a sign with no words, or a diagram',
      props: 'no: Mermaid does not draw it',
      dir: 'no: Mermaid does not draw it',
      link,
      linkTarget: link,
      icon: 'missing',
      img: 'missing',
      form: 'no: only with icon',
      pos: 'no: only with icon',
      constraint: 'no: only with img',
      pin: 'no: a place',
      metadata: 'no: each key that is a fact has its own field',
      assetWidth: 'no: a size',
      assetHeight: 'no: a size',
      folded: 'missing',
    },
    FlowModelEdge: { type: 'words', stroke: 'words', step: 'words' },
    FlowEdgeRecord: {
      ...same,
      isUserDefinedId: 'no: an id',
      start: 'words',
      end: 'words',
      type: 'words',
      stroke: 'words',
      length: 'no: the room between boxes',
      text: 'words',
      labelType: 'words: how the text is read',
      classes: 'no: a colour',
      style: 'no: a colour',
      interpolate: 'no: the form of a line',
      animate: 'no: it moves',
      animation: 'no: it moves',
    },
    FlowModelSubgraph: {
      ...same,
      title: 'words',
      labelType: 'words: how the text is read',
      nodes: 'words',
      dir: 'no: the way it is laid out',
      metadata: 'missing: a closed group',
      listed: 'no: the boxes that another group has, where the list says them',
    },
  },
  sequence: {
    SequenceModel: { ...same, participants: 'words', boxes: 'words', statements: 'words' },
    SequenceParticipant: {
      ...same,
      label: 'words',
      kind: 'words',
      wrap: 'no: a line break',
      box: 'words',
      createAst: 'no: createdBy says it',
      createdBy: 'words',
      destroyAst: 'no: destroyedBy says it',
      destroyedBy: 'words',
      links: link,
      properties: link,
    },
    SequenceBox: {
      ...same,
      label: 'words',
      color: 'no: a colour',
      wrap: 'no: a line break',
      participants: 'twice: the box of each participant',
    },
    SequenceMessage: {
      ...same,
      kind: 'words',
      from: 'words',
      to: 'words',
      text: 'words',
      wrap: 'no: a line break',
      arrow: 'words',
      activation: 'words',
      central: 'words',
    },
    SequenceNote: {
      ...same,
      kind: 'words',
      placement: 'no: a side',
      participants: 'words',
      text: 'words',
      wrap: 'no: a line break',
    },
    SequenceActivation: { ...same, kind: 'words', participant: 'words', active: 'words' },
    FragmentSection: { ...same, label: 'words', wrap: 'no: a line break', statements: 'words' },
    SequenceFragment: { ...same, kind: 'words', fragment: 'words', sections: 'words' },
    SequenceRect: { ...same, kind: 'words', color: 'no: a colour', statements: 'words' },
    SequenceAutonumber: {
      ...same,
      kind: 'words',
      start: 'words',
      step: 'words',
      visible: 'no: we always show the numbers',
    },
  },
  state: {
    StateModel: {
      ...same,
      states: 'words',
      regions: 'words',
      transitions: 'words',
      notes: 'words',
      links: link,
      classes: 'no: colours',
    },
    StateNode: {
      ...same,
      kind: 'words',
      descriptions: 'words',
      markdown: 'words: how the text is read',
      parent: 'words',
      dir: 'no: the way it is laid out',
      title: 'missing: with embed',
      folded: 'missing: with embed',
    },
    StateRegion: { ...same, parent: 'words', dir: 'no: the way it is laid out' },
    StateTransition: { ...same, from: 'words', to: 'words', label: 'words' },
    StateNote: { ...same, target: 'words', side: 'no: a side', text: 'words' },
  },
  class: {
    ClassModel: {
      ...same,
      relations: 'words',
      namespaces: 'words',
      notes: 'words',
      interfaces: 'words',
      styleClasses: 'no: colours',
      callbacks: link,
      classes: 'words',
    },
    ClassMember: { ...same },
    MemberParts: {
      kind: 'words: brackets',
      visibility: 'words',
      name: 'words',
      parameters: 'words',
      returnType: 'words',
      classifier: 'words',
    },
    ClassNode: {
      ...same,
      label: 'words',
      markdown: 'words: how the text is read',
      type: 'words',
      annotations: 'words',
      attributes: 'words',
      methods: 'words',
      parent: 'words',
      link,
      linkTarget: link,
      tooltip: link,
      haveCallback: link,
    },
    RelationEnd: { ...same, type: 'words', multiplicity: 'words' },
    ClassRelation: { ...same, start: 'words', end: 'words', line: 'words', label: 'words' },
    ClassNamespace: {
      ...same,
      label: 'words',
      markdown: 'words: how the text is read',
      parent: 'words',
      explicit: 'no: both are drawn',
      classes: 'twice: the parent of each class',
      notes: 'twice: the parent of each note',
      children: 'twice: the parent of each',
    },
    ClassNote: { ...same, text: 'words', markdown: 'words: how the text is read', class: 'words', parent: 'words' },
    ClassInterface: { ...same, label: 'words', classId: 'twice: the relation' },
  },
  er: {
    ErModel: { ...same, entities: 'words', relationships: 'words', subgraphs: 'words', classes: 'no: colours' },
    ErAttribute: {
      ...same,
      type: 'words',
      name: 'words',
      keys: 'words',
      comment: 'words',
      commentMarkdown: 'words: how the text is read',
    },
    ErEntity: {
      ...same,
      name: 'words',
      nameMarkdown: 'words: how the text is read',
      alias: 'words',
      aliasMarkdown: 'words: how the text is read',
      attributes: 'words',
    },
    ErEnd: { name: 'words', subgraph: 'no: the name says it', cardinality: 'words' },
    ErRelationship: {
      ...same,
      from: 'words',
      to: 'words',
      identifying: 'words',
      label: 'words',
      labelMarkdown: 'words: how the text is read',
    },
    ErSubgraph: {
      ...same,
      name: 'no: an id',
      title: 'words',
      titleMarkdown: 'words: how the text is read',
      members: 'words',
    },
  },
}
/** The parts of a model that are only colours or places to go to. */
const notFacts =
  /^(?:FlowClass|FlowClassRecord|FlowLinkRecord|FlowCallbackRecord|StateClass|StateLink|ClassStyleClass|ClassCallback|ErClass)$/
/** Each value that a field can have. A new one could be a new fact. */
const values: Record<string, string> = {
  ParticipantKind: 'participant actor boundary control entity database collections queue',
  ArrowKind:
    'solid dotted solid_cross dotted_cross solid_open dotted_open solid_point dotted_point bidirectional_solid bidirectional_dotted solid_top solid_bottom stick_top stick_bottom ' +
    'solid_arrow_top_reverse solid_arrow_bottom_reverse stick_arrow_top_reverse stick_arrow_bottom_reverse solid_top_dotted solid_bottom_dotted stick_top_dotted stick_bottom_dotted ' +
    'solid_arrow_top_reverse_dotted solid_arrow_bottom_reverse_dotted stick_arrow_top_reverse_dotted stick_arrow_bottom_reverse_dotted',
  ArrowHead: 'arrow open cross solidTop solidBottom stickTop stickBottom',
  FragmentKind: 'loop alt opt par par_over critical break',
  StateKind: 'plain choice fork join start end composite embed',
  RelationType: 'none aggregation extension composition dependency lollipop',
  ErCardinality: 'zeroOrOne zeroOrMore oneOrMore onlyOne mdParent',
  Visibility: '# + ~ -',
  Classifier: '$ *',
}

const packages = new URL('../../node_modules/@mermaid-js/', import.meta.url)
const read = (path: string) => readFileSync(new URL(path, packages), 'utf8').replace(/\/\*[\s\S]*?\*\//g, '')
const typeFiles: Record<string, string[]> = {
  flowchart: ['diagram-flowchart/dist/parser/model.d.ts', 'shared/dist/parser/flow-model.d.ts'],
  sequence: ['diagram-sequence/dist/model.d.ts'],
  state: ['diagram-state/dist/parser/model.d.ts'],
  class: ['diagram-class/dist/parser/model.d.ts', 'diagram-class/dist/parser/member.d.ts'],
  er: ['diagram-er/dist/parser/model.d.ts'],
}
/** The fields of each interface in a file of types: the lines with one step of space before them. */
const interfacesOf = (text: string) =>
  new Map(
    [...text.matchAll(/^export interface (\w+)[^{]*\{\n([\s\S]*?)^\}/gm)].map(([, name = '', body = '']) => [
      name,
      [...body.matchAll(/^ {4}(?:readonly )?(\w+)\??:/gm)].map(([, field]) => field!),
    ]),
  )

for (const [type, files] of Object.entries(typeFiles)) {
  test(`we know every field that Mermaid has for ${type}`, () => {
    const text = files.map(read).join('\n')
    const all = interfacesOf(text)
    /** From the model down, so a new part of the model is found too. */
    const reached = new Set<string>()
    const visit = (name: string) => {
      if (reached.has(name) || !all.has(name)) return
      reached.add(name)
      const start = text.search(new RegExp(`export interface ${name}\\b`))
      for (const [word] of text.slice(start, text.indexOf('\n}', start)).matchAll(/\b[A-Z]\w+/g)) {
        visit(word)
        for (const [each] of text
          .match(new RegExp(`^export type ${word} = ([^;]*);`, 'm'))?.[1]
          ?.matchAll(/\b[A-Z]\w+/g) ?? [])
          visit(each)
      }
    }
    visit(Object.keys(fields[type]!)[0]!)
    expect([...reached].filter((name) => !notFacts.test(name)).sort()).toEqual(Object.keys(fields[type]!).sort())
    for (const [name, known] of Object.entries(fields[type]!))
      for (const field of all.get(name)!) expect(known[field], `${name}.${field}`).toMatch(/^(words|twice|no|missing)/)
    for (const [, name = '', body = ''] of text.matchAll(/^export type (\w+) = ((?:'[^']*'|[\s|])+);/gm)) {
      if (!/^(?:StateDirection|ErDirection|ItemType)$/.test(name))
        expect(
          [...body.matchAll(/'([^']*)'/g)]
            .map(([, each]) => each!)
            .filter(Boolean)
            .sort(),
          name,
        ).toEqual(values[name]?.split(' ').sort())
    }
  })
}
// Where the things of each interface stand in a model, and sources that together use every field.
type Statement = Models['sequence']['statements'][number]
const allStatements = (list: readonly Statement[]): Statement[] =>
  list.flatMap((each) => [
    each,
    ...('statements' in each ? allStatements(each.statements) : []),
    ...('sections' in each ? each.sections.flatMap((one) => allStatements(one.statements)) : []),
  ])
const ofKind =
  <Kind extends Statement['kind']>(kind: Kind) =>
  (m: Models['sequence']) =>
    allStatements(m.statements).filter((each): each is Extract<Statement, { kind: Kind }> => each.kind === kind)
const places: { [Each in Type]: Record<string, (model: Models[Each]) => readonly object[]> } = {
  flowchart: {
    FlowModel: (m) => [m],
    FlowVertex: (m) => m.vertices,
    FlowModelEdge: (m) => m.edges,
    FlowEdgeRecord: (m) => m.edges,
    FlowModelSubgraph: (m) => m.subgraphs,
  },
  sequence: {
    SequenceModel: (m) => [m],
    SequenceParticipant: (m) => m.participants,
    SequenceBox: (m) => m.boxes,
    SequenceMessage: ofKind('message'),
    SequenceNote: ofKind('note'),
    SequenceActivation: ofKind('activation'),
    SequenceFragment: ofKind('fragment'),
    FragmentSection: (m) => ofKind('fragment')(m).flatMap((each) => each.sections),
    SequenceRect: ofKind('rect'),
    SequenceAutonumber: ofKind('autonumber'),
  },
  state: {
    StateModel: (m) => [m],
    StateNode: (m) => m.states,
    StateRegion: (m) => m.regions,
    StateTransition: (m) => m.transitions,
    StateNote: (m) => m.notes,
  },
  class: {
    ClassModel: (m) => [m],
    ClassMember: () => [],
    MemberParts: (m) => m.classes.flatMap((each) => [...each.attributes, ...each.methods]),
    ClassNode: (m) => m.classes,
    RelationEnd: (m) => m.relations.flatMap((each) => [each.start, each.end]),
    ClassRelation: (m) => m.relations,
    ClassNamespace: (m) => m.namespaces,
    ClassNote: (m) => m.notes,
    ClassInterface: (m) => m.interfaces,
  },
  er: {
    ErModel: (m) => [m],
    ErAttribute: (m) => m.entities.flatMap((each) => each.attributes),
    ErEntity: (m) => m.entities,
    ErEnd: (m) => m.relationships.flatMap((each) => [each.from, each.to]),
    ErRelationship: (m) => m.relationships,
    ErSubgraph: (m) => m.subgraphs,
  },
}
/** The things of one interface in a model. */
const thingsIn = <Each extends Type>(type: Each, name: string, model: unknown) =>
  places[type][name]!(model as Models[Each]) as Record<string, unknown>[]
const full: Record<Type, string> = {
  flowchart:
    '---\ntitle: T\n---\nflowchart TD\n subgraph g ["`**G**`"]\n a["`**A**`"]\n end\n class g warning\n a e1@-->|"`**x**`"| b{B}:::quiet\n e1@{ step: 2 }\n b -.->|no| a',
  sequence:
    'sequenceDiagram\n title: T\n box red Team\n actor A as Al\n end\n autonumber 5 2\n A->>+B: x\n B-->>-A: y\n A->>()B: z\n create participant C\n A->>C: c\n destroy C\n C->>A: d\n Note over A,B: n\n activate B\n deactivate B\n alt q\n A->>B: r\n end\n rect red\n A->>B: s\n end',
  state:
    '---\ntitle: T\n---\nstateDiagram-v2\n state "`**L**`" as Long\n state P {\n x\n --\n y\n }\n Long --> P: go\n class Long warning\n note right of Long: n',
  class:
    '---\ntitle: T\n---\nclassDiagram\n namespace N["`**N**`"] {\n namespace M {\n class A["`**A**`"]\n note "inside"\n }\n }\n class A:::warning\n class B~T~ {\n <<abstract>>\n +int age$\n -run(int x) bool*\n }\n A "1" <|-- "2" B : has\n foo "1" --() "2" qux\n note for A "`**n**`"',
  er: '---\ntitle: T\n---\nerDiagram\n subgraph S ["`**S**`"]\n A["`**al**`"]:::warning {\n int id PK "`**c**`"\n }\n end\n "`**N**`" ||--o{ A : "`**has**`"\n class S warning',
}
/** Fields where some values say nothing, such as a class with a colour, the type of a plain box, or the brackets of an attribute. All others count in each place. */
const onlySome = /^(?:\w+\.(?:labelType|classes)|FlowVertex\.type|MemberParts\.(?:kind|parameters|returnType))$/
const changed = (value: unknown): unknown =>
  typeof value === 'string'
    ? `${value}q`
    : typeof value === 'number'
      ? value + 7
      : typeof value === 'boolean'
        ? !value
        : Array.isArray(value)
          ? []
          : undefined
for (const [type, source] of Object.entries(full) as [Type, string][]) {
  test(`a change of any fact of a ${type} changes the list`, async () => {
    await htmlOf(source)
    const model = await modelOf(source)
    const listFor = (one: unknown) => {
      try {
        return JSON.stringify(wordsOf(type, one, { current: '' }))
      } catch {
        return 'it throws'
      }
    }
    const before = listFor(model)
    for (const name of Object.keys(places[type])) {
      const known = interfacesOf(typeFiles[type]!.map(read).join('\n')).get(name)!
      for (const field of known.filter((each) => fields[type]![name]![each]!.startsWith('words'))) {
        // An empty list has nothing to take away.
        const has = (each: Record<string, unknown>) =>
          each[field] !== undefined && !(Array.isArray(each[field]) && !each[field].length)
        const count = thingsIn(type, name, model).filter(has).length
        const seen = thingsIn(type, name, model).filter((each, i) => {
          if (!has(each)) return false
          const copy = structuredClone(model)
          const one = thingsIn(type, name, copy)[i]!
          one[field] = changed(one[field])
          return listFor(copy) !== before
        })
        expect(seen.length, `${name}.${field}, in ${count} places`).toBeGreaterThanOrEqual(
          onlySome.test(`${name}.${field}`) ? 1 : Math.max(count, 1),
        )
      }
    }
    expect(Object.keys(places[type]).sort()).toEqual(Object.keys(fields[type]!).sort())
  })
}

test('we know every kind of participant and statement', () => {
  const text = read('diagram-sequence/dist/model.d.ts')
  expect(
    [.../PARTICIPANT_KINDS: readonly \[([^\]]*)\]/.exec(text)![1]!.matchAll(/"(\w+)"/g)].map(([, each]) => each),
  ).toEqual(values['ParticipantKind']!.split(' '))
  expect(/type SequenceStatement = ([^;]*);/.exec(text)![1]).toBe(
    'SequenceMessage | SequenceNote | SequenceActivation | SequenceFragment | SequenceRect | SequenceAutonumber',
  )
})

test('a value that we do not know gives no list', async () => {
  /** The list of a source, after `make` gives its model a value. `Object.assign` takes a value that the types refuse. */
  const change = async <Each extends Type>(type: Each, source: string, make: (model: Models[Each]) => object) => {
    const model = structuredClone(await modelOf(source)) as Models[Each]
    make(model)
    return wordsOf(type, model, { current: '' })
  }
  const flow = 'flowchart TD\n a --> b'
  const flat = 'sequenceDiagram\n A->>B: x'
  for (const words of [
    await change('flowchart', flow, (m) => Object.assign(m.edges[0]!, { type: 'arrow_new' })),
    await change('flowchart', flow, (m) => Object.assign(m.edges[0]!, { stroke: 'wavy' })),
    await change('flowchart', flow, (m) => Object.assign(m, { swimlane: true })),
    await change('flowchart', flow, (m) => Object.assign(m.vertices[0]!, { folded: true })),
    await change('flowchart', flow, (m) => Object.assign(m.edges[0]!, { end: 'gone' })),
    await change('flowchart', flow, (m) => Object.assign(m.edges[0]!, { stroke: 'invisible', text: 'x' })),
    await change('sequence', flat, (m) => Object.assign(m.statements[0]!, { arrow: 'new' })),
    await change('sequence', flat, (m) => Object.assign(m.statements[0]!, { kind: 'new' })),
    await change('sequence', flat, (m) => Object.assign(m.participants[0]!, { kind: 'new' })),
    await change('state', 'stateDiagram-v2\n a --> b', (m) => Object.assign(m.states[0]!, { kind: 'embed' })),
    await change('state', 'stateDiagram-v2\n a --> b', (m) => Object.assign(m.states[0]!, { kind: 'new' })),
    await change('class', 'classDiagram\n A --> B', (m) => Object.assign(m.relations[0]!.end, { type: 'new' })),
    await change('class', 'classDiagram\n A --> B', (m) => Object.assign(m.relations[0]!.end, { type: 'lollipop' })),
    await change('er', 'erDiagram\n A ||--|| B : x', (m) =>
      Object.assign(m.relationships[0]!.to, { cardinality: 'new' }),
    ),
  ])
    expect(words).toEqual({ missing: expect.stringMatching(/\w/) })
})

// ---- By count

const large: Record<Type, string> = {
  flowchart: `flowchart LR
    subgraph g1 [Navigateur]
      n1[Élève écrit] --> n2{Vide ?}
      n2 -->|oui| n3[Message]
      n3 -.-> n1
      n2 -->|non| n4[提交答案]
    end
    subgraph g2 [الخادم]
      n5[(قاعدة)] ==>|حفظ| n6>Flag]
      n6 --- n7((Circle))
    end
    n4 --> n5 & n7
    n7 <--> n1
    n8[/"Quote #quot;x#quot; & <b>bold</b>"/] --o n7`,
  sequence: `sequenceDiagram
    participant S as Étudiant
    participant P as 服务器
    S->>P: Envoyer
    par a
      P-->>S: 好
    and b
      critical c
        P-)S: d
      option e
        S-xP: f
      end
    end
    Note left of S: مرحبا`,
  state: `stateDiagram-v2
    [*] --> Prêt
    Prêt --> 运行: départ
    state 运行 {
      [*] --> Deep
      state Deep {
        x --> y: مرحبا
      }
    }
    运行 --> [*]: fin
    note left of Prêt: Attend`,
  class: `classDiagram
    class Élève {
      +String nom
      +écrire(texte) bool
    }
    Élève "1" --> "*" Réponse : écrit
    Personne <|-- Élève
    Fly ()-- Élève
    note for Réponse "好"`,
  er: `erDiagram
    ÉLÈVE ||--o{ RÉPONSE : écrit
    ÉLÈVE {
      int id PK "好"
      string nom
    }
    COURS }|..|{ ÉLÈVE : مرحبا`,
}
/** Every text that a model has as a fact, with the number of times that it stands there. */
const textsOf: { [Each in Type]: (model: Models[Each]) => string[] } = {
  flowchart: (m) => [...m.vertices, ...m.edges].map((each) => each.text).concat(m.subgraphs.map((each) => each.title)),
  sequence: (m) => {
    const all = (list: readonly Statement[]): string[] =>
      list.flatMap((each) =>
        each.kind === 'fragment'
          ? each.sections.flatMap((one) => [one.label, ...all(one.statements)])
          : ['text' in each ? each.text : ''],
      )
    return [...m.participants.map((each) => each.label), ...all(m.statements)]
  },
  state: (m) => [
    ...m.states.filter((each) => /plain|composite/.test(each.kind)).map((each) => each.id),
    ...m.transitions.map((each) => each.label),
    ...m.notes.map((each) => each.text),
  ],
  class: (m) => [
    ...m.classes.flatMap((each) => [
      each.label,
      ...each.attributes.map((one) => one.name),
      ...each.methods.flatMap((one) => [one.name, one.parameters, one.returnType]),
    ]),
    ...m.relations.map((each) => each.label ?? ''),
    ...m.notes.map((each) => each.text),
    ...m.interfaces.map((each) => each.label),
  ],
  er: (m) => [
    ...m.entities.flatMap((each) => [
      each.name,
      ...each.attributes.flatMap((one) => [one.type, one.name, one.comment]),
    ]),
    ...m.relationships.map((each) => each.label),
  ],
}
const textsIn = <Each extends Type>(type: Each, model: unknown) => textsOf[type](model as Models[Each])
for (const [type, source] of Object.entries(large) as [Type, string][]) {
  test(`every box, arrow and label of a ${type} is in the list, by count`, async () => {
    const model = await modelOf(source)
    const html = await htmlOf(source)
    const text = unescape(html.replace(/<[^>]*>/g, ''))
    const times = new Map<string, number>()
    for (const each of textsIn(type, model)) if (each.trim()) times.set(each, (times.get(each) ?? 0) + 1)
    expect(times.size).toBeGreaterThan(5)
    for (const [each, count] of times) {
      const shown = each
        .replace(/&quot;/g, '"')
        .replace(/<[^>]*>/g, '')
        .replace(/&amp;/g, '&')
      expect(text.split(shown).length - 1, shown).toBeGreaterThanOrEqual(count)
    }
    expect([...html.matchAll(/<li value="(\d+)">/g)].map(([, each]) => Number(each)).sort((a, b) => a - b)).toEqual(
      type === 'sequence' ? [1, 2, 3, 4] : boxesOf(type, model).map(({ number }) => number),
    )
    // Each arrow is said once, from its first box.
    const arrows = { flowchart: 10, state: 5, class: 3, er: 2, sequence: 4 }[type]
    const said = {
      flowchart: /goes (?:by a \w+ arrow )?to |and to |has a line to /g,
      state: /goes to |and to /g,
      class: /points to|is a kind of|offers the/g,
      er: /(?:One or more|One) \S+ \(/g,
      sequence: / to /g,
    }[type]
    expect(text.match(said)).toHaveLength(arrows)
  })
}

test('every word of the drawing is in the list', async () => {
  for (const source of [
    ...Object.values(large),
    '---\ntitle: Le titre\n---\nflowchart LR\n a@{ shape: cyl, label: "DB" } e1@--> b["<a href=\'https://e.example\'>here</a>"]\n subgraph s ["`**S**`"]\n b\n end\n b --> c["`- one\n  - two`"]',
    'sequenceDiagram\n title: My title\n participant Z as Nobody writes\n box red Team\n participant B\n end\n B->>Z: a<br>b\n rect red\n Note over B: deep\n end',
    'stateDiagram-v2\n state "`**Long**`" as L\n L: more\n state Out {\n state In {\n [*] --> Core\n }\n }\n note left of In: on group\n L --> Out: go',
    'classDiagram\n class A["Label"] {\n <<service>>\n -run(Map~K~ m) List~int~*\n }\n namespace N["Space"] {\n class B\n }\n A "1" o--> "n" B : both',
    'erDiagram\n "Big Thing" {\n string(9) name PK "the name"\n }\n subgraph S [Title]\n A[Alias]\n end\n "Big Thing" one or more to zero or one A : has',
  ]) {
    const list = unescape((await htmlOf(source)).replace(/<\/?(?:sup|sub)>/g, '').replace(/<[^>]*>/g, ' '))
    const { svg } = await mermaid.render('drawing', source)
    const drawn = [...svg.matchAll(/<text\b[\s\S]*?<\/text>/g)]
      .flatMap(([all]) => unescape(all.replace(/<[^>]*>/g, ' ')).match(/[\p{L}\p{N}]+/gu) ?? [])
      // The sign on a frame: the list says "At the same time" and "This must happen".
      .filter((word) => !/^(?:par|critical|PK)$/.test(word))
    expect(drawn.length).toBeGreaterThan(4)
    for (const word of drawn) expect(list).toContain(word)
  }
})

// ---- Words from right to left

/** What stands in the list outside of every <bdi>. */
const ours = (html: string) => html.replace(/<bdi>[^]*?<\/bdi>/g, '\u2026').replace(/<[^>]*>/g, '')
const rightToLeft: Record<Type, [source: string, sentences: string[]]> = {
  flowchart: [
    '---\ntitle: כותרת\n---\nflowchart LR\n subgraph g ["קבוצה"]\n A["אבג"] --> |כן|B["דהו"]\n end\n subgraph h ["קבוצה"]\n Q{"האם"}\n end\n Q -->|כן| A\n Q --- C@{ shape: bolt, label: "מהר" }\n g --> h',
    [
      '<li value="1"><b><bdi>אבג</bdi></b>: goes to <bdi>דהו</bdi> <span class="ubc-dia-ref">(2)</span> (<bdi>כן</bdi>).</li>',
      'goes to <bdi>אבג</bdi> <span class="ubc-dia-ref">(1)</span> if <bdi>כן</bdi>',
      '<h4><bdi>קבוצה</bdi> (the first of 2)</h4>',
      'the group <bdi>קבוצה</bdi> (the second of 2)',
      '<b><bdi>מהר</bdi> (a lightning bolt)</b>',
      '<p><b><bdi>כותרת</bdi></b></p>',
    ],
  ],
  sequence: [
    'sequenceDiagram\n box red فريق\n actor A as طالب\n end\n participant B as خادم\n A->>+B: سؤال\n B-->>-A: جواب\n Note over A,B: ملاحظة\n alt نعم\n A->>()B: أ\n else لا\n A->>B: ب\n end\n loop دائما\n A->>A: ت\n end',
    [
      '<b><bdi>طالب</bdi></b> to <b><bdi>خادم</bdi></b>: <bdi>سؤال</bdi>.',
      '<b><bdi>طالب</bdi></b> (a person)',
      'If <bdi>نعم</bdi>:',
      'Otherwise, <bdi>لا</bdi>:',
      'Repeat, <bdi>دائما</bdi>:',
      'the group <b><bdi>فريق</bdi></b>',
    ],
  ],
  state: [
    'stateDiagram-v2\n state "מצב" as a\n a: עוד\n state "גדול" as g {\n [*] --> b\n b --> [*]: סוף\n --\n c\n }\n b: בית\n c: גמל\n a --> g: לך\n note right of a: הערה',
    [
      '<b><bdi>מצב</bdi></b>, with the words &quot;<bdi>עוד</bdi>&quot;: goes to the group <bdi>גדול</bdi> (<bdi>לך</bdi>).',
      'the end of part 1 of <bdi>גדול</bdi> (<bdi>סוף</bdi>)',
      '<h5>Part 2 of <bdi>גדול</bdi></h5>',
      '(1)</span>: <bdi>הערה</bdi>.',
    ],
  ],
  class: [
    'classDiagram\n namespace N["מרחב"] {\n class A["חיה"]\n }\n class A {\n <<מופשט>>\n +גיל\n -רוץ(מרחק) מספר\n +"`**שם**()`"\n }\n class B["כלב"]\n A "אחד" <|-- "הרבה" B : סוג\n note for B "נובח"\n note "כללי"\n עף ()-- B',
    [
      '<bdi>גיל</bdi> (public)',
      '<bdi>רוץ</bdi>(<bdi>מרחק</bdi>): <bdi>מספר</bdi> (private)',
      '(<bdi>מופשט</bdi>) has:',
      '<bdi>הרבה</bdi> <bdi>כלב</bdi> <span class="ubc-dia-ref">(2)</span> is a kind of <bdi>אחד</bdi> <bdi>חיה</bdi>',
      ': <bdi>סוג</bdi>.',
      'Note: <bdi>כללי</bdi>.',
      'the interface <bdi>עף</bdi>',
    ],
  ],
  er: [
    'erDiagram\n subgraph s ["مجموعة"]\n "زبون"\n end\n "زبون" {\n نص اسم PK "تعليق"\n }\n "زبون" ||--o{ "طلب" : "يطلب"',
    [
      '<bdi>نص</bdi> <bdi>اسم</bdi> (primary key, &quot;<bdi>تعليق</bdi>&quot;)',
      'One <bdi>زبون</bdi> <span class="ubc-dia-ref">(1)</span> <bdi>يطلب</bdi> zero or more <bdi>طلب</bdi>',
      '<h4><bdi>مجموعة</bdi></h4>',
    ],
  ],
}
for (const [type, [source, sentences]] of Object.entries(rightToLeft)) {
  test(`words from right to left move nothing beside them in a ${type}`, async () => {
    const html = await htmlOf(source)
    for (const each of sentences) expect(html).toContain(each)
    expect(ours(html)).not.toMatch(/[\u0590-\u08ff]/)
  })
}
test('no word of a source stands outside a <bdi>', async () => {
  // The source has only capital letters that our own sentences never have.
  for (const [type, source] of Object.entries(full)) {
    const model = await modelOf(source)
    const change = (value: unknown, key = ''): unknown =>
      Array.isArray(value)
        ? /^(?:classes|keys|styles|nodes|members|participants)$/.test(key) && typeof value[0] === 'string'
          ? value
          : value.map((each) => change(each, key))
        : value && typeof value === 'object'
          ? Object.fromEntries(Object.entries(value).map(([name, each]) => [name, change(each, name)]))
          : typeof value === 'string' &&
              (/^(?:text|title|label|comment|alias|multiplicity|parameters|returnType|annotations|descriptions)$/.test(
                key,
              ) ||
                (type === 'class' && key === 'name'))
            ? value.replace(/[A-Za-z]+/g, 'ŽŽ')
            : value
    const words = wordsOf(type as Type, change(model), { current: '' })
    expect('html' in words && words.html).toContain('ŽŽ')
    expect(ours('html' in words ? words.html : '')).not.toContain('Ž')
  }
})

test('a note keeps the words of a name that has our own words in it', async () => {
  expect(
    (
      await linesOf(
        'sequenceDiagram\n participant A as Sam, and Lee\n participant B as Kim\n A->>B: hi\n Note over A,B: later',
      )
    ).join('\n'),
  ).toContain('Note on Sam, and Lee and Kim: later.')
})

test('a large list leaves room for the drawings', async () => {
  const flow = (word: string) =>
    `flowchart TD\n${Array.from({ length: 300 }, (_, i) => `n${i % 200}[${word}${i % 200}]<-->|${word}| n${(i * 7 + 1) % 200}`).join('\n')}`
  const small = wordsOf('flowchart', await modelOf(flow('a')), { current: '' })
  const wide = wordsOf('flowchart', await modelOf(flow('א')), { current: '' })
  if (!('html' in small && 'html' in wide)) throw new Error('missing')
  // `<bdi>` changes nothing around words from left to right, so a large list has it only around the others.
  expect(small.html).not.toContain('<bdi>')
  expect(ours(wide.html)).not.toMatch(/א/)
  expect(partsOf(small.html)).toBeLessThan(1100)
  expect(partsOf(wide.html)).toBeLessThan(2400)
})

test('words that attack the page stay words', async () => {
  for (const source of [
    'flowchart TD\n a["</b><script>alert(1)</script>"] -->|"<img src=x onerror=y>"| b["#8238;abc&quot; onclick=&quot;"]',
    'sequenceDiagram\n participant A as <svg onload=x>\n A->>A: </li><style>*{}</style>\n Note over A: "><b',
    'stateDiagram-v2\n state "<iframe>" as a\n a --> b: </ol><script>',
    'classDiagram\n class A["<script>"]\n A --> B : </span><a href=x>\n note "<style>"',
    'erDiagram\n "<script>" ||--|| B : "</b><img>"',
  ])
    expect(await htmlOf(source)).not.toMatch(/<(?!\/?(?:b|bdi|ol|ul|li|p|span|h[4-6]|sub|sup)[ >])/)
})
