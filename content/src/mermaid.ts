// Mermaid, and all that we know of it: how to start it, what it must not take from a source, its mistakes in our words, and what it
// writes. `diagram.ts` asks it for a drawing. `tests/mermaid-output/` has what this version writes, so an update of Mermaid shows there first.
//
// A source can change the look, the limits and the links of a drawing in Mermaid. Here it cannot, and there are two reasons for that.
// `withoutSettings` makes blanks of the settings. `tidy` takes the colours, links and pictures out of the model, before Mermaid
// measures anything. So a source with them gives the same drawing as one without.
import { createMermaid, type MermaidError } from '@mermaid-js/mermaid-base'
import { preprocess } from '@mermaid-js/core/preprocess'
import { markMonotone, tableMeasurer } from '@mermaid-js/core/text/runtime'
import type { Mistake } from './draw.ts'
import { withoutCodes } from './safe.ts'
import { roomOf, widthOf } from './mermaid-svg.ts'
import type { Type } from './words.ts'

/** The most boxes, arrows, and groups in each other. */
export const most = { boxes: 200, arrows: 300, levels: 10 }
const mostBraces = 500

// ---- What Mermaid must not take from a source

/** A box, an arrow, a group, a state, a message, or another part of a model, with the fields that we read. No part has them all. */
type Part = {
  id?: string
  name?: string
  kind?: string
  text?: string
  classes?: readonly string[]
  statements?: readonly Part[]
  sections?: readonly Part[]
  styles?: unknown
  style?: unknown
  interpolate?: unknown
  color?: unknown
  link?: unknown
  links?: unknown
  tooltip?: unknown
  haveCallback?: unknown
  img?: unknown
  icon?: unknown
  pin?: unknown
  assetWidth?: unknown
  assetHeight?: unknown
  animate?: unknown
  animation?: unknown
  step?: unknown
  start?: unknown
}
/** The lists of a model. Each type of diagram has its own. */
export type List =
  | 'vertices'
  | 'edges'
  | 'subgraphs'
  | 'participants'
  | 'boxes'
  | 'statements'
  | 'states'
  | 'regions'
  | 'classes'
  | 'styleClasses'
  | 'namespaces'
  | 'notes'
  | 'entities'
/** What Mermaid makes of a source, with the fields that we read. `Models` in words.ts has each type in full. */
type Model = { [list in List]?: readonly Part[] } & {
  title?: string
  accTitle?: string
  accDescr?: string
  direction?: string
  defaultStyle?: unknown
  defaultInterpolate?: unknown
  links?: unknown
  callbacks?: unknown
  tooltips?: unknown
}
/** A part of a source, as Mermaid read it. `pseudo` says that a state is a choice, a fork or a join. */
type Syntax = { type: string; name?: string; pseudo?: string; children?: readonly Syntax[] }
type Parsed = { model?: Model; ast: Syntax }
/** The package of one type of diagram. */
type Package = {
  parse(text: string, context: unknown): Parsed
  layout(model: Model, context: unknown): unknown
  render(model: Model, ...rest: unknown[]): unknown
}
/** The fixed names of a mark. An author writes `:::warning` after a box. */
export const marks = ['important', 'warning', 'quiet']
/** The words in a text: 'a b' has 'a' and 'b'. */
type WordsIn<Text extends string> = Text extends `${infer First} ${infer Rest}` ? First | WordsIn<Rest> : Text
const without = <Some extends object, Names extends string>(object: Some, names: Names): Omit<Some, WordsIn<Names>> => {
  const own: Partial<Some> = { ...object }
  for (const each of names.split(' ')) delete own[each as keyof Some]
  return own as Omit<Some, WordsIn<Names>>
}

