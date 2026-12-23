// What a browser keeps of the words in a box: a draft in localStorage, and a copy in sessionStorage. The table in the
// comment of ubc-writing says when. Each function can throw, because storage can be full, blocked or absent.

/** Words that were not sent. `from` is what the server put in the box. */
export type Draft = { text: string; from: string }
/** Words that a person can put back, in this tab, for one hour. */
export type Copy = { kind: 'sent' | 'draft'; text: string; at: number }

const prefix = 'ubc-writing '
const tokenKey = `${prefix}token`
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
  const { text, from } = parse(localStorage.getItem(key))
  return typeof text === 'string' && typeof from === 'string' ? { text, from } : undefined
}

export const writeDraft = (key: string, draft: Draft): void => localStorage.setItem(key, JSON.stringify(draft))
export const removeDraft = (key: string): void => localStorage.removeItem(key)

/**
 * A copy counts only while this browser has the token that it was made with. The token is in localStorage, so a sign-out
 * that empties localStorage ends the copies in each tab, and in a page that comes back from the page cache.
 */
export function readCopy(key: string): Copy | undefined {
  const { kind, text, at, token } = parse(sessionStorage.getItem(key))
  const isGood = (kind === 'sent' || kind === 'draft') && typeof text === 'string' && typeof at === 'number'
    && Math.abs(Date.now() - at) < hour && token === localStorage.getItem(tokenKey)
  if (isGood) return { kind, text, at }
  sessionStorage.removeItem(key)
  return undefined
}

export function currentToken(): string {
  const token = localStorage.getItem(tokenKey) ?? String(Math.random())
  localStorage.setItem(tokenKey, token)
  return token
}

/** `token` is from the time of the words. If it is not the current one, storage was cleared since, so nothing is kept. */
export function writeCopy(key: string, copy: Copy, token = currentToken()): void {
  if (token !== localStorage.getItem(tokenKey)) return
  sessionStorage.setItem(key, JSON.stringify({ ...copy, token }))
}

export const removeCopy = (key: string): void => sessionStorage.removeItem(key)

const ours = (storage: Storage) => Object.keys(storage).filter((key) => key.startsWith(prefix))

export function removeEverything(): void {
  for (const storage of [localStorage, sessionStorage]) for (const key of ours(storage)) storage.removeItem(key)
}

/** Every page with the script does this, also when it has no box. */
export const removeOldCopies = (): void => ours(sessionStorage).forEach(readCopy)
