import type { Server as Http } from 'node:http'
import type { AddressInfo } from 'node:net'
import { expect, test, type Page } from '@playwright/test'
// @ts-ignore: the example is JavaScript with no types, as an app copies it.
import * as example from '../examples/pick/server.js'
// @ts-ignore: as above.
import { people as directory } from '../examples/pick/people.js'
import { startClass } from './class-server.ts'
import { extrasReady } from './open.ts'
import { axe, checkExamples, listen, settle, tooSmall, visit } from './pages.ts'

// The search of ubc-pick on the app's server, with any layout. `list` always shows the real boxes, so a test can see them.

checkExamples(['examples/pick/people.html'])

const search = (page: Page) => page.getByRole('searchbox')
const boxes = (page: Page) => page.locator('ubc-pick').getByRole('checkbox')
const box = (page: Page, name: string | RegExp) => page.locator('ubc-pick').getByRole('checkbox', { name })
const status = (page: Page) => page.locator('ubc-pick').getByRole('status')
const chosen = (page: Page) => page.getByRole('list', { name: 'Chosen' }).getByRole('listitem')
const posts = (page: Page, name = 'who') =>
  page.evaluate((name) => new FormData(document.querySelector('form')!).getAll(name), name)

type Choice = {
  value: string
  label: string
  group?: string
  note?: string
  lang?: string
}
type Asked = {
  words: string
  signal: AbortSignal
  give: (choices: Choice[]) => void
  fail: () => void
}
const people =
  '<fieldset><legend>People in this group</legend><label><input type="checkbox" name="who" value="ada" checked> Ada Park</label><label><input type="checkbox" name="who" value="sam"> Sam Lee <small>Physics</small></label></fieldset>'
const noScript =
  '<div slot="find"><label for="words">Search people</label> <input id="words" type="search" name="words" value="old word"> <button name="action" value="find">Search</button></div>'

/** A page whose app keeps each question in `window.asked`, and the test gives the answer. */
async function start(page: Page, attributes = '', inside = people) {
  const server = await startClass({
    routes: {
      'GET /group': ({ send }) =>
        send(
          200,
          `<!doctype html><html lang="en"><title>Group</title><link rel="stylesheet" href="/ui/theme.css"><script type="module" src="/ui/ubc.js"></script><main><h1>Group</h1>
      <form method="post" action="/group"><ubc-pick name="who" layout="list" unit="people" ${attributes}>${inside}</ubc-pick><button>Save</button></form></main>`,
        ),
    },
  })
  await page.goto(`${server.url}/group`)
  await extrasReady(page)
  await page.evaluate(() => {
    const asked: Asked[] = []
    Object.assign(window, { asked })
    document.addEventListener('ubc-pick-find', ({ detail: { words, signal, answer } }: CustomEventInit) => {
      answer(
        new Promise<Choice[]>((give, fail) => {
          asked.push({
            words,
            signal,
            give,
            fail: () => fail(new Error('The network is away')),
          })
        }),
      )
    })
  })
  await settle(page)
  return server
}
const asked = (page: Page) =>
  page.evaluate(() =>
    (window as unknown as { asked: Asked[] }).asked.map(({ words, signal }) => [words, signal.aborted]),
  )
const waitFor = (page: Page, count: number) => expect.poll(async () => (await asked(page)).length).toBe(count)
/** Answers the question at this place: with choices, or with a failure. */
const give = (page: Page, at: number, choices?: Choice[]) =>
  page.evaluate(
    ([at, choices]) => {
      const one = (window as unknown as { asked: Asked[] }).asked[at]!
      if (choices) one.give(choices)
      else one.fail()
    },
    [at, choices] as const,
  )

test('a person types, and the answer of the app becomes real boxes of the form, with no request of the element', async ({
  page,
}) => {
  const server = await start(page)
  const requests: string[] = []
  page.on('request', (request) => requests.push(request.url()))
  await search(page).pressSequentially('lee', { delay: 40 })
  await waitFor(page, 1)
  expect(await asked(page), 'one question, after the last key').toEqual([['lee', false]])
  await give(page, 0, [
    { value: 'sam', label: 'Sam Lee', note: 'Physics' }, // it is in the page already
    { value: 'ana', label: 'Ana Lee', group: 'Teachers', note: 'Geography' },
    { value: 'li', label: '李雷', group: 'Teachers', lang: 'zh' },
    {
      value: 'bad',
      label: '<img src=x onerror=alert(1)>',
      note: '<b>note</b>',
      group: '<i>group</i>',
    },
  ])
  await expect(boxes(page)).toHaveCount(4)
  await expect(status(page)).toHaveText('4 found')
  await expect(page.locator('ubc-pick').locator('img, b, i')).toHaveCount(0)
  await expect(page.locator('ubc-pick label[lang="zh"]')).toHaveText(/李雷/)
  await expect(page.getByRole('group', { name: 'Teachers' }).getByRole('checkbox')).toHaveCount(2)
  await box(page, 'Ana Lee Geography').check()
  await box(page, /img/).check()
  expect(await posts(page)).toEqual(['ada', 'ana', 'bad'])
  await expect(page.getByRole('button', { name: 'Remove Ana Lee, Geography' })).toBeVisible()

  // A newer answer: what is chosen stays, and is there once.
  await search(page).fill('ana')
  await waitFor(page, 2)
  await give(page, 1, [
    { value: 'ana', label: 'Ana Lee', note: 'Geography' },
    { value: 'ana2', label: 'Ana Ito' },
  ])
  await expect(boxes(page)).toHaveCount(2)
  await expect(box(page, 'Ana Lee')).toBeChecked()
  expect(await posts(page)).toEqual(['ada', 'ana', 'bad'])

  // With nothing typed: what is chosen, and the boxes that the app wrote.
  await search(page).fill('')
  await expect(boxes(page)).toHaveCount(4)
  await expect(box(page, 'Ana Ito')).toHaveCount(0)
  expect(await posts(page)).toEqual(['ada', 'ana', 'bad'])
  await page.waitForTimeout(400)
  expect(await asked(page), 'no question about nothing').toHaveLength(2)
  expect(requests).toEqual([])
  await server.close()
})