/** What we do not draw, in the words of a warning. Each comes once. */
const leftOut = {
  settings: 'has settings of Mermaid in %%{…}%%. We ignore them. Write look, direction or fit on the element.',
  head: 'has settings between two lines of ---. We read only a title there.',
  classDef:
    'has classDef. We ignore its colours, so that people can read each box in light and dark. Write :::important, :::warning or :::quiet after a box.',
  style:
    'has style. We ignore its colours, so that people can read each box in light and dark. Write :::important, :::warning or :::quiet after a box.',
  sign: 'has words for a choice, a fork or a join. We draw it as a box with those words, and the list says what it is. If you wrote no words, write its line before the arrows.',
  nobody: 'has style for a name that no box has. We draw no box for it.',
  linkStyle: 'has linkStyle. We ignore the colours and curves of arrows.',
  class: 'has a class that we do not know. The marks are :::important, :::warning and :::quiet.',
  click: 'has a link or a click on a box. We leave them out. Write the link beside the diagram.',
  colour: 'has a colour behind a part of a sequence. We ignore it.',
  motion: 'has an arrow that moves. We draw it still.',
  picture: 'has a picture or an icon in a box. We draw only its words.',
  place: 'has a size or a place for a box. We ignore it.',
  count: 'counts its messages in its own way. We count them from 1.',
} as const
type LeftOut = keyof typeof leftOut

/** Each part of a source that names a box or a state itself, and not only its style. */
function* mentions(document: Syntax): Generator<Syntax> {
  const open = [document]
  for (let part = open.pop(); part; part = open.pop()) {
    if (part.type === 'Node' || part.type === 'State') yield part
    if (part.children) for (const each of part.children) open.push(each)
  }
}

/** What `tidy` found in a source. */
type Found = { left: Set<LeftOut>; name: string; describe: string }
const foundIn = new WeakMap<object, Found>()

function tidy(type: Type, { model: given, ast }: Required<Parsed>): Model {
  const left = new Set<LeftOut>()
  const known = new Set((given.classes ?? []).concat(given.styleClasses ?? []).map((each) => each.id ?? each.name))
  /** Keeps only our marks. */
  const classes = (own: readonly string[] = []) =>
    own.filter((each) => {
      if (!marks.includes(each) && !known.has(each) && each !== 'default' && each !== 'clickable') left.add('class')
      return marks.includes(each)
    })
  const has = (value: unknown) => (Array.isArray(value) ? value.length > 0 : value !== undefined && value !== '')
  const see = (what: LeftOut, ...values: unknown[]) => {
    if (values.some(has)) left.add(what)
  }
  const model = without(given, 'title defaultStyle defaultInterpolate')
  const found: Found = { left, name: given.accTitle || given.title || '', describe: given.accDescr || '' }
  model.accTitle = model.accDescr = ''
  if (type === 'flowchart') {
    see('classDef', given.classes)
    see('linkStyle', given.defaultStyle, given.defaultInterpolate)
    see('click', given.links, given.callbacks, given.tooltips)
    Object.assign(model, { classes: [], links: [], callbacks: [], tooltips: [] })
    // `style X` makes a box X when there is none. Only such a box goes away, and never one that the source declares before or after it.
    const real = new Set([...given.subgraphs!.map((each) => each.id), ...[...mentions(ast)].map((each) => each.name)])
    model.vertices = given.vertices!.flatMap((each) => {
      see('style', each.styles)
      see('picture', each.img, each.icon)
      see('place', each.pin, each.assetWidth, each.assetHeight)
      if (!real.has(each.id)) {
        left.add('nobody')
        return []
      }
      return [
        {
          ...without(each, 'link linkTarget img icon form pos constraint pin assetWidth assetHeight metadata'),
          styles: [],
          classes: classes(each.classes),
        },
      ]
    })
    model.edges = given.edges!.map((each) => {
      see('linkStyle', each.style, each.interpolate)
      see('motion', each.animate, each.animation, each.step)
      return { ...without(each, 'style interpolate animate animation step'), classes: [] }
    })
    // A group that somebody folded is open here, so that the drawing and the list say the same.
    model.subgraphs = given.subgraphs!.map((each) => ({
      ...without(each, 'metadata'),
      classes: classes(each.classes),
    }))
  } else if (type === 'sequence') {
    model.participants = given.participants!.map((each) => {
      see('click', each.links)
      return without(each, 'links properties')
    })
    model.boxes = given.boxes!.map((each) => {
      see('colour', each.color)
      return without(each, 'color')
    })
    const own = (list: readonly Part[]): Part[] =>
      list.flatMap((each) => {
        if (each.kind === 'autonumber') {
          see('count', each.start, each.step)
          return []
        }
        if (each.kind === 'rect') {
          see('colour', each.color)
          return [{ ...each, color: '', statements: own(each.statements!) }]
        }
        if (each.kind === 'fragment')
          return [{ ...each, sections: each.sections!.map((part) => ({ ...part, statements: own(part.statements!) })) }]
        return [each]
      })
    model.statements = own(given.statements!)
  } else {
    see('classDef', type === 'class' ? given.styleClasses : given.classes)
    see('click', given.links, given.callbacks)
    const one = (each: Part) => {
      see('style', each.styles)
      see('click', each.link, each.tooltip, each.haveCallback)
      return { ...without(each, 'link linkTarget tooltip haveCallback'), styles: [], classes: classes(each.classes) }
    }
    if (type === 'class')
      Object.assign(model, {
        classes: given.classes!.map(one),
        styleClasses: [],
        callbacks: [],
        namespaces: given.namespaces!.map((each) => ({ ...each, classes: classes(each.classes) })),
      })
    else if (type === 'state') {
      // Mermaid draws a choice, a fork or a join that has words as an ordinary box. So the list says what it is, and the author hears of it.
      const signs = new Map(
        [...mentions(ast)].flatMap((each) => (each.pseudo ? [[each.name, each.pseudo] as const] : [])),
      )
      const states = given.states!.map((each) => {
        const meant = each.kind === 'plain' && signs.get(each.id)
        if (meant) left.add('sign')
        return { ...one(each), ...(meant && { meant }) }
      })
      Object.assign(model, { states, classes: [], links: [] })
    } else
      Object.assign(model, { entities: given.entities!.map(one), subgraphs: given.subgraphs!.map(one), classes: [] })
  }
  foundIn.set(model, found)
  return model
}

