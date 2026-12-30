// The list that the app gives to ubc-chat: it is checked, and then copied.
import type { Turn } from '../turns.ts'

const states = ['done', 'writing', 'stopped', 'cut', 'failed'] as const

/** What is wrong with a list, in words for the developer. It is undefined when the list is good. */
export function problemOf(value: unknown): string | undefined {
  if (!Array.isArray(value)) return 'it must be a list of { id, from, text }.'
  const ids = new Set<string>()
  for (const turn of value as Partial<Turn>[]) {
    const id = String(turn?.id ?? '') // a database can give a number
    if (!id || /\s/.test(id)) return 'each message needs an id, as text with no spaces.'
    if (ids.has(id)) return `two messages have the id "${id}".`
    ids.add(id)
    const problem = problemIn(turn)
    if (problem) return problem
  }
  return undefined
}

/** What is wrong with one message that has a good id. */
function problemIn(turn: Partial<Turn>): string | undefined {
  if (turn.from !== 'me' && turn.from !== 'person' && turn.from !== 'model')
    return `"${turn.id}" needs from: "me", "person" or "model".`
  if (turn.text != null && typeof turn.text !== 'string') return `the text of "${turn.id}" must be text.`
  if (turn.state != null && !states.includes(turn.state)) return `"${turn.id}" has a state that ubc-chat does not know.`
  if (turn.sources != null && !Array.isArray(turn.sources)) return `the sources of "${turn.id}" must be a list.`
  return undefined
}

/** Our own copy of a good list, with only the parts that we know. */
export const copyOf = (value: readonly Turn[]): Turn[] =>
  value.map(
    ({ id, from, by, text, lang, state, sources }): Turn => ({
      id: String(id),
      from,
      text: text ?? '',
      ...(by != null && { by }),
      ...(lang && { lang }),
      ...(state && state !== 'done' && { state }),
      ...(sources && { sources }),
    }),
  )
