// What the parts of ubc-plot give to each other. The element makes the parts, and gives each one the desk: all of them together.
// A part on this page reads another one only when it works, and never imports its file. So this page is the map of who owns what.
// The other files have no state, so each file can call them. In the order of the work: data.ts reads a table or the data, choose.ts
// decides what the plot shows, labels.ts finds the words of the axes, around.ts and key.ts write what stands around the picture,
// numbers.ts fills the table, and draw.ts draws one picture with the sums of sums.ts. parts.ts makes the elements in the shadow
// root with make.ts, and looks.ts has the styles.
import type { PlotData } from '../elements/plot.ts'
import type { Theirs } from '../language.ts'
import type { Kind, Plotted, Series } from './data.ts'
import type { Picture, Settings } from './draw.ts'
import type { Parts } from './parts.ts'
import type { Reader } from './reader.ts'

/** What the parts need of the element. */
export type Host = {
  /** The element. It gives its attributes and its font. */
  readonly element: HTMLElement
  /** Tells the developer what is wrong, in the console. */
  warn(text: string): void
}

/** What the plot shows now. choose.ts makes a new one for each `render`, and a new size keeps it. */
export type View = {
  kind: Kind
  /** The layout that it draws. It is "panels" for more than four lines, also when the app asks for another one. */
  layout: string
  /** The plot is on a stage. */
  isStage: boolean
  /** The app set the data, so the rows of the table do not matter. */
  isSet: boolean
  /** The data is right, or it is the last that was. */
  p: Plotted | undefined
  series: Series[]
  /** There is no value to draw. */
  isEmpty: boolean
  /** The table of the page is wrong, so it shows and the picture does not. */
  cannotRead: boolean
  /** The headings of the table of the page. */
  heads: Series[]
  options: Settings
}

/** settings.ts reads the attributes. It owns which ends of the axis a value went over. */
export type Asked = {
  /** A setting with a list of values. The first is the default. */
  oneOf(name: string, list: readonly string[]): string
  /** A setting that is a number. A wrong one warns. */
  number(name: string): number | undefined
  /** A setting that is words of the app. */
  words(name: string): Theirs | undefined
  /** The ends of the axis that the app gave, without the ones that do not count. */
  ends(kind: Kind, series: Series[]): Pick<Settings, 'min' | 'max'>
}

/** source.ts owns the data of the app, and what the plot read from the last data that was right. */
export type Source = {
  /** What the app gave. */
  data: PlotData | undefined
  /** The app set the data, so the rows of the table do not matter. */
  readonly isSet: boolean
  /** The data of the app, or of the table. When it is wrong, it warns. */
  read(kind: Kind, table: HTMLTableElement | null): Plotted | undefined
}

/** pictures.ts owns the pictures, what they show, and when it drew them. */
export type Pictures = {
  /** One picture, or one for each panel. */
  readonly svgs: Picture[]
  /** What they show: the last that `show` got. */
  readonly view: Pick<View, 'layout' | 'options'>
  /** Draws new data or new settings. `name` is the name of the picture for a screen reader. */
  show(view: View, name: string): void
  /** Draws the same again, for the room that there is now. */
  draw(): void
}

/** tip.ts owns the tip: what it shows, where the pointer was, and the listeners of the page while it shows. */
export type Tip = {
  /** Listens to the pointer on the picture. Call it once. */
  listen(): void
  /** The pictures are new ones. A tip that shows gets the new words. */
  again(): void
  hide(): void
}

/** All parts of one plot. */
export type Desk = {
  host: Host
  parts: Parts
  /** reader.ts owns the place that the slider is at. */
  reader: Reader
  asked: Asked
  source: Source
  pictures: Pictures
  tip: Tip
}