// ---- Mermaid

export type Way = 'TB' | 'BT' | 'LR' | 'RL'
/** How to draw it. `isDown` is for a narrow place: each group in it runs downwards too. */
export type Form = { way?: Way | undefined; isDown?: boolean; width?: number; config?: object }

/** The form of the drawing that runs now. Mermaid draws in one go, so there is never a second one. */
let form: Form = {}
let last: { given: unknown; form: Form; model: Model } | undefined
/** The model with another direction. The same model gives the same object, because Mermaid asks twice. */
function turned(given: Model): Model {
  if (!form.way && !form.isDown) return given
  if (last?.given === given && last.form === form) return last.model
  const calm = (list?: readonly Part[]) => (form.isDown ? list?.map((each) => without(each, 'dir direction')) : list)
  const model: Model = { ...given, direction: form.way ?? given.direction }
  for (const each of ['subgraphs', 'states', 'regions'] as const) if (given[each]) model[each] = calm(given[each])
  last = { given, form, model }
  return model
}

const wrap = (type: Type, plugin: Package): Package => ({
  ...plugin,
  parse(text, context) {
    const parsed = plugin.parse(text, context)
    return parsed.model ? { ...parsed, model: tidy(type, parsed as Required<Parsed>) } : parsed
  },
  layout: (model, context) => plugin.layout(turned(model), context),
  render: (model, ...rest) => plugin.render(turned(model), ...rest),
})

/** Each type is a file of its own, and comes when a page has a diagram of that type. */
const load: Record<Type, () => Promise<{ default: Package }>> = {
  flowchart: () => import('@mermaid-js/diagram-flowchart'),
  sequence: () => import('@mermaid-js/diagram-sequence'),
  state: () => import('@mermaid-js/diagram-state'),
  class: () => import('@mermaid-js/diagram-class'),
  er: () => import('@mermaid-js/diagram-er'),
}
const typeOf: Record<string, Type> = {
  'flowchart-v2': 'flowchart',
  'flowchart-elk': 'flowchart',
  sequence: 'sequence',
  stateDiagram: 'state',
  classDiagram: 'class',
  er: 'er',
}

/** A person can set more space between letters and words (WCAG 1.4.12), and the words must still be inside their box. Mermaid cannot
 * draw again then, so each box has room for it from the start. The tables of letters are Mermaid's own, and the same everywhere. */
const roomy = markMonotone({
  id: 'ubc-roomy',
  width: (text, font, style) => widthOf(text, font, style) + roomOf(text, font.size),
  metrics: (font) => tableMeasurer.metrics(font),
})
/** The width of a line in a box. It is a quarter more than in Mermaid, because of that room. So the lines end where people expect. */
const line = 150
/** Mermaid takes our tables only when it is not `deterministic`. That is for a drawing only: for a source, it would wait for the fonts of the page. */
const drawing = { deterministic: false, measurer: roomy }