test('an answer to an old search is dropped, and its signal stops it', async ({ page }) => {
  const server = await start(page)
  await search(page).fill('a')
  await waitFor(page, 1)
  await search(page).fill('an')
  await waitFor(page, 2)
  expect(await asked(page)).toEqual([
    ['a', true],
    ['an', false],
  ])
  await give(page, 1, [{ value: 'new', label: 'Ana New' }])
  await expect(box(page, 'Ana New')).toBeVisible()
  await give(page, 0, [{ value: 'old', label: 'Ana Old' }])
  await settle(page)
  await expect(boxes(page)).toHaveCount(1)
  // An empty field ends a search too.
  await search(page).fill('ito')
  await waitFor(page, 3)
  await search(page).fill('')
  await give(page, 2, [{ value: 'late', label: 'Late Ito' }])
  await settle(page)
  expect((await asked(page))[2]).toEqual(['ito', true])
  await expect(boxes(page)).toHaveCount(2)
  await expect(box(page, 'Late Ito')).toHaveCount(0)
  await server.close()
})

test('a slow search, a search that fails, and a search that finds nothing say so, and a person tries again', async ({
  page,
}) => {
  const server = await start(page)
  const element = page.locator('ubc-pick')
  await search(page).fill('lee')
  await waitFor(page, 1)
  await expect(status(page)).toHaveText('Searching…')
  await expect(element.getByText('Searching…')).toHaveCount(2) // in the page, and spoken
  await expect(boxes(page)).toHaveCount(0)
  await give(page, 0)
  await expect(status(page)).toHaveText('The search did not work.')
  await expect(element).toContainText('What you chose is still here.')
  await expect(chosen(page)).toHaveText(/Ada Park/)
  expect(await posts(page)).toEqual(['ada'])
  expect(await tooSmall(page)).toEqual([])
  expect(await axe(page)).toEqual([])
  await page.getByRole('button', { name: 'Try again' }).click()
  await expect(search(page)).toBeFocused()
  await waitFor(page, 2)
  expect((await asked(page))[1]).toEqual(['lee', false])
  await give(page, 1, [])
  await expect(status(page)).toHaveText('Nothing found')
  await expect(element).toContainText('Nothing here has “lee”. Try another word.')
  await expect(page.getByRole('button', { name: 'Try again' })).toHaveCount(0)
  await page.getByRole('button', { name: 'Clear the search' }).click()
  await expect(boxes(page)).toHaveCount(2)
  await server.close()
})

test('an element with no boxes yet: `name` and checkboxes, `required` stops the form, and `max` closes what comes', async ({
  page,
}) => {
  const server = await start(page, 'required max="1"', '<fieldset><legend>People in this group</legend></fieldset>')
  await expect(search(page)).toHaveAccessibleName('Search people')
  await page.getByRole('button', { name: 'Save' }).click()
  await expect(page.locator('.ubc-error')).toHaveText('Choose at least one.')
  await expect(search(page)).toBeFocused()
  expect(await posts(page)).toEqual([])
  await search(page).fill('ana')
  await waitFor(page, 1)
  await give(page, 0, [
    { value: 'a', label: 'Ana Lee' },
    { value: 'b', label: 'Ana Ito' },
  ])
  await box(page, 'Ana Ito').check()
  await expect(box(page, 'Ana Lee')).toHaveAttribute('aria-disabled', 'true')
  await expect(page.locator('.ubc-error')).toHaveCount(0)
  expect(await posts(page)).toEqual(['b'])
  expect(await page.evaluate(() => document.querySelector('form')!.checkValidity())).toBe(true)
  await server.close()
})

