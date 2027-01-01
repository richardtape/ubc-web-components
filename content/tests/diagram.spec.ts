import { cpSync, readdirSync, readFileSync, renameSync, rmSync } from 'node:fs'
import { readFile } from 'node:fs/promises'
import { expect, test, type Page } from '@playwright/test'
import { tableMeasurer } from '@mermaid-js/core/text/runtime'
import diagram, { roomBeside, steps, write } from '../../src/content/diagram.ts'
import { placeMarks } from '../../src/content/diagram-marks.ts'
import type { Drawing, Mistake } from '../../src/content/draw.ts'
import { draw, read } from '../../src/content/mermaid.ts'
import { rewrite, roles } from '../../src/content/mermaid-svg.ts'
import { clean, escape, inspect, unescape } from '../../src/content/safe.ts'
import { boxesOf } from '../../src/content/words.ts'
import { spacing } from '../../tests/look.ts'
import { sources } from './diagram-list.ts'
import { files, outputOf, placeOf } from './mermaid-output.ts'
import { open } from './open.ts'

type Rect = { x: number; y: number; right: number; bottom: number }
const options = { block: false, brief: false }
const make = async (source: string, more: { current?: string; direction?: string } = {}): Promise<Drawing> => {
  const made = await diagram(source, { ...options, ...more })
  if ('mistake' in made) throw new Error(`${made.line}: ${made.mistake}`)
  return made
}
const refuse = async (source: string): Promise<Mistake> => {
  const made = await diagram(source, options)
  if (!('mistake' in made)) throw new Error('It drew it.')
  return made
}
const count = (many: number, one: (i: number) => string) => Array.from({ length: many }, (_, i) => one(i)).join('\n')
const picturesOf = (html: string) => html.split(/(?=<svg )/)
const classesOf = (html: string) =>
  picturesOf(html).map((each) => /class="([^"]*)"/.exec(each)![1]!.replaceAll('ubc-dia-', '').replace(/^pic /, ''))
const widthsOf = (html: string) => picturesOf(html).map((each) => Number(/width="([\d.]+)em"/.exec(each)![1]))
/** The words of a drawing, with a space where a line ends. The marks are not in it. */
const wordsOf = (html: string) =>
  unescape(
    html
      .replace(/<g class="ubc-dia-(?:number|here|alert)">.*?<\/g>/g, '')
      .replace(/<\/text>|<tspan[^>]* y="[^>]*>/g, ' ')
      .replace(/<[^>]*>/g, ''),
  ).replace(/\s+/g, ' ')

// These need no page, so they run once.
const noPage = () =>
  test.beforeEach(({ browserName }) => {
    test.skip(browserName !== 'chromium', 'no page')
  })

test.describe('a drawing', () => {
  noPage()
  for (const [name, { type, source, warns = [] }] of Object.entries(sources))
    test(name, async () => {
      const made = await make(source)
      expect(inspect(made.html, 'diagram', true)).toEqual({ faults: [], isEmpty: false })
      expect(inspect(made.words!, 'diagram', true).faults).toEqual([])
      expect(await make(source)).toEqual(made)
      // Only our own names for a colour.
      expect(made.html).not.toMatch(/--mermaid-|--_(?!dia-)|\sid=|data-|<title|<desc|<a[ >]|href|\sstyle=/)
      for (const [, , value] of made.html.matchAll(/ (fill|stroke)="([^"]*)"/g))
        expect(value).toMatch(
          /^(?:none|var\(--_dia-(?:box|box-text|edge|line|text|ground|area|group|note|note-edge|number-text)\))$/,
        )
      expect(await read(source)).toMatchObject({ type })
      expect(made.warnings).toHaveLength(warns.length)
      warns.forEach((each) => expect(made.warnings!.join(' ')).toMatch(each))
      // Each has the same words, and no word is cut.
      const solid = (html: string) =>
        wordsOf(html)
          .replace(/([-/])/g, '$1 ')
          .split(' ')
          .filter(
            (each) =>
              each &&
              !/[\p{Script=Han}\p{Script=Thai}\p{Script=Hangul}\p{Script=Hiragana}\p{Script=Katakana}]/u.test(each),
          )
          .sort()
      const [first, ...others] = picturesOf(made.html).map(solid)
      for (const each of others) expect(each).toEqual(first)
    })

  test('has every word of the source', async () => {
    const words: Record<string, string> = {
      request: 'Request arrives|Token valid?|yes|no|Read the class list|Send 401|Database|Send the page',
      groups:
        'Browser|Server|Storage|Student writes an answer|Is it empty?|Before the deadline?|Refuse with a reason|Copy to the backup|Show Saved|Done',
      'old shapes':
        'Rectangle|Rounded|Stadium|Subroutine|Cylinder|Circle|Flag|Diamond|Hexagon|Lean right|Lean left|Trapezoid|Upside down|Double circle',
      'every arrow': 'a text|thick words|dotted words|between bars',
      'lines in a label': 'First line|second line|third line|nobody put a break in it|Quotes "here" and a hash #1',
      markdown: 'Bold and slanted words|Two lines',
      french: "L'étudiant écrit sa réponse|Déjà notée ?|« Merci »|Réessayer à midi, œuvre complète",
      chinese: '开始上课|是|否|开始讲课',
      arabic: 'يكتب الطالب الجواب|نعم|أحسنت|حاول مرة أخرى',
      emoji: 'Ready 🚀|👩‍🔬 Works in the lab',
      'html in a label': '<img src=x onerror=alert(1)>|<script>x</script>|1 < 2 and 3 > 2',
      feedback:
        'Student|Server|Database|Send answer|loop|[Every minute]|alt|[Feedback is ready]|[Not yet]|Try again later|The page stays open',
      fragments: 'opt|par|critical|break|[Only on Monday]|[To the office]|[Nobody is there]',
      notes: 'Thinks for a long time|Sits|Both are ready now',
      'boxes of people': 'Browser|The cloud|Page|Worker|Api',
      process: 'Ready|Running|Blocked|start|wait for disk|disk is done|timeout|exit',
      nested: 'Open|Review|Draft|hand in|First|Second|deadline|Closed',
      'state notes': 'This note has two lines|A short one|A state with a long description',
      animals: 'Animal|+int age|-String name|+move(distance) : bool|+bark()|owns|1|0..*',
      members: 'List<T>|«interface»|#T[] items|~int size|RED|GREEN',
      namespaces: 'Shapes|Paint|All sizes are in metres|Four equal sides',
      orders: 'CUSTOMER|ORDER|LINE|places|contains|int|email|PK|UK|FK|work address',
      学校: '学生|成绩|有|姓名',
      étudiant: 'Étudiant|+String prénom|+étudier(durée) : bool',
    }
    const plain = (text: string) => text.replace(/\s+/g, '')
    for (const [name, list] of Object.entries(words))
      for (const picture of picturesOf((await make(sources[name]!.source)).html))
        for (const each of list.split('|')) expect(plain(wordsOf(picture)), `${name}: ${each}`).toContain(plain(each))
  })

  test('has a role for each colour of Mermaid', async () => {
    for (const type of ['flowchart', 'sequence', 'state', 'class', 'er']) {
      const { default: plugin } = (await import(`@mermaid-js/diagram-${type}`)) as {
        default: { theme: { vars: Record<string, { kind: string }> } }
      }
      // A box can hold another diagram. We refuse that, so the colour of its frame has no role.
      const colours = Object.entries(plugin.theme.vars)
        .filter(([each, { kind }]) => kind === 'color' && !each.includes('EmbedFrame'))
        .map(([each]) => each)
      expect(
        colours.filter((each) => !roles[each]),
        type,
      ).toEqual([])
    }
    const unknown: string[] = []
    for (const { source } of Object.values(sources)) {
      const found = await read(source)
      if ('mistake' in found) throw new Error(found.mistake)
      rewrite((await draw(found.own))!.svg, [], (name) => unknown.push(name))
    }
    expect(unknown).toEqual([])
    rewrite(
      '<svg style="--_a:var(--mermaid-newColor,#fff)" viewBox="0 0 9 9"><rect fill="var(--_a)" stroke="red"/></svg>',
      [],
      (name) => unknown.push(name),
    )
    expect(unknown).toEqual(['newColor', 'red'])
  })

  test('words on the page and words on a box have their own colour', async () => {
    const colourOf = async (source: string, words: string) =>
      new RegExp(`<text(?=[^>]*fill="var\\(--_dia-([\\w-]+)\\)")[^>]*>${words}<`).exec((await make(source)).html)?.[1]
    expect(await colourOf('flowchart TD\n a@{ shape: text, label: "Alone" }', 'Alone')).toBe('text')
    expect(await colourOf(sources.activations!.source, 'User')).toBe('text')
    expect(await colourOf(sources.activations!.source, 'Web')).toBe('box-text')
    expect(await colourOf(sources.animals!.source, '0\\.\\.\\*')).toBe('text')
    // The words of a box have the colour of the group around all boxes.
    expect((await make(sources.request!.source)).html).toMatch(
      /<g class="ubc-dia-nodes" fill="var\(--_dia-box-text\)">/,
    )
    expect(await colourOf(sources.request!.source, 'Database')).toBeUndefined()
  })

  test('a question has a class, and its points begin at the top', async () => {
    const { html } = await make(sources.request!.source)
    for (const each of picturesOf(html))
      expect(each.match(/<g class="ubc-dia-node [^"]*ubc-dia-question"[^>]*><polygon points="0,-/g)).toHaveLength(1)
    expect((await make('flowchart TD\n a@{ shape: decision, label: "Ok?" }')).html).toContain('ubc-dia-question')
    expect((await make(sources['choice and fork']!.source)).html).toContain('ubc-dia-question')
    expect((await make('flowchart TD\n a[Is it a question?]')).html).not.toContain('ubc-dia-question')
  })

  test('a line in a box has no fill', async () => {
    for (const name of ['request', 'animals', 'orders']) {
      const lines = [
        ...(await make(sources[name]!.source)).html.matchAll(
          /<g class="ubc-dia-node[ "][^>]*>(.*?)<g class="ubc-dia-number"/g,
        ),
      ]
        .flatMap(([, inside]) => inside!.match(/<(?:path|rect|polygon)[^>]*>/g)!.slice(1))
        .filter((each) => each.startsWith('<path'))
      expect(lines.length, name).toBeGreaterThan(0)
      for (const each of lines) expect(each, name).toContain('fill="none"')
    }
  })
})

