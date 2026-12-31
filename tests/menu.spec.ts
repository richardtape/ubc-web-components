import { expect, test, type Page } from '@playwright/test'
import { contrast, hideMessage } from './look.ts'
import { listen, settle } from './pages.ts'
import { extrasReady, open } from './open.ts'

// The shared part of ubc-menu, with any layout. The look of each layout has a file of its own.

type Set = {
  about?: string | null
  summary?: string
  attributes?: string
  lines?: string
  fields?: string
  asks?: string
}
const escaped = (words: string) => words.replaceAll('&', '&amp;').replaceAll('"', '&quot;').replaceAll('<', '&lt;')

/** One menu, as the design writes it. */
const menu = (
  id: string,
  {
    about = 'Ice core data',
    summary = '<summary>Actions</summary>',
    attributes = '',
    lines,
    fields = '',
    asks,
  }: Set = {},
) => `
  <form method="post" action="/files/${id}" id="${id}">${fields}
    <ubc-menu ${about === null ? '' : `about="${escaped(about)}"`} ${attributes}><details>${summary}<ul>${
      lines ??
      `
      <li><a href="/files/${id}/rename">Rename</a></li>
      <li><button name="action" value="copy">Copy the link</button></li>
      <li><button name="action" value="move" disabled>Move to week 4</button> <small>Week 4 is closed.</small></li>
      <li><button name="action" value="delete" data-asks="${escaped(asks ?? `Delete “${about}”?`)}" data-note="21 students have opened it." data-yes="Delete" data-no="Keep it">Delete</button></li>`
    }
    </ul></details></ubc-menu>
  </form>`
const row = (id: string, name: string) => `<tr><th scope="row">${name}</th><td>${menu(id, { about: name })}</td></tr>`
const table = (
  ...names: string[]
) => `<ubc-table filter sortable><table><caption>Files</caption><thead><tr><th scope="col">File</th><th scope="col">Actions</th></tr></thead>
  <tbody>${names.map((name, i) => row(`f${i}`, name)).join('')}</tbody></table></ubc-table>`

/** What the forms of the page sent. The answer is 204, so the page stays. */
let sent: string[]
let said: string[]

const write = async (page: Page, html: string) => {
  await page.evaluate((html) => {
    document.body.innerHTML = `<main><h1 tabindex="-1">Files</h1>${html}<p id="empty">Words</p><p><input id="field" aria-label="A field"> <button id="other">Other</button></p></main>`
    document.querySelector<HTMLElement>('#empty')!.style.marginTop = '400px' // a panel does not cover what is after it
  }, html)
  await settle(page)
}
const start = async (page: Page, html = menu('f2'), script = true) => {
  await open(page, 'examples/app/smallest.html', { script })
  await page.route(/\/files\//, (route) => {
    if (route.request().method() === 'POST')
      sent.push(`${new URL(route.request().url()).pathname} ${route.request().postData()}`)
    return route.request().method() === 'POST'
      ? route.fulfill({ status: 204 })
      : route.fulfill({ contentType: 'text/html', body: '<title>The next page</title>' })
  })
  await write(page, html)
  if (script) await extrasReady(page)
  await settle(page)
}
test.beforeEach(({ page }) => {
  sent = []
  said = listen(page)
})

const button = (page: Page, name = 'Actions for Ice core data') => page.getByRole('button', { name, exact: true })
const line = (page: Page, name: string | RegExp) =>
  page.locator('ubc-menu li').getByRole(name === 'Rename' ? 'link' : 'button', { name })
const keep = (page: Page) => page.getByRole('button', { name: 'Keep it' })
/** The yes of the question, not the line of the list. The list is hidden then. */
const yes = (page: Page) => page.locator('ubc-menu').getByRole('button', { name: 'Delete', exact: true })
const isOpen = (page: Page, name?: string) => expect(button(page, name)).toHaveAttribute('aria-expanded', 'true')
const isClosed = async (page: Page) => {
  await expect(page.locator('ubc-menu > button[aria-expanded="true"]')).toHaveCount(0)
  await expect(page.locator('ubc-menu ul:visible, .ubc-menu-ask:visible')).toHaveCount(0)
}
/** The time in which a press on yes is a slip: 500 ms after the question is painted. */
const read = (page: Page) => page.waitForTimeout(650)
/** Long enough for a post that must not come. */
const quiet = (page: Page) => page.waitForTimeout(150)
const asked = 'action=delete&asked=yes'

test('the button has the word of the summary, and its name has about', async ({ page }) => {
  await start(
    page,
    menu('f2') + menu('f3', { about: 'Lecture 5 slides', summary: '<summary class="mine">Manage</summary>' }),
  )
  await expect(button(page)).toHaveAttribute('aria-expanded', 'false')
  await expect(button(page, 'Manage for Lecture 5 slides')).toHaveClass(/mine/)
  await expect(page.locator('details, summary, [role^="menu"]')).toHaveCount(0)
  await page
    .locator('ubc-menu')
    .first()
    .evaluate((el) => {
      el.setAttribute('about', 'Map')
    })
  await expect(button(page, 'Actions for Map')).toBeVisible()
  expect(said).toEqual([])
})

test('each word can change: summary, aria-label, close, question, note and buttons', async ({ page }) => {
  await start(
    page,
    `<div lang="fr">${menu('f2', {
      about: 'Carottes de glace',
      summary: '<summary aria-label="Gérer Carottes de glace">Gérer</summary>',
      attributes: 'close="Fermer"',
      lines:
        '<li><button name="action" value="delete" data-asks="Supprimer ?" data-note="21 personnes l’ont ouvert." data-yes="Oui, supprimer" data-no="Garder">Supprimer</button></li>',
    })}</div>`,
  )
  await button(page, 'Gérer Carottes de glace').click()
  await expect(page.locator('ubc-menu > button')).toContainText('Gérer')
  await expect(page.locator('.ubc-menu-close')).toHaveText('Fermer')
  await expect(page.locator('.ubc-menu-close span')).toHaveAttribute('lang', 'fr')
  await line(page, 'Supprimer').click()
  const no = page.getByRole('button', { name: 'Garder' })
  await expect(no).toHaveAccessibleDescription('Supprimer ? 21 personnes l’ont ouvert.')
  await expect(page.getByRole('button', { name: 'Oui, supprimer' })).toBeVisible()
  // No word of ours is left: the parts that say English hold only parts that say French.
  expect(
    await page
      .locator('ubc-menu [lang="en"]')
      .evaluateAll((all) =>
        all.flatMap((each) =>
          [...each.childNodes].filter((node) => node.nodeType === 3).map((node) => node.textContent),
        ),
      ),
  ).toEqual([])
  await expect(page.locator('ubc-menu [lang="en"] > :not([lang="fr"])')).toHaveCount(0)
})

test('with no words of the app, the question has its own: the action, and Keep it', async ({ page }) => {
  await start(
    page,
    menu('f2', { lines: '<li><button name="action" value="delete" data-asks>Delete the file</button></li>' }),
  )
  await button(page).click()
  await expect(page.locator('.ubc-menu-close')).toHaveText('Close')
  await line(page, 'Delete the file').click()
  await expect(page.locator('.ubc-menu-ask p').first()).toHaveText('Delete the file?')
  await expect(page.locator('.ubc-menu-ask button')).toHaveText(['Delete the file', 'Keep it'])
})

test('an empty summary says Actions, and no about warns once', async ({ page }) => {
  await start(page, menu('f2', { about: null, summary: '<summary></summary>' }))
  await expect(button(page, 'Actions')).toBeVisible()
  await expect(page.locator('ubc-menu > button [lang="en"]').first()).toHaveText('Actions')
  await button(page, 'Actions').click()
  await page.locator('ubc-menu').evaluate((el) => {
    el.setAttribute('button', 'dots')
  })
  await settle(page)
  expect(said.filter((each) => each.includes('about='))).toHaveLength(1)
})

test('dots show three dots, and the name stays', async ({ page }) => {
  await start(page, menu('f2', { attributes: 'button="dots"' }))
  await expect(button(page)).toBeVisible()
  const look = await button(page).evaluate((el) => {
    const { width, height } = el.getBoundingClientRect()
    const word = el.querySelector('.ubc-menu-word')!.getBoundingClientRect()
    return {
      isBig: width >= 44 && height >= 44,
      isSquare: Math.abs(width - height) < 8,
      word: Math.max(word.width, word.height),
      dots: getComputedStyle(el, '::after').maskImage,
    }
  })
  expect(look).toEqual({ isBig: true, isSquare: true, word: 1, dots: expect.stringContaining('radial-gradient') })
  await button(page).click()
  await isOpen(page)
})

test('the button has the size and the place of the summary in theme.css, in a table too', async ({ page }) => {
  await start(page, `${menu('f1', { about: 'One' })}<table><tbody>${row('f2', 'Two')}</tbody></table>`)
  const sizes = await page.locator('ubc-menu > button').evaluateAll((all) =>
    all.map((el) => {
      const { height, top, left } = el.getBoundingClientRect()
      const cell = el.closest('td')
      const room = (cell ?? el.closest('form')!).getBoundingClientRect()
      return {
        height,
        left: Math.round(left - room.left - (cell ? parseFloat(getComputedStyle(cell).paddingLeft) : 0)),
        isHigher: top < room.top + (cell ? parseFloat(getComputedStyle(cell).paddingTop) : 0),
        margin: getComputedStyle(el).marginBlock,
      }
    }),
  )
  expect(sizes).toEqual([
    { height: 44, left: 0, isHigher: false, margin: '0px' },
    { height: 44, left: 0, isHigher: true, margin: '-10px' },
  ])
})

test('with forced colours the arrow and the dots show, also on an open button', async ({ page, browserName }) => {
  test.skip(browserName === 'webkit', 'Safari has no forced colours')
  await page.emulateMedia({ forcedColors: 'active' })
  await start(page, menu('f2', { attributes: 'button="dots"' }))
  await button(page).click()
  const [dots, text] = await button(page).evaluate((el) => {
    const probe = document.body.appendChild(document.createElement('p'))
    probe.style.color = 'ButtonText'
    return [getComputedStyle(el, '::after').backgroundColor, getComputedStyle(probe).color]
  })
  expect(dots).toBe(text)
})