test('the search of a page with no script does not show, posts nothing, and Enter in another field still saves', async ({
  page,
}) => {
  const server = await start(page, '', noScript + people)
  await expect(page.getByRole('searchbox')).toHaveCount(1)
  await expect(search(page)).toHaveValue('')
  await expect(search(page), 'the page does not know how many there are').toHaveAccessibleName('Search people')
  await expect(page.getByRole('button', { name: 'Search' })).toHaveCount(0)
  expect(await page.evaluate(() => [...new FormData(document.querySelector('form')!).keys()])).toEqual(['who'])
  await page.evaluate(() => {
    const form = document.querySelector('form')!
    form.insertAdjacentHTML('beforeend', '<label>Name of the group <input id="other"></label>')
    form.addEventListener('submit', (event) => {
      event.preventDefault()
      form.dataset.sent = event.submitter!.textContent
    })
  })
  await page.getByLabel('Name of the group').press('Enter')
  await expect(page.locator('form')).toHaveAttribute('data-sent', 'Save')
  await server.close()
})

test('when no listener answers, the element searches the boxes of the page', async ({ page }) => {
  const server = await start(page)
  await page.evaluate(() =>
    document.addEventListener('ubc-pick-find', (event) => event.stopImmediatePropagation(), true),
  )
  await expect(search(page)).toHaveAccessibleName('Search 2 people')
  await search(page).fill('physics')
  await expect(boxes(page)).toHaveCount(1)
  await page.waitForTimeout(600)
  await expect(boxes(page)).toHaveCount(1)
  await expect(status(page)).toHaveText('1 found')
  await expect(search(page)).toHaveAccessibleName('Search 2 people')
  await server.close()
})

for (const inside of ['', noScript])
  test(`after Back, only what the person chose is ticked, from a server too, and it posts once${inside && ', with a search for no script'}`, async ({
    page,
  }) => {
    const sent: string[] = []
    let late = 0
    const html = `<!doctype html><html lang="en"><title>Group</title><link rel="stylesheet" href="/ui/theme.css"><script type="module" src="/late.js"></script><script type="module" src="/app.js"></script><main><h1>Group</h1>
    <form method="post" action="/group"><ubc-pick name="who" layout="list" unit="people" required>${inside}<fieldset><legend>People in this group</legend>
    <fieldset><legend>Students</legend><label><input type="checkbox" name="who" value="ada"> Ada Park</label></fieldset>
    <fieldset><legend>Teachers</legend><label><input type="checkbox" name="who" value="tom"> Tom Ito</label></fieldset></fieldset></ubc-pick><button>Save</button></form></main>`
    const found = [
      {
        value: 'bea',
        label: 'Bea <img src=x onerror=alert(1)>',
        group: 'Students',
        note: 'Physics',
        lang: 'fr',
      },
    ]
    const server = await startClass({
      routes: {
        'GET /group': ({ send }) => send(200, html),
        'POST /group': async ({ form, send }) => {
          sent.push(String(await form()))
          send(200, '<!doctype html><html lang="en"><title>Sent</title><h1>Sent</h1>')
        },
        'GET /late.js': async ({ response }) => {
          await new Promise((done) => setTimeout(done, late))
          response
            .writeHead(200, {
              'content-type': 'text/javascript',
              'cache-control': 'no-store',
            })
            .end("import '/ui/ubc.js'")
        },
        'GET /app.js': ({ response }) => {
          response
            .writeHead(200, { 'content-type': 'text/javascript' })
            .end(`document.addEventListener('ubc-pick-find', ({ detail }) => detail.answer(${JSON.stringify(found)}))`)
        },
      },
    })
    /** The page is a new one, and not one that the browser kept whole. */
    const isNew = async () => {
      await extrasReady(page)
      expect(await page.evaluate(() => 'old' in window)).toBe(false)
      await page.evaluate(() => {
        Object.assign(window, { old: true })
      })
    }
    await page.goto(`${server.url}/group`)
    await isNew()
    await search(page).fill('bea')
    await box(page, /^Bea/).check()
    await search(page).fill('')
    for (const wait of [0, 500]) {
      // the second time, the script comes late
      late = wait
      await page.getByRole('button', { name: 'Save' }).click()
      await expect(page.getByRole('heading', { name: 'Sent' })).toBeVisible()
      await page.goBack()
      await isNew()
      await expect(chosen(page)).toHaveText([/^Bea <img src=x onerror=alert\(1\)>Physics/])
      await expect(box(page, 'Tom Ito')).not.toBeChecked()
      await expect(page.getByRole('group', { name: 'Students' }).getByRole('checkbox')).toHaveCount(2)
      await expect(page.locator('ubc-pick label[lang="fr"]')).toHaveCount(1)
      await expect(page.locator('ubc-pick img')).toHaveCount(0)
      expect(await posts(page)).toEqual(['bea'])
      expect(await page.evaluate(() => document.querySelector('form')!.checkValidity())).toBe(true)
    }
    // A reload treats our boxes as the browser treats the boxes of the app. Firefox keeps them, and the others do not.
    await box(page, 'Ada Park').check()
    await page.reload()
    await isNew()
    await settle(page)
    const isKept = await box(page, 'Ada Park').isChecked()
    expect((await posts(page)).sort()).toEqual(isKept ? ['ada', 'bea'] : [])
    if (!isKept) {
      await search(page).fill('bea')
      await box(page, /^Bea/).check()
      await search(page).fill('')
    }
    // What is taken away stays away.
    await page.getByRole('button', { name: /^Remove Bea/ }).click()
    await box(page, 'Ada Park').check()
    await page.getByRole('button', { name: 'Save' }).click()
    await expect(page.getByRole('heading', { name: 'Sent' })).toBeVisible()
    await page.goBack()
    await isNew()
    await expect(chosen(page)).toHaveText([/^Ada Park/])
    expect(sent).toEqual(['who=bea', 'who=bea', 'who=ada'])
    await server.close()
  })

