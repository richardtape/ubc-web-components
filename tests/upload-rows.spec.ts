// The rules of src/upload/rows.ts, in Node: what is sent next, what an answer means, and what may leave the list. No browser.
import { expect, test } from '@playwright/test'
import {
  canLeave,
  endOf,
  isAllStored,
  isInSight,
  isReplaced,
  limitRows,
  nextStep,
  settle,
  sizeOf,
  takes,
  totalOf,
  waits,
  type Answer,
  type Place,
  type Row,
} from '../src/upload/rows.ts'

const place = (max: number) => ({ max }) as unknown as Place
let ids = 0
const row = (state: Row['state'] = 'ready', more: Partial<Row> = {}): Row => {
  const id = `f${++ids}`
  return {
    id,
    place: place(5),
    name: id,
    size: '',
    file: state === 'stored' ? undefined : new File(['x'], id),
    state,
    percent: 0,
    why: '',
    note: '',
    canRemove: true,
    asked: state === 'ready',
    tried: state === 'stored',
    ...more,
  }
}
const ok: Answer = { ok: true }
const lost: Answer = { ok: false, why: 'lost' }
const server: Answer = { ok: false, why: 'server' }
const words: Answer = { ok: false, why: 'server', words: 'Closed at noon.' }
const large: Answer = { ok: false, why: 'large' }

/** One try, as the element does it. */
const send = (each: Row, answer: Answer) => {
  const { tried } = each
  Object.assign(each, { state: 'sending', tried: true })
  return settle(each, answer, tried)
}

test('it sends one after another, and only what the person asked for', () => {
  const rows = [row('stored'), row(), row('ready', { asked: false }), row('refused'), row('failed'), row()]
  expect(nextStep(rows, [], false)).toEqual({ send: rows[1] })
  send(rows[1]!, ok)
  expect(nextStep(rows, [], false)).toEqual({ send: rows[5] })
  send(rows[5]!, ok)
  expect(nextStep(rows, [], false)).toBeUndefined()
})

test('while it is held nothing is sent, and a Remove is still waited for', async () => {
  const removal = Promise.resolve()
  const rows = [row()]
  expect(nextStep(rows, [], true)).toBeUndefined()
  expect(nextStep(rows, [removal], true)!.wait).toBe(removal)
  expect(nextStep(rows, [removal], false)).toEqual({ send: rows[0] }) // the others go on meanwhile
  rows[0]!.leaving = true
  expect(nextStep(rows, [removal], false)!.wait).toBe(removal)
})

test('the server speaks about one file, and then the others go on; without words they wait', () => {
  expect(
    [
      ok,
      words,
      large,
      { ok: false, why: 'tooLarge' } as Answer,
      { ok: false, why: 'changed' } as Answer,
      lost,
      server,
    ].map((answer) => send(row(), answer)),
  ).toEqual([true, true, true, true, true, false, false])
})

test('only a 201 is stored; what can never pass is refused, and the rest can be sent again', () => {
  const after = (answer: Answer) => {
    const each = row()
    send(each, answer)
    return each.state
  }
  expect([ok, words, large, lost, server].map(after)).toEqual(['stored', 'failed', 'refused', 'failed', 'failed'])
})

test('a clear "no" at the first try leaves the list at once; after a lost answer, the server is asked first', () => {
  for (const no of [words, large]) {
    const each = row()
    send(each, no)
    expect(canLeave(each)).toBe(true)
    const other = row()
    send(other, lost)
    expect(canLeave(other)).toBe(false)
    send(other, no)
    expect(canLeave(other)).toBe(false)
  }
})

test('a file that is not known as stored can always leave: the second Remove is enough. A stored one stays', () => {
  for (const answer of [lost, server]) {
    const each = row()
    send(each, answer)
    expect(canLeave(each)).toBe(false)
    each.note = 'mayStay'
    expect(canLeave(each)).toBe(true)
  }
  expect(canLeave(row('stored', { note: 'notRemoved' }))).toBe(false)
  expect(canLeave(row('stored', { note: 'mayStay' }))).toBe(false)
})

test('the last step waits for each file, each Remove, and each file that must go', () => {
  expect(isAllStored([row('stored'), row('stored', { note: 'detailsKept' })])).toBe(true)
  for (const other of [
    row(),
    row('sending'),
    row('failed'),
    row('refused'),
    row('stored', { leaving: true }),
    row('stored', { note: 'notRemoved' }),
  ])
    expect(isAllStored([row('stored'), other]), other.state).toBe(false)
  const now = row('stored')
  expect(isAllStored([row('stored', { replacedBy: now }), now])).toBe(false)
})

test('with a limit of one, the old file goes only after the new one is stored, and comes back when that one leaves', () => {
  const one = place(1)
  const now = row('ready', { place: one })
  for (const old of [
    row('stored', { place: one, replacedBy: now }),
    row('failed', { place: one, tried: true, replacedBy: now }),
  ]) {
    Object.assign(now, { state: 'ready', file: new File(['x'], 'new') })
    const rows = [old, now]
    limitRows([one], rows)
    expect(now.state).toBe('ready') // it has the room of the old one
    expect([isReplaced(old, rows), waits(old, rows)]).toEqual([true, false])
    expect(nextStep(rows, [], false)).toEqual({ send: now })
    send(now, lost)
    expect(nextStep(rows, [], false)).toBeUndefined()
    send(now, ok)
    expect(nextStep(rows, [], false)).toEqual({ remove: old })
    old.note = old.state === 'stored' ? 'notRemoved' : 'mayStay'
    expect(nextStep(rows, [], false)).toBeUndefined() // it asks once for each press
    expect(isAllStored(rows)).toBe(false)
    old.note = ''
    expect(isReplaced(old, [old])).toBe(false)
    expect(waits(old, [old])).toBe(old.state === 'failed')
  }
})