let started: Promise<ReturnType<typeof createMermaid>> | undefined
const start = () =>
  (started ??= (async () => {
    const mermaid = createMermaid()
    const plugins = (Object.keys(load) as Type[]).map((id) => ({
      id,
      loader: async () => ({ default: wrap(id, (await load[id]()).default) }),
    }))
    await mermaid.registerPlugins(plugins as never)
    mermaid.initialize({
      // Its own tables of letters, not the canvas of a browser. So a server and each browser give the same drawing.
      deterministic: true,
      theme: 'neutral',
      layout: 'layered',
      securityLevel: 'strict',
      startOnLoad: false,
      limits: {
        maxSourceLength: 20_000,
        maxNodes: most.boxes,
        maxEdges: most.arrows,
        maxDepth: most.levels,
        maxLayoutWork: 500_000,
        maxOutputLength: 1_500_000,
      },
      themeVariables: { classTerminalFontSize: '14px' },
      // Two of the packages read ** and * in every label. The list of words does not, and x*2*y is maths. Only "`**x**`" is markdown.
      markdownAlwaysOn: false,
      class: { markdownAlwaysOn: false },
      flowchart: { markdownAlwaysOn: false, wrappingWidth: line },
      state: { markdownAlwaysOn: false, wrappingWidth: line },
      er: { markdownAlwaysOn: false, wrappingWidth: line },
      sequence: { showSequenceNumbers: true, mirrorActors: false, messageMargin: 30, markdownAlwaysOn: false },
    } as never)
    await mermaid.preload({ themes: ['neutral'] })
    return mermaid
  })().catch((error: unknown) => {
    started = undefined
    throw error
  }))

// ---- Reading a source

/** Settings that stand in a source, as blanks. Each line stays, so the number of a line in a message is right. */
function withoutSettings(source: string): { own: string; found: LeftOut[]; title: string } | Mistake {
  let own = source
  let title = ''
  const found = new Set<LeftOut>()
  // What stands behind a blank can be a setting too, or an empty comment. Mermaid reads a line with only %% as a box or as a mistake.
  for (let tries = 0; tries < 20; tries++) {
    own = own.replace(/^[^\S\n]*%%[^\S\n]*$/gm, (all) => ' '.repeat(all.length))
    // Also behind a semicolon, but not in the words between two quotation marks.
    own = own.replace(/;[^\S\n]*%%[^\S\n]*$/gm, (all, at: number) =>
      own.slice(own.lastIndexOf('\n', at) + 1, at).split('"').length % 2 ? ';'.padEnd(all.length) : all,
    )
    const { frontMatter, directives, diagnostics } = preprocess(own)
    const open = diagnostics.find((each) => /^UNCLOSED_/.test(each.code))
    if (open)
      return {
        mistake:
          open.code === 'UNCLOSED_DIRECTIVE'
            ? 'a setting that starts with %%{ has no }%% at its end'
            : 'the lines after --- have no second ---',
        line: lineOf(own, open.code === 'UNCLOSED_DIRECTIVE' ? open.range.start : own.indexOf('---')),
      }
    const ranges = directives.map((each) => each.range)
    if (directives.length) found.add('settings')
    if (frontMatter) {
      ranges.push(frontMatter.range)
      title ||= frontMatter.title ?? ''
      if (Object.keys(frontMatter.data ?? { config: 1 }).some((each) => each !== 'title')) found.add('head')
    }
    if (!ranges.length) return { own, found: [...found], title }
    for (const { start, end } of ranges)
      own = own.slice(0, start) + own.slice(start, end).replace(/[^\n]/g, ' ') + own.slice(end)
  }
  return { mistake: 'it has too many settings' }
}
const lineOf = (source: string, at: number) => source.slice(0, at).split('\n').length

export type Read = { type: Type; own: string; model: Model; name: string; describe: string; warnings: string[] }
const five = 'we draw five kinds of diagram: flowchart, sequence, state, class and entity relationship'
const first = /^(?:flowchart|graph|sequenceDiagram|stateDiagram(?:-v2)?|classDiagram|erDiagram)\b/i