test('after Back, a list that was empty has its choice again, and the other fields of the form keep their words', async ({
  page,
}) => {
  const server = await startClass({
    routes: {
      'GET /group': ({ send }) =>
        send(
          200,
          `<!doctype html><html lang="en"><title>Group</title><link rel="stylesheet" href="/ui/theme.css"><script type="module" src="/ui/ubc.js"></script><script type="module" src="/app.js"></script><main><h1>Group</h1>
      <form method="post" action="/group"><ubc-pick name="who" layout="list" unit="people">${noScript}<fieldset><legend>People in this group</legend></fieldset></ubc-pick><label>Notes <textarea name="notes"></textarea></label><button>Save</button></form><a href="/away">Away</a></main>`,
        ),
      'GET /away': ({ send }) => send(200, '<!doctype html><html lang="en"><title>Away</title><h1>Away</h1>'),
      'GET /app.js': ({ response }) => {
        response
          .writeHead(200, { 'content-type': 'text/javascript' })
          .end(
            "document.addEventListener('ubc-pick-find', ({ detail }) => detail.answer([{ value: 'bea', label: 'Bea' }]))",
          )
      },
    },
  })
  await page.goto(`${server.url}/group`)
  await extrasReady(page)
  await search(page).fill('bea')
  await box(page, 'Bea').check()
  await page.getByLabel('Notes').fill('We meet on Monday')
  // The app gives the form another id. The box still belongs to it.
  await page.evaluate(() => {
    document.querySelector('form')!.id = 'mine'
  })
  await page.getByLabel('Notes').click()
  expect(await posts(page)).toEqual(['bea'])
  await page.getByRole('link', { name: 'Away' }).click()
  await expect(page.getByRole('heading', { name: 'Away' })).toBeVisible()
  await page.goBack()
  await extrasReady(page)
  await expect(page.getByLabel('Notes')).toHaveValue('We meet on Monday')
  await expect(chosen(page)).toHaveText([/^Bea/])
  expect(await posts(page)).toEqual(['bea'])
  await server.close()
})

/** The script of the element comes this much later. A route also turns the cache of the browser off, so Back asks the server for the page. */
const delayScript = (page: Page, ms: number) =>
  page.route('**/ui/pick.js', async (route) => {
    await new Promise((done) => setTimeout(done, ms))
    await route.continue()
  })

for (const isLate of [false, true])
  test(`Back after a save shows who is in the group, and the next save drops nobody${isLate ? ', with a late script' : ''}`, async ({
    page,
  }) => {
    const server = await startExample()
    await delayScript(page, isLate ? 500 : 0)
    await page.goto(`${server.url}/group`)
    await page.getByRole('button', { name: 'Sign in' }).click()
    const add = async (words: string, name: RegExp) => {
      await search(page).fill(words)
      await box(page, name).first().check()
    }
    const save = async (count: number) => {
      await page.getByRole('button', { name: 'Save the group' }).click()
      await expect(page.getByText('The group is saved.')).toBeVisible()
      await extrasReady(page)
      await expect(chosen(page)).toHaveCount(count)
    }
    await extrasReady(page)
    await add('sam lee', /^Sam Lee/)
    await add('sam kim', /^Sam Kim/)
    await add('sam ito', /^Sam Ito/)
    await save(4) // with the teaching assistant, who is in each group
    await page.getByRole('button', { name: /^Remove Sam Lee/ }).click()
    await add('sam cohen', /^Sam Cohen/)
    await page.getByRole('button', { name: 'Save the group' }).click()
    await expect(chosen(page).filter({ hasText: 'Sam Lee' })).toHaveCount(0)
    await page.waitForLoadState()
    await page.goBack()
    await extrasReady(page)
    await expect(chosen(page)).toHaveCount(4)
    const names = async () => (await chosen(page).locator('.name').allTextContents()).sort()
    expect(await names()).toEqual(['Priya Ahmed', 'Sam Cohen', 'Sam Ito', 'Sam Kim'])
    await save(4) // with the teaching assistant, who is in each group
    expect(await names()).toEqual(['Priya Ahmed', 'Sam Cohen', 'Sam Ito', 'Sam Kim'])
    await server.close()
  })