test.describe('what a source cannot change', () => {
  noPage()
  const flow = 'flowchart LR\n  A[Start] --> B[End]\n  B --> C[After]\n'
  const same: Record<string, [given: string, plain: string, warning: RegExp]> = {
    style: [`${flow}  style A fill:#f00,stroke-width:9px,font-size:40px\n  style Z fill:red`, flow, /has style/],
    classDef: [
      `${flow}  classDef hot fill:#f00,color:#fff,font-size:40px\n  class A hot\n  B:::hot`,
      flow,
      /has classDef/,
    ],
    'classDef default': [`${flow}  classDef default fill:#f00,font-size:40px`, flow, /has classDef/],
    'an unknown class': [`${flow}  A:::cold`, flow, /do not know/],
    linkStyle: [
      `${flow}  linkStyle 0 stroke:#0f0,stroke-width:9px\n  linkStyle default interpolate basis`,
      flow,
      /has linkStyle/,
    ],
    click: [
      `${flow}  click A "https://example.com" "A tip"\n  click B call go()\n  click C href "javascript:alert(1)"`,
      flow,
      /has a link or a click/,
    ],
    init: [
      `%%{init: {"theme":"dark","flowchart":{"nodeSpacing":300,"curve":"basis"},"themeVariables":{"mainBkg":"#f00"},"maxEdges":9999}}%%\n${flow}`,
      `\n${flow}`,
      /has settings of Mermaid/,
    ],
    'init on more than one line': [
      `%%{\n init: {"layout":"elk","look":"handDrawn",\n "securityLevel":"loose"}}%%\n${flow}`,
      `\n\n\n${flow}`,
      /has settings of Mermaid/,
    ],
    'init at the end': [
      `${flow}%%{init: {"fontFamily":"Comic Sans","themeCSS":"*{display:none}"}}%%`,
      flow,
      /has settings of Mermaid/,
    ],
    'front matter': [
      `---\nconfig:\n  theme: forest\n  layout: elk\n  flowchart:\n    nodeSpacing: 300\n---\n${flow}`,
      flow,
      /between two lines of ---/,
    ],
    'wrong front matter': [`---\n a: [b\n---\n${flow}`, flow, /between two lines of ---/],
    'an arrow that moves': [
      'flowchart LR\n  A[Start] e1@--> B[End]\n  B --> C[After]\n  e1@{ animate: true }',
      flow,
      /arrow that moves/,
    ],
    'a picture': [
      'flowchart LR\n  A[Start] --> B\n  B@{ img: "https://example.com/a.png", label: "End", w: 60, h: 60 }\n  B --> C[After]',
      flow,
      /has a picture/,
    ],
    'an icon': [
      'flowchart LR\n  A[Start] --> B\n  B@{ icon: "fa:bell", label: "End" }\n  B --> C[After]',
      flow,
      /has a picture/,
    ],
    'a closed group': [
      'flowchart LR\n subgraph g [Big]\n  a --> b\n end\n g@{ view: collapsed }',
      'flowchart LR\n subgraph g [Big]\n  a --> b\n end',
      /^$/,
    ],
    'colours in a sequence': [
      'sequenceDiagram\n box rgb(250,0,0) Us\n participant A\n end\n rect rgb(0,0,250)\n A->>B: hi\n end',
      'sequenceDiagram\n box Us\n participant A\n end\n rect\n A->>B: hi\n end',
      /colour behind/,
    ],
    autonumber: [
      'sequenceDiagram\n autonumber 10 5\n A->>B: hi\n B->>A: ho',
      'sequenceDiagram\n A->>B: hi\n B->>A: ho',
      /counts its messages/,
    ],
    'links of a person': [
      'sequenceDiagram\n A->>B: hi\n link A: Home @ https://example.com',
      'sequenceDiagram\n A->>B: hi',
      /has a link/,
    ],
    'style in a state': [
      'stateDiagram-v2\n classDef x fill:red\n a --> b\n class a x\n style b fill:red',
      'stateDiagram-v2\n a --> b',
      /classDef[^]*has style/,
    ],
    'style in a class': [
      'classDiagram\n class A\n A --> B\n style A fill:red\n classDef x fill:red\n cssClass "B" x\n click A href "https://example.com"',
      'classDiagram\n class A\n A --> B',
      /classDef[^]*has style[^]*link/,
    ],
    'style in an entity': [
      'erDiagram\n A ||--|| B : has\n style A fill:red\n classDef x fill:red\n class B x',
      'erDiagram\n A ||--|| B : has',
      /classDef[^]*has style/,
    ],
  }
  for (const [name, [given, plain, warning]] of Object.entries(same))
    test(name, async () => {
      const [one, other] = [await make(given), await make(plain)]
      expect(one.html).toBe(other.html)
      expect(one.words).toBe(other.words)
      expect(one.warnings!.join('\n')).toMatch(warning)
      expect(new Set(one.warnings).size).toBe(one.warnings!.length)
    })
  test('one warning for each kind, also for many of them', async () => {
    const { warnings } = await make(
      `${flow}  style A fill:red\n  style B fill:red\n  linkStyle 0 stroke:red\n  linkStyle 1 stroke:red\n  click A "https://a.example"\n  click B "https://a.example"`,
    )
    expect(warnings).toHaveLength(3)
  })
  test('a box that the source declares stays, wherever its style stands', async () => {
    const hint = 'Hint[Bring your student card]'
    for (const each of [hint, 'Hint', 'Hint@{ shape: doc }', `subgraph s\n ${hint}\n end`, 'Hint:::warning']) {
      const [given, plain] = [
        await make(`flowchart TD\n style Hint fill:#ffd\n A[Start] --> B[End]\n ${each}`),
        await make(`flowchart TD\n A[Start] --> B[End]\n ${each}`),
      ]
      expect(picturesOf(given.html).map(wordsOf).join(), each).toContain(
        each.includes('Bring') ? 'student card' : 'Hint',
      )
      // `style` came first, so the box has another number and another place.
      expect(given.madeName, each).toBe(plain.madeName)
      expect(given.words, each).toContain(each.includes('Bring') ? 'Bring your student card' : 'Hint')
      expect(given.warnings!.join(), each).not.toContain('no box')
    }
  })
  test('a box that only a style names is left out, and a warning says so', async () => {
    for (const each of ['', '\n class Zed warning', '\n click Zed "https://a.example"']) {
      const { html, words, warnings } = await make(`${flow}  style Zed fill:red${each}`)
      expect(html + words, each).not.toContain('Zed')
      expect(warnings!.join('\n'), each).toContain('has style for a name that no box has')
    }
    expect((await make(`${flow}  style A fill:red`)).warnings!.join()).not.toContain('no box')
    expect((await make('flowchart TD\n style g fill:red\n subgraph g\n a\n end')).warnings!.join()).not.toContain(
      'no box',
    )
  })
  test('a choice, a fork and a join with their own words say in the list what they are', async () => {
    const { html, words, warnings } = await make(
      'stateDiagram-v2\n state c <<choice>>\n c: named\n state f <<fork>>\n f: Both\n state j <<join>>\n j: Together\n c --> f: yes\n f --> j\n f --> x',
    )
    expect(wordsOf(html)).toMatch(/named.*Both.*Together/)
    const list = words!.replace(/<[^>]*>/g, '')
    for (const each of [
      'named (a choice): goes to Both (2) if yes.',
      'Both (a fork): goes to Together (3), and to x (4), at the same time.',
      'Together (a join): nothing follows.',
    ])
      expect(list).toContain(each)
    expect(warnings).toEqual([expect.stringContaining('has words for a choice')])
    expect((await make(sources['choice and fork']!.source)).warnings!.join()).not.toContain('has words for')
  })
  test('an empty comment is nothing', async () => {
    for (const plain of [
      'flowchart LR\n a --> b',
      'sequenceDiagram\n A->>B: hello',
      'stateDiagram-v2\n a --> b',
      'classDiagram\n A --> B',
      'erDiagram\n A ||--|| B : has',
    ]) {
      const [first, rest] = plain.split('\n')
      const { html, words } = await make(plain)
      for (const given of [
        `%%\n${plain}`,
        ` %% \n${plain}`,
        `${first}\n%%\n${rest}`,
        `${first}\n  %%\t\n${rest}\n%%`,
        `%%%%{init: {}}%%\n${plain}`,
      ]) {
        const made = await make(given)
        expect([made.html, made.words], given).toEqual([html, words])
      }
    }
    expect((await refuse('%%\nflowchart TD\n%%\n A --> B\n C[no end')).line).toBe(5)
    // Behind a semicolon it is a comment too, but not in words.
    const [semi, same] = [
      await make('flowchart TD\n A --> B;%%\n B --> C; %% \n'),
      await make('flowchart TD\n A --> B;\n B --> C;\n'),
    ]
    expect(semi.html).toBe(same.html)
    expect((await make('flowchart TD\n A["one;%%\ntwo"] --> B')).words).toContain('%%')
  })
  test('the lines in a message are those of the source', async () => {
    expect((await refuse('---\ntitle: a\n---\n%%{init: {}}%%\nflowchart TD\n  A --> B\n  C[no end')).line).toBe(7)
    expect((await refuse('%%{init: {\n"theme": "dark"\n}}%%\n%% words\nflowchart TD\n  A[(')).line).toBe(6)
  })
  test('settings do not come back when a code in them is taken out', async () => {
    const wrong =
      '{"theme":"dark","themeVariables":{"mainBkg":"#f00"},"flowchart":{"nodeSpacing":900,"padding":900},"sequence":{"messageFontSize":3000,"showSequenceNumbers":false,"width":900},"state":{"nodeSpacing":900},"class":{"nodeSpacing":900},"er":{"diagramPadding":900}}'
    const codes = ['#1;', '#8238;', '&#8238;', '&#8238', '&#x202e;', '#00008238;', '#82#8238;38;', '#13;', '\u202e']
    for (const plain of [
      'flowchart LR\n a --> b',
      'sequenceDiagram\n A->>B: hello',
      'stateDiagram-v2\n a --> b',
      'classDiagram\n A --> B',
      'erDiagram\n A ||--|| B : has',
    ]) {
      const { html, words } = await make(plain)
      for (const code of codes)
        for (const given of [
          `%%${code}{init: ${wrong}}%%\n${plain}`,
          `%${code}%{init: ${wrong}}%%\n${plain}`,
          `%%{${code}init: ${wrong}}%%\n${plain}`,
          `%%{init: ${wrong}}%${code}%\n${plain}`,
          `${plain}\n%%${code}{init: ${wrong}}%%`,
          `-${code}--\nconfig: ${wrong}\n---\n${plain}`,
          `---\nconfig: ${wrong}\n--${code}-\n${plain}`,
          `${code}---\nconfig: ${wrong}\n---\n${plain}`,
        ]) {
          const made = await make(given)
          expect(made.html, given).toBe(html)
          expect(made.words, given).toBe(words)
          expect(made.warnings!.join(), given).toMatch(/has settings/)
          const { line } = await refuse(given.replace(plain, `${plain}\n ->>`))
          expect(line, given).toBe(given.split('\n').indexOf(plain.split('\n')[1]!) + 2)
        }
    }
  })
  test('HTML in a label is words', async () => {
    const { html, words } = await make(
      'flowchart LR\n A["<img src=x onerror=alert(1)>"] --> B["</text><script>x</script>"]',
    )
    expect(html).toContain(escape('onerror=alert(1)>'))
    expect(html + words).not.toMatch(/<(?:img|script)/)
  })
  test('a code for a character that turns words round is nothing', async () => {
    for (const code of ['#8238;', '&#8238;', '&#x202e;', '#8206;'])
      expect(wordsOf((await make(`flowchart LR\n A["x${code}y #35;1"]`)).html), code).toContain('xy #1')
  })
  test('** and * are as the author wrote them, in the drawing and in the list', async () => {
    for (const source of [
      'stateDiagram-v2\n a: x*2*y\n b: **b**\n a --> b',
      'erDiagram\n A["x*2*y"] {\n int a "**b**"\n }',
      'classDiagram\n class A["x*2*y **b**"]',
      'flowchart TD\n a["x*2*y"] --> b["**b**"]',
      'sequenceDiagram\n A->>B: x*2*y **b**',
    ]) {
      const { html, words } = await make(source)
      for (const each of ['x*2*y', '**b**']) {
        expect(wordsOf(html), source).toContain(each)
        expect(words, source).toContain(each)
      }
    }
  })
})

