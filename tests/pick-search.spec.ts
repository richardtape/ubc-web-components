import { expect, test, type Page } from '@playwright/test'
import { matches, parts } from '../src/pick/search.ts'
import { extrasReady, open } from './open.ts'
import { axe, listen, settle, tooSmall } from './pages.ts'

// The search of ubc-pick, with any layout. `list` always shows the real boxes, so a test can see them.

test.describe('the words', () => {
  test.skip(({ browserName }) => browserName !== 'chromium', 'they are the same for each browser')
  const of = (label: string, group = '', note = '') => ({ label, group, note })

  test('all the words, in any order, in the label, the group or the note', () => {
    const choice = of('Explain how ice cores record past air', 'Week 2. Water and ice', 'New this term')
    for (const typed of ['', '  ', 'ice', 'AIR  past', 'week 2 cores', 'new ice', 'expl rec'])
      expect(matches(typed, choice), typed).toBe(true)
    for (const typed of ['ocean', 'ice ocean', 'icecores']) expect(matches(typed, choice), typed).toBe(false)
  })

  test('capitals, accents and the marks of a phone do not matter', () => {
    for (const [typed, label] of [
      ['resume', 'Résumé'],
      ['RÉSUMÉ', 'resume'],
      ['resume', 'Re\u0301sume\u0301'],
      ['el nino', 'Compare El Niño with La Niña'],
      ['co2', 'CO₂ in the air'],
      ['newton’s', "Newton's laws"],
      ["newton's", 'Newton’s laws'],
      ['istanbul', 'İstanbul'],
      ['dang', 'Đặng Thu'],
      ['Đặng', 'Dang Thu'],
      ['lukasz', 'Łukasz'],
      ['soren', 'Søren'],
      ['isik', 'Işık'],
      ['weiss', 'Weiß'],
      ['aesir oeuvre', 'Æsir, œuvre'],
    ] as const)
      expect(matches(typed, of(label)), typed).toBe(true)
  })

  test('Arabic, with vowels or without, and Chinese, with no spaces', () => {
    for (const [typed, label] of [
      ['كتاب', 'كِتَابٌ عن المناخ'],
      ['المناخ كتاب', 'كتاب عن المناخ'],
      ['احمد', 'أحمد علي'],
      ['温室', '解释温室效应'],
      ['效应　解释', '解释温室效应'],
    ] as const)
      expect(matches(typed, of(label)), typed).toBe(true)
    expect(matches('海洋', of('解释温室效应'))).toBe(false)
  })

  test('the parts are all of the words, with each hit in its place, and hostile text is only text', () => {
    const hits = (typed: string, label: string) => {
      const all = parts(typed, label)
      expect(all.map(({ text }) => text).join('')).toBe(label)
      return all.filter(({ hit }) => hit).map(({ text }) => text)
    }
    expect(parts('ice', 'Sea ice and Ice')).toEqual([
      { text: 'Sea ', hit: false },
      { text: 'ice', hit: true },
      { text: ' and ', hit: false },
      { text: 'Ice', hit: true },
    ])
    expect(parts('', 'Sea ice')).toEqual([{ text: 'Sea ice', hit: false }])
    expect(hits('resume', 'My Re\u0301sume\u0301 now')).toEqual(['Re\u0301sume\u0301'])
    expect(hits('nino la', 'El Niño, La Niña')).toEqual(['Niño', 'La'])
    expect(hits('weiss dang', 'Weiß Đặng')).toEqual(['Weiß', 'Đặng'])
    expect(hits('温室', '解释温室效应')).toEqual(['温室'])
    expect(hits('smile', '😀 smile')).toEqual(['smile'])
    expect(hits('img', '<img src=x onerror=alert(1)>')).toEqual(['img'])
    expect(hits('.*(', 'a.*(b')).toEqual(['.*('])
  })
})

const groups: [string, string[]][] = [
  ['Teachers', ['Sam Lee <small>sam.lee@example.ca, Geography</small>', 'Zoë Núñez <small>zoe@example.ca</small>']],
  ['Students', ['Sam Lee <small>slee4@example.ca, Physics</small>', 'Ada Park <small>ada@example.ca</small>']],
]
const write = async (page: Page, attributes = '', inside = groups) => {
  await open(page, 'examples/app/smallest.html')
  await page.evaluate(
    (html) => {
      document.body.innerHTML = html
    },
    `<main><h1>Group work</h1><form><ubc-pick name="who" layout="list" unit="people" ${attributes}><fieldset><legend>People in this group</legend>${inside
      .map(
        ([group, people], g) =>
          `<fieldset><legend>${group}</legend>${people.map((each, i) => `<label><input type="checkbox" name="who" value="${g}-${i}"> ${each}</label>`).join('')}</fieldset>`,
      )
      .join('')}</fieldset></ubc-pick><button>Save</button></form></main>`,
  )
  await extrasReady(page)
  await settle(page)
}
const search = (page: Page) => page.getByRole('searchbox')
const boxes = (page: Page) => page.locator('ubc-pick').getByRole('checkbox')
const status = (page: Page) => page.getByRole('status')