test('Tab, arrow keys, Home and End go through the lines, and Escape goes back to the button', async ({
  page,
  browserName,
}) => {
  await start(page)
  await button(page).focus()
  await page.keyboard.press('Enter')
  await isOpen(page)
  const [rename, copy, move, remove] = [
    line(page, 'Rename'),
    line(page, 'Copy the link'),
    line(page, /^Move/),
    line(page, 'Delete'),
  ]
  await button(page).focus() // a layout can put the focus on the first line
  await page.keyboard.press('ArrowDown')
  await expect(rename).toBeFocused()
  await page.keyboard.press('ArrowDown')
  await expect(copy).toBeFocused()
  await page.keyboard.press('ArrowDown')
  await expect(move).toBeFocused()
  await page.keyboard.press('End')
  await expect(remove).toBeFocused()
  await page.keyboard.press('ArrowDown')
  await expect(rename).toBeFocused()
  await page.keyboard.press('ArrowUp')
  await expect(remove).toBeFocused()
  await page.keyboard.press('Home')
  await expect(rename).toBeFocused()
  await page.keyboard.press(browserName === 'webkit' ? 'Alt+Tab' : 'Tab') // Safari leaves out links without Alt
  await expect(copy).toBeFocused()
  await page.keyboard.press('Escape')
  await expect(button(page)).toBeFocused()
  await isClosed(page)
})

// The menu has a list inside it, and an app often has a list around it.
for (const [name, around] of Object.entries({
  '<ul>': '<ul><li>@</li></ul>',
  '<ol>': '<ol><li>@</li></ol>',
  '<menu>': '<menu><li>@</li></menu>',
  'a list in a table': '<table><tbody><tr><td><ul><li>@</li></ul></td></tr></tbody></table>',
}))
  for (const layout of ['sheet', 'card', 'strip'])
    test(`in ${name} of the app, ${layout}: it opens, the keys go through the lines, it asks, and a yes sends`, async ({
      page,
    }) => {
      await start(page, around.replace('@', menu('f2', { attributes: `layout="${layout}"` })))
      await expect(page.locator('details')).toHaveCount(0)
      await button(page).click()
      await isOpen(page)
      await button(page).focus()
      for (const [key, part] of [
        ['ArrowDown', 'Rename'],
        ['ArrowDown', 'Copy the link'],
        ['End', 'Delete'],
        ['Home', 'Rename'],
        ['ArrowUp', 'Delete'],
      ] as const) {
        await page.keyboard.press(key)
        await expect(line(page, part)).toBeFocused()
      }
      // A button of the layout is in the list of the app, and it is no line of the menu.
      await page.locator('.ubc-menu-panel').evaluate((el) => {
        const own = el.appendChild(document.createElement('button'))
        own.type = 'button'
        own.disabled = true
      })
      await settle(page)
      const own = page.locator('.ubc-menu-panel > button')
      await expect(own).toBeDisabled()
      await expect(own).not.toHaveAttribute('aria-disabled')
      await own.evaluate((el) => {
        ;(el as HTMLButtonElement).disabled = false
        ;(el as HTMLElement).click()
      })
      await isOpen(page)
      await line(page, 'Delete').click()
      await expect(keep(page)).toBeFocused()
      expect(sent).toEqual([])
      await read(page)
      await yes(page).click()
      await expect.poll(() => sent).toEqual([`/files/f2 ${asked}`])
      await isClosed(page)
      await expect(button(page)).toBeFocused()
      expect(said).toEqual([])
    })

test('Escape closes only the menu, and not the dialog of the app around it', async ({ page }) => {
  await start(page, `<dialog aria-label="A file">${menu('f2')}</dialog>`)
  await page.locator('main > dialog').evaluate((el) => {
    ;(el as HTMLDialogElement).showModal()
    addEventListener('keydown', (event) => {
      if (event.key === 'Escape') console.log('the app hears Escape')
    })
  })
  await button(page).click()
  await isOpen(page)
  await page.keyboard.press('Escape')
  await isClosed(page)
  await expect(button(page)).toBeFocused()
  await expect(page.locator('main > dialog')).toHaveAttribute('open')
  expect(said).toEqual([])
  await page.keyboard.press('Escape') // the next one is for the app
  await expect(page.locator('main > dialog')).not.toHaveAttribute('open')
})

test('a panel over the page closes when Tab goes on to the next thing, and the focus stays there', async ({ page }) => {
  await start(page)
  await button(page).click()
  await page.keyboard.press('End')
  await expect(line(page, 'Delete')).toBeFocused()
  await page.keyboard.press('Tab')
  await expect(page.locator('#field')).toBeFocused()
  await isClosed(page)
  await expect(page.locator('#field')).toBeFocused()
})

test('a press outside closes it, and the focus stays on the control that was pressed', async ({
  page,
  browserName,
}) => {
  await start(page)
  await button(page).click()
  await isOpen(page)
  await page.locator('#field').click()
  await isClosed(page)
  await expect(page.locator('#field')).toBeFocused()
  await button(page).click()
  await page.locator('#other').click()
  await isClosed(page)
  if (browserName !== 'webkit')
    await expect(page.locator('#other')).toBeFocused() // Safari gives no button the focus
  else await expect(button(page)).not.toBeFocused()
  await button(page).click()
  await page.locator('#empty').click()
  await isClosed(page)
  await expect(button(page)).toBeFocused()
  await button(page).click()
  await button(page).click()
  await isClosed(page)
})

/** The menu in the frame of a page. ubc-app can have the focus, so a press on a part with none can go there. */
const inApp = (html: string) => `<ubc-app name="Files"><h2>Week 3</h2>${html}<p id="blank">Words</p></ubc-app>`

for (const layout of ['sheet', 'card', 'strip'])
  test(`a mouse on yes: the app hears submit with the focus on the button of the menu, ${layout}`, async ({ page }) => {
    await start(page, inApp(menu('f2', { attributes: `layout="${layout}"` })))
    await page.evaluate(() =>
      addEventListener('submit', (event) => {
        event.preventDefault()
        console.log(document.activeElement!.className)
      }),
    )
    await button(page).click()
    await line(page, 'Delete').click()
    await read(page)
    await yes(page).click() // Safari gives a pressed button no focus, but the nearest part around it that can have it
    await expect.poll(() => said).toEqual([expect.stringContaining('ubc-menu-button')])
  })

test('in ubc-app, a press on an empty place gives the focus back to the button', async ({ page }) => {
  await start(page, inApp(menu('f2')))
  await page.locator('#blank').evaluate((el) => {
    el.style.marginTop = '400px'
  })
  await button(page).click()
  await isOpen(page)
  await page.locator('#blank').click()
  await isClosed(page)
  await expect(button(page)).toBeFocused()
})

test('a part with tabindex="-1" is no control: a press on an empty place in it gives the focus to the button', async ({
  page,
}) => {
  await start(page)
  await page.locator('main').evaluate((el) => {
    el.tabIndex = -1
  })
  await button(page).click()
  await isOpen(page)
  await page.locator('#empty').click()
  await isClosed(page)
  await expect(button(page)).toBeFocused()
})

test('only one menu is open in a page', async ({ page }) => {
  await start(page, menu('f1', { about: 'One' }) + menu('f2', { about: 'Two' }))
  await button(page, 'Actions for One').evaluate((el) => {
    ;(el as HTMLElement).click()
  })
  await isOpen(page, 'Actions for One')
  await button(page, 'Actions for Two').evaluate((el) => {
    ;(el as HTMLElement).click()
  })
  await isOpen(page, 'Actions for Two')
  await expect(page.locator('ubc-menu > [aria-expanded="true"]')).toHaveCount(1)
  await expect(page.locator('ubc-menu ul:visible')).toHaveCount(1)
})

test('an action posts the same fields as with no script, and a link leads to its page', async ({ page }) => {
  const html = menu('f2', { fields: '<input type="hidden" name="token" value="t1">' })
  await start(page, html, false)
  await page.locator('summary').click()
  await page.locator('[value="copy"]').click()
  await expect.poll(() => sent.length).toBe(1)
  await start(page, html)
  await button(page).click()
  await line(page, 'Copy the link').click()
  await expect.poll(() => sent.length).toBe(2)
  expect(sent[0]).toBe('/files/f2 token=t1&action=copy')
  expect(sent[1]).toBe(sent[0])
  await isClosed(page)
  await expect(button(page)).toBeFocused()
  await button(page).click()
  await line(page, 'Rename').click()
  await expect(page).toHaveTitle('The next page')
  expect(page.url()).toContain('/files/f2/rename')
})

test('Delete asks, the focus is on Keep it, and a yes posts asked=yes', async ({ page }) => {
  await start(page)
  await button(page).click()
  await line(page, 'Delete').click()
  await expect(keep(page)).toBeFocused()
  await expect(keep(page)).toHaveAccessibleDescription('Delete “Ice core data”? 21 students have opened it.')
  await expect(line(page, 'Rename')).toBeHidden()
  await read(page)
  await yes(page).click()
  await expect.poll(() => sent).toEqual([`/files/f2 ${asked}`])
  await isClosed(page)
  await expect(button(page)).toBeFocused()
  await expect(page.locator('[name="asked"]')).toHaveCount(0)
})

test('Delete with only the keyboard', async ({ page }) => {
  await start(page)
  await button(page).focus()
  for (const key of ['Enter', 'End', 'Enter']) await page.keyboard.press(key)
  await expect(keep(page)).toBeFocused()
  await page.keyboard.press('ArrowUp')
  await expect(yes(page)).toBeFocused()
  await page.keyboard.press('Enter')
  await expect.poll(() => sent).toEqual([`/files/f2 ${asked}`])
})

