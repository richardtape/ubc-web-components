// Draws the pictures of ubc-plot for the room that they have: one, or one for each series.
import { setLanguage } from '../language.ts'
import type { Kind, Plotted } from './data.ts'
import type { Desk, Pictures, View } from './desk.ts'
import { drawPanel, move, widthOf, type Options, type Picture } from './draw.ts'
import { makePart } from './parts.ts'

type Needs = Pick<Desk, 'host' | 'parts' | 'reader' | 'tip'>

/** How many panels stand side by side: four stand two by two, and the others up to four in a row. */
function columnsFor(length: number, isWide: boolean): number {
  if (!isWide) return 1
  if (length === 4) return 2
  return length % 4 ? Math.min(length, 3) : 4
}

/** The least height of a panel, in em. */
function heightFor(kind: Kind, isWide: boolean, isStage: boolean): number {
  if (isStage && isWide) return 5
  if (kind === 'box') return 7.9
  return isWide ? 17.9 : 12.9
}

class PicturesOfPlot implements Pictures {
  #desk: Needs
  svgs: Picture[] = []
  view: Pick<View, 'layout' | 'options'> = { layout: 'plain', options: { kind: 'line' } }
  /** What it draws. There is none when no value is there. */
  #plotted: Plotted | undefined
  #name = ''
  /** When it drew. */
  #last = 0

  constructor(desk: Needs) {
    this.#desk = desk
  }

  show(view: View, name: string): void {
    this.view = view
    this.#plotted = view.isEmpty ? undefined : view.p
    this.#name = name
    this.#paint(true)
  }

  draw(): void {
    this.#paint(false)
  }

  /** Draws the picture for the room that it has now. All words are the new ones at once. After new data, the marks can move for 200 ms. */
  #paint(isNew: boolean): void {
    const { parts, tip } = this.#desk
    // Read first. An empty picture makes the page short, and a read then moves a person who scrolled down.
    const { clientWidth } = parts.picture
    const look = getComputedStyle(parts.probe)
    const em = parseFloat(look.fontSize)
    const p = this.#plotted
    const old = this.#takeAway(isNew)
    if (!p || !clientWidth) return tip.hide()
    // On a stage this does not depend on the size of the words, or the key would come and go while the stage fits them.
    const isStage = this.#desk.host.element.matches(':state(stage)')
    const isWider = (letters: number) => clientWidth > (isStage ? 600 : em * letters)
    const ends = this.#hasEnds(p, isWider(37), look, em)
    parts.key.hidden = ends || !parts.key.childElementCount
    const isPanels = this.view.layout === 'panels'
    const rooms = isPanels ? this.#addPanels(p, isWider(50), isStage) : [parts.picture]
    this.svgs = rooms.map((room, i) =>
      this.#addPicture(p, room, i, {
        em,
        ends,
        isBeside: isStage && !isPanels,
        font: look.fontFamily,
        point: parseFloat(look.blockSize),
      }),
    )
    tip.again()
    move(old, this.svgs)
  }

  /** Takes the old pictures away. It gives the ones that the new marks can move from. */
  #takeAway(isNew: boolean): Picture[] {
    // A picture that is younger than a move can still be moving. Then the new one is there at once.
    const now = Date.now()
    const old = isNew && now > this.#last + 200 && !matchMedia('(prefers-reduced-motion)').matches ? this.svgs : []
    this.#last = now
    for (const svg of this.svgs) svg.remove()
    this.svgs = []
    this.#desk.parts.panels.replaceChildren()
    return old
  }

  /** Whether the names stand at the ends of the lines. It reads the font last: with no picture, a read of the look can move the page. */
  #hasEnds({ series }: Plotted, isWide: boolean, look: CSSStyleDeclaration, em: number): boolean {
    const { layout, options } = this.view
    return (
      layout === 'plain' &&
      options.kind === 'line' &&
      series.length > 1 &&
      isWide &&
      series.every(({ name }) => widthOf(name, `700 ${em}px ${look.fontFamily}`) < em * 10)
    )
  }

  /** Draws the picture of all series, or of the one with the number `i`, in its room. */
  #addPicture(
    p: Plotted,
    room: HTMLElement,
    i: number,
    look: Pick<Options, 'em' | 'ends' | 'isBeside' | 'font' | 'point'>,
  ): Picture {
    const { parts, reader } = this.#desk
    const { layout, options } = this.view
    const isPanels = layout === 'panels'
    const svg = drawPanel(p, {
      ...options,
      only: isPanels ? i : undefined,
      at: layout === 'reader' ? reader.at : undefined,
      width: room.clientWidth,
      height: room.clientHeight,
      ...look,
    })
    const { name, lang } = (isPanels && p.series[i]) || { name: '', lang: parts.caption.lang }
    svg.ariaLabel = name || this.#name
    setLanguage(svg, lang)
    room.prepend(svg)
    return svg
  }

  /** Makes a place for the plot of each series. */
  #addPanels({ series }: Plotted, isWide: boolean, isStage: boolean): HTMLElement[] {
    const { panels } = this.#desk.parts
    const { style } = panels
    style.gridTemplateColumns = `repeat(${columnsFor(series.length, isWide)}, minmax(0, 1fr))`
    style.setProperty('--high', `${heightFor(this.view.options.kind, isWide, isStage)}em`)
    return series.map(({ name, lang }) => {
      const [panel, title, room] = [makePart('panel', 'div'), makePart('title'), makePart('plot', 'div')]
      title.textContent = name
      setLanguage(title, lang)
      panel.append(title, room)
      panels.append(panel)
      return room
    })
  }
}

/** Makes what draws the pictures of one ubc-plot. */
export const makePictures = (desk: Needs): Pictures => new PicturesOfPlot(desk)