test('a person types, sees only what is found, and what is chosen stays and posts', async ({ page }) => {
  const said = listen(page)
  await write(page)
  await expect(search(page)).toHaveAccessibleName('Search 4 people')
  await boxes(page).nth(3).check()
  await page.evaluate(() => {
    for (const name of ['input', 'change']) document.addEventListener(name, () => console.log(`the app hears ${name}`))
  })
  await search(page).pressSequentially('nunez')
  await expect(boxes(page)).toHaveCount(1)
  await expect(page.getByRole('group', { name: 'Students' })).toHaveCount(0)
  await expect(status(page)).toHaveText('1 found')
  await expect(page.getByRole('button', { name: 'Remove Ada Park' })).toBeVisible()
  expect(await page.evaluate(() => new FormData(document.querySelector('form')!).getAll('who'))).toEqual(['1-1'])
  expect(said, 'a search is no answer').toEqual([])
  // Enter must not send the form.
  await page.keyboard.press('Enter')
  await expect(search(page)).toBeFocused()
  // A box that comes later is found, or not, too.
  await page.evaluate(() => {
    document
      .querySelector('ubc-pick fieldset fieldset')!
      .insertAdjacentHTML(
        'beforeend',
        '<label><input type="checkbox" name="who" value="n"> Ana Nunez</label><label><input type="checkbox" name="who" value="t"> Tom</label>',
      )
  })
  await expect(boxes(page)).toHaveCount(2)
  await search(page).fill('')
  await expect(boxes(page)).toHaveCount(6)
})

test('nothing found: words say so, and a button clears the search', async ({ page }) => {
  await write(page)
  const bad = '<img src=x onerror=alert(1)>'
  await search(page).fill(bad)
  await expect(page.locator('ubc-pick')).toContainText(`Nothing here has “${bad}”. Try one word.`)
  await expect(status(page)).toHaveText('Nothing found')
  await expect(page.locator('ubc-pick img')).toHaveCount(0)
  expect(await tooSmall(page)).toEqual([])
  expect(await axe(page)).toEqual([])
  await page.getByRole('button', { name: 'Clear the search' }).click()
  await expect(boxes(page)).toHaveCount(4)
  await expect(search(page)).toBeFocused()
  await expect(search(page)).toHaveValue('')
})

test('two people with one name: the note tells them apart, also in what is chosen', async ({ page }) => {
  await write(page)
  await search(page).fill('sam physics')
  await expect(boxes(page)).toHaveCount(1)
  await boxes(page).check()
  await search(page).fill('sam')
  await boxes(page).first().check()
  await expect(page.getByRole('list', { name: 'Chosen' }).getByRole('listitem')).toContainText([
    /Sam Lee.*Physics/,
    /Sam Lee.*Geography/,
  ])
  await page.getByRole('button', { name: 'Remove Sam Lee, sam.lee@example.ca, Geography' }).click()
  await expect(status(page)).toHaveText('Sam Lee, sam.lee@example.ca, Geography, removed. 1 chosen.')
  expect(await page.evaluate(() => new FormData(document.querySelector('form')!).getAll('who'))).toEqual(['1-0'])
  // With no note, the group does it.
  await write(page, '', [
    ['Week 1', ['Introduction']],
    ['Week 2', ['Introduction']],
  ])
  await boxes(page).last().check()
  await expect(page.getByRole('button', { name: 'Remove Introduction, Week 2' })).toBeVisible()
  // With the same note too, both do it.
  await write(page, '', [
    ['Week 1', ['Introduction <small>Reading</small>']],
    ['Week 2', ['Introduction <small>Reading</small>']],
  ])
  for (const each of await boxes(page).all()) await each.check()
  await expect(page.getByRole('list', { name: 'Chosen' }).getByRole('listitem')).toContainText([
    /Reading, Week 1/,
    /Reading, Week 2/,
  ])
  await expect(page.getByRole('button', { name: 'Remove Introduction, Reading, Week 2' })).toBeVisible()
})