test('a script of the app that listens to submit reads asked=yes there', async ({ page }) => {
  await start(page)
  await page.evaluate(() =>
    addEventListener('submit', (event) => {
      event.preventDefault()
      const { target, submitter } = event
      console.log(
        new URLSearchParams(
          new FormData(target as HTMLFormElement, submitter) as unknown as Record<string, string>,
        ).toString(),
      )
      console.log(
        new URLSearchParams(new FormData(target as HTMLFormElement) as unknown as Record<string, string>).toString() ||
          'without the button: nothing',
      )
    }),
  )
  await button(page).click()
  await line(page, 'Delete').click()
  await read(page)
  await yes(page).click()
  await expect.poll(() => said).toEqual([asked, 'without the button: nothing'])
})

test('a script of the app cannot delete before the question, and cannot give its yes to another action', async ({
  page,
}) => {
  await start(page)
  await page.evaluate(() => {
    document.querySelector('[data-asks]')!.addEventListener('click', () => console.log('deleted'))
    addEventListener('submit', (event) => {
      // it reads the data of another action of the form
      event.preventDefault()
      const form = event.target as HTMLFormElement
      const data = new FormData(form, form.querySelector<HTMLElement>('[value="copy"]'))
      console.log(new URLSearchParams(data as unknown as Record<string, string>).toString())
    })
  })
  await button(page).click()
  await line(page, 'Delete').click()
  await read(page)
  await yes(page).click()
  await expect.poll(() => said).toEqual(['action=copy'])
})

test('in the shadow root of an app it opens, asks, sends, and closes', async ({ page }) => {
  await start(page, `<div id="app"></div>${menu('f1', { about: 'One' })}`)
  await page.evaluate((html) => {
    document.querySelector('#app')!.attachShadow({ mode: 'open' }).innerHTML = html
  }, menu('f2'))
  await settle(page)
  await button(page).click()
  await expect(line(page, 'Rename').last()).toBeVisible()
  await page.keyboard.press('End')
  await page.keyboard.press('Enter')
  await expect(keep(page)).toBeFocused()
  await page.keyboard.press('Escape')
  await expect(button(page)).toBeFocused()
  await button(page).click()
  await page.locator('#field').click()
  await isClosed(page)
  await expect(page.locator('#field')).toBeFocused()
  await button(page).click()
  await page.keyboard.press('End')
  await page.keyboard.press('Enter')
  await page.keyboard.press('ArrowUp')
  await page.keyboard.press('Enter')
  await expect.poll(() => sent).toEqual([`/files/f2 ${asked}`])
})

test('Delete never posts asked=yes for another action after a no', async ({ page }) => {
  await start(page)
  await button(page).click()
  await line(page, 'Delete').click()
  await read(page)
  await keep(page).click()
  await isClosed(page)
  await expect(button(page)).toBeFocused()
  await quiet(page)
  expect(sent).toEqual([])
  await button(page).click()
  await expect(line(page, 'Delete')).toBeVisible() // the list is back
  await line(page, 'Copy the link').click()
  await expect.poll(() => sent).toEqual(['/files/f2 action=copy'])
  // And after a yes.
  await button(page).click()
  await line(page, 'Delete').click()
  await read(page)
  await yes(page).click()
  await button(page).click()
  await line(page, 'Copy the link').click()
  await expect.poll(() => sent).toEqual(['/files/f2 action=copy', `/files/f2 ${asked}`, '/files/f2 action=copy'])
  // The app sends Delete itself. Nobody said yes to that one, so the server asks.
  await page.evaluate(() => {
    document.querySelector('form')!.requestSubmit(document.querySelector<HTMLElement>('[data-asks]'))
  })
  await expect.poll(() => sent.at(-1)).toBe('/files/f2 action=delete')
})

test('when the thing changes under the question, a yes asks again about the thing of now, and waits again', async ({
  page,
}) => {
  await start(page)
  await button(page).click()
  await line(page, 'Delete').click()
  await read(page)
  await page.evaluate(() => {
    // the app uses the same parts for another file
    const remove = document.querySelector<HTMLElement>('li [data-asks]')!
    document.querySelector('ubc-menu')!.setAttribute('about', 'Map')
    document.querySelector('form')!.setAttribute('action', '/files/f9')
    remove.dataset.asks = 'Delete “Map”?'
    remove.dataset.note = 'Nobody has opened it.'
  })
  await yes(page).click()
  await expect(page.locator('.ubc-menu-ask')).toHaveCount(1)
  await expect(keep(page)).toHaveAccessibleDescription(
    'Something changed. Look again before you answer. Delete “Map”? Nobody has opened it.',
  )
  await expect(keep(page)).toBeFocused()
  await yes(page).click() // too early
  await quiet(page)
  expect(sent).toEqual([])
  await read(page)
  await yes(page).click()
  await expect.poll(() => sent).toEqual([`/files/f9 ${asked}`])
  await isClosed(page)
})

// Each thing that an app can change under the question. A yes is for what the person read.
const changes: Record<string, (line: HTMLButtonElement, form: HTMLFormElement, menu: HTMLElement) => void> = {
  about: (_line, _form, menu) => menu.setAttribute('about', 'Map'),
  value: (line) => {
    line.value = 'purge'
  },
  name: (line) => {
    line.name = 'other'
  },
  'data-asks': (line) => {
    line.dataset.asks = 'Delete all?'
  },
  formaction: (line) => line.setAttribute('formaction', '/files/f9'),
  formmethod: (line) => line.setAttribute('formmethod', 'get'),
  action: (_line, form) => form.setAttribute('action', '/files/f9'),
  method: (_line, form) => form.setAttribute('method', 'get'),
  'a hidden field': (_line, form) => {
    form.querySelector<HTMLInputElement>('[name="id"]')!.value = 'f9'
  },
  'the name of a hidden field': (_line, form) => {
    form.querySelector<HTMLInputElement>('[name="id"]')!.name = 'all'
  },
  'a hidden field that is off': (_line, form) => {
    form.querySelector<HTMLInputElement>('[name="id"]')!.disabled = true
  },
  'a new hidden field': (_line, form) =>
    form.append(Object.assign(document.createElement('input'), { type: 'hidden', name: 'id', value: 'f9' })),
  'the note': (line) => {
    line.dataset.note = '900 students have opened it.'
  },
  'the words of the line': (line) => {
    line.textContent = 'Delete everything'
  },
  'the words of yes': (line) => {
    line.dataset.yes = 'Delete all'
  },
  'a text field': (_line, form) => {
    form.querySelector<HTMLInputElement>('[name="text"]')!.value = 'f9'
  },
  'a choice': (_line, form) => {
    form.querySelector<HTMLSelectElement>('select')!.value = 'f9'
  },
  'a tick': (_line, form) => {
    form.querySelector<HTMLInputElement>('[type="checkbox"]')!.checked = true
  },
  'a file': (_line, form) => {
    const files = new DataTransfer()
    files.items.add(new File(['x'], 'x.txt'))
    form.querySelector<HTMLInputElement>('[type="file"]')!.files = files.files
  },
  'the address of the page': (_line, form) => {
    form.setAttribute('action', 'delete')
    history.pushState(null, '', '/files/f9/')
  },
  'the form': (line, form) => {
    // another form with the same fields and address
    const other = form.cloneNode(false) as HTMLFormElement
    other.append(
      ...[...form.children].filter((each) => each.localName !== 'ubc-menu').map((each) => each.cloneNode(true)),
    )
    other.id = 'other-form'
    form.after(other)
    line.setAttribute('form', 'other-form')
  },
}
/** After these, there is nothing to ask about. */
const ends: typeof changes = {
  disabled: (line) => {
    line.disabled = true
  },
  'the attribute disabled': (line) => line.setAttribute('disabled', ''),
  'aria-disabled': (line) => line.setAttribute('aria-disabled', 'true'),
  'the line': (line) => line.remove(),
  'no form': (line) => line.setAttribute('form', 'nowhere'),
}
/** One of each kind of field. */
const fields =
  '<input type="hidden" name="id" value="f2"><input name="text" value="f2"><select name="pick"><option>f2</option><option>f9</option></select><input type="checkbox" name="tick"><input type="file" name="up">'
/** As text, because the policy of the page stops a function that is made there. The yes comes at once, before the element can look again. */
const changeAndSayYes = (page: Page, change: (typeof changes)[string]) =>
  page.evaluate(`{
  const menu = document.querySelector('ubc-menu')
  ;(${change.toString()})(menu.querySelector('li [data-asks]'), menu.closest('form'), menu)
  menu.querySelector('.ubc-menu-ask .danger').click()
}`)
for (const [name, change] of Object.entries(changes))
  test(`a yes asks again when this changed under the question: ${name}`, async ({ page }) => {
    await start(page, menu('f2', { fields }))
    await button(page).click()
    await line(page, 'Delete').click()
    await expect(page.locator('.ubc-menu-ask .danger')).not.toHaveAttribute('data-waits')
    await changeAndSayYes(page, change)
    await expect(page.locator('.ubc-menu-ask .danger')).toHaveAttribute('data-waits', '', { timeout: 400 })
    await expect(keep(page)).toBeFocused()
    await quiet(page)
    expect(sent).toEqual([])
  })
for (const [name, change] of Object.entries(ends))
  test(`a yes sends nothing and closes when the action went away: ${name}`, async ({ page }) => {
    await start(page, menu('f2', { fields }))
    await button(page).click()
    await line(page, 'Delete').click()
    await expect(keep(page)).toBeVisible()
    await changeAndSayYes(page, change)
    await isClosed(page)
    await quiet(page)
    expect(sent).toEqual([])
    expect(said).toHaveLength(1)
    expect(said[0]).toContain('sent nothing')
  })