test('files over the limit are refused, and ready when there is room; a file on its way stays', () => {
  const two = place(2)
  const rows = [
    row('stored', { place: two }),
    row('refused', { place: two, why: 'empty' }),
    row('sending', { place: two }),
    row('ready', { place: two }),
  ]
  limitRows([two], rows)
  expect(rows.map(({ state, why }) => [state, why])).toEqual([
    ['stored', ''],
    ['refused', 'empty'],
    ['sending', ''],
    ['refused', 'tooMany'],
  ])
  limitRows([two], rows.slice(1))
  expect(rows[3]).toMatchObject({ state: 'ready', why: '' })
  const [first, second] = [row('stored', { place: two }), row('stored', { place: two })]
  limitRows([two], [first, second, rows[2]!])
  expect(rows[2]!.state).toBe('sending')
})

test('accept: by name, by type, and what a browser does not know is left to the server', () => {
  const all: [string, string, string, boolean][] = [
    ['', 'a.exe', 'application/x-msdownload', true],
    ['.pdf, .CSV', 'A.PDF', 'application/pdf', true],
    ['.pdf', 'a.txt', 'text/plain', false],
    ['.pdf', 'pdf', 'text/plain', true], // a name with no end
    ['image/*', 'a.heic', '', true],
    ['image/*', 'a.heic', 'image/heic', true],
    ['image/*', 'a.txt', 'text/plain', false],
    ['text/csv', 'a.csv', 'application/vnd.ms-excel', true],
    ['text/csv', 'a.xls', 'application/vnd.ms-excel', false],
    ['.jpg', 'a.jpeg', 'image/jpeg', true],
    ['image/jpeg', 'a.JPG', 'application/x-photo', true],
    ['application/zip', 'a.zip', 'application/x-zip-compressed', true],
    ['*/*', 'a.txt', 'text/plain', true],
    ['*', 'a.txt', 'text/plain', true],
    ['.pdf', 'a.bin', 'application/octet-stream', true],
  ]
  for (const [accept, name, type, isTaken] of all)
    expect(takes(accept, { name, type }), `${accept} ${name} ${type}`).toBe(isTaken)
})

test('sizes round up', () => {
  expect([1, 1024, 1025, 1023 * 1024 + 1, 1024 * 1024, 9 * 1024 * 1024, 9 * 1024 * 1024 + 1].map(sizeOf)).toEqual([
    '1 KB',
    '1 KB',
    '2 KB',
    '1 MB',
    '1 MB',
    '9 MB',
    '9.1 MB',
  ])
})

test('all sizes together: as in the drawings, and nothing when one size is not ours', () => {
  const total = (...sizes: string[]) => totalOf(sizes.map((size) => ({ size })))
  expect(total('2.1 MB', '4.3 MB', '18 KB')).toBe('6.4 MB')
  expect(total('2.1 MB', '4.3 MB', '4.1 MB', '3.9 MB', '18 KB')).toBe('14.4 MB')
  expect([total('1 KB', '2 KB'), total('1023 KB', '1 KB'), total('9 MB')]).toEqual(['3 KB', '1 MB', '9 MB'])
  for (const other of ['', '2,1 MB', '2.1 Mo', '900 bytes', '1,024 KB']) expect(total('1 MB', other), other).toBe('')
})

test('the end of a name is short, in capitals, or FILE', () => {
  expect(
    ['a.pdf', 'IMG.1.jpeg', 'measurements.numbers', 'README', 'Dr. Lee', 'a.', '.csv', 'قياسات.csv'].map(endOf),
  ).toEqual(['PDF', 'JPEG', 'FILE', 'FILE', 'FILE', 'FILE', 'CSV', 'CSV'])
})

test('a closed list never hides a file with a problem, or one that a person waits for', () => {
  expect(
    [
      row('refused'),
      row('failed'),
      row('stored', { note: 'notRemoved' }),
      row('stored', { note: 'detailsKept' }),
      row('stored', { leaving: true }),
      row('sending', { retried: true }),
    ].map(isInSight),
  ).toEqual(Array(6).fill(true))
  expect([row('ready'), row('sending'), row('stored'), row('stored', { retried: true })].map(isInSight)).toEqual(
    Array(4).fill(false),
  )
})

test('with places, each has its own limit, and max-files counts all of them, in the order that they came', () => {
  const [report, photos] = [place(1), place(3)]
  const inPlace = (each: Place, state: Row['state'] = 'ready') => row(state, { place: each })
  const four = [inPlace(photos), inPlace(photos), inPlace(photos), inPlace(photos), inPlace(report)]
  limitRows([report, photos], four)
  expect(four.map(({ state }) => state)).toEqual(['ready', 'ready', 'ready', 'refused', 'ready'])
  expect(four[3]).toMatchObject({ why: 'tooMany', limit: 3 })

  // A file that its own place refuses takes no room from the others.
  limitRows([report, photos], four, 4)
  expect(four.map(({ state }) => state)).toEqual(['ready', 'ready', 'ready', 'refused', 'ready'])
  limitRows([report, photos], four, 3)
  expect(four[4]).toMatchObject({ state: 'refused', why: 'tooMany', limit: 3 }) // the report came last
  four.shift()
  limitRows([report, photos], four, 3)
  expect(four.map(({ state }) => state)).toEqual(['ready', 'ready', 'ready', 'refused'])

  const stored = [inPlace(photos, 'stored'), inPlace(report), inPlace(photos)]
  limitRows([report, photos], stored, 2)
  expect(stored.map(({ state }) => state)).toEqual(['stored', 'ready', 'refused'])
  expect(stored[2]).toMatchObject({ limit: 2 })
})