for (const isLate of [false, true])
  test(`Back in a plain list: each tick goes to its own box, also when the app changed the list${isLate ? ', with a late script' : ''}`, async ({
    page,
  }) => {
    const line = (value: string, more = '') =>
      `<label><input type="checkbox" name="who" value="${value}" ${more}> ${value}</label>`
    let lines = [line('ada', 'checked'), line('bo'), line('cy'), line('di'), line('ed', 'checked disabled')]
    const server = await startClass({
      routes: {
        'GET /group': ({ send }) =>
          send(
            200,
            `<!doctype html><html lang="en"><title>Group</title><link rel="stylesheet" href="/ui/theme.css"><script type="module" src="/ui/ubc.js"></script><main><h1>Group</h1>
      <form><ubc-pick name="who" layout="list" unit="people"><fieldset><legend>People</legend>${lines.join('')}</fieldset></ubc-pick><button type="reset">Start again</button></form><a href="/away">Away</a></main>`,
          ),
        'GET /away': ({ send }) => send(200, '<!doctype html><html lang="en"><title>Away</title><h1>Away</h1>'),
      },
    })
    await delayScript(page, isLate ? 500 : 0)
    await page.goto(`${server.url}/group`)
    await extrasReady(page)
    await box(page, 'ada').uncheck()
    await box(page, 'bo').check()
    await box(page, 'di').check()
    const awayAndBack = async () => {
      await page.getByRole('link', { name: 'Away' }).click()
      await expect(page.getByRole('heading', { name: 'Away' })).toBeVisible()
      await page.goBack()
      await extrasReady(page)
      await settle(page)
    }
    await awayAndBack()
    expect(await posts(page)).toEqual(['bo', 'di'])
    // Another order, "bo" is gone, "flo" is new, and "di" is closed now.
    lines = [line('flo'), line('ed', 'checked disabled'), line('di', 'disabled'), line('cy'), line('ada', 'checked')]
    await awayAndBack()
    expect(
      await page
        .locator('ubc-pick input:checked')
        .evaluateAll((all) => all.map((each) => (each as HTMLInputElement).value)),
    ).toEqual(['ed'])
    await expect(boxes(page)).toHaveCount(5)
    await page.getByRole('button', { name: 'Start again' }).click()
    await expect(box(page, 'ada')).toBeChecked()
    expect(await posts(page)).toEqual(['ada'])
    await server.close()
  })

test('the app writes its boxes again during a search: the element searches again, one time', async ({ page }) => {
  const server = await start(page)
  await search(page).fill('lee')
  await waitFor(page, 1)
  await give(page, 0, [{ value: 'ana', label: 'Ana Lee' }])
  await expect(boxes(page)).toHaveCount(1)
  const write = () =>
    page.evaluate(
      (html) => {
        document.querySelector('ubc-pick > fieldset')!.outerHTML = html
      },
      people.replace('</fieldset>', '<label><input type="checkbox" name="who" value="kim"> Kim Lee</label></fieldset>'),
    )
  await write()
  await waitFor(page, 2)
  await give(page, 1, [
    { value: 'kim', label: 'Kim Lee' },
    { value: 'ana', label: 'Ana Lee' },
  ])
  await expect(boxes(page)).toHaveCount(2)
  await expect(box(page, 'Kim Lee')).toBeVisible()
  // An app that does this after each answer must not make it ask for ever. Then its boxes show.
  await write()
  await expect(boxes(page)).toHaveCount(3)
  await page.waitForTimeout(400)
  expect(await asked(page)).toHaveLength(2)
  await server.close()
})

test('the script of the example answers only for its own list', async ({ page }) => {
  const server = await startClass({
    routes: {
      'GET /two': ({ send }) =>
        send(
          200,
          `<!doctype html><html lang="en"><title>Two</title><link rel="stylesheet" href="/ui/theme.css"><script type="module" src="/ui/ubc.js"></script><script type="module" src="/examples/pick/find.js"></script><main><h1>Two</h1>
      <form>${people.replaceAll('"who"', '"topic"').replace(/^/, '<ubc-pick name="topic" layout="list">')}</ubc-pick></form></main>`,
        ),
      'GET /people/find': ({ response }) => {
        response.writeHead(200, { 'content-type': 'application/json' }).end('[{"value":"p1","label":"Priya Lee"}]')
      },
    },
  })
  await page.goto(`${server.url}/two`)
  await extrasReady(page)
  await search(page).fill('lee')
  await expect(status(page)).toHaveText('1 found')
  await expect(box(page, 'Sam Lee')).toBeVisible()
  await expect(box(page, 'Priya Lee')).toHaveCount(0)
  await server.close()
})

test('a new answer takes the box with the focus away: the focus goes to the search', async ({ page }) => {
  const server = await start(page)
  await search(page).fill('sam')
  await waitFor(page, 1)
  await give(page, 0, [
    { value: 'one', label: 'Sam Ito' },
    { value: 'two', label: 'Sam Lee' },
  ])
  await expect(boxes(page)).toHaveCount(2)
  await search(page).press('End')
  await page.keyboard.type(' lee')
  await box(page, 'Sam Ito').focus()
  await waitFor(page, 2)
  await give(page, 1, [{ value: 'two', label: 'Sam Lee' }])
  await expect(boxes(page)).toHaveCount(1)
  await expect(search(page)).toBeFocused()
  // A box that the next answer has too keeps the focus.
  await page.keyboard.type(' ')
  await search(page).fill('lee')
  await box(page, 'Sam Lee').focus()
  await waitFor(page, 3)
  await give(page, 2, [
    { value: 'two', label: 'Sam Lee' },
    { value: 'three', label: 'Ana Lee' },
  ])
  await expect(boxes(page)).toHaveCount(2)
  await expect(box(page, 'Sam Lee')).toBeFocused()
  await server.close()
})