for (const [name, action] of [
  ['no action', ''],
  ['a relative action', 'action="./"'],
] as const)
  test(`${name}: when a script changes the address of the page under the question, a yes asks again, and go() sends nothing`, async ({
    page,
  }) => {
    await start(page, menu('f2').replace('action="/files/f2"', action))
    await page.evaluate(() => history.replaceState(null, '', '/files/f2/'))
    await button(page).click()
    await line(page, 'Delete').click()
    await read(page)
    await page.evaluate(() => history.pushState(null, '', '/files/f9/'))
    await yes(page).click()
    await quiet(page)
    expect(sent).toEqual([])
    await expect(keep(page)).toBeFocused() // it asks again
    await read(page)
    await yes(page).click()
    await expect.poll(() => sent).toEqual([`/files/f9/ ${asked}`])
    await page.evaluate(() =>
      addEventListener('ubc-menu-ask', (event) => {
        event.preventDefault()
        history.pushState(null, '', '/files/f7/')
        ;(event as CustomEvent<{ go(): void }>).detail.go()
      }),
    )
    await button(page).click()
    await line(page, 'Delete').click()
    await quiet(page)
    expect(sent).toHaveLength(1)
    expect(said).toEqual([expect.stringContaining('sent nothing')])
  })

/** The list as the app writes it, again and again, as with a refresh each second. */
const list = (more = '', note = 'One.') =>
  `<ul><li><button name="action" value="copy">Copy</button></li><li><button name="action" value="delete" data-asks="Delete it?" data-note="${note}" data-yes="Delete" ${more}>Delete</button></li></ul>`
const askInList = async (page: Page) => {
  await start(page, menu('f2').replace(/<ul>[\s\S]*<\/ul>/, list()))
  await button(page).click()
  await line(page, 'Delete').click()
  await read(page)
}
const writeList = (page: Page, html: string) =>
  page.locator('ubc-menu ul').evaluate((el, html) => {
    el.outerHTML = html
  }, html)

test('the app writes the same list again under the question: yes sends, once', async ({ page }) => {
  await askInList(page)
  for (let i = 0; i < 3; i++) await writeList(page, list())
  await settle(page)
  await expect(page.locator('ubc-menu ul')).toBeHidden()
  await yes(page).click()
  await expect.poll(() => sent).toEqual([`/files/f2 ${asked}`])
  await isClosed(page)
  expect(said).toEqual([])
})

test('the app writes the list again with another note: yes asks again, and then sends', async ({ page }) => {
  await askInList(page)
  await writeList(page, list('', 'Two.'))
  await page.locator('.ubc-menu-ask .danger').click()
  await expect(keep(page)).toHaveAccessibleDescription(
    'Something changed. Look again before you answer. Delete it? Two.',
  )
  await read(page)
  expect(sent).toEqual([])
  await yes(page).click()
  await expect.poll(() => sent).toEqual([`/files/f2 ${asked}`])
})

for (const [name, html] of [
  ['with no Delete', '<ul><li><button name="action" value="copy">Copy</button></li></ul>'],
  ['with Delete off', list('disabled')],
  ['with another dangerous action', list().replaceAll('value="delete"', 'value="purge"')],
] as const)
  test(`the app writes the list again ${name}: yes closes, sends nothing, and the button gets the focus`, async ({
    page,
  }) => {
    await askInList(page)
    await writeList(page, html)
    await page.locator('.ubc-menu-ask .danger').click()
    await isClosed(page)
    await expect(button(page)).toBeFocused()
    await quiet(page)
    expect(sent).toEqual([])
    expect(said).toEqual([expect.stringContaining('sent nothing')])
  })

test('go() sends too when the app wrote the same list again behind its dialog', async ({ page }) => {
  await start(page, menu('f2').replace(/<ul>[\s\S]*<\/ul>/, list()))
  await page.evaluate(() =>
    addEventListener('ubc-menu-ask', (event) => {
      event.preventDefault()
      Object.assign(window, { go: (event as CustomEvent<{ go(): void }>).detail.go })
    }),
  )
  await button(page).click()
  await line(page, 'Delete').click()
  await writeList(page, list())
  await page.evaluate(() => {
    ;(window as unknown as { go(): void }).go()
  })
  await expect.poll(() => sent).toEqual([`/files/f2 ${asked}`])
})

test('when it asks again it says why, once, and an app can change these words', async ({ page }) => {
  await start(
    page,
    `<div lang="fr">${menu('f2', { attributes: 'again="Regardez encore."' })}</div>${menu('f3', { about: 'Map' })}`,
  )
  const why = page.locator('.ubc-menu-why')
  for (const [name, words] of [
    ['Actions for Ice core data', 'Regardez encore.'],
    ['Actions for Map', 'Something changed. Look again before you answer.'],
  ] as const) {
    await button(page, name).click()
    await page.locator('li [data-asks]:visible').click()
    await expect(why).toHaveAttribute('hidden', '')
    await expect(keep(page)).not.toHaveAccessibleDescription(/Regardez|Something/)
    await page.evaluate(() => {
      for (const line of document.querySelectorAll<HTMLElement>('li [data-asks]')) line.dataset.note = 'New.'
    })
    await page.locator('.ubc-menu-ask .danger').press('Enter')
    await expect(why).toHaveText(words)
    await expect(why).toBeVisible()
    await expect(keep(page)).toBeFocused()
    await expect(keep(page)).toHaveAccessibleDescription(new RegExp(`^${words}[^]*New\\.$`))
    await expect(page.locator('ubc-menu [aria-live], ubc-menu [role="status"], ubc-menu [role="alert"]')).toHaveCount(0) // or it is heard twice
    await page.keyboard.press('Escape')
    await page.evaluate(() => {
      for (const line of document.querySelectorAll<HTMLElement>('li [data-asks]')) line.dataset.note = 'Old.'
    })
  }
  await expect(page.locator('ubc-menu').first()).toHaveAttribute('again', 'Regardez encore.')
  expect(said).toEqual([])
  // A framework sets a property.
  await page
    .locator('ubc-menu')
    .last()
    .evaluate((el) => {
      Object.assign(el, { again: 'Mine.' })
      el.setAttribute('about', 'Atlas')
    })
  await expect(page.locator('ubc-menu').last()).toHaveAttribute('again', 'Mine.')
  await expect(button(page, 'Actions for Atlas')).toBeVisible()
  await page
    .locator('ubc-menu')
    .last()
    .evaluate((el) => {
      Object.assign(el, { again: null })
    })
  await expect(page.locator('ubc-menu').last()).not.toHaveAttribute('again')
})

test('a script that hears the focus and changes the form cannot change what a yes sends', async ({ page }) => {
  await start(page, menu('f2', { fields: '<input type="hidden" name="id" value="f2">' }))
  await button(page).click()
  await line(page, 'Delete').click()
  await read(page)
  await button(page).evaluate((el) =>
    el.addEventListener(
      'focus',
      () => {
        document.querySelector<HTMLInputElement>('[name="id"]')!.value = 'f9'
      },
      { once: true },
    ),
  )
  await yes(page).click()
  await expect(page.locator('.ubc-menu-why')).toBeVisible()
  await expect(keep(page)).toBeFocused()
  await quiet(page)
  expect(sent).toEqual([])
})

test('a script that hears the focus and closes the action stops what a yes sends', async ({ page }) => {
  await start(page)
  await button(page).click()
  await line(page, 'Delete').click()
  await read(page)
  await button(page).evaluate((el) =>
    el.addEventListener(
      'focus',
      () => {
        document.querySelector('ubc-menu [value="delete"]')!.ariaDisabled = 'true'
      },
      { once: true },
    ),
  )
  await yes(page).click()
  await quiet(page)
  expect(sent).toEqual([])
})

test('a form with no change sends, also with an empty file field, and the question makes no formdata for the app', async ({
  page,
}) => {
  await start(page, menu('f2', { fields }))
  // A script of the app can add the time to each form. That is no other thing.
  await page.evaluate(() => {
    document.querySelector('form')!.addEventListener('formdata', ({ formData }) => {
      console.log('formdata')
      formData.append('at', '1')
    })
  })
  await button(page).click()
  await line(page, 'Delete').click()
  await read(page)
  expect(said).toEqual([]) // a browser can fire it twice when it sends, so only this moment says something
  await yes(page).click()
  await expect.poll(() => sent).toEqual(['/files/f2 id=f2&text=f2&pick=f2&up=&action=delete&at=1&asked=yes'])
})

test('no name of a field breaks Delete, or hides that the address changed', async ({ page }) => {
  const names = [
    'elements',
    'action',
    'method',
    'requestSubmit',
    'addEventListener',
    'removeEventListener',
    'isConnected',
    'getRootNode',
  ]
  await start(
    page,
    menu('f2', { fields: names.map((name) => `<input type="hidden" name="${name}" value="1">`).join('') }),
  )
  await button(page).click()
  await line(page, 'Delete').click()
  await read(page)
  await page.evaluate(() => {
    Element.prototype.setAttribute.call(document.querySelector('#f2'), 'action', '/files/f9')
  })
  await yes(page).click()
  await quiet(page)
  expect(sent).toEqual([])
  await expect(keep(page)).toBeVisible()
  await read(page)
  await yes(page).click()
  await expect.poll(() => sent.length).toBe(1)
  expect(sent[0]).toMatch(/^\/files\/f9 .*asked=yes/)
})

test('a listener of ubc-menu-ask can write the question', async ({ page }) => {
  await start(page)
  await page.evaluate(() =>
    addEventListener('ubc-menu-ask', (event) => {
      Object.assign((event.target as HTMLElement).querySelector<HTMLElement>('li [data-asks]')!.dataset, {
        asks: 'Delete it now?',
        note: '5 people use it.',
      })
    }),
  )
  await button(page).click()
  await line(page, 'Delete').click()
  await expect(keep(page)).toHaveAccessibleDescription('Delete it now? 5 people use it.')
  await read(page)
  await yes(page).click()
  await expect.poll(() => sent).toEqual([`/files/f2 ${asked}`])
})

