// One conversation from two lists: the messages that the app has, and the talks that it does not have yet. There is no page here, and
// nothing is changed.
import type { Turn } from '../turns.ts'

/** A message of this person that is on its way or that has an answer which the list of the app does not have yet. */
export type Talk = {
  sent: Turn
  reply?: Turn
  /** The id of the reply that this one replaces. */
  old?: string
  stop: AbortController
  /** The server has the message. */
  isTaken: boolean
  /** The server gave ids, so its list can have these messages. */
  hasIds: boolean
  /** The server had the message before this try. So it must not save a second one. */
  isKnown: boolean
  /** Without ids: the list of the app has the message now. */
  isListed?: boolean
  /** What to call when the server has the words, so that the browser forgets them. */
  forget?: (() => void) | undefined
  isOver: boolean
  /** It is on its way for more than a second. */
  isSending?: boolean
  say?: string | undefined
  /** The person pressed Stop. */
  isStopped?: boolean
}

/** The list of the app, with the talks that it does not have yet, each reply after its message. */
export function merge(list: readonly Turn[], talks: readonly Talk[]): Turn[] {
  const all: Turn[] = []
  const has = new Set(list.map(({ id }) => id))
  const left = new Set(talks)
  const add = (talk: Talk) => {
    left.delete(talk)
    if (talk.reply && !has.has(talk.reply.id) && !(talk.old && has.has(talk.old))) all.push(talk.reply)
  }
  for (const turn of list) {
    const talk = talks.find(({ reply, old }) => reply && (reply.id === turn.id || old === turn.id))
    if (!talk) all.push(turn)
    // While a reply arrives, we have more of it than the list has. After its end, the list is right.
    else if (turn.id === talk.reply!.id)
      all.push(talk.isOver && !talk.old && turn.state !== 'writing' ? turn : talk.reply!)
    else if (!has.has(talk.reply!.id)) all.push(talk.reply!)
    for (const each of left) if (each.sent.id === turn.id) add(each)
  }
  for (const talk of left) {
    if (!has.has(talk.sent.id)) all.push(talk.sent)
    add(talk)
  }
  return all
}

/** Whether we still show a talk when the app gives a new list. `has` holds the ids of that list, and `known` those that the app knew before. */
export function isStillOurs(talk: Talk, has: ReadonlySet<string>, known: ReadonlySet<string>): boolean {
  const { sent, reply, old, isOver, isTaken, isKnown, hasIds, isListed } = talk
  const isGone = (id = '') => known.has(id) && !has.has(id)
  if (!isOver) return true
  // A message that did not arrive stays. But a new try of an old message goes when the app takes that one away.
  if (!isTaken) return !(isKnown && (isGone(sent.id) || isGone(old)))
  if (!hasIds) return !isListed // a list from before the message must not take it away
  if (has.has(sent.id) && (!reply || has.has(reply.id))) return false
  return !isGone(sent.id) && !isGone(reply?.id)
}

/** The message that a reply answers: the nearest one that no AI wrote. When another person wrote that one, there is nothing to send again. */
export function questionOf(all: readonly Turn[], at: number): Turn | undefined {
  const question = all[at]!.from === 'me' ? all[at] : all.slice(0, at).findLast(({ from }) => from !== 'model')
  return question?.from === 'me' ? question : undefined
}