test('before the first answer, the page does not say that there is nothing', async ({ page }) => {
  const server = await start(page)
  await page.evaluate(() => {
    const words = document.querySelector('ubc-pick')!.shadowRoot
    const seen = Object.assign(window, { seen: '' })
    new MutationObserver(() => {
      for (const part of words.querySelectorAll<HTMLElement>('.nothing:not([hidden])')) seen.seen += part.textContent
    }).observe(words, { subtree: true, childList: true, attributes: true })
  })
  await search(page).fill('zoe')
  await waitFor(page, 1)
  await give(page, 0, [{ value: 'zoe', label: 'Zoë Lee' }])
  await expect(box(page, 'Zoë Lee')).toBeVisible()
  expect(await page.evaluate(() => (window as unknown as { seen: string }).seen)).not.toContain('Nothing here')
  await server.close()
})

/** Keeps each sentence that a screen reader gets from an element, in order. */
const hear = async (page: Page) => {
  await page.evaluate(() => {
    const heard: string[] = []
    Object.assign(window, { heard })
    for (const pick of document.querySelectorAll('ubc-pick'))
      new MutationObserver(() => {
        const words = pick.shadowRoot!.querySelector('[role="status"]')!.textContent!
        if (words) heard.push(words)
      }).observe(pick.shadowRoot!.querySelector('[role="status"]')!, {
        childList: true,
      })
  })
  return () => page.evaluate(() => (window as unknown as { heard: string[] }).heard)
}

test('an old search that fails late says nothing, and the newer answer stays', async ({ page }) => {
  const said = listen(page)
  const server = await start(page)
  await search(page).fill('a')
  await waitFor(page, 1)
  await search(page).fill('an')
  await waitFor(page, 2)
  await give(page, 1, [{ value: 'new', label: 'Ana New' }])
  await expect(status(page)).toHaveText('1 found')
  await give(page, 0)
  await page.waitForTimeout(300)
  await expect(status(page)).toHaveText('1 found')
  await expect(box(page, 'Ana New')).toBeVisible()
  await expect(page.getByRole('button', { name: 'Try again' })).toHaveCount(0)
  expect(said).toEqual([])
  await server.close()
})

test('no answer for 15 seconds is a failed search. Its late answer changes nothing, and the next one counts', async ({
  page,
}) => {
  await page.clock.install()
  const server = await start(page)
  await search(page).fill('lee')
  await waitFor(page, 1)
  await expect(status(page)).toHaveText('Searching…')
  await page.clock.runFor(15_200)
  await expect(status(page)).toHaveText('The search did not work.')
  expect(await asked(page)).toEqual([['lee', true]])
  await give(page, 0, [{ value: 'late', label: 'Late Lee' }])
  await settle(page)
  await expect(page.getByRole('button', { name: 'Try again' })).toBeVisible()
  await expect(page.locator('input[value="late"]')).toHaveCount(0)
  expect(await posts(page)).toEqual(['ada'])
  await page.getByRole('button', { name: 'Try again' }).click()
  await waitFor(page, 2)
  await give(page, 1, [{ value: 'sam', label: 'Sam Lee' }])
  await expect(status(page)).toHaveText('1 found')
  await page.clock.runFor(20_000) // the timers of an answered search are gone
  await settle(page)
  await expect(box(page, 'Sam Lee')).toBeVisible()
  await expect(page.getByRole('button', { name: 'Try again' })).toHaveCount(0)
  await server.close()
})

test('a fast answer is said once, and nobody hears "Searching…" after it', async ({ page }) => {
  const server = await start(page)
  await page.evaluate(() =>
    document.addEventListener(
      'ubc-pick-find',
      (event) => {
        event.stopImmediatePropagation()
        ;(event as CustomEvent).detail.answer([{ value: 'ana', label: 'Ana Lee' }])
      },
      true,
    ),
  )
  const heard = await hear(page)
  await search(page).fill('lee')
  await expect(status(page)).toHaveText('1 found')
  await page.waitForTimeout(700)
  expect(await heard()).toEqual(['1 found'])
  await server.close()
})

test('the element leaves the page during a search: the late answer adds nothing, and it asks again when it comes back', async ({
  page,
}) => {
  const server = await start(page)
  await search(page).fill('lee')
  await waitFor(page, 1)
  await page.evaluate(() => {
    const pick = document.querySelector('ubc-pick')!
    Object.assign(window, { pick })
    pick.remove()
  })
  expect(await asked(page)).toEqual([['lee', true]])
  await give(page, 0, [{ value: 'late', label: 'Late Lee' }])
  await page.waitForTimeout(400)
  expect(
    await page.evaluate(() => {
      const { pick } = window as unknown as { pick: HTMLElement }
      const values = [...pick.querySelectorAll('input')].map((each) => each.value)
      const words = pick.shadowRoot!.querySelector('[role="status"]')!.textContent
      document.querySelector('form')!.prepend(pick)
      return { values, words }
    }),
  ).toEqual({ values: ['ada', 'sam'], words: '' })
  await waitFor(page, 2)
  await give(page, 1, [{ value: 'ana', label: 'Ana Lee' }])
  await expect(box(page, 'Ana Lee')).toBeVisible()
  await expect(boxes(page)).toHaveCount(1)
  await page.waitForTimeout(400)
  expect(await asked(page)).toEqual([
    ['lee', true],
    ['lee', false],
  ])
  expect(await posts(page)).toEqual(['ada'])
  await server.close()
})