test.describe('settings', () => {
  noPage()
  const flow = 'flowchart LR\n  A[Start]:::warning --> B[End]:::important\n  B --> C[After]:::quiet'
  test('the names in the source are the name and the description', async () => {
    expect(await make(sources['names from the author']!.source)).toMatchObject({
      name: 'How a kettle works',
      describe: 'The switch heats the water, and steam turns the switch off.',
    })
    for (const each of [
      'sequenceDiagram\n A->>B: x',
      'stateDiagram-v2\n a --> b',
      'classDiagram\n A --> B',
      'erDiagram\n A ||--|| B : x',
    ]) {
      const [first, ...rest] = each.split('\n')
      expect(
        await make(`${first}\n accTitle: My name\n accDescr {\n Two\n lines\n }\n${rest.join('\n')}`),
        each,
      ).toMatchObject({ name: 'My name', describe: expect.stringMatching(/Two\s+lines/) })
    }
    expect(await make('---\ntitle: A plan\n---\nflowchart LR\n a --> b')).toMatchObject({
      name: 'A plan',
      warnings: [],
    })
    expect(await make('sequenceDiagram\n title: A talk\n A->>B: x')).toMatchObject({ name: 'A talk', warnings: [] })
    expect(await make('flowchart LR\n a --> b')).toMatchObject({ name: '', describe: '' })
  })
  test('marks', async () => {
    const { html, words } = await make(flow)
    const [first] = picturesOf(html)
    expect(first).toMatch(
      /<g class="ubc-dia-node [^"]*ubc-dia-warning"[^>]*><rect[^>]*\/><text[^>]*>Start<\/text><g class="ubc-dia-number"><circle[^>]*\/><text[^>]*>1<\/text><\/g><g class="ubc-dia-alert"><circle[^>]*\/><text[^>]*>!<\/text><\/g><\/g>/,
    )
    expect(first!.match(/ubc-dia-important/g)).toHaveLength(1)
    expect(first!.match(/ubc-dia-quiet/g)).toHaveLength(1)
    expect(words).toContain('(warning)')
    for (const name of ['state marks', 'class marks', 'er marks'])
      expect((await make(sources[name]!.source)).html, name).toMatch(/ubc-dia-(?:warning|important)/)
  })
  test('current marks its box, in each type and each drawing', async () => {
    const cases: [string, string][] = [
      ['request', 'C'],
      ['process', 'Running'],
      ['animals', 'Dog'],
      ['orders', 'ORDER'],
      ['学校', '成绩'],
      ['chinese', '判断'],
      ['nested', 'First'],
    ]
    for (const [name, current] of cases) {
      const { html, words, warnings } = await make(sources[name]!.source, { current })
      for (const each of picturesOf(html)) {
        expect(each.match(/class="[^"]*ubc-dia-current[ "]/g), name).toHaveLength(1)
        expect(each.match(/<g class="ubc-dia-here"><rect[^>]*\/><text[^>]*>Here<\/text><\/g>/g), name).toHaveLength(1)
      }
      expect(words, name).toContain('you are here')
      expect(warnings, name).toEqual([])
    }
  })
  test('an unknown current warns, and there is still a drawing', async () => {
    for (const current of ['Z', '__proto__', '<img>', 'a "b"']) {
      const { html, warnings } = await make(flow, { current })
      expect(html).not.toContain('ubc-dia-here')
      expect(warnings!.join()).toContain(`has no box "${current}" for current`)
    }
    expect((await make('sequenceDiagram\n A->>B: x', { current: 'A' })).warnings!.join()).toContain(
      'a sequence has no box',
    )
    expect((await make(flow, { current: '' })).warnings).toEqual([])
  })
  test('direction', async () => {
    const source = 'flowchart LR\n  A --> B'
    for (const [direction, way] of [
      ['down', 'TB'],
      ['up', 'BT'],
      ['right', 'LR'],
      ['left', 'RL'],
    ] as const)
      expect((await make(source, { direction })).html, direction).toBe((await make(`flowchart ${way}\n  A --> B`)).html)
    expect((await make(source, { direction: '' })).html).toBe((await make(source)).html)
    expect((await make(source, { direction: 'toString' })).html).toBe((await make(source)).html)
    const { html, warnings } = await make(sources.process!.source, { direction: 'right' })
    expect(html).toBe((await make(sources.process!.source)).html)
    expect(warnings!.join()).toContain('only a flowchart')
  })
  test('a name in a shape that shows none gives a warning', async () => {
    expect((await make('flowchart LR\n a@{ shape: sm-circ, label: "Begin" } --> b')).warnings!.join()).toContain(
      '"Begin"',
    )
    expect((await make('flowchart LR\n a@{ shape: sm-circ } --> b')).warnings).toEqual([])
  })
})

test.describe('the drawings for each width', () => {
  noPage()
  const one = (name: 'written' | 'turned' | 'narrow', em: number, parts = 10) => ({
    name,
    x: 0,
    y: 0,
    width: em * 16,
    height: 160,
    inside: '',
    lines: [],
    silent: [],
    parts,
  })
  /** The place in the list of the drawings that show in a box of this width. */
  const showing = (html: string, em: number) =>
    classesOf(html).flatMap((each, at) => {
      const [from, below] = [/from-(\d+)/.exec(each)?.[1], /below-(\d+)/.exec(each)?.[1]]
      return !/too-wide/.test(each) && (!from || em >= Number(from)) && (!below || em < Number(below)) ? [at] : []
    })
  const names = (html: string) => classesOf(html).map((each) => each.replace(/ .*/, ''))

  test('exactly one shows at each width, and it fits when a narrower one is there', () => {
    const sizes = [10, 15, 15.1, 20, 26.6, 29.9, 30, 30.1, 44, 45, 59.9, 60, 60.1, 90, 231]
    const wrong: string[] = []
    const look = (html: string) => {
      const [all, widths] = [classesOf(html), widthsOf(html)]
      for (let em = 1; em < 100; em++) {
        const at = showing(html, em)
        if (at.length !== 1 || (at[0]! < all.length - 1 && widths[at[0]!]! > em))
          wrong.push(`at ${em}: ${all.join(' | ')}, ${widths}`)
      }
    }
    for (const a of sizes) {
      look(write([one('written', a)]))
      for (const c of sizes)
        if (c <= a * 0.9) {
          look(write([one('written', a), one('narrow', c)]))
          for (const b of sizes)
            if (b <= a * 0.9 && c <= b * 0.9) look(write([one('written', a), one('turned', b), one('narrow', c)]))
        }
    }
    expect(wrong).toEqual([])
  })
  test('the classes of the contract', async () => {
    expect(classesOf(write([one('written', 26.6), one('narrow', 13.1)]))).toEqual([
      'written from-30',
      'narrow below-30',
    ])
    expect(classesOf(write([one('written', 231), one('turned', 43), one('narrow', 21)]))).toEqual([
      'written too-wide',
      'turned from-45',
      'narrow below-45',
    ])
    expect(classesOf(write([one('written', 70)]))).toEqual(['written'])
    expect(classesOf(write([one('written', 12)]))).toEqual(['written'])
    for (const [at, each] of steps.entries()) {
      expect(classesOf(write([one('written', each), one('narrow', 9)]))).toEqual([
        `written from-${each}`,
        `narrow below-${each}`,
      ])
      const next = steps[at + 1]
      expect(classesOf(write([one('written', each + 0.1), one('narrow', 9)]))).toEqual(
        next ? [`written from-${next}`, `narrow below-${next}`] : ['written too-wide', 'narrow'],
      )
    }
    expect((await make(sources.request!.source)).html).toMatch(
      /^<svg xmlns="http:\/\/www\.w3\.org\/2000\/svg" class="ubc-dia-pic ubc-dia-written ubc-dia-from-\d\d" viewBox="-?\d+ -?\d+ \d+ \d+" width="[\d.]+em" height="[\d.]+em"><g font-size="16">/,
    )
  })
  test('one with too many parts leaves out some drawings', () => {
    expect(names(write([one('written', 90, 4000), one('turned', 40, 4000), one('narrow', 20, 4000)]))).toEqual([
      'written',
      'narrow',
    ])
    expect(names(write([one('written', 90, 7000), one('turned', 40, 7000), one('narrow', 20, 7000)]))).toEqual([
      'narrow',
    ])
    expect(write([one('written', 90, 11_000), one('narrow', 20, 11_000)])).toBe('')
    // The words come first. The drawings have what is left.
    const words = '<li>a</li>'.repeat(2500)
    expect(
      names(write([one('written', 90, 3000), one('turned', 40, 3000), one('narrow', 20, 3000)], roomBeside(words))),
    ).toEqual(['written', 'narrow'])
    expect(
      names(
        write([one('written', 90, 3000), one('turned', 40, 3000), one('narrow', 20, 3000)], roomBeside(words + words)),
      ),
    ).toEqual(['narrow'])
    expect(write([one('narrow', 20, 3000)], roomBeside(words + words + words))).toBe('')
    // The characters count too.
    const long = { ...one('written', 90), inside: 'x'.repeat(500_000) }
    expect(names(write([long, { ...long, name: 'narrow', width: 160 }]))).toEqual(['narrow'])
  })
  test('a wide flowchart gets three, and twenty boxes fit on a phone', async () => {
    const { html } = await make(sources.groups!.source)
    expect(names(html)).toEqual(['written', 'turned', 'narrow'])
    expect(widthsOf(html)[2]! * 16).toBeLessThanOrEqual(345)
  })
  test('each is at least a tenth narrower than the one before', async () => {
    for (const [name, { source }] of Object.entries(sources)) {
      const widths = widthsOf((await make(source)).html)
      widths.slice(1).forEach((each, at) => expect(each, name).toBeLessThanOrEqual(widths[at]! * 0.9 + 0.01))
    }
  })
  test('a long word in a sequence is never cut', async () => {
    for (const picture of picturesOf(
      (
        await make(
          'sequenceDiagram\n participant A as Donaudampfschifffahrtsgesellschaft\n participant B as Elektrizitätenhauptbetriebswerk\n A->>B: hi',
        )
      ).html,
    ))
      for (const each of ['Donaudampfschifffahrtsgesellschaft', 'Elektrizitätenhauptbetriebswerk'])
        expect(wordsOf(picture)).toContain(each)
  })
})

test('the fields of a column begin at one place, and the name of a group comes after the arrows', async () => {
  const { html } = await make('erDiagram\n A {\n int id PK\n string question_id FK\n decimal b\n }')
  for (const each of ['type', 'name', 'keys']) {
    const places = [
      ...html.matchAll(new RegExp(`<text class="ubc-dia-attribute-${each}" x="([^"]*)"[^>]* text-anchor="start"`, 'g')),
    ].map(([, x]) => Number(x))
    expect(places.length, each).toBeGreaterThan(1)
    expect(Math.max(...places) - Math.min(...places), each).toBeLessThan(0.1)
  }
  const flow = (await make('flowchart TD\n a --> b\n subgraph s [Group]\n b\n end')).html
  expect(flow.indexOf('ubc-dia-cluster-label')).toBeGreaterThan(flow.lastIndexOf('ubc-dia-marker'))
})

test.describe('limits', () => {
  noPage()
  const many: Record<
    string,
    [boxes: (n: number) => string, arrows: (n: number) => string, levels: (n: number) => string]
  > = {
    flowchart: [
      (n) => `flowchart TD\n${count(n, (i) => `a${i}`)}`,
      (n) => `flowchart TD\n${count(n, (i) => `a${i % 50} --> b${i % 37}`)}`,
      (n) => `flowchart TD\n${count(n, (i) => `subgraph g${i}`)}\nx\n${count(n, () => 'end')}`,
    ],
    sequence: [
      (n) => `sequenceDiagram\n${count(n, (i) => `participant p${i}`)}`,
      (n) => `sequenceDiagram\n${count(n, () => 'a->>b: x')}`,
      (n) => `sequenceDiagram\n${count(n, () => 'loop x')}\na->>b: x\n${count(n, () => 'end')}`,
    ],
    state: [
      (n) => `stateDiagram-v2\n${count(n, (i) => `s${i}`)}`,
      (n) => `stateDiagram-v2\n${count(n, (i) => `s${i % 20} --> t${i % 30}`)}`,
      (n) => `stateDiagram-v2\n${count(n, (i) => `state s${i} {`)}\nx --> y\n${count(n, () => '}')}`,
    ],
    class: [
      (n) => `classDiagram\n${count(n, (i) => `class C${i}`)}`,
      (n) => `classDiagram\n${count(n, (i) => `A${i % 20} --> B${i % 30}`)}`,
      (n) => `classDiagram\n${count(n, (i) => `namespace s${i} {`)}\nclass x\n${count(n, () => '}')}`,
    ],
    er: [
      (n) => `erDiagram\n${count(n, (i) => `C${i}`)}`,
      (n) => `erDiagram\n${count(n, (i) => `A${i % 20} ||--|| B${i % 30} : x`)}`,
      (n) => `erDiagram\n${count(n, (i) => `subgraph s${i}`)}\nx\n${count(n, () => 'end')}`,
    ],
  }
  for (const [type, [boxes, arrows, levels]] of Object.entries(many))
    test(type, async () => {
      expect((await refuse(boxes(201))).mistake).toContain('more than 200 boxes')
      expect((await refuse(arrows(301))).mistake).toContain('more than 300 arrows')
      expect((await refuse(levels(11))).mistake).toContain('more than 10 groups in each other')
      // The most that is allowed is drawn, or is too large. It is never refused for its number.
      for (const source of [boxes(200), arrows(300), levels(10)]) {
        const made = await diagram(source, options)
        if ('mistake' in made) expect(made.mistake).toBe('it is too large to draw')
        else expect(inspect(made.html, 'diagram', true).faults).toEqual([])
      }
    })
  test('a drawing that is too large says so', async () => {
    expect((await refuse(`flowchart TD\n a["${'w'.repeat(9000)}"]`)).mistake).toBe('it is too large to draw')
  })
  test('thousands of { in a class are refused before Mermaid reads them', async () => {
    for (const each of ['@{', 'a{', '{', '%%{ ']) {
      const begin = performance.now()
      expect((await refuse(`classDiagram\nclass A{\n${each.repeat(9900 / each.length)}`)).mistake, each).toMatch(
        /it has too many \{|has no }%% at its end/,
      )
      expect(performance.now() - begin, each).toBeLessThan(100)
    }
    // As many as a right source can have. With arrows, because 199 classes in one row are too wide.
    expect(
      (
        await make(
          `classDiagram\n${count(199, (i) => `class C${i} {\n}`)}\n${count(198, (i) => `C${i >> 3} --> C${i + 1}`)}`,
        )
      ).words,
    ).toContain('C198')
  })
  test('no drawing takes over 250 ms', async () => {
    const random = (i: number, n: number) => (i * 7919 + ((i * i) % 104729)) % n
    const worst = {
      chain: `flowchart LR\n${count(199, (i) => `a${i}[Box ${i}] --> a${i + 1}`)}`,
      tangle: `flowchart LR\n${count(300, (i) => `a${random(i, 200)} -->|w${i}| a${random(i + 999, 200)}`)}`,
      states: `stateDiagram-v2\n${count(300, (i) => `s${random(i, 200)} --> s${random(i + 999, 200)}: t${i}`)}`,
      entities: `erDiagram\n${count(200, (i) => `E${random(i, 100)} ||--o{ E${random(i + 999, 100)} : h`)}`,
      messages: `sequenceDiagram\n${count(299, (i) => `p${random(i, 20)}->>p${random(i + 9, 20)}: message ${i}`)}`,
    }
    for (const [name, source] of Object.entries(worst)) {
      const times: number[] = []
      for (let i = 0; i < 4; i++) {
        const begin = performance.now()
        await diagram(`${source}\n%% ${i}`, options)
        times.push(performance.now() - begin)
      }
      expect(Math.min(...times), name).toBeLessThan(250)
    }
  })
})

test.describe('a mistake', () => {
  noPage()
  const five = 'we draw five kinds of diagram: flowchart, sequence, state, class and entity relationship'
  const mistakes: [source: string, line: number | undefined, mistake: string | RegExp][] = [
    ['flowchart TD\n  A[Start --> B[End]', 2, 'a box has no closing bracket'],
    ['flowchart TD\n  A[Start\n  B --> C', 2, 'a box has no closing bracket'],
    ['flowchart TD\n  A(Start --> B', 2, 'a box has no closing bracket'],
    ['flowchart TD\n  A{Ok? --> B', 2, 'a box has no closing bracket'],
    ['flowchart TD\n  A[f(x)] --> B', 2, /words with brackets stand between quotation marks/],
    ['flowchart TD\n  A[x} --> B', 2, 'a box opens and closes with different brackets'],
    ['flowchart TD\n  A["x] --> B', 2, 'a quotation mark has no second one'],
    ['flowchart TD\n  A --> end', 2, /cannot have the name end/],
    ['flowchart TD\n  A -->', 2, 'an arrow goes to nothing'],
    ['flowchart TD\n  A -> B', 2, 'an arrow is written as -->'],
    ['flowchart TD\n  A -->|yes B', 2, 'the words of an arrow have no end'],
    ['flowchart TD\n  A --> B %% words', 2, 'a comment stands on a line of its own'],
    ['flowchart TD\n  subgraph x\n  A --> B', 2, 'a group has no "end"'],
    ['flowchart TD\n  A --> B\n  end', 3, 'this "end" closes nothing'],
    ['flowchart XX\n  A --> B', 1, 'a direction is TD, BT, LR or RL'],
    ['flowchart TD\n  A@{ shape: foo }', 2, 'there is no such shape'],
    ['flowchart TD', undefined, 'there is nothing to draw'],
    ['sequenceDiagram\n  A->>B: hi\n  loop x\n  A->>B: a', 3, '"loop" has no "end"'],
    ['sequenceDiagram\n  A->>B', 2, /a message has no words/],
    ['sequenceDiagram\n  A=>B: q', 2, 'a message is written as A->>B: words'],
    ['sequenceDiagram\n  A->>B: x\n  deactivate B', 3, /it did not start/],
    ['sequenceDiagram\n  A->>B: x\n  else y', 3, /stand only in their own blocks/],
    ['stateDiagram-v2\n  state X {\n  a --> b', 2, 'a { has no }'],
    ['stateDiagram-v2\n  a -> b', 2, 'an arrow is written as -->'],
    ['classDiagram\n  class A {\n  +x', 2, 'a { has no }'],
    ['classDiagram\n  A <|- B', 2, /no such arrow between classes/],
    ['classDiagram\n  class A {\n  }\n  }', 4, 'this } closes nothing'],
    ['erDiagram\n  A ||--o{ B', 2, /needs words/],
    ['erDiagram\n  A { int }', 2, 'an attribute is a type and then a name'],
    ['erDiagram\n  A |--o{ B : x', 2, /no such line between entities/],
    ['erDiagram\n  A ||--o{ B : has many', 2, /between quotation marks/],
    ['gantt\n  title x', undefined, five],
    ['pie\n "a": 1', undefined, five],
    ['swimlane-beta\n  a --> b', undefined, five],
    ['hello', undefined, five],
    ['%% only this', undefined, five],
    ['Flowchart TD\n  A --> B', undefined, 'the first word is flowchart, with exactly these letters'],
    ['```mermaid\nflowchart TD\n```', 1, /take away the marks/],
    ['%%{init: {"theme":"dark"}\nflowchart TD\nA --> B', 1, /has no }%% at its end/],
    ['---\ntitle: x\nflowchart TD\n A --> B', 1, /have no second ---/],
  ]
  for (const [source, line, mistake] of mistakes)
    test(source.replaceAll('\n', ' '), async () => {
      const found = await refuse(source)
      expect(found.mistake).toEqual(typeof mistake === 'string' ? mistake : expect.stringMatching(mistake))
      expect(found.line).toBe(line)
      expect(found.mistake).not.toMatch(/\.$|undefined/)
      expect(clean(found.mistake, 200)).toBe(found.mistake)
    })
  test('one that we do not know has only the line', async () => {
    expect(await refuse('classDiagram\n  A --> B\n  class')).toEqual({ mistake: '', line: 3 })
  })
  test('there is nothing to draw only when nothing is there', async () => {
    const some: [source: string, name: string, words: RegExp][] = [
      [
        'stateDiagram-v2\n [*] --> F\n state F {\n state G {\n [*] --> [*]\n }\n }',
        'State diagram',
        /goes to the end of.*G.*goes to the group.*F/s,
      ],
      ['stateDiagram-v2\n [*] --> [*]', 'State diagram', /Start.*goes to the end/],
      ['flowchart TD\n subgraph a [Lab]\n end', 'Flowchart', /Lab.*Nothing is in this group/],
      ['classDiagram\n note "Alone"', 'Class diagram', /Note: .*Alone/],
      ['erDiagram\n subgraph s [Lab]\n end', 'Entity relationship diagram', /Lab.*Nothing is in this group/],
    ]
    for (const [source, name, words] of some) {
      const made = await make(source)
      expect(made.madeName, source).toBe(name)
      expect(made.words, source).toMatch(words)
      expect(inspect(made.html, 'diagram', true), source).toEqual({ faults: [], isEmpty: false })
    }
    for (const source of [
      'flowchart TD\n style a fill:red',
      'sequenceDiagram\n title: x',
      'stateDiagram-v2\n direction LR',
      'classDiagram\n direction LR',
      'erDiagram\n direction LR',
    ])
      expect((await refuse(source)).mistake, source).toBe('there is nothing to draw')
  })
  test('thousands of sources with one character changed', async () => {
    test.setTimeout(120_000)
    let seed = 20261224
    const random = (n: number) => (seed = (seed * 1103515245 + 12345) & 0x7fffffff) % n
    const pieces = [
      ...'[](){}<>|-=.:;%"`~#&@/\\\n \t*+_x1é中ع\u0301\u200d',
      'end',
      '%%{',
      '}%%',
      '---',
      '<br>',
      '#8238;',
      '$$',
      'subgraph ',
      '@{',
      'style ',
      'click ',
      '<<',
    ]
    const all = Object.values(sources).map(({ source }) => source)
    let drawn = 0
    for (let i = 0; i < 6000; i++) {
      const source = all[random(all.length)]!
      const at = random(source.length)
      const piece = pieces[random(pieces.length)]!
      const own = [
        source.slice(0, at) + source.slice(at + 1),
        source.slice(0, at) + piece + source.slice(at),
        source.slice(0, at) + piece + source.slice(at + 1),
      ][random(3)]!
      const begin = performance.now()
      const made = await diagram(own, options)
      let time = performance.now() - begin
      // Another program can take the computer for a moment.
      for (let again = 0; time > 250 && again < 3; again++) {
        const start = performance.now()
        await diagram(`${own}\n%% ${again}`, options)
        time = Math.min(time, performance.now() - start)
      }
      expect(time, own).toBeLessThan(250)
      if ('mistake' in made) {
        expect(made.mistake, own).not.toMatch(/undefined/)
        continue
      }
      drawn++
      const faults = [...inspect(made.html, 'diagram', true).faults, ...inspect(made.words!, 'diagram', true).faults]
      if (faults.length) expect(faults, own).toEqual([])
    }
    expect(drawn).toBeGreaterThan(2500)
  })
})

test.describe('what this version of Mermaid gives', () => {
  noPage()
  for (const file of files)
    test(file, async () => {
      expect(await outputOf(file)).toBe(await readFile(placeOf(file), 'utf8'))
    })
})

test('the package draws it, with a name and a list', async ({ browserName }) => {
  test.skip(browserName !== 'chromium', 'no page')
  const { draw: whole } = (await import(
    new URL('./real/dist/index.js', import.meta.url).href
  )) as typeof import('../../src/content/index.ts')
  for (const [each, { source }] of Object.entries(sources)) {
    const { ok, html, warnings } = await whole('diagram', source, { name: 'A name' })
    expect(ok, `${each}: ${warnings}`).toBe(true)
    expect(html).toContain('aria-label="A name"')
    expect(html).toContain('ubc-dia-list')
  }
  expect(await whole('diagram', 'flowchart TD\n  A[Start --> B[End]')).toMatchObject({
    ok: false,
    message: 'Line 2: a box has no closing bracket.',
  })
  expect(await whole('diagram', 'gantt\n  title x')).toMatchObject({
    ok: false,
    message: 'We draw five kinds of diagram: flowchart, sequence, state, class and entity relationship.',
  })
})

test('a part of Mermaid that does not load is late, and the next try works', async ({ browserName }) => {
  test.skip(browserName !== 'chromium', 'no page')
  const from = new URL('./real/dist/', import.meta.url)
  // In this package, because Node reads it as a module here.
  const to = new URL('./real/late/dist/', import.meta.url)
  rmSync(to, { recursive: true, force: true })
  cpSync(from, to, { recursive: true })
  const { draw: whole } = (await import(new URL('./index.js', to).href)) as typeof import('../../src/content/index.ts')
  const main = readFileSync(new URL(`./content/${built()}`, to), 'utf8')
  // The types and the theme. The other parts come with the first file.
  const parts = [...new Set([...main.matchAll(/import\("\.\/(diagram-part-\w+\.js)"\)/g)].map(([, each]) => each!))]
  expect(parts.length).toBeGreaterThan(5)
  const move = (a: string, b: string) => {
    for (const each of parts) renameSync(new URL(`./content/${each}${a}`, to), new URL(`./content/${each}${b}`, to))
  }
  move('', '.gone')
  for (const each of ['flowchart LR\n a --> b', 'sequenceDiagram\n A->>B: hi'])
    for (let i = 0; i < 2; i++)
      expect(await whole('diagram', each)).toMatchObject({
        ok: false,
        isLate: true,
        message: 'The part that draws it did not load.',
      })
  move('.gone', '')
  for (const each of ['flowchart LR\n a --> b', 'sequenceDiagram\n A->>B: hi'])
    expect(await whole('diagram', each)).toMatchObject({ ok: true })
  rmSync(to, { recursive: true, force: true })
})

test('a source that is right and too large says that', async ({ browserName }) => {
  test.skip(browserName !== 'chromium', 'no page')
  const { draw: whole } = (await import(
    new URL('./real/dist/index.js', import.meta.url).href
  )) as typeof import('../../src/content/index.ts')
  const back = `flowchart TD\n${count(111, (i) => `a${i} --> a${i + 1}\na${i + 1} -.-> a0`)}`
  const tree = `flowchart LR\n${count(135, (i) => `a${i >> 1} -.-> a${i + 1}`)}`
  const words = `flowchart LR\n a["${'word '.repeat(600)}"]\n${count(199, (i) => `b${i}-->a`)}\n${count(91, (i) => `b${i}-->a`)}`
  for (const [name, source] of Object.entries({ back, tree, words })) {
    const { ok, message, warnings } = await whole('diagram', source, { name })
    if (!ok) expect(message, `${name}: ${warnings}`).toBe('It is too large to draw.')
  }
  expect((await whole('diagram', tree, { name: 'n' })).ok).toBe(true)
})

// ---- Where the marks stand

type Places = { words: { says: string; rect: Rect }[]; marks: { kind: string; box: number; rect: Rect }[]; view: Rect }
/** The places of the words and the marks in one drawing. It reads our own SVG again, so it does not trust `rewrite`. */
function placesIn(svg: string): Places {
  const [x = 0, y = 0, wide = 0, tall = 0] = /viewBox="([^"]*)"/.exec(svg)![1]!.split(' ').map(Number)
  const [words, marks]: [Places['words'], Places['marks']] = [[], []]
  const stack = [
    { dx: 0, dy: 0, kind: '', box: 0, size: 16, anchor: 'start', at: [0, 0] as [number, number], isBold: false },
  ]
  let boxes = 0
  for (const [, end, name, attributes = '', closed, text] of svg.matchAll(
    /<(\/?)([a-z]+)((?: [\w-]+="[^"]*")*)(\/?)>|([^<]+)/g,
  )) {
    const inside = stack.at(-1)!
    if (text) {
      const width = tableMeasurer.width(
        unescape(text),
        { family: 'Arimo', size: inside.size, weight: inside.isBold ? 700 : 400 },
        0,
      )
      const left = inside.dx + inside.at[0] - (inside.anchor === 'middle' ? width / 2 : 0)
      const base = inside.dy + inside.at[1]
      if (!inside.kind)
        words.push({
          says: text,
          rect: { x: left, y: base - inside.size * 0.75, right: left + width, bottom: base + inside.size * 0.2 },
        })
      continue
    }
    if (end) {
      stack.pop()
      continue
    }
    const of = (each: string) => new RegExp(` ${each}="([^"]*)"`).exec(attributes)?.[1]
    const number = (each: string) => Number(of(each) ?? 0)
    const [dx = 0, dy = 0] = /translate\(([^)]*)\)/.exec(attributes)?.[1]?.split(',').map(Number) ?? []
    const own = {
      dx: inside.dx + dx,
      dy: inside.dy + dy,
      kind: /^ubc-dia-(number|here|alert)$/.exec(of('class') ?? '')?.[1] ?? inside.kind,
      box: /ubc-dia-node( |$)/.test(of('class') ?? '') ? ++boxes : inside.box,
      size: Number(of('font-size') ?? inside.size),
      anchor: of('text-anchor') ?? inside.anchor,
      at: of('y') === undefined ? inside.at : ([number('x'), number('y')] as [number, number]),
      isBold: inside.isBold || of('font-weight') === 'bold',
    }
    if (own.kind && (name === 'circle' || name === 'rect')) {
      const [left, top, w, h] =
        name === 'circle'
          ? [number('cx') - number('r'), number('cy') - number('r'), number('r') * 2, number('r') * 2]
          : [number('x'), number('y'), number('width'), number('height')]
      marks.push({
        kind: own.kind,
        box: own.box,
        rect: { x: own.dx + left, y: own.dy + top, right: own.dx + left + w, bottom: own.dy + top + h },
      })
    }
    if (!closed) stack.push(own)
  }
  return { words, marks, view: { x, y, right: x + wide, bottom: y + tall } }
}
const touches = (a: Rect, b: Rect) => a.x < b.right && b.x < a.right && a.y < b.bottom && b.y < a.bottom

test.describe('no mark covers words or another mark', () => {
  noPage()
  /** What is wrong with the places in each drawing. */
  const wrongIn = (html: string, what: string) =>
    picturesOf(html).flatMap((svg, at) => {
      const { words, marks, view } = placesIn(svg)
      const say = (more: string) => `${what}, ${classesOf(html)[at]}: ${more}`
      return [
        ...marks.flatMap((mark, i) => [
          ...words
            .filter(({ rect }) => touches(mark.rect, rect))
            .map(({ says }) => say(`the ${mark.kind} of box ${mark.box} covers "${says}"`)),
          ...marks
            .slice(i + 1)
            .filter(({ rect }) => touches(mark.rect, rect))
            .map((other) => say(`the ${mark.kind} of box ${mark.box} covers the ${other.kind} of box ${other.box}`)),
          // The box around a drawing cuts what stands outside it.
          ...(mark.rect.x >= view.x &&
          mark.rect.y >= view.y &&
          mark.rect.right <= view.right &&
          mark.rect.bottom <= view.bottom
            ? []
            : [say(`the ${mark.kind} of box ${mark.box} is cut`)]),
        ]),
        ...words
          .filter(({ rect }) => rect.x < view.x - 1 || rect.right > view.right + 1)
          .map(({ says }) => say(`"${says}" is cut`)),
      ]
    })
  for (const [name, { type, source }] of Object.entries(sources))
    if (type !== 'sequence')
      test(name, async () => {
        const found = await read(source)
        if ('mistake' in found) throw new Error(found.mistake)
        const boxes = boxesOf(type, found.model)
        const { html } = await make(source)
        for (const each of picturesOf(html))
          expect(placesIn(each).marks.filter(({ kind }) => kind === 'number')).toHaveLength(boxes.length)
        const wrong = wrongIn(html, 'no current')
        // Each box, as the one where the reader is.
        for (const { id } of boxes) wrong.push(...wrongIn((await make(source, { current: id })).html, `current ${id}`))
        expect(wrong).toEqual([])
      })
  test('each of 19 boxes has a warning, and one is current', async () => {
    const warned = `${sources.groups!.source}\n  class ${'a1 a2 a3 a4 b1 b2 b3 b4 b5 b6 b7 b8 b9 b10 c1 c2 c3 d1 d2'.replaceAll(' ', ',')} warning`
    const wrong: string[] = []
    for (const current of ['a2', 'a3', 'b4', 'b8', 'c1']) {
      const { html } = await make(warned, { current })
      expect(html.match(/ubc-dia-alert/g)!.length).toBe(19 * picturesOf(html).length)
      wrong.push(...wrongIn(html, current))
    }
    expect(wrong).toEqual([])
  })
  test('the number of a message covers no words', async () => {
    const wrong: string[] = []
    for (const [name, { type, source }] of Object.entries(sources))
      if (type === 'sequence')
        for (const svg of picturesOf((await make(source)).html)) {
          const { words } = placesIn(svg)
          for (const [, x, y] of svg.matchAll(
            /<circle class="ubc-dia-sequenceNumberCircle" cx="([\d.-]+)" cy="([\d.-]+)"/g,
          )) {
            // The square in a circle of 12.
            const own = { x: Number(x) - 9, y: Number(y) - 9, right: Number(x) + 9, bottom: Number(y) + 9 }
            wrong.push(
              ...words
                .filter(({ says, rect }) => !/^\d+$/.test(says) && touches(own, rect))
                .map(({ says }) => `${name}: ${says}`),
            )
          }
        }
    expect(wrong).toEqual([])
  })
  test('with no free place, each mark still has one', () => {
    const [marks] = placeMarks(
      [
        {
          rect: { x: 0, y: 0, right: 40, bottom: 20 },
          points: [
            [0, 0],
            [40, 0],
            [40, 20],
            [0, 20],
          ],
          number: 1,
          isHere: true,
          isAlert: true,
        },
      ],
      { words: [{ x: -500, y: -500, right: 500, bottom: 500 }], arrows: [], routes: [] },
    )
    expect(marks!.map(({ kind }) => kind)).toEqual(['number', 'here', 'alert'])
  })
})

// ---- In a browser

/** The file that a page loads. The build gives it a name with a hash. */
const built = () =>
  readdirSync(new URL('./real/dist/content/', import.meta.url)).find((each) => /^diagram-(?!part)/.test(each))!
const inPage = (page: Page, list: [string, string][]) =>
  page.evaluate(
    async ({ file, list }) => {
      const { default: draw } = await import(`/ui/content/${file}`)
      const out: unknown[] = []
      for (const [source, current] of list) out.push(await draw(source, { block: false, brief: false, current }))
      return out
    },
    { file: built(), list },
  )

test.describe('in a browser', () => {
  test('it gives the same as in Node, and the policy refuses nothing', async ({ page }) => {
    const { said } = await open(page, '<p>Words</p>', { real: true })
    const list = Object.values(sources).map(({ source }): [string, string] => [source, 'A'])
    const made = await inPage(page, list)
    for (const [at, [source, current]] of list.entries())
      expect(made[at], source).toEqual(await make(source, { current }))
    expect(said).toEqual([])
  })
  test('a page loads only the parts of its types', async ({ page }) => {
    const { asked } = await open(page, '<p>Words</p>', { real: true })
    const parts = () => asked.filter((each) => /diagram-/.test(each)).length
    await inPage(page, [[sources.request!.source, '']])
    const flowchart = parts()
    await inPage(page, [[sources.feedback!.source, '']])
    expect(parts()).toBeGreaterThan(flowchart)
    expect(asked.filter((each) => /mermaid-js/.test(each))).toEqual([])
  })
  test('after a part of a type did not load, a later try works', async ({ page, browserName }) => {
    let isBroken = true
    const { errors } = await open(page, '<ubc-diagram name="n">flowchart LR\n a --&gt; b</ubc-diagram>', {
      real: true,
      block: { test: (each: string) => isBroken && each.includes('/diagram-part-') } as RegExp,
    })
    const element = page.locator('ubc-diagram')
    await expect(page.locator('.ubc-problem')).toContainText('The part that draws it did not load.')
    isBroken = false
    // Safari asks for such a file only once in a page: a plain import() of a small module does the same there, also with another address around it.
    if (browserName === 'webkit') await page.reload()
    await element.evaluate((each: HTMLElement & { source: string }) => {
      each.source = 'flowchart LR\n a --> c'
    })
    await expect(element.locator('.ubc-dia-pic').first()).toBeAttached()
    await expect(page.locator('.ubc-problem')).toHaveCount(0)
    expect(errors).toEqual([])
  })
  for (const [name, css] of [
    ['as it is', ''],
    ['with the text spacing of WCAG 1.4.12', spacing],
  ] as const)
    test(`no words stand outside their box, ${name}`, async ({ page }) => {
      await open(page, '<div id="here"></div>', { real: true, core: false })
      const made: [string, string][] = []
      for (const [each, { source }] of Object.entries(sources)) made.push([each, (await make(source)).html])
      const outside = await page.evaluate(
        ({ made, css }) => {
          const sheet = new CSSStyleSheet()
          sheet.replaceSync(
            `.ubc-dia-pic { font: 16px Arimo, Arial, "Liberation Sans", Helvetica, sans-serif; display: block } ${css}`,
          )
          document.adoptedStyleSheets = [sheet]
          const [marks, shapes] = [
            '.ubc-dia-number, .ubc-dia-here, .ubc-dia-alert',
            'rect, polygon, path, circle, ellipse',
          ]
          const out: string[] = []
          for (const [name, html] of made) {
            document.querySelector('#here')!.innerHTML = html
            document.querySelectorAll<SVGSVGElement>('.ubc-dia-pic').forEach((svg, at) => {
              const [view, root] = [svg.viewBox.baseVal, svg.querySelector<SVGGElement>(':scope > g')!]
              for (const text of svg.querySelectorAll<SVGTextElement>('text')) {
                const words = text.getBBox()
                if (!words.width || text.closest(`${marks}, .ubc-dia-sequenceNumber`)) continue
                const say = (what: string) => out.push(`${name}, drawing ${at}: "${text.textContent}" ${what}`)
                // Into the place of the drawing.
                const into = root.getCTM()!.inverse().multiply(text.getCTM()!)
                if (words.x + into.e < view.x - 1 || words.x + words.width + into.e > view.x + view.width + 1)
                  say('is cut by the drawing')
                const box = text.closest(
                  '.ubc-dia-node, .ubc-dia-actor-top, .ubc-dia-edgeLabel, .ubc-dia-note-over, .ubc-dia-note-left, .ubc-dia-note-right',
                )
                const middle = words.y + words.height / 2
                const around = [...(box?.querySelectorAll<SVGGeometryElement>(shapes) ?? [])].filter((shape) => {
                  if (shape.closest(marks) || (shape.getAttribute('fill') === 'none' && shape.tagName !== 'rect'))
                    return false
                  const { y, height } = shape.getBBox()
                  return y < middle && y + height > middle
                })
                // Some people of a sequence have their name below, and some shapes are only a brace.
                if (!around.length) continue
                // The middle of the words, at both ends. A pixel is for the ends of letters.
                const isIn = around.some((shape) =>
                  [words.x + 1, words.x + words.width - 1].every((x) => {
                    const point = svg.createSVGPoint()
                    point.x = x
                    point.y = middle
                    return shape.isPointInFill(
                      point.matrixTransform(shape.getCTM()!.inverse().multiply(text.getCTM()!)),
                    )
                  }),
                )
                if (!isIn) say('stands outside its box')
              }
            })
          }
          return out
        },
        { made, css },
      )
      expect(outside).toEqual([])
    })
})
