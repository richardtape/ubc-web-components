// The rules for the files of ubc-upload: what a file is, each change of its `state`, what is sent next, and what may leave
// the list. It knows no page and no other part, so a test needs none.
import type { Sent } from '../send-file.ts'

/** An input of the app, with its label and the list of what the server has. On a page that only shows files, the input is one that is not in the page. */
export type Place = {
  input: HTMLInputElement
  label: HTMLElement
  list: HTMLUListElement | null
  max: number
  /** What the app wrote for it: a child of the element, or the element itself when there are no places. */
  holder: HTMLElement
}
/** Why a file is not stored. Each one is the name of a sentence in words.ts. */
export type Why = 'tooLarge' | 'wrongKind' | 'empty' | 'changed' | 'folder' | 'tooMany' | 'lost' | 'server' | 'large'
/** What else there is to say about a file. Each one is the name of a sentence in words.ts. */
export type Note = 'notRemoved' | 'mayStay' | 'detailsKept'
/** A file as it comes from an input or a drop. A folder has no file. */
export type Chosen = { name: string; file: File | null; isFolder?: boolean }
/** One file in the list of an upload. */
export type Row = {
  place: Place
  name: string
  size: string
  file?: File | undefined
  /** The server knows the file by this name: `upload-id` when it is sent, and `data-file` in the app's list. */
  id: string
  /** `refused` is never sent. `failed` can be sent again. */
  state: 'ready' | 'sending' | 'stored' | 'refused' | 'failed'
  percent: number
  /** Why it is not stored, and what else to say about it. */
  why: Why | ''
  note: Note | ''
  /** The limit that it is over: that of its place, or of all places together. */
  limit?: number
  canRemove: boolean
  /** The server's own words, in place of those of `why`. */
  said?: string | undefined
  /** The person asked to send this file. Nothing else is ever sent. For the form, `isOn` of the press says that it goes on. */
  asked: boolean
  /** It is sent by *Try again*, so that button keeps its place. */
  retried?: boolean
  /** The server can have it, and nobody knows. */
  tried: boolean
  /** Its form went, with its id. So it is not for the next answer. */
  gone?: boolean
  /** The server was asked to remove it, with no answer yet. */
  leaving?: boolean
  /** With a limit of one: the file that takes its place. This one is never sent, and goes when that one is stored. */
  replacedBy?: Row
  /** The address of its own Remove button. */
  from?: string | null
}
/** What came of one file. A photo can be too large after its details are taken out, and a file can change on the disk. */
export type Answer = Sent | { ok: false; why: 'tooLarge' | 'changed'; words?: undefined }

/** A file that nothing is known about yet. */
export const makeRow = (place: Place, id: string): Row => ({
  id,
  place,
  name: '',
  size: '',
  state: 'ready',
  percent: 0,
  why: '',
  note: '',
  canRemove: true,
  asked: false,
  tried: false,
})

/** Why the page does not take a chosen file, or nothing. `most` is the largest size, in bytes. */
export function whyNot({ file, isFolder }: Chosen, accept: string, most: number): Why | '' {
  if (isFolder || !file) return 'folder'
  if (!file.size) return 'empty'
  if (file.size > most) return 'tooLarge'
  return takes(accept, file) ? '' : 'wrongKind'
}

/** The row of a file that a person chose. It is refused at once when the page does not take it. With `asked`, it goes with no new press. */
export function makeChosenRow(place: Place, id: string, chosen: Chosen, most: number, asked: boolean): Row {
  const { name, file, isFolder } = chosen
  const why = whyNot(chosen, place.input.accept, most)
  return {
    ...makeRow(place, id),
    name,
    size: file && !isFolder ? sizeOf(file.size) : '',
    file: file ?? undefined,
    state: why ? 'refused' : 'ready',
    why,
    asked,
  }
}