test('two lists on one page: a search, a choice and a limit of one change nothing in the other', async ({ page }) => {
  const other = `<ubc-pick name="other" layout="list" max="1">${people.replaceAll('"who"', '"other"')}</ubc-pick>`
  const server = await start(
    page,
    '',
    `${people}</ubc-pick>${other}<ubc-pick hidden>${people.replaceAll('"who"', '"none"')}`,
  )
  const [first, second] = [page.locator('ubc-pick[name="who"]'), page.locator('ubc-pick[name="other"]')]
  await first.getByRole('searchbox').fill('lee')
  await waitFor(page, 1)
  await second.getByRole('searchbox').fill('kim')
  await waitFor(page, 2)
  expect(await asked(page)).toEqual([
    ['lee', false],
    ['kim', false],
  ])
  await give(page, 1)
  await expect(second.getByRole('button', { name: 'Try again' })).toBeVisible()
  await give(page, 0, [{ value: 'ana', label: 'Ana Lee' }])
  await first.getByRole('checkbox', { name: 'Ana Lee' }).check()
  await expect(first.getByRole('button', { name: 'Try again' })).toHaveCount(0)
  await expect(second.getByRole('button', { name: 'Try again' })).toBeVisible()
  await expect(first.locator('input[aria-disabled]')).toHaveCount(0)
  await expect(second.locator('input[aria-disabled]')).toHaveCount(1)
  expect(await posts(page)).toEqual(['ada', 'ana'])
  expect(await posts(page, 'other')).toEqual(['ada'])
  await server.close()
})

/** The whole server of the example, on a free port. */
async function startExample(saved: Record<string, string[]> = {}) {
  const groups = example.makeGroups(saved)
  const server: Http = example.makeServer(groups)
  await new Promise<void>((done) => server.listen(0, '127.0.0.1', done))
  const url = `http://127.0.0.1:${(server.address() as AddressInfo).port}`
  const post = (
    person: string,
    fields: string,
    headers: Record<string, string> = { 'sec-fetch-site': 'same-origin' },
  ) =>
    fetch(`${url}/group`, {
      method: 'POST',
      redirect: 'manual',
      headers: { ...(person && { cookie: `person=${person}` }), ...headers },
      body: new URLSearchParams(fields),
    })
  return {
    url,
    groups,
    post,
    close: () =>
      new Promise<void>((done) => {
        server.close(() => done())
        server.closeAllConnections()
      }),
  }
}
/** The first names and last names that the example has. */
const aName = /Priya|Ahmed|Sam |Lee|Núñez/

test('the example, in a browser: sign in, find, choose, find again, and save', async ({ page }) => {
  const server = await startExample()
  const said = listen(page)
  await page.goto(`${server.url}/group`)
  await expect(page.locator('body')).not.toContainText(aName)
  await page.getByRole('button', { name: 'Sign in' }).click()
  await extrasReady(page)
  await expect(search(page)).toHaveAccessibleName('Search people')
  await expect(page.getByText('at most 50 people')).toBeVisible()
  await search(page).fill('nunez')
  await expect(boxes(page).first()).toBeVisible()
  await box(page, /^Zoë Núñez/).check()
  await search(page).fill('sam lee')
  await box(page, /^Sam Lee/).check()
  await expect(chosen(page)).toContainText([/Priya Ahmed/, /Zoë Núñez/, /Sam Lee/])
  await page.getByRole('button', { name: 'Save the group' }).click()
  await expect(page.getByText('The group is saved.')).toBeVisible()
  await expect(chosen(page)).toHaveCount(3)
  // More than 50 have an "a", and 50 come.
  await search(page).fill('a')
  await expect(status(page)).toHaveText('50 found')
  expect(
    said.filter((each) => !each.includes('401')),
    'the browser itself names the 401 of the first page',
  ).toEqual([])
  await server.close()
})

test('the example with no script: the server searches, keeps what is chosen, and says that it shows 50', async ({
  browser,
}) => {
  const server = await startExample()
  const context = await browser.newContext({ javaScriptEnabled: false })
  const page = await context.newPage()
  await page.goto(`${server.url}/group`)
  await page.getByRole('button', { name: 'Sign in' }).click()
  await page.getByLabel('Search people').fill('zoe nunez')
  await page.keyboard.press('Enter')
  await box(page, /^Zoë Núñez/).check()
  await page.getByLabel('Search people').fill('a')
  await page.getByRole('button', { name: 'Search' }).click()
  await expect(page.getByText(/Here are 50 of 1,?\d+ people\./)).toBeVisible()
  await expect(boxes(page)).toHaveCount(52)
  await expect(box(page, /^Zoë Núñez/)).toBeChecked()
  await page.getByRole('button', { name: 'Save the group' }).click()
  await expect(page.getByText('The group is saved.')).toBeVisible()
  await expect(boxes(page)).toHaveCount(2)
  await context.close()
  await server.close()
})