test('an error on a box that a search hides shows, and the focus goes to the search', async ({ page }) => {
  await write(page, 'required')
  await search(page).fill('volcano')
  // A script that only looks at the form does not move a person.
  await page.getByRole('button', { name: 'Clear the search' }).focus()
  await page.evaluate(() => document.querySelector('form')!.checkValidity())
  await settle(page)
  await expect(page.getByRole('button', { name: 'Clear the search' })).toBeFocused()
  await page.getByRole('button', { name: 'Save' }).click()
  await expect(page.locator('.ubc-error')).toHaveText('Choose at least one.')
  await expect(search(page)).toBeFocused()
  await expect(search(page)).toHaveAccessibleDescription('Choose at least one.')
  await search(page).fill('')
  await boxes(page).first().check()
  await expect(search(page)).toHaveAccessibleDescription('')
})

test('what is found is marked, and the labels of the app stay as they were', async ({ page }) => {
  await write(page)
  const html = () => page.locator('ubc-pick fieldset fieldset').first().innerHTML()
  const before = await html()
  const marked = () =>
    page.evaluate(() =>
      [...(CSS.highlights.get('ubc-pick') ?? [])].map(({ startContainer, startOffset, endOffset }) =>
        startContainer.textContent!.slice(startOffset, endOffset),
      ),
    )
  await search(page).fill('zoe')
  expect(await marked()).toEqual(['Zoë', 'zoe'])
  await search(page).fill('teachers')
  expect(await marked(), 'the group says why these are found').toEqual(['Teachers'])
  await search(page).fill('')
  expect(await marked()).toEqual([])
  expect((await html()).replaceAll(' class=""', '')).toBe(before)
})

test('300 choices: a person who types waits for nothing', async ({ page }) => {
  await write(
    page,
    'max="200"',
    Array.from({ length: 10 }, (_, g) => [
      `Group ${g}`,
      Array.from({ length: 30 }, (_, i) => `Person Élise ${g * 30 + i} <small>p${i}@example.ca</small>`),
    ]),
  )
  await page.evaluate(() => {
    for (const each of [...document.querySelectorAll('input')].slice(0, 100)) each.checked = true
  })
  await settle(page)
  const slowest = await search(page).evaluate(async (input: HTMLInputElement) => {
    let slowest = 0
    for (const typed of ['e', 'el', 'eli', 'elis', 'elise', 'elise 2', 'elise 29', 'elise 299', '']) {
      const start = performance.now()
      input.value = typed
      input.dispatchEvent(new InputEvent('input', { bubbles: true, composed: true }))
      input.getBoundingClientRect() // the layout too
      slowest = Math.max(slowest, performance.now() - start)
      await new Promise(requestAnimationFrame)
    }
    return slowest
  })
  // A person notices a wait from 100 ms on. In Firefox it takes 66 to 69 ms on a laptop, and 150 ms on a machine of GitHub.
  expect(slowest).toBeLessThan(process.env.CI ? 250 : 100)
})

test('300 choices: after a search, the rest of the page is as quick as before it', async ({ page }) => {
  await write(
    page,
    'max="200"',
    Array.from({ length: 10 }, (_, g) => [
      `Group ${g}`,
      Array.from({ length: 30 }, (_, i) => `Person Élise ${g * 30 + i} <small>p${i}@example.ca</small>`),
    ]),
  )
  await page.evaluate(() => {
    document.querySelector('form')!.insertAdjacentHTML('beforeend', '<input id="other" aria-label="Other">')
  })
  /** The quickest of some tries, in ms, because the computer can be busy: a key in another field, and a tick. */
  const measure = () =>
    page.evaluate(async () => {
      const best = [Infinity, Infinity]
      const other = document.querySelector('#other')!,
        box = document.querySelector<HTMLInputElement>('ubc-pick input')!
      for (let i = 0; i < 8; i++)
        for (const [at, act] of [
          () => other.dispatchEvent(new KeyboardEvent('keyup', { bubbles: true, key: 'a' })),
          () => box.click(),
        ].entries()) {
          const start = performance.now()
          act()
          best[at] = Math.min(best[at]!, performance.now() - start)
          await new Promise(requestAnimationFrame)
        }
      return best as [number, number]
    })
  const before = await measure()
  await search(page).fill('e')
  await settle(page)
  const after = await measure()
  for (const [i, what] of ['a key', 'a tick'].entries()) expect(after[i], what).toBeLessThan(before[i]! * 4 + 5)
})