/** The list of the app has this file, so it is stored, whatever we thought of it. `line` is what that list says. */
export function markStored(row: Row, line: Pick<Row, 'place' | 'id' | 'name' | 'size' | 'canRemove' | 'from'>): Row {
  return Object.assign(row, line, {
    state: 'stored',
    note: row.note === 'mayStay' ? '' : row.note,
    why: '',
    said: undefined,
    file: undefined,
  })
}

/** The person asks for this file. One that failed is ready again. */
export function askFor(row: Row): void {
  row.asked = true
  if (row.state === 'failed') Object.assign(row, { state: 'ready', why: '', said: undefined, note: '' })
}

/** The post of this file begins. */
export function startRow(row: Row): void {
  Object.assign(row, { state: 'sending', percent: 0 })
}

/** The post of this file stops, and the file stays in the list. As `failed`, it says that the connection is lost. */
export function stopRow(row: Row, state: 'ready' | 'failed'): void {
  Object.assign(row, { state, why: state === 'failed' ? 'lost' : '', percent: 0, asked: false })
}

/** The element left the page. Nothing is asked for now, and a file that was on its way is ready again. */
export function unask(rows: readonly Row[]): void {
  for (const row of rows) {
    row.asked = row.retried = false
    if (row.state === 'sending') Object.assign(row, { state: 'ready', percent: 0 })
  }
}

/** A mistake of ours ended the run. No file stays "Sending". */
export function failSending(rows: readonly Row[]): void {
  for (const row of rows) if (row.state === 'sending') Object.assign(row, { state: 'failed', why: 'server' })
}

/** When the new file leaves the list, the old one counts again. */
export const isReplaced = ({ replacedBy }: Row, rows: readonly Row[]): boolean =>
  replacedBy !== undefined && rows.includes(replacedBy)

/** The person removed it, and the server did not say that it is gone. */
export const isKept = ({ note }: Row): boolean => note === 'notRemoved' || note === 'mayStay'

/** It is not stored, and does not go by itself. */
export const isWrong = (state: Row['state']): state is 'refused' | 'failed' => state === 'refused' || state === 'failed'

/** How many files the server has. */
export const storedOf = (rows: readonly Row[]): number => rows.filter(({ state }) => state === 'stored').length

/** Something is wrong, or a person tried again and waits. A closed list never hides such a file. */
export const isInSight = ({ state, note, leaving, retried }: Row): boolean =>
  isWrong(state) || Boolean(note || leaving || (retried && state !== 'stored'))

/** It is chosen, and can be sent. */
export const waits = (row: Row, rows: readonly Row[]): boolean =>
  Boolean(row.file) && row.state !== 'stored' && row.state !== 'refused' && !row.leaving && !isReplaced(row, rows)

/** Whether *Remove* needs no server. A person is never stuck: when the server does not answer the first time, the second one is enough. */
export const canLeave = ({ state, tried, note }: Row): boolean => state !== 'stored' && (!tried || note === 'mayStay')

/** What comes next. `isHeld` means that sending stopped, until the person or the connection starts it again. */
export function nextStep(
  rows: readonly Row[],
  removals: Iterable<Promise<void>>,
  isHeld: boolean,
): { send?: Row; wait?: Promise<void>; remove?: Row } | undefined {
  const send = isHeld ? undefined : rows.find((row) => row.state === 'ready' && row.asked && waits(row, rows))
  if (send) return { send }
  const [wait] = removals // a file that the person removed must not go on with the others
  if (wait) return { wait }
  const remove = rows.find((row) => isReplaced(row, rows) && row.replacedBy!.state === 'stored' && !isKept(row))
  return remove && { remove }
}

/** Every file is stored, and nothing is here that must go. */
export const isAllStored = (rows: readonly Row[]): boolean =>
  rows.every((row) => row.state === 'stored' && row.note !== 'notRemoved' && !row.leaving && !isReplaced(row, rows))

