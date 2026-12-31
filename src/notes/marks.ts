// Cuts the text of the app for a number, and makes it whole again. The words of the app are never lost. In doubt
// they stand twice: see `heal`.
import type { Marks } from './desk.ts'
import { ours } from './find.ts'

class MarksOfNotes implements Marks {
  /** Each piece of text of the app that we cut for a number: its own node first, then the tails that we made. */
  #cuts: Text[][] = []
  /** The words of each own node that we cut, as the last drawing left them. */
  #heads = new WeakMap<Text, string>()
  /** The text nodes that the app wrote since the last drawing. */
  #written = new Set<Node>()

  hear(node: Node): void {
    this.#written.add(node)
  }

  cut(node: Text, offset: number): void {
    let pieces = this.#cuts.find((each) => each.includes(node))
    if (!pieces) this.#cuts.push((pieces = [node]))
    pieces.splice(pieces.indexOf(node) + 1, 0, node.splitText(offset))
  }

  /**
   * Makes the text right after a change of the app. A framework keeps the node that it made, and knows nothing of our tails.
   * A tail goes only when it is sure that the app wrote the whole text again. In doubt it stays: words that stand twice are a smaller harm than words that vanish.
   */
  heal(): void {
    this.#cuts = this.#cuts.filter(([own, ...tails]) => {
      // The browser writes in the pieces when a person types. All of them count then.
      if (own!.parentElement?.isContentEditable) return true
      const rest = tails.map((tail) => tail.data).join('')
      let last = own!
      const isInOrder = tails.every((tail) => {
        let before = tail.previousSibling
        while (before instanceof Element && before.hasAttribute(ours)) before = before.previousSibling
        const isNext = before === last
        last = tail
        return isNext
      })
      if (isInOrder) {
        const isNew =
          this.#written.has(own!) &&
          !tails.some((tail) => this.#written.has(tail)) &&
          isWholeText(own!.data, this.#heads.get(own!)!, rest)
        if (isNew) for (const tail of tails) tail.remove()
        return !isNew
      }
      // Another script cut or moved the pieces, for example to mark a word. All words are in the page, so there is nothing to mend.
      // When the app took all our tails away, only its own node can bring their words back.
      if (!tails.some((tail) => tail.isConnected) && !this.#written.has(own!)) own!.appendData(rest)
      return false
    })
    this.#written.clear()
  }

  join(): boolean {
    let isJoined = false
    this.#cuts = this.#cuts.filter((pieces) => {
      for (let i = pieces.length - 1; i > 0; i--) {
        const [before, tail] = [pieces[i - 1]!, pieces[i]!]
        if (tail.previousSibling !== before) continue
        before.appendData(tail.data)
        tail.remove()
        pieces.splice(i, 1)
        isJoined = true
      }
      this.#heads.set(pieces[0]!, pieces[0]!.data)
      return pieces.length > 1
    })
    return isJoined
  }
}

/** Whether the new words of a node are the whole text, and not only a change of its `head`. `rest` is what stands after the head. */
function isWholeText(now: string, head: string, rest: string): boolean {
  if (now.endsWith(rest)) return true
  // One change in the rest leaves its start or its end as it was.
  if (
    [rest.slice(0, 20), rest.slice(-20)].some(
      (part) => part.length === 20 && now.includes(part) && !head.includes(part),
    )
  )
    return true
  // Another text: few of the long words of the head are in it, and it is no piece of the head.
  const words = head.match(/\S{4,}/g) ?? []
  return words.length > 3 && !head.includes(now) && words.filter((word) => now.includes(word)).length * 3 < words.length
}

/** Makes the part that cuts and heals the text of one element. */
export const makeMarks = (): Marks => new MarksOfNotes()
