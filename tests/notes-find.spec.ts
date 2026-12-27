import { expect, test, type Page } from '@playwright/test'
import { anchorFor, find, type Anchor } from '../src/notes/find.ts'
import { essay } from './cite/texts.ts'
import { open } from './open.ts'
import { listen } from './pages.ts'

const plain = essay.replace(/\s+/g, ' ').trim()
/** The place of the words, the first time or a later time. */
const placeOf = (text: string, words: string, time = 1) => {
  let start = -1
  for (let i = 0; i < time; i++) start = text.indexOf(words, start + 1)
  if (start < 0) throw new Error(`"${words}" is not in the text`)
  return { start, end: start + words.length }
}
const noteOn = (text: string, words: string, time = 1) => {
  const { start, end } = placeOf(text, words, time)
  return anchorFor(text, start, end)
}
/** The words that a note is on, with what stands around them. */
const around = (text: string, anchor: Anchor) => {
  const place = find(text, anchor)
  return place && `${text.slice(0, place.start)}[${text.slice(place.start, place.end)}]${text.slice(place.end)}`
}

test('each word of an essay is found again at its own place', () => {
  const words = [...plain.matchAll(/\S+/g)]
  expect(words.length).toBeGreaterThan(40)
  for (const { 0: word, index: start } of words)
    expect(find(plain, anchorFor(plain, start, start + word.length)), `${word} at ${start}`).toEqual({
      start,
      end: start + word.length,
    })
})

test('an anchor has 32 characters on each side, and no space at the ends of its words', () => {
  const text = 'Cities stay warm at night because they store heat. During the day, the walls take in the sun.'
  const { start, end } = placeOf(text, ' store heat')
  expect(anchorFor(text, start, end)).toEqual({
    quote: 'store heat',
    before: 'stay warm at night because they ',
    after: '. During the day, the walls take',
    at: 39,
  })
  expect(anchorFor('Heat.', 0, 5)).toEqual({ quote: 'Heat.', before: '', after: '', at: 0 })
})

test('the words are found when the text around them changed', () => {
  const old = 'Cities stay warm at night because they store heat. During the day, the walls take in the sun.'
  const note = noteOn(old, 'store heat')
  expect(around(`A new start. ${old}`, note)).toContain('they [store heat]. During')
  // The writer changed one side, and then nearly all of it.
  expect(around('Towns are warm at night because they store heat. In the day, the walls get the sun.', note)).toContain(
    'they [store heat]. In',
  )
  // The words stand twice now, and all that stood around them is at one place.
  expect(around(`Lakes store heat too. ${old}`, note)).toContain('they [store heat]. During')
})

test('when the same words stand twice, the note is on the right ones or it is lost', () => {
  const text = 'Snow reflects light. Ice reflects light. Water does not.'
  expect(find(text, { quote: 'reflects light' })).toBeUndefined()
  expect(find(text, { quote: 'reflects light', at: 25 })).toEqual({ start: 25, end: 39 })
  expect(find(text, { quote: 'reflects light', at: 24 })).toBeUndefined()
  expect(around(text, noteOn(text, 'reflects light', 2))).toBe(
    'Snow reflects light. Ice [reflects light]. Water does not.',
  )
  // `at` is old, and other words stand there now.
  expect(around(`Ice reflects light. ${text}`, { quote: 'reflects light', before: 'Snow ', at: 4 })).toContain(
    'Snow [reflects light]',
  )
  // Both places have the same words around them, and `at` is no help.
  const twice = 'It is so. It is so. It is so. It is so.'
  expect(find(twice, { quote: 'is', before: 'It ', after: ' so.' })).toBeUndefined()
  // The writer changed both sides of both places.
  expect(
    find('Old snow reflects light well. Thin ice reflects light too.', noteOn(text, 'reflects light', 2)),
  ).toBeUndefined()
})

test('a note whose words are gone does not go to the same words somewhere else', () => {
  const old = 'Dark roofs store heat all day. Later, a lake can store heat for months.'
  expect(find('Later, a lake can store heat for months.', noteOn(old, 'store heat'))).toBeUndefined()
  // The first words of a text have nothing before them. That is what must agree.
  const start = 'Heat moves. A pan gives off heat slowly.'
  expect(find('A pan loses it. Heat stays.', noteOn(start, 'Heat'))).toBeUndefined()
  expect(find('Heat moves. A pan loses it.', noteOn(start, 'Heat'))).toEqual({ start: 0, end: 4 })
  expect(find('A pan loses its heat', { quote: 'heat', before: 'gives off ', after: '' })).toBeUndefined()
  // A part of another word is not the word.
  expect(find('This is the part of it.', noteOn('This is the art of it.', 'art'))).toBeUndefined()
  expect(find('We grow wheat.', { quote: 'heat' })).toBeUndefined()
  expect(find('Any text', { quote: ' ' })).toBeUndefined()
})