const late: Mistake = { mistake: '', late: true }
/** Reads a source. It loads the file of its type. */
export async function read(source: string): Promise<Read | Mistake> {
  // First, because a code between %% and { hides a setting until it is gone.
  const plain = withoutCodes(source)
  if (plain === undefined) return { mistake: 'it has too many codes of characters' }
  const settled = withoutSettings(plain)
  if ('mistake' in settled) return settled
  const { own, found, title } = settled
  if (/^\s*(?:```|~~~)/.test(own))
    return { mistake: 'take away the marks ``` around the diagram', line: lineOf(own, own.search(/\S/)) }
  if (
    /^(?:\s|%%.*\n)*(?:(?:flowchart|graph)(?:[ \t]+\w\w)?|sequenceDiagram|stateDiagram(?:-v2)?|classDiagram|erDiagram)[\s;]*$/.test(
      own,
    )
  )
    return { mistake: 'there is nothing to draw' }
  let mermaid: Awaited<ReturnType<typeof start>>
  let type: Type | undefined
  try {
    mermaid = await start()
  } catch {
    return late
  }
  try {
    type = typeOf[mermaid.detectType(own)]
  } catch {
    /* no type */
  }
  if (!type) {
    const begin = own.replace(/^(?:\s*%%.*\n)*\s*/, '')
    const name = first.exec(begin)?.[0]
    const right =
      name &&
      ['flowchart', 'graph', 'sequenceDiagram', 'stateDiagram-v2', 'stateDiagram', 'classDiagram', 'erDiagram'].find(
        (each) => each.toLowerCase() === name.toLowerCase(),
      )
    return { mistake: right && right !== name ? `the first word is ${right}, with exactly these letters` : five }
  }
  // In the body of a class, Mermaid reads the rest of the source again for each {. A right source has one for each class and group.
  if (type === 'class' && own.split('{').length > mostBraces) return { mistake: 'it has too many {' }
  try {
    await load[type]()
  } catch {
    return late
  }
  try {
    const { parse, warnings } = await mermaid.prepare(own)
    if (parse.embeds?.length) return { mistake: 'a box holds another diagram. Write it as a diagram of its own' }
    const model = parse.model as Model
    const { left, name, describe } = foundIn.get(model)!
    for (const each of found) left.add(each)
    return {
      type,
      own,
      model,
      name: name || title,
      describe,
      warnings: [
        ...(Object.keys(leftOut) as LeftOut[]).filter((each) => left.has(each)).map((each) => leftOut[each]),
        ...warningsOf(warnings),
      ],
    }
  } catch (error) {
    return mistakeOf(type, own, error as Partial<MermaidError>)
  }
}

/** One drawing, as Mermaid writes it, or nothing when it is over a limit. */
export async function draw(source: string, how: Form = {}): Promise<{ svg: string; warnings: string[] } | undefined> {
  const mermaid = await start()
  form = how
  try {
    const { svg, warnings } = mermaid.renderSync(source, {
      config: { ...drawing, ...how.config },
      ...(how.width && { availableWidth: how.width }),
    })
    return { svg, warnings: warningsOf(warnings) }
  } catch (error) {
    if ((error as Partial<MermaidError>).code === 'LIMIT') return
    throw error
  } finally {
    form = {}
  }
}

// ---- What Mermaid says, in our words

const saysAsWritten = (what: string) => `has ${what} in a label. We show it as it is written.`
const warnings: Record<string, string> = {
  HTML_NOT_RENDERED: saysAsWritten('HTML'),
  MATH_NOT_RENDERED: saysAsWritten('maths'),
  ICON_NOT_RENDERED: saysAsWritten('the name of an icon'),
  FLOATING_NOTE: 'has a note that stands beside nothing. We do not draw it. Write "note right of" and a state.',
  STATE_NOT_DRAWN: 'has a state that nothing goes to and that has no words. We do not draw it.',
  SEQUENCE_UNKNOWN_PARTICIPANT: 'has a line with a name that nobody has. We do not draw that line.',
}
const warningsOf = (list: readonly { code: string }[]) => [...new Set(list.flatMap(({ code }) => warnings[code] ?? []))]

const tooMany: Record<string, string> = {
  maxNodes: `it has more than ${most.boxes} boxes. Make two diagrams of it`,
  maxEdges: `it has more than ${most.arrows} arrows. Make two diagrams of it`,
  maxDepth: `it has more than ${most.levels} groups in each other`,
}
/** What a person sees for a mistake: a reason that we know, and the line. */
function mistakeOf(type: Type, source: string, error: Partial<MermaidError>): Mistake {
  if (error.code === 'LIMIT') return { mistake: tooMany[error.limit!] ?? 'it is too large to draw' }
  const problem = error.diagnostics?.[0]
  if (!problem) return { mistake: '' }
  return {
    mistake: reasonOf(type, source, problem.code, problem.range.start, problem.expected?.join(' ') ?? ''),
    line: error.line!,
  }
}
const arrow = /--|==|-\.|~~~/
function reasonOf(type: Type, source: string, code: string, at: number, wanted: string): string {
  const here = source.slice(at)
  const before = source.slice(source.lastIndexOf('\n', at - 1) + 1, at)
  if (code === 'UNCLOSED_STRING' || code === 'UNCLOSED_MD_STRING') return 'a quotation mark has no second one'
  if (code === 'UNCLOSED' && /^\s*(?:\||--|==|-\.)/.test(here)) return 'the words of an arrow have no end'
  if (code === 'UNCLOSED' || code === 'UNCLOSED_SHAPE') return 'a box has no closing bracket'
  if (code === 'UNCLOSED_SUBGRAPH') return 'a group has no "end"'
  if (/^UNCLOSED_(?:BODY|COMPOSITE|NAMESPACE|SHAPE_DATA)$/.test(code) || (code === 'UNCLOSED_BLOCK' && type === 'er'))
    return 'a { has no }'
  if (code === 'UNCLOSED_BLOCK') return `"${/^\s*(\w+)/.exec(here)?.[1] ?? 'loop'}" has no "end"`
  if (code === 'UNCLOSED_NOTE') return 'a note has no end'
  if (code === 'UNEXPECTED_END') return 'this "end" closes nothing'
  if (code === 'UNEXPECTED_CHARACTER' && here.startsWith('}')) return 'this } closes nothing'
  if (code === 'UNEXPECTED_SECTION') return '"else", "and" and "option" stand only in their own blocks'
  if (code === 'UNKNOWN_DIRECTION') return 'a direction is TD, BT, LR or RL'
  if (code === 'UNKNOWN_SHAPE') return 'there is no such shape'
  if (code === 'LINK_STYLE_INDEX') return 'linkStyle names an arrow that is not there'
  if (code === 'SEQUENCE_INACTIVE') return 'something stops its work here, and it did not start'
  if (code === 'MULTI_WORD_STATE') return 'the name of a state is one word'
  if (/^%%/.test(here)) return 'a comment stands on a line of its own'
  if (type === 'flowchart') {
    if (/label text/.test(wanted) && /^[[({]/.test(here))
      return arrow.test(before.slice(before.search(/[[({]/)))
        ? 'a box has no closing bracket'
        : 'words with brackets stand between quotation marks, as in A["a (b)"]'
    if (/a node id/.test(wanted))
      return /^end\b/.test(here)
        ? 'a box cannot have the name end. Write End'
        : /^\s*(?:$|\n|;)/.test(here)
          ? 'an arrow goes to nothing'
          : 'an arrow goes to something that is not a box'
    if (/^[\])}]/.test(here))
      return /label text/.test(wanted)
        ? 'a box opens and closes with different brackets'
        : 'this bracket closes nothing'
    if (/^[-=.<>]/.test(here)) return 'an arrow is written as -->'
    if (/`graph` or `flowchart`/.test(wanted)) return 'a flowchart starts with flowchart TD or flowchart LR'
    if (/a line break/.test(wanted)) return 'after a box comes an arrow or a new line'
  }
  if (type === 'sequence') {
    if (/a message text/.test(wanted)) return 'a message has no words. Write a colon and the words after it'
    if (/an arrow/.test(wanted)) return 'a message is written as A->>B: words'
  }
  if (type === 'state' && /^-/.test(here)) return 'an arrow is written as -->'
  if (type === 'class' && /a relationship/.test(wanted))
    return 'there is no such arrow between classes. Write <|-- or -->'
  if (type === 'er') {
    if (/a label/.test(wanted)) return 'a line between two entities needs words, as in A ||--o{ B : has'
    if (/attribute type or name/.test(wanted)) return 'an attribute is a type and then a name'
    if (/^[|o}{]/.test(here)) return 'there is no such line between entities. Write one such as ||--o{'
    if (/:/.test(before)) return 'words with a space stand between quotation marks'
  }
  return ''
}