test('a double press and a held key delete nothing', async ({ page }) => {
  await start(page)
  await button(page).click()
  await line(page, 'Delete').dblclick()
  await expect(keep(page)).toBeVisible()
  // The second press can be on each answer, and on the page: the question can be smaller than the list.
  for (const part of [yes(page), keep(page), page.locator('#other')]) await part.dispatchEvent('click', { detail: 2 })
  // It takes no focus away from the question.
  const { x, y } = (await page.locator('#field').boundingBox())!
  await page.mouse.move(x + 20, y + 10)
  await page.mouse.down({ clickCount: 2 })
  await expect(keep(page)).toBeFocused()
  await page.mouse.up({ clickCount: 2 })
  await expect(keep(page)).toBeFocused()
  const words = (await page.locator('.ubc-menu-ask p').first().boundingBox())!
  await page.mouse.move(words.x + 5, words.y + 5)
  await page.mouse.down({ clickCount: 2 })
  await page.mouse.up({ clickCount: 2 })
  await expect(keep(page)).toBeFocused()
  await page.keyboard.press('Escape')
  // A finger gives two single presses.
  await button(page).click()
  await line(page, 'Delete').click()
  await yes(page).click()
  await expect(keep(page)).toBeVisible()
  await page.keyboard.press('Escape')
  // A key that is held down, on Delete and on the button.
  for (const key of ['Enter', 'Space']) {
    await button(page).focus()
    await page.keyboard.press('Enter')
    await page.keyboard.press('End')
    await page.keyboard.down(key)
    for (let i = 0; i < 5; i++) await page.keyboard.down(key)
    await page.keyboard.up(key)
    await expect(keep(page)).toBeFocused()
    await page.keyboard.press('Escape')
    await isClosed(page)
  }
  await quiet(page)
  expect(sent).toEqual([])
})

/** Presses yes at a time after the question showed. A page that was busy hears a press late, and the event has the true time. */
const pressYes = (page: Page, after: number, detail = 1, types = ['pointerdown', 'mousedown', 'click']) =>
  page.evaluate(
    ([after, detail, types]) => {
      const yes = document.querySelector('.ubc-menu-ask .danger')
      for (const type of types) {
        const event = new (type === 'pointerdown' ? PointerEvent : MouseEvent)(type, {
          bubbles: true,
          cancelable: true,
          composed: true,
          isPrimary: true,
          detail: type === 'pointerdown' ? 0 : detail,
        })
        Object.defineProperty(event, 'timeStamp', {
          value:
            (window as unknown as { shown: number }).shown + after + (type === 'click' && types.length > 1 ? 400 : 0),
        }) // a slow press
        yes?.dispatchEvent(event)
      }
    },
    [after, detail, types] as const,
  )
/** Asks, and remembers when the question showed. */
const askAndShow = async (page: Page) => {
  await button(page).click()
  await line(page, 'Delete').click()
  await page.evaluate(async () => {
    for (let i = 0; i < 3; i++) await new Promise((done) => requestAnimationFrame(done))
    Object.assign(window, { shown: performance.now() })
  })
}
const waits = (page: Page) => page.locator('.ubc-menu-ask .danger[data-waits]')

for (const [name, presses] of Object.entries({
  'too early, and then too soon after that one': [300, 550, 900],
  'a very early press does not make the 500 ms shorter': [20, 400, 900],
  'a press that the browser counts': [300, 700],
}))
  test(`yes counts 500 ms after the question showed, and 300 ms after a press that did not count: ${name}`, async ({
    page,
  }) => {
    await start(page)
    await askAndShow(page)
    await expect(waits(page)).toHaveCount(0)
    for (const [i, after] of presses.entries()) {
      expect(sent).toEqual([])
      await pressYes(page, after, i + 1)
      if (i === presses.length - 1) break
      await quiet(page)
      await expect(keep(page)).toBeVisible()
    }
    await expect.poll(() => sent).toEqual([`/files/f2 ${asked}`])
  })

test('a second finger does not make an early press late', async ({ page }) => {
  await start(page)
  await askAndShow(page)
  await expect(waits(page)).toHaveCount(0)
  await page.evaluate(() => {
    const yes = document.querySelector('.ubc-menu-ask .danger')!
    const { shown } = window as unknown as { shown: number }
    for (const [type, isPrimary, at] of [
      ['pointerdown', true, 300],
      ['pointerdown', false, 800],
      ['click', true, 820],
    ] as const) {
      const event = new PointerEvent(type, {
        bubbles: true,
        cancelable: true,
        composed: true,
        isPrimary,
        detail: type === 'click' ? 1 : 0,
      })
      Object.defineProperty(event, 'timeStamp', { value: shown + at })
      yes.dispatchEvent(event)
    }
  })
  await quiet(page)
  expect(sent).toEqual([])
  await expect(keep(page)).toBeVisible()
})

test('quick presses go to a layout on a part that only scrolls, and on a part that is its own, and never to a line', async ({
  page,
}) => {
  await start(page)
  await button(page).click()
  const heard = await page.evaluate(() => {
    const panel = document.querySelector('.ubc-menu-panel')!
    const arrow = panel.appendChild(document.createElement('button'))
    arrow.type = 'button'
    const plain = panel.appendChild(document.createElement('button'))
    plain.type = 'button'
    arrow.addEventListener('pointerdown', (event) => event.preventDefault())
    const heard: string[] = []
    for (const [name, part] of Object.entries({
      panel,
      arrow,
      plain,
      copy: panel.querySelector('[value="copy"]')!,
      outside: document.querySelector('#other')!,
    })) {
      const hear = (event: Event) => {
        heard.push(name)
        event.preventDefault()
      }
      part.addEventListener('click', hear)
      const { x: clientX, y: clientY } = part.getBoundingClientRect() // the sheet closes when a press is not on it
      const set = {
        bubbles: true,
        cancelable: true,
        composed: true,
        isPrimary: true,
        clientX: clientX + 1,
        clientY: clientY + 1,
      }
      part.dispatchEvent(new PointerEvent('pointerdown', set))
      part.dispatchEvent(new PointerEvent('click', { ...set, detail: 2 }))
      part.removeEventListener('click', hear)
    }
    return heard
  })
  expect(heard).toEqual(['panel', 'arrow'])
  await isOpen(page) // a button of the layout is no line, so it closes nothing
})

test('when yes looks ready it counts, and after a press that did not count it looks as if it waits', async ({
  page,
}) => {
  await start(page)
  await askAndShow(page)
  await expect(waits(page)).toHaveCount(0)
  const looks = await page.evaluate(async () => {
    const yes = document.querySelector('.ubc-menu-ask .danger')!
    const press = (began: number) => {
      for (const type of ['pointerdown', 'mousedown', 'click']) {
        const event = new (type === 'pointerdown' ? PointerEvent : MouseEvent)(type, {
          bubbles: true,
          cancelable: true,
          composed: true,
          isPrimary: true,
          detail: type === 'pointerdown' ? 0 : 2,
        })
        Object.defineProperty(event, 'timeStamp', { value: began })
        yes.dispatchEvent(event)
      }
    }
    press((window as unknown as { shown: number }).shown + 300) // it is heard late
    const recent = yes.hasAttribute('data-waits')
    // A press on Keep it that the browser counts as the second does not count, so yes waits after it too.
    while (yes.hasAttribute('data-waits')) await new Promise((done) => requestAnimationFrame(done))
    document
      .querySelector('.ubc-menu-ask .quiet')!
      .dispatchEvent(new MouseEvent('click', { bubbles: true, cancelable: true, composed: true, detail: 2 }))
    const after = yes.hasAttribute('data-waits')
    const from = performance.now()
    while (yes.hasAttribute('data-waits')) await new Promise((done) => requestAnimationFrame(done))
    const time = performance.now() - from
    press(performance.now()) // it looks ready, at this moment
    return { recent, after, time, isLeft: yes.isConnected }
  })
  expect(looks).toEqual({ recent: true, after: true, time: expect.any(Number), isLeft: false })
  expect(looks.time).toBeGreaterThan(250)
  await expect.poll(() => sent).toEqual([`/files/f2 ${asked}`])
})

test('a click with no pointer, after a press that did not count, has its own time', async ({ page }) => {
  await start(page)
  await askAndShow(page)
  await pressYes(page, 100)
  await expect(waits(page)).toHaveCount(0)
  await pressYes(page, 900, 1, ['click']) // a tool of a person who cannot use a mouse can send only this
  await expect.poll(() => sent).toEqual([`/files/f2 ${asked}`])
})

test('the 500 ms begin when the question is painted, and not before', async ({ page }) => {
  await start(page)
  await button(page).click()
  await page.evaluate(() => {
    // a page that is slow to paint: each frame comes when the test says so
    const real = requestAnimationFrame
    let held: FrameRequestCallback[] = []
    window.requestAnimationFrame = (act) => held.push(act)
    Object.assign(window, {
      frame: () => {
        const now = held
        held = []
        for (const act of now) act(performance.now())
      },
      go: () => {
        window.requestAnimationFrame = real
        for (const act of held) real(act)
      },
    })
  })
  await line(page, 'Delete').click()
  for (let i = 0; i < 2; i++) {
    await read(page)
    await yes(page).click()
    await quiet(page)
    expect(sent, `after ${i} frames`).toEqual([])
    await page.evaluate(() => (window as unknown as { frame(): void }).frame())
  }
  await page.evaluate(() => (window as unknown as { go(): void }).go())
  await expect(waits(page)).toHaveCount(0)
  await yes(page).click()
  await expect.poll(() => sent).toEqual([`/files/f2 ${asked}`])
})

test('the frames of an older question do not make the wait of a new one shorter', async ({ page }) => {
  await start(page)
  await page.evaluate(() => {
    // a page that is slow to paint: each frame comes when the test says so
    let held: FrameRequestCallback[] = []
    window.requestAnimationFrame = (act) => held.push(act)
    Object.assign(window, {
      frame: () => {
        const now = held
        held = []
        for (const act of now) act(performance.now())
      },
    })
  })
  const frame = () => page.evaluate(() => (window as unknown as { frame(): void }).frame())
  const ask = async () => {
    await button(page).click()
    await line(page, 'Delete').click()
  }
  await ask()
  await frame()
  await page.keyboard.press('Escape')
  await ask()
  await frame() // the second frame of the older question, and the first one of this
  await read(page)
  await yes(page).click()
  await quiet(page)
  expect(sent).toEqual([])
  await expect(keep(page)).toBeVisible()
})

