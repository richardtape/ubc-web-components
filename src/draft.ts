// What a browser keeps of the words in a box. Each function can throw, because storage can be full, blocked or absent.

/** Words that were not sent. `from` is what the server put in the box. `older` is a draft that these words replaced. */
export type Draft = { text: string; from: string; older?: string }
/** Words that were sent, and the time. */
export type Copy = { text: string; at: number }

const prefix = 'ubc-writing '
export const hour = 3_600_000

export const keyOf = (keep: string, name: string): string => prefix + JSON.stringify([location.pathname + location.search, keep, name])

/** A value that is not ours reads as nothing. */
function parse(value: string | null): Record<string, unknown> {
  try {
    return (JSON.parse(value ?? '') ?? {}) as Record<string, unknown>
  } catch {
    return {}
  }
}

export function readDraft(key: string): Draft | undefined {
  const { text, from, older } = parse(localStorage.getItem(key))
  if (typeof text !== 'string' || typeof from !== 'string') return undefined
  return typeof older === 'string' ? { text, from, older } : { text, from }
}

/** Keeps the draft, or removes it when there is nothing to keep. */
export function writeDraft(key: string, draft: Draft): void {
  if (draft.text === draft.from && !draft.older) localStorage.removeItem(key)
  else localStorage.setItem(key, JSON.stringify(draft))
}

export const isFresh = ({ at }: Copy): boolean => Math.abs(Date.now() - at) < hour

export function readCopy(key: string): Copy | undefined {
  const { text, at } = parse(sessionStorage.getItem(key))
  return typeof text === 'string' && typeof at === 'number' && isFresh({ text, at }) ? { text, at } : undefined
}

/** The words were sent. Only this tab keeps them now. The copy comes first: if it fails, the draft stays. */
export function moveToTab(key: string, text: string): Copy {
  const copy = { text, at: Date.now() }
  sessionStorage.setItem(key, JSON.stringify(copy))
  localStorage.removeItem(key)
  return copy
}

export const removeDraft = (key: string): void => localStorage.removeItem(key)
export const removeCopy = (key: string): void => sessionStorage.removeItem(key)

export function removeAll(key: string): void {
  localStorage.removeItem(key)
  sessionStorage.removeItem(key)
}

/** Every page with the script removes the copies that are over an hour old, also when it has no box. */
export function removeOldCopies(): void {
  for (const key of Object.keys(sessionStorage)) if (key.startsWith(prefix) && !readCopy(key)) sessionStorage.removeItem(key)
}
