// Remembers what was chosen for each card. The last one to write wins: the person with a press, or the app with `data-choice`.
import type { Choices } from './desk.ts'

/** Makes the memory of the choices. It knows no page. */
export function makeChoices(): Choices {
  const chosen = new Map<string, string>()
  /** The last `data-choice` that we saw on each card. The same one on a new `<li>` is a list that the app drew again, and no news. */
  const seen = new Map<string, string | undefined>()
  /** How many times the app wrote for each card. */
  const writes = new Map<string, number>()
  return {
    of: (id) => chosen.get(id),
    press(id, value) {
      const before = writes.get(id)
      return () => {
        if (writes.get(id) === before) chosen.set(id, value)
      }
    },
    read(id, written, how) {
      const isOther = written !== seen.get(id)
      seen.set(id, written)
      // A new <li> with no data-choice is from an app that does not keep the choice, so ours stays.
      if (how !== 'written' && (!isOther || (how === 'new' && written === undefined))) return
      writes.set(id, (writes.get(id) ?? 0) + 1)
      if (written === undefined) chosen.delete(id)
      else chosen.set(id, written)
    },
    forget(ids) {
      for (const id of ids) chosen.delete(id)
    },
  }
}