test('what is safe counts at once: Keep it, Close, a press outside, and yes with a key', async ({ page }) => {
  await start(page)
  const ask = async () => {
    await button(page).click()
    await line(page, 'Delete').click()
  }
  await ask()
  await keep(page).click()
  await isClosed(page)
  await ask()
  await page.locator('#field').click()
  await isClosed(page)
  await expect(page.locator('#field')).toBeFocused()
  await ask()
  await page.locator('.ubc-menu-close').dispatchEvent('click', { detail: 1 }) // the sheet shows it
  await isClosed(page)
  expect(sent).toEqual([])
  await ask()
  await yes(page).press('Enter')
  await expect.poll(() => sent).toEqual([`/files/f2 ${asked}`])
})

for (const colorScheme of ['light', 'dark'] as const)
  test(`while yes waits it looks so, and its words are easy to read, ${colorScheme}`, async ({ page }) => {
    await page.emulateMedia({ colorScheme })
    await start(page)
    await button(page).click()
    const look = await page.evaluate(() => {
      document.querySelector<HTMLElement>('[data-asks]')!.click()
      const yes = document.querySelector<HTMLButtonElement>('.ubc-menu-ask .danger')!
      const { backgroundColor, color } = getComputedStyle(yes)
      return {
        waits: yes.hasAttribute('data-waits'),
        off: yes.matches('[disabled], [aria-disabled]'),
        backgroundColor,
        color,
        page: getComputedStyle(document.querySelector('.ubc-menu-panel')!).backgroundColor,
      }
    })
    expect(look).toMatchObject({ waits: true, off: false, backgroundColor: 'rgba(0, 0, 0, 0)' })
    expect(contrast(look.color, look.page)).toBeGreaterThan(4.5)
    await expect(yes(page)).not.toHaveAttribute('data-waits')
    expect(await yes(page).evaluate((el) => getComputedStyle(el).backgroundColor)).not.toBe(look.backgroundColor)
  })

test('with forced colours, the edge of yes shows that it waits', async ({ page, browserName }) => {
  test.skip(browserName === 'webkit', 'Safari has no forced colours')
  await page.emulateMedia({ forcedColors: 'active' })
  await start(page)
  await button(page).click()
  const edge = () => page.locator('.ubc-menu-ask .danger').evaluate((el) => getComputedStyle(el).borderTopStyle)
  await page.locator('li [data-asks]').evaluate((el) => (el as HTMLElement).click())
  expect(await edge()).toBe('dashed')
  await expect(waits(page)).toHaveCount(0)
  expect(await edge()).toBe('solid')
})

test('a double press on the button opens the menu, and a second one closes it', async ({ page }) => {
  await start(page)
  await button(page).dblclick()
  await isOpen(page)
  await button(page).dblclick()
  await isClosed(page)
})

test('ubc-menu-ask: preventDefault asks nothing, and go() sends once', async ({ page }) => {
  await start(page)
  await page.evaluate(() =>
    addEventListener('ubc-menu-ask', (event) => {
      event.preventDefault()
      const { detail } = event as CustomEvent<{ action: string; about: string; go(): void }>
      console.log(`${detail.action}, ${detail.about}`)
      Object.assign(window, { go: detail.go })
    }),
  )
  await button(page).click()
  await line(page, 'Delete').click()
  await isClosed(page)
  await expect(button(page)).toBeFocused()
  await quiet(page)
  expect(sent).toEqual([])
  expect(said).toEqual(['delete, Ice core data'])
  await page.evaluate(() => {
    const { go } = window as unknown as { go(): void }
    go()
    go()
  })
  await expect.poll(() => sent.length).toBe(1)
  await page.evaluate(() => {
    ;(window as unknown as { go(): void }).go()
  })
  await quiet(page)
  expect(sent).toEqual([`/files/f2 ${asked}`])
  expect(said).toHaveLength(1) // it asks once
})

test('ubc-menu-ask: go() at once, with no preventDefault, sends once and asks nothing', async ({ page }) => {
  await start(page)
  await page.evaluate(() =>
    addEventListener('ubc-menu-ask', (event) => (event as CustomEvent<{ go(): void }>).detail.go()),
  )
  await button(page).click()
  await line(page, 'Delete').click()
  await expect.poll(() => sent).toEqual([`/files/f2 ${asked}`])
  await quiet(page)
  await isClosed(page)
  expect(sent).toHaveLength(1)
})

test('ubc-menu-ask: a dialog of the app keeps the focus, and gives it back to the button', async ({ page }) => {
  await start(page, `${menu('f2')}<dialog id="app" aria-label="Sure?"><button>No</button></dialog>`)
  await page.evaluate(() => {
    const dialog = document.querySelector<HTMLDialogElement>('#app')!
    addEventListener('ubc-menu-ask', (event) => {
      event.preventDefault()
      dialog.showModal()
    })
    dialog.querySelector('button')!.onclick = () => dialog.close()
  })
  await button(page).click()
  await page.keyboard.press('End')
  await page.keyboard.press('Enter')
  await expect(page.getByRole('button', { name: 'No', exact: true })).toBeFocused()
  await page.keyboard.press('Enter')
  await isClosed(page)
  await expect(button(page)).toBeFocused()
})

test('go() sends what the form has now, also a reason that the dialog of the app wrote', async ({ page }) => {
  await start(page, menu('f2', { fields: '<input type="hidden" name="reason">' }))
  await page.evaluate(() =>
    addEventListener('ubc-menu-ask', (event) => {
      event.preventDefault()
      document.querySelector<HTMLInputElement>('[name="reason"]')!.value = 'old'
      document
        .querySelector('form')!
        .append(Object.assign(document.createElement('input'), { type: 'hidden', name: 'more', value: '1' }))
      ;(event as CustomEvent<{ go(): void }>).detail.go()
    }),
  )
  await button(page).click()
  await line(page, 'Delete').click()
  await expect.poll(() => sent).toEqual(['/files/f2 reason=old&action=delete&more=1&asked=yes'])
  expect(said).toEqual([])
})

for (const name of ['about', 'value', 'action', 'the address of the page', 'formaction', ...Object.keys(ends)])
  test(`go() sends nothing and warns when this changed: ${name}`, async ({ page }) => {
    await start(page)
    await page.evaluate(() =>
      addEventListener('ubc-menu-ask', (event) => {
        event.preventDefault()
        Object.assign(window, { go: (event as CustomEvent<{ go(): void }>).detail.go })
      }),
    )
    await button(page).click()
    await line(page, 'Delete').click()
    await isClosed(page)
    await page.evaluate(`{
      const menu = document.querySelector('ubc-menu')
      ;(${(changes[name] ?? ends[name])!.toString()})(menu.querySelector('li [data-asks]'), menu.closest('form'), menu)
      go()
    }`)
    await quiet(page)
    expect(sent).toEqual([])
    expect(said).toHaveLength(1)
    expect(said[0]).toContain('sent nothing')
  })

test('go() after the row is gone, or was drawn again, sends nothing and warns', async ({ page }) => {
  await start(page)
  await page.evaluate(() =>
    addEventListener('ubc-menu-ask', (event) => {
      event.preventDefault()
      const { go } = (event as CustomEvent<{ go(): void }>).detail
      document.querySelector('form')!.remove()
      go()
    }),
  )
  await button(page).click()
  await line(page, 'Delete').click()
  await quiet(page)
  expect(sent).toEqual([])
  expect(said).toHaveLength(1)
  expect(said[0]).toContain('sent nothing')
})

test('an action that is not available gets the focus, says why, and sends nothing', async ({ page }) => {
  await start(page)
  await button(page).click()
  const move = line(page, 'Move to week 4 Week 4 is closed.')
  await move.focus()
  await expect(move).toBeFocused()
  await expect(move).toHaveAttribute('aria-disabled', 'true')
  await page.keyboard.press('Enter')
  await move.click({ force: true })
  await quiet(page)
  expect(sent).toEqual([])
  await isOpen(page)
  // The app can change it at any time.
  await page.locator('[value="copy"]').evaluate((el) => {
    ;(el as HTMLButtonElement).disabled = true
  })
  await expect(page.locator('[value="copy"]')).toHaveAttribute('aria-disabled', 'true')
  expect(await page.locator('[value="copy"]').evaluate((el) => (el as HTMLButtonElement).disabled)).toBe(true)
  for (const value of ['copy', 'move'])
    await page.locator(`[value="${value}"]`).evaluate((el) => {
      ;(el as HTMLButtonElement).disabled = false
    })
  await expect(page.locator('ubc-menu [aria-disabled]')).toHaveCount(0)
  await page.locator('[value="move"]').click()
  await expect.poll(() => sent).toEqual(['/files/f2 action=move'])
})

/** Delete, in new HTML of the app. */
const fresh =
  '<ul><li><button name="action" value="delete" data-asks="Delete the new one?" data-yes="Delete">Delete</button></li><li><button name="action" value="new">New</button></li></ul>'
for (const [name, act] of Object.entries({
  'the list': `menu.querySelector('ul').outerHTML = html`,
  'all in the panel': `menu.querySelector('.ubc-menu-panel').innerHTML = html`,
  'all in the menu': `menu.innerHTML = '<details><summary>Manage</summary>' + html + '</details>'`,
  'the button too': `menu.querySelector('ul').outerHTML = html; menu.querySelector('.ubc-menu-button').innerHTML = '<b>Man</b><i>age</i>'`,
}))
  for (const isOpened of [false, true])
    test(`new HTML in ${name}, ${isOpened ? 'open' : 'closed'}: Delete asks, also at once`, async ({ page }) => {
      await start(page)
      if (isOpened) await button(page).click()
      await page.evaluate(`{
        const menu = document.querySelector('ubc-menu'), html = ${JSON.stringify(fresh)}
        ${act}
        menu.querySelector('[data-asks]').click()
      }`)
      await expect(keep(page)).toBeFocused()
      await expect(page.locator('.ubc-menu-ask p').first()).toHaveText('Delete the new one?')
      await expect(page.locator('ubc-menu ul:visible')).toHaveCount(0)
      await settle(page)
      expect(sent).toEqual([])
      await page.keyboard.press('Escape')
      await page.locator('ubc-menu > button').click()
      await expect(page.locator('ubc-menu li button:visible')).toHaveText(['New', 'Delete'])
      await line(page, 'New').click()
      await expect.poll(() => sent).toEqual(['/files/f2 action=new'])
      await expect(page.locator('ubc-menu > button')).toHaveAccessibleName(
        `${/menu|button/.test(name) ? 'Manage' : 'Actions'} for Ice core data`,
      )
    })