test('each kind of white space is equal', () => {
  const place = { start: 5, end: 15 }
  expect(
    find('They store heat at night.', { quote: '\n store\u00a0\t heat ', before: '\nThey\n', after: '\r\n at ' }),
  ).toEqual(place)
  // The places are places in the text as the app gave it.
  expect(find('  They store \n heat at night.', { quote: 'store heat', before: 'They ' })).toEqual({
    start: 7,
    end: 19,
  })
})

test('words with accents, in Arabic and in Chinese are found', () => {
  const [one, two] = ['Le café près du musée est fermé.', 'Le café près du musée est fermé.'.normalize('NFD')]
  expect(two.length).toBeGreaterThan(one.length)
  for (const [from, to] of [
    [one, two],
    [two, one],
    [one, one],
    [two, two],
  ] as const) {
    const words = 'musée'.normalize(from === one ? 'NFC' : 'NFD'),
      there = 'musée'.normalize(to === one ? 'NFC' : 'NFD')
    expect(find(to, noteOn(from, words))).toEqual(placeOf(to, there))
  }
  expect(find(two, { quote: 'caf' })).toBeUndefined()
  expect(find(two, { quote: 'cafe' })).toBeUndefined()

  const arabic = 'تبقى المدن دافئة في الليل لأنها تخزن الحرارة. وفي النهار تأخذ الجدران الشمس.'
  expect(find(`مقدمة. ${arabic}`, noteOn(arabic, 'تخزن الحرارة'))).toEqual(placeOf(`مقدمة. ${arabic}`, 'تخزن الحرارة'))

  const chinese = '城市在夜里很暖，因为它们储存热量。白天，墙壁吸收阳光。'
  expect(find(chinese, { quote: '储存热量' })).toEqual(placeOf(chinese, '储存热量'))
  const changed = '城市在晚上很暖，因为它们储存热量。早上，墙壁很冷。'
  expect(find(changed, noteOn(chinese, '储存热量'))).toEqual(placeOf(changed, '储存热量'))
})

test('three words beside the quotation must agree, on the two sides together', () => {
  // The writer removed the first sentence. The same common words stand before the other place too.
  const summer = 'Cities are hot in the summer. We sleep better in the summer.'
  expect(find('We sleep better in the summer.', noteOn(summer, 'summer'))).toBeUndefined()
  const old = 'Dark roofs hold the heat all day. Later, a lake gives the heat back.'
  const note = noteOn(old, 'heat')
  expect(find('Later, a lake gives the heat back.', note)).toBeUndefined()
  // One side is new, and three words are left on the other side.
  expect(around('Dark roofs hold the heat until morning.', note)).toBe('Dark roofs hold the [heat] until morning.')
  expect(around('Walls keep some heat all day. Later, it goes.', note)).toBe(
    'Walls keep some [heat] all day. Later, it goes.',
  )
  // One on one side and two on the other.
  expect(around('Walls keep the heat all day.', note)).toBe('Walls keep the [heat] all day.')
  expect(find('Walls keep the heat all night.', note)).toBeUndefined()
  // The note has fewer than three words beside it: all of them must agree.
  expect(around('Walls keep the heat.', { quote: 'heat', before: 'the ' })).toBe('Walls keep the [heat].')
  expect(find('Walls keep some heat.', { quote: 'heat', before: 'the ' })).toBeUndefined()
  expect(find('Walls keep the heat now.', { quote: 'heat', before: 'the ', after: ' all' })).toBeUndefined()
  // The start of the text counts, also when a word stands between it and the quotation.
  expect(around('They store heat all year.', noteOn('They store heat all day.', 'heat'))).toBe(
    'They store [heat] all year.',
  )
})

test('a word that the 32 characters cut is no word that agrees', () => {
  const art = noteOn('Old part characteristically pleasant music. It ended.', 'music')
  expect(art.before).toBe('art characteristically pleasant ')
  expect(find('New art characteristically pleasant music, we say.', art)).toBeUndefined()
  // The words between it and the quotation still count.
  const lake = noteOn('Big wheat fields grew beside the dry lake all day.', 'lake')
  expect(lake.before).toBe('heat fields grew beside the dry ')
  expect(around('Big wheat fields grew beside the dry lake until May.', lake)).toContain('dry [lake] until')
})

test('an ordinary edit in the sentence before keeps the note', () => {
  const old = 'Cities are warm. Dark roofs hold heat all day. Later, a lake gives it back.'
  expect(around(old.replace('are warm', 'stay very warm at night'), noteOn(old, 'hold heat'))).toBe(
    'Cities stay very warm at night. Dark roofs [hold heat] all day. Later, a lake gives it back.',
  )
})

/** Puts HTML of an app in a page, and runs a check with its text. */
type Module = typeof import('../src/notes/find.ts')
const start = async (page: Page, html: string) => {
  await open(page, 'tests/base/index.html')
  await page.evaluate((html) => {
    document.body.innerHTML = `<h1>Title</h1><article>${html}</article><p id="next">Next</p>`
  }, html)
}

