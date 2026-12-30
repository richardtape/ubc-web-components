// The list of the app, or the messages that the server wrote in the page. It also knows which ids the app has seen.
import type { Turn } from '../turns.ts'
import { copyOf, problemOf } from './data.ts'
import type { Desk, List } from './desk.ts'
import { merge } from './merge.ts'

/** The parts that the list talks to. */
type Needs = Pick<Desk, 'host' | 'talks' | 'voice' | 'scroll'>

class ListOfChat implements List {
  #desk: Needs
  /** What the app says, or what the server wrote in the page. */
  #list: Turn[] = []
  /** The app knows these ids: they were in its list, or it read them from us. So when its next list has not, they go. */
  #known = new Set<string>()
  #count = 0
  #hasPage = false
  #isGiven = false

  constructor(desk: Needs) {
    this.#desk = desk
  }

  get hasPage(): boolean {
    return this.#hasPage
  }

  get isGiven(): boolean {
    return this.#isGiven
  }

  all(): Turn[] {
    return merge(this.#list, this.#desk.talks.all)
  }

  read(): Turn[] {
    const all = this.#hasPage ? this.all() : this.#list
    for (const { id } of all) this.#known.add(id)
    return all.map((turn) => ({ ...turn }))
  }

  set(value: Turn[]): void {
    const { host, talks } = this.#desk
    const problem = problemOf(value)
    if (problem) {
      host.warn(`turns is wrong, so the old messages stay: ${problem}`)
      return
    }
    const list = copyOf(value)
    if (this.#hasPage) this.#findNews(list)
    talks.compare(list, this.#known)
    for (const { id } of list) this.#known.add(id)
    this.#list = list
    this.#isGiven = true
    host.changed()
  }

  takePage(list: Turn[]): void {
    this.#hasPage = true
    for (const { id } of list) this.#known.add(id)
    if (!this.#isGiven) this.#list = list
  }

  nextNumber(): number {
    return ++this.#count
  }

  #findNews(list: Turn[]): void {
    const { voice, scroll } = this.#desk
    const now = new Set(this.all().map(({ id }) => id))
    const lastOld = list.findLastIndex(({ id }) => now.has(id))
    // Only what comes at the end is new. What comes above is older.
    const news = list.slice(lastOld + 1).filter(({ id, from }) => from !== 'me' && !this.#known.has(id))
    scroll.addNews(news, list)
    if (news.length) voice.news(news)
  }
}

/** Makes the list of one conversation. */
export const makeList = (desk: Needs): List => new ListOfChat(desk)