/** Puts the answer in the row. It is true when the next file can go: this one is stored, or the server spoke about this file alone. */
export function settle(row: Row, sent: Answer, wasTried: boolean): boolean {
  if (sent.ok) {
    Object.assign(row, { state: 'stored', percent: 100, why: '', said: undefined, file: undefined })
    return true
  }
  const isRefused = sent.why === 'large' || sent.why === 'tooLarge' || sent.why === 'changed'
  const isAnswered = isRefused || sent.words !== undefined
  // A clear "no" is about this try. The server can have the file from an earlier one.
  Object.assign(row, {
    state: isRefused ? 'refused' : 'failed',
    why: sent.why,
    said: sent.words,
    tried: isAnswered ? wasTried : row.tried,
  })
  return isAnswered
}

/** The files that are too many wait as refused, and are ready when there is room. `most` is the limit of all places together. */
export function limitRows(places: readonly Place[], rows: readonly Row[], most = Infinity): void {
  const own = rows.filter((row) => !isReplaced(row, rows))
  const stored = own.filter(({ state }) => state === 'stored')
  const room = new Map(places.map((place) => [place, place.max - stored.filter((row) => row.place === place).length]))
  let all = most - stored.length
  for (const row of own) {
    if (row.state === 'stored' || (row.state === 'refused' && row.why !== 'tooMany')) continue
    const here = room.get(row.place)!
    const fits = here > 0 && all > 0
    if (fits) {
      room.set(row.place, here - 1)
      all--
    }
    if (row.state === 'sending') continue
    if (!fits)
      Object.assign(row, { state: 'refused', why: 'tooMany', said: undefined, limit: here > 0 ? most : row.place.max })
    else if (row.why === 'tooMany') Object.assign(row, { state: 'ready', why: '' })
  }
}

/** Safari makes a new `File` each time that it reads an input. */
export const isSame = (a: File, b: File): boolean =>
  a.name === b.name && a.size === b.size && a.lastModified === b.lastModified

/** The bytes of one MB. */
export const megabyte = 1024 * 1024

/** It rounds up, so a file that is a little too large does not show the size of the limit. */
export const sizeOf = (bytes: number): string =>
  bytes <= 1023 * 1024
    ? `${Math.ceil(bytes / 1024)} KB`
    : `${(Math.ceil((bytes / megabyte) * 10) / 10).toLocaleString('en')} MB`

/** All sizes together. The app can write the size of a stored file in its own way, and then there is no total. */
export function totalOf(rows: readonly Pick<Row, 'size'>[]): string {
  let all = 0
  for (const { size } of rows) {
    const [, number, unit] = size.match(/^(\d+(?:\.\d+)?) ([KM])B$/) ?? []
    if (!number) return ''
    all += Number(number) * (unit === 'M' ? 1024 : 1)
  }
  return all < 1023.5 ? `${Math.round(all)} KB` : `${Math.round(all / 102.4) / 10} MB`
}

/** The end of a name, for the picture of a sheet. */
export const endOf = (name: string): string => name.match(/\.([^.\s]{1,5})$/)?.[1]!.toUpperCase() ?? 'FILE'

/**
 * Whether `accept` takes the file. A browser can leave out the type or not know it, and a phone the end of the name. Then the
 * server decides. Windows gives a CSV the type of Excel, so `text/csv` also takes a name that ends in .csv.
 */
export function takes(accept: string, file: { name: string; type: string }): boolean {
  const same = (text: string) =>
    text
      .trim()
      .toLowerCase()
      .replace(/\bjpeg$/, 'jpg')
  const kinds = accept.split(',').map(same).filter(Boolean)
  const [name, type] = [same(file.name), same(file.type)]
  const isKind = (kind: string) => {
    if (kind.startsWith('.')) return name.endsWith(kind)
    if (kind.endsWith('/*')) return type.startsWith(kind.slice(0, -1))
    return type === kind || name.endsWith(`.${kind.split('/').pop()}`)
  }
  return (
    !kinds.length ||
    kinds.some((kind) => /^(\*\/)?\*$/.test(kind)) ||
    !type ||
    type === 'application/octet-stream' ||
    !name.includes('.') ||
    kinds.some(isKind)
  )
}