test.describe('the server of the example', () => {
  test.skip(({ browserName }) => browserName !== 'chromium', 'it is the same for each browser')

  test("someone who is not signed in gets nobody's name", async () => {
    const server = await startExample()
    const answers = [
      await fetch(`${server.url}/people/find?words=sam`),
      await fetch(`${server.url}/group`),
      await server.post('', 'words=sam&action=find'),
      await server.post('', 'person=p1037'),
    ]
    for (const answer of answers) {
      expect(answer.status).toBe(401)
      expect(await answer.text()).not.toMatch(aName)
    }
    // The same question of someone who is signed in has names, so the test above proves something.
    const real = await fetch(`${server.url}/people/find?words=sam+lee`, {
      headers: { cookie: 'person=ada' },
    })
    expect(await real.json()).toEqual([{ value: 'p1941', label: 'Sam Lee', note: 'Chemistry, year 1' }])
    expect(real.headers.get('cache-control')).toBe('no-store')
    await server.close()
  })

  test('it checks what the form posts, and refuses a post from another site', async () => {
    const server = await startExample()
    const seven = Array.from({ length: 7 }, (_, i) => `person=p${1001 + i}`).join('&')
    for (const [fields, words] of [
      ['', 'Choose at least one.'],
      [seven, 'Choose at most 6. You have 7.'],
      ['person=p1037&person=%3Cimg%3E', 'We do not know one of these people.'],
    ] as const) {
      const answer = await server.post('ada', fields)
      expect(answer.status, fields).toBe(422)
      const html = await answer.text()
      expect(html).toContain(words)
      expect(html).not.toContain('<img')
    }
    expect(
      (
        await server.post('ada', 'person=p1037', {
          'sec-fetch-site': 'cross-site',
        })
      ).status,
    ).toBe(403)
    expect(server.groups.of('ada')).toEqual(['p1037'])
    expect((await server.post('ada', 'person=p1037&person=p1037&person=p1941')).status).toBe(303)
    expect(server.groups.of('ada')).toEqual(['p1037', 'p1941'])
    const html = await (await server.post('ada', 'action=find&words=%22%3E%3Cimg%3E')).text()
    expect(html).not.toContain('<img')
    await server.close()
  })
})

test.describe('the people of the example', () => {
  test.skip(({ browserName }) => browserName !== 'chromium', 'it is the same for each browser')

  test('whom I may not find is not in the search, and a post of their value does not give their name', async () => {
    const server = await startExample({ ada: ['p1941', 'gone', 'p1008'] })
    const { label } = directory.find(({ value }: { value: string }) => value === 'p1008')
    const cookie = { headers: { cookie: 'person=ada' } }
    expect(
      await (await fetch(`${server.url}/people/find?${new URLSearchParams({ words: label })}`, cookie)).text(),
    ).not.toContain('p1008')
    for (const [fields, status] of [
      ['person=p1941&person=p1008', 422],
      ['person=p1008&action=find&words=a', 200],
    ] as const) {
      const answer = await server.post('ada', fields)
      expect(answer.status, fields).toBe(status)
      expect(await answer.text(), fields).not.toMatch(new RegExp(`${label}|p1008`))
    }
    // A saved person who is gone, or who is private now, does not stop the page.
    const saved = await fetch(`${server.url}/group`, cookie)
    expect(saved.status).toBe(200)
    expect(await saved.text()).toMatch(/^(?!.*(p1008|gone)).*Sam Lee/s)
    await server.close()
  })

  test('a locked person shows, does not post, and stays in the group at each save', async ({ page }) => {
    const server = await startExample({ ada: ['p1941'] })
    await page.context().addCookies([{ name: 'person', value: 'ada', url: server.url }])
    await page.goto(`${server.url}/group`)
    await extrasReady(page)
    await expect(chosen(page).filter({ hasText: 'Priya Ahmed' })).toContainText('You cannot change this one.')
    expect(await posts(page, 'person')).toEqual(['p1941'])
    await page.getByRole('button', { name: 'Save the group' }).click()
    await expect(page.getByText('The group is saved.')).toBeVisible()
    expect(server.groups.of('ada')).toEqual(['p1037', 'p1941'])
    await expect(chosen(page).filter({ hasText: 'Priya Ahmed' })).toHaveCount(1)
    await server.close()
  })
})

test('the example in the docs finds people with no server', async ({ page }) => {
  await visit(page, 'docs/examples/pick/people.html')
  await search(page).fill('zoe nunez')
  await expect(box(page, /^Zoë Núñez/)).toBeVisible()
  await expect(chosen(page)).toHaveCount(2)
})