test('an <input type="submit"> that asks, and Delete in a menu with no list, never send at once', async ({ page }) => {
  await start(
    page,
    menu('f2', { lines: '<li><input type="submit" name="action" value="delete" data-asks="Sure?"></li>' }),
  )
  await page.locator('[data-asks]').evaluate((el) => {
    ;(el as HTMLElement).click()
  })
  await expect(keep(page)).toBeFocused()
  await expect(page.locator('.ubc-menu-ask .danger')).toHaveText('delete')
  await page.keyboard.press('Escape')
  await page.locator('ubc-menu').evaluate((el) => {
    el.innerHTML = '<button name="action" value="delete" data-asks="Sure?">Delete</button>'
    el.querySelector('button')!.click()
  })
  await quiet(page)
  expect(sent).toEqual([])
})

test('the rest of <details> still posts, each list shows, and what cannot show warns', async ({ page }) => {
  const html = (more: string) =>
    menu('f2').replace(
      '<ul>',
      `<input type="hidden" name="token" value="t1">${more}<ul><li><button name="action" value="first" data-asks="Sure?">First</button></li><li><button name="action" value="pin">Pin</button></li></ul><ul>`,
    )
  await start(page, html(''))
  await button(page).click()
  await expect(page.locator('ubc-menu li:visible :is(a, button)')).toHaveText([
    'Pin',
    'Rename',
    'Copy the link',
    /^Move/,
    'First',
    'Delete',
  ])
  await page.keyboard.press('End')
  await expect(line(page, 'Delete')).toBeFocused()
  await line(page, 'First').click()
  await expect(page.locator('ubc-menu ul:visible')).toHaveCount(0)
  await page.keyboard.press('Escape')
  await button(page).click()
  await line(page, 'Pin').click()
  await expect.poll(() => sent).toEqual(['/files/f2 token=t1&action=pin'])
  expect(said).toEqual([])
  // A new layout and a clone keep it too.
  await page.locator('ubc-menu').evaluate((el) => {
    el.setAttribute('layout', 'card')
  })
  await settle(page)
  await page.locator('form').evaluate((el) => {
    el.replaceWith(el.cloneNode(true))
  })
  await settle(page)
  await button(page).click()
  await line(page, 'Pin').click()
  await expect.poll(() => sent.at(-1)).toBe('/files/f2 token=t1&action=pin')
  await expect(page.locator('ubc-menu ul')).toHaveCount(2)
  await write(page, html('<p>Choose one.</p>'))
  await expect.poll(() => said.length).toBe(1)
  expect(said[0]).toContain('only lists')
})

test('an icon with a name: yes has that name', async ({ page }) => {
  await start(
    page,
    menu('f2', {
      lines:
        '<li><button name="action" value="delete" data-asks aria-label="Delete the file"><svg width="20" height="20"></svg></button></li>',
    }),
  )
  await button(page).click()
  await page.locator('[data-asks]').click()
  await expect(page.locator('.ubc-menu-ask .danger')).toHaveText('Delete the file')
  await expect(page.locator('.ubc-menu-ask p').first()).toHaveText('Delete the file?')
})

test('the focus in <details> stays when the script comes', async ({ page }) => {
  await start(page)
  for (const [part, expected] of [
    ['a', 'Rename'],
    ['summary', 'Actions'],
  ] as const) {
    await page.locator('ubc-menu').evaluate((el, part) => {
      el.innerHTML =
        '<details open><summary>Actions</summary><ul><li><button name="action" value="copy">Copy</button></li><li><a href="/files/f2/rename">Rename</a></li></ul></details>'
      el.querySelector<HTMLElement>(part)!.focus()
    }, part)
    await settle(page)
    await expect(page.locator('ubc-menu :focus')).toContainText(expected)
    await isOpen(page)
  }
})

test('Delete is last, also when the app wrote it first', async ({ page }) => {
  await start(
    page,
    menu('f2', {
      lines:
        '<li><button name="action" value="delete" data-asks="Sure?">Delete</button></li><li><button name="action" value="copy">Copy</button></li>',
    }),
  )
  await expect(page.locator('ubc-menu li button')).toHaveText(['Copy', 'Delete'])
})

test('Enter in a field of the form asks too, when Delete is the first button', async ({ page }) => {
  await start(
    page,
    menu('f2', {
      fields: '<input name="title" aria-label="Title">',
      lines: '<li><button name="action" value="delete" data-asks="Sure?">Delete</button></li>',
    }),
  )
  await page.getByRole('textbox', { name: 'Title' }).press('Enter')
  await expect(keep(page)).toBeFocused()
  await quiet(page)
  expect(sent).toEqual([])
})

test('Enter in a field that is far from the menu: the question opens in sight, and stays', async ({ page }) => {
  await start(
    page,
    menu('f2', {
      fields: '<input name="title" aria-label="Title"><p id="far">Words</p>',
      lines: '<li><button name="action" value="delete" data-asks="Sure?">Delete</button></li>',
    }),
  )
  await page.locator('#far').evaluate((el) => {
    ;(el as HTMLElement).style.marginBottom = '3000px'
  })
  await page.getByRole('textbox', { name: 'Title' }).press('Enter')
  await expect(keep(page)).toBeFocused()
  await quiet(page)
  await expect(keep(page)).toBeFocused()
  await expect(keep(page)).toBeInViewport({ ratio: 1 })
  await expect(button(page)).toBeInViewport({ ratio: 1 })
  expect(sent).toEqual([])
})

test('the menu closes when its row moves, is hidden or goes', async ({ page }) => {
  await start(page, table('Climate', 'Ice', 'Map'))
  await settle(page)
  const name = 'Actions for Ice'
  const openIt = async () => {
    await button(page, name).click()
    await isOpen(page, name)
    await settle(page)
    await isOpen(page, name)
  }
  const change = (act: string) =>
    page.evaluate((act) => {
      const row = [...document.querySelectorAll('tbody tr')].find((row) =>
        row.textContent.includes('Ice'),
      )! as HTMLElement
      if (act === 'moves') row.parentElement!.append(row)
      if (act === 'is hidden') row.hidden = true
      if (act === 'goes') row.remove()
      if (act === 'is new') row.parentElement!.innerHTML += ''
    }, act)

  await openIt()
  await change('moves')
  await isClosed(page)
  await expect(button(page, name)).toBeFocused()

  await openIt() // the sort and the filter of ubc-table
  await page
    .getByRole('columnheader', { name: 'File' })
    .getByRole('button')
    .evaluate((el) => {
      ;(el as HTMLElement).click()
    })
  await isClosed(page)
  await openIt()
  await page.getByRole('searchbox').evaluate((el) => {
    ;(el as HTMLInputElement).value = 'Map'
    el.dispatchEvent(new Event('input', { bubbles: true, composed: true }))
  })
  await isClosed(page)
  await page.getByRole('searchbox').fill('')

  await openIt() // blocks
  await page.setViewportSize({ width: 340, height: 800 })
  await isClosed(page)
  await page.setViewportSize({ width: 1280, height: 800 })
  await settle(page)

  // The focus is in the list, and its row is not there any more.
  for (const act of ['is hidden', 'is new', 'goes']) {
    await openIt()
    await page.keyboard.press('Home')
    await change(act)
    await isClosed(page)
    await expect.poll(() => page.evaluate(() => document.activeElement!.closest('table') !== null), act).toBe(true)
    await page.evaluate(() => {
      for (const row of document.querySelectorAll('tr')) row.hidden = false
    })
    await page.locator('#field').focus() // the part of the table was only a place to be
    await expect(page.locator('ubc-table [tabindex]:not(.ubc-menu-panel)'), act).toHaveCount(0)
  }
  await expect(page.locator(':popover-open')).toHaveCount(0)
})

test('a menu that leaves the page and comes back hears each press and each change once', async ({ page }) => {
  await start(page)
  await button(page).click()
  await line(page, 'Delete').click()
  await page.evaluate(async () => {
    const form = document.querySelector('#f2')!
    const main = document.querySelector('main')!
    for (let i = 0; i < 2; i++) {
      form.remove()
      await new Promise((done) => requestAnimationFrame(done))
      main.append(form)
    }
  })
  await isClosed(page)
  await settle(page) // it draws once when it comes back, and what follows is a change after that
  await page.locator('ubc-menu [value="copy"]').evaluate((el) => el.setAttribute('disabled', ''))
  await expect(page.locator('ubc-menu [value="copy"]')).toHaveAttribute('aria-disabled', 'true')
  await button(page).click()
  await isOpen(page)
  await line(page, 'Delete').click()
  await read(page)
  await yes(page).click()
  await expect.poll(() => sent).toEqual([`/files/f2 ${asked}`])
  await quiet(page)
  expect(sent).toHaveLength(1)
})

test('the menu sees that its row is hidden, also when its layout does not look', async ({ page }) => {
  await page.addInitScript(() => {
    window.IntersectionObserver = class {
      observe() {}
      disconnect() {}
    } as unknown as typeof IntersectionObserver
  })
  await start(page, table('Climate', 'Ice'))
  await button(page, 'Actions for Ice').click()
  await isOpen(page, 'Actions for Ice')
  await page
    .locator('tbody tr')
    .last()
    .evaluate((el) => {
      ;(el as HTMLElement).hidden = true
    })
  await isClosed(page)
})