test('the text of a page has one space for each gap, and leaves out our buttons', async ({ page }) => {
  await start(
    page,
    `
    <h2>Heat</h2><p>Cities   <b>sto</b>re
      heat<button data-ubc-note="n1">1</button>.</p><ul><li>One</li><li>Two<br>lines</li></ul>
    <table><tr><td>a</td><td>b</td></tr></table>`,
  )
  const got = await page.evaluate(async () => {
    const { textOf } = (await import('/src/notes/find.ts' as string)) as Module
    const { text, rangeOf, placeOf } = textOf(document.querySelector('article')!)
    const words = [...text.matchAll(/\S+/g)].map(({ 0: word, index }) => {
      const range = rangeOf(index, index + word.length)
      return {
        word,
        said: range.toString(),
        place: placeOf(range),
        index,
        inText: range.startContainer.nodeType === 3 && range.endContainer.nodeType === 3,
      }
    })
    const at = text.indexOf('store heat')
    return {
      text,
      words,
      long: rangeOf(at, at + 10)
        .toString()
        .replace(/\s+/g, ' '),
    }
  })
  expect(got.text).toBe('Heat Cities store heat. One Two lines a b')
  expect(got.long).toBe('store heat')
  for (const { word, said, place, index, inText } of got.words) {
    expect(said).toBe(word === 'heat.' ? 'heat1.' : word) // a Range in the page goes over the button
    expect(place).toEqual({ start: index, end: index + word.length })
    expect(inText).toBe(true)
  }
})

test('a selection gives its place, also when its ends are not in the words', async ({ page }) => {
  await start(page, '<p>Cities store heat.</p>\n<p>  Walls are warm. </p>')
  const got = await page.evaluate(async () => {
    const { textOf } = (await import('/src/notes/find.ts' as string)) as Module
    const { text, placeOf } = textOf(document.querySelector('article')!)
    const [one, two] = document.querySelectorAll('article p') as unknown as [Element, Element]
    const read = (from: Node, a: number, to: Node, b: number) => {
      const range = document.createRange()
      range.setStart(from, a)
      range.setEnd(to, b)
      const place = placeOf(range)
      return place && text.slice(place.start, place.end)
    }
    const gap = one.nextSibling!
    return {
      both: read(one.firstChild!, 13, two.firstChild!, 7),
      wide: read(one.firstChild!, 6, one.firstChild!, 13),
      three: read(one, 0, two, 0), // three presses in a paragraph
      last: read(two, 0, document.querySelector('#next')!, 0), // the same in the last one
      gap: read(gap, 0, gap, 1),
      nothing: read(one.firstChild!, 3, one.firstChild!, 3),
      outside: read(document.querySelector('h1')!, 0, document.querySelector('h1')!, 1),
      apart: read(document.createElement('p').appendChild(new Text('heat')), 0, document.createElement('p'), 0),
    }
  })
  expect(got).toEqual({ both: 'heat. Walls', wide: 'store', three: 'Cities store heat.', last: 'Walls are warm.' })
})

test('hostile text stays text', async ({ page }) => {
  const said = listen(page)
  const hostile = '<img src=x onerror="console.log(1)"> $& (.*)+ [ \\'
  await start(page, '<p></p>')
  const got = await page.evaluate(async (hostile) => {
    const { textOf, find, anchorFor } = (await import('/src/notes/find.ts' as string)) as Module
    const root = document.querySelector('article')!
    root.querySelector('p')!.textContent = `Before ${hostile} after`
    const { text, rangeOf } = textOf(root)
    const place = find(text, anchorFor(text, 7, 7 + hostile.length))!
    return { words: rangeOf(place.start, place.end).toString(), elements: root.querySelectorAll('*').length }
  }, hostile)
  expect(got).toEqual({ words: hostile, elements: 1 })
  expect(said).toEqual([])
})

test('40 notes in 3,000 words are quick to find', async ({ page }) => {
  await start(page, '')
  const got = await page.evaluate(async () => {
    const { textOf, find, anchorFor } = (await import('/src/notes/find.ts' as string)) as Module
    const root = document.querySelector('article')!
    for (let i = 0; i < 300; i++) {
      const p = root.appendChild(document.createElement('p'))
      p.textContent = `Line ${i} has ten words, and it says cities stay warm.`
    }
    const old = textOf(root).text
    const notes = Array.from({ length: 40 }, (_, i) => {
      const at = old.indexOf(`Line ${i * 7} `)
      return anchorFor(old, at, at + 12)
    })
    root.prepend(Object.assign(document.createElement('p'), { textContent: 'A new line.' }))
    const from = performance.now()
    const { text, rangeOf } = textOf(root)
    const found = notes.map((note) => {
      const place = find(text, note)
      return place && rangeOf(place.start, place.end).toString()
    })
    return { time: performance.now() - from, right: found.every((words, i) => words === notes[i]!.quote) }
  })
  expect(got.right).toBe(true)
  test.info().annotations.push({ type: 'time', description: `${got.time} ms` })
  expect(got.time).toBeLessThan(200)
})