test('an app that takes the row away and moves the focus keeps that focus', async ({ page }) => {
  await start(page, table('Climate', 'Ice'))
  await button(page, 'Actions for Ice').click()
  await page.evaluate(() => {
    document.querySelector('ubc-menu [aria-expanded], ubc-menu')!.closest('tbody')!.lastElementChild!.remove()
    document.querySelector('h1')!.focus()
  })
  await settle(page)
  await expect(page.locator('h1')).toBeFocused()
})

test('a form that is not valid, or a stopped submit: the menu closes and works again', async ({ page }) => {
  await start(page, menu('f2', { fields: '<input name="reason" aria-label="Reason" required>' }))
  const reason = page.getByRole('textbox', { name: 'Reason' })
  const remove = async () => {
    await button(page).click()
    await line(page, 'Delete').click()
    await read(page)
    await yes(page).click()
    await isClosed(page)
  }
  await remove()
  await expect(reason).toBeFocused()
  await hideMessage(page)
  await button(page).click()
  await line(page, 'Copy the link').click()
  await isClosed(page)
  await reason.fill('old')
  await page.evaluate(() => addEventListener('submit', (event) => event.preventDefault(), { once: true }))
  await remove()
  await quiet(page)
  expect(sent).toEqual([])
  await button(page).click()
  await line(page, 'Copy the link').click()
  await expect.poll(() => sent).toEqual(['/files/f2 reason=old&action=copy'])
})

test('a clone, and new HTML inside, give one button', async ({ page }) => {
  await start(page)
  await button(page).click()
  await line(page, 'Delete').click()
  await page.locator('form').evaluate((el) => {
    // the menu is open, and it asks
    const copy = el.cloneNode(true) as HTMLElement
    copy.id = 'copy'
    copy.setAttribute('action', '/files/copy')
    el.after(copy)
  })
  await settle(page)
  const copy = page.locator('#copy')
  await expect(copy.locator('ubc-menu > button')).toHaveCount(1)
  await expect(copy.locator('.ubc-menu-panel')).toHaveCount(1)
  await expect(copy.locator('ubc-menu > button')).toHaveAttribute('aria-expanded', 'false')
  await expect(copy.locator('ul, .ubc-menu-ask').filter({ visible: true })).toHaveCount(0)
  await page.keyboard.press('Escape')
  await copy.locator('ubc-menu > button').click()
  await copy.locator('[value="copy"]').click()
  await expect.poll(() => sent).toEqual(['/files/copy action=copy'])

  await copy.evaluate((el) => el.remove())
  await button(page).click()
  await page.locator('ubc-menu').evaluate((el) => {
    el.innerHTML =
      '<details><summary>Manage</summary><ul><li><button name="action" value="new">New</button></li></ul></details>'
  })
  await expect(page.locator('ubc-menu > button')).toHaveText('Manage for Ice core data')
  await isClosed(page)
  await button(page, 'Manage for Ice core data').click()
  await line(page, 'New').click()
  await expect.poll(() => sent.at(-1)).toBe('/files/f2 action=new')
})

test('a list that a person opened before the script stays open', async ({ page }) => {
  await start(page, menu('f2', { attributes: 'id="late"' }).replaceAll('ubc-menu', 'x-menu'))
  await page.evaluate(() => {
    const old = document.querySelector('x-menu')!
    const fresh = document.createElement('div')
    fresh.innerHTML = old.outerHTML.replaceAll('x-menu', 'ubc-menu').replace('<details>', '<details open>')
    fresh.innerHTML = fresh.innerHTML.replace('Ice core data', 'Another') + fresh.innerHTML // two are open, and one can be
    old.replaceWith(...fresh.childNodes)
  })
  await isOpen(page)
  await expect(line(page, 'Rename')).toHaveCount(1)
  await isOpen(page)
  await expect(page.locator('ubc-menu > [aria-expanded="true"]')).toHaveCount(1)
})

test('200 menus: the page is ready in under 300 ms more, and one listener on the window at most', async ({ page }) => {
  await start(page)
  const rows = Array.from({ length: 200 }, (_, i) => menu(`g${i}`, { about: `File ${i}` })).join('')
  const cost = await page.evaluate(async (rows) => {
    const frame = () => new Promise((done) => requestAnimationFrame(done))
    const main = document.querySelector('main')!
    const time = async (html: string) => {
      const from = performance.now()
      main.innerHTML = html
      await frame()
      await frame()
      void main.offsetHeight
      return performance.now() - from
    }
    let listeners = 0
    const add = window.addEventListener
    window.addEventListener = function (this: Window, ...all: Parameters<typeof add>) {
      listeners++
      return add.apply(this ?? window, all)
    } as typeof add
    const more: number[] = []
    for (let i = 0; i < 3; i++) more.push(-(await time(rows.replaceAll('ubc-menu', 'x-menu'))) + (await time(rows)))
    return { more: Math.min(...more), listeners }
  }, rows)
  expect(cost.more).toBeLessThan(300)
  expect(cost.listeners).toBeLessThanOrEqual(1)
  await expect(page.locator('ubc-menu > button')).toHaveCount(200)
  await expect(button(page, 'Actions for File 199')).toHaveCount(1)
})

test('hostile words in about and in the question show as words', async ({ page }) => {
  const bad = '<img src=x onerror=console.log(1)> "&'
  await start(page, menu('f2', { about: bad, asks: bad }))
  await button(page, `Actions for ${bad}`).click()
  await expect(page.locator('.ubc-menu-head h2')).toHaveText(bad)
  await line(page, 'Delete').click()
  await expect(page.locator('.ubc-menu-ask p').first()).toHaveText(bad)
  await expect(page.locator('ubc-menu img')).toHaveCount(0)
  expect(said).toEqual([])
})

test('an unknown layout warns once and gives sheet', async ({ page }) => {
  await start(page, menu('f2', { attributes: 'layout="wheel"' }))
  await expect(page.locator('.ubc-menu-panel')).toHaveAttribute('data-layout', 'sheet')
  await page.locator('ubc-menu').evaluate((el) => {
    el.setAttribute('close', 'Shut')
  })
  await settle(page)
  expect(said).toHaveLength(1)
  expect(said[0]).toMatch(/wheel.*sheet, card, strip/s)
  for (const layout of ['card', 'strip', 'sheet']) {
    await page.locator('ubc-menu').evaluate((el, layout) => {
      el.setAttribute('layout', layout)
    }, layout)
    await expect(page.locator('.ubc-menu-panel')).toHaveAttribute('data-layout', layout)
    await button(page).click()
    await expect(line(page, 'Rename')).toBeVisible()
    await page.keyboard.press('Escape')
    await isClosed(page)
  }
})

test('follow: below the button, or above, or beside, inside the window, and lost when the button is out of sight', async ({
  page,
}) => {
  await open(page, 'examples/app/smallest.html')
  await page.setViewportSize({ width: 800, height: 600 })
  const at = await page.evaluate(async () => {
    const { follow } = (await import('/src/menu/place.ts' as string)) as typeof import('../src/menu/place.ts')
    const frame = () => new Promise((done) => requestAnimationFrame(() => requestAnimationFrame(done)))
    document.body.innerHTML = '<div id="box"><button>B</button></div><div id="panel" popover="manual"></div>'
    const [box, button, panel] = ['#box', 'button', '#panel'].map(
      (each) => document.querySelector<HTMLElement>(each)!,
    ) as [HTMLElement, HTMLElement, HTMLElement]
    Object.assign(box.style, { position: 'absolute', inset: '0 0 auto', height: '3000px' })
    Object.assign(button.style, { position: 'absolute', width: '100px', height: '48px' })
    const seen: Record<string, unknown> = {}
    let lost = 0
    const look = async (name: string, left: number, top: number, height: number, dir = 'ltr') => {
      document.documentElement.dir = dir
      Object.assign(button.style, { left: `${left}px`, top: `${top}px` })
      panel.innerHTML = '<div></div>'
      Object.assign((panel.firstElementChild as HTMLElement).style, { width: '200px', height: `${height}px` })
      Object.assign(panel.style, { padding: '0', border: '0' })
      panel.showPopover()
      const { stop } = follow(button, panel, () => {
        lost++
      })
      await frame()
      const [b, p] = [button.getBoundingClientRect(), panel.getBoundingClientRect()]
      seen[name] = {
        side: panel.dataset.side,
        x: p.left - b.left,
        y: p.top - b.top,
        isIn: p.top >= 8 && p.left >= 8 && p.bottom <= innerHeight - 8 && p.right <= innerWidth - 8,
      }
      stop()
      panel.hidePopover()
    }
    await look('below', 20, 20, 200)
    await look('at the right edge', 690, 20, 200)
    await look('above', 20, 500, 200)
    await look('beside', 20, 280, 400)
    await look('too high', 20, 200, 900)
    await look('right to left', 400, 20, 200, 'rtl')
    document.documentElement.dir = 'ltr'
    // It follows the button, and says once that the button is gone.
    Object.assign(button.style, { left: '20px', top: '100px' })
    panel.showPopover()
    const { stop } = follow(button, panel, () => {
      lost++
    })
    await frame()
    const before = panel.getBoundingClientRect().top - button.getBoundingClientRect().top
    scrollTo(0, 60)
    await frame()
    const after = panel.getBoundingClientRect().top - button.getBoundingClientRect().top
    const early = lost
    scrollTo(0, 1500)
    await frame()
    await frame()
    stop()
    return { seen, still: Math.abs(before - after) < 1, early, lost }
  })
  expect(at).toEqual({
    seen: {
      below: { side: 'below', x: 0, y: 56, isIn: true },
      'at the right edge': { side: 'below', x: -100, y: 56, isIn: true },
      above: { side: 'above', x: 0, y: -208, isIn: true },
      beside: { side: 'beside', x: 108, y: expect.any(Number), isIn: true },
      'right to left': { side: 'below', x: -100, y: 56, isIn: true },
      'too high': expect.objectContaining({ isIn: true }),
    },
    still: true,
    early: 0,
    lost: 1,
  })
})
