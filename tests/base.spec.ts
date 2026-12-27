import { execFile, execFileSync, spawnSync } from 'node:child_process'
import { existsSync } from 'node:fs'
import { cp, mkdir, readFile, symlink, writeFile } from 'node:fs/promises'
import { createServer, type IncomingMessage, type ServerResponse } from 'node:http'
import type { AddressInfo } from 'node:net'
import { isAbsolute, join } from 'node:path'
import { expect, test, type Page } from '@playwright/test'
import type { TestTally } from './base/elements.ts'
import { open, policy } from './open.ts'

const root = new URL('../', import.meta.url).pathname
const load = (page: Page, query = '') => page.addScriptTag({ url: `/tests/base/elements.ts${query}`, type: 'module' })
const frame = (page: Page) =>
  page.evaluate(() => new Promise<void>((done) => requestAnimationFrame(() => requestAnimationFrame(() => done()))))

let said: string[]
test.beforeEach(async ({ page }) => {
  said = []
  page.on('console', (message) => said.push(message.text()))
  page.on('pageerror', (error) => said.push(error.message))
  await open(page, 'tests/base/index.html')
})

test.describe('drawing', () => {
  test('20 changes in one task draw once, with the last data', async ({ page }) => {
    await load(page)
    await frame(page)
    const [before, sync] = await page.evaluate(() => {
      const el = document.querySelector<TestTally>('test-tally')!
      const start = el.renders
      for (let i = 1; i <= 20; i++) el.rows = [{ id: 'a', label: `change ${i}` }]
      el.setAttribute('unit', 'people')
      return [start, el.renders]
    })
    expect(before).toBe(1)
    expect(sync).toBe(before)
    await frame(page)
    expect(await page.locator('test-tally').evaluate((el: TestTally) => el.renders)).toBe(2)
    await expect(page.locator('test-tally li')).toHaveText('change 20')
    await expect(page.locator('test-tally p')).toHaveText('30 people')
  })

  test('a page that gets no frames, as in a background tab, asks once and then draws the last data', async ({
    page,
  }) => {
    await load(page)
    await frame(page)
    const seen = await page.evaluate(async () => {
      const el = document.querySelector<TestTally>('test-tally')!
      const held: FrameRequestCallback[] = []
      window.requestAnimationFrame = (callback) => held.push(callback)
      for (let i = 1; i <= 5; i++) {
        el.rows = [{ id: 'a', label: `change ${i}` }]
        await new Promise((done) => setTimeout(done, 5))
      }
      const asked = held.length
      held.forEach((callback) => callback(0))
      return { asked, renders: el.renders, text: el.shadowRoot.querySelector('li')!.textContent }
    })
    expect(seen).toEqual({ asked: 1, renders: 2, text: 'change 5' })
  })

  test('a page in the background gets no frames, and still draws at once, once for many changes', async ({ page }) => {
    await load(page)
    await frame(page)
    const seen = await page.evaluate(async () => {
      const el = document.querySelector<TestTally>('test-tally')!
      const words = () => el.shadowRoot.querySelector('li')!.textContent
      const turn = (isHidden: boolean) => {
        Object.defineProperty(document, 'hidden', { value: isHidden, configurable: true })
        document.dispatchEvent(new Event('visibilitychange'))
      }
      const held: FrameRequestCallback[] = []
      window.requestAnimationFrame = (callback) => held.push(callback)
      const before = el.renders
      document.body.append(Object.assign(document.createElement('test-tally'), { breaks: true })) // an error in one does not stop the next
      el.rows = [{ id: 'a', label: 'asked before it went to the background' }]
      turn(true)
      await Promise.resolve()
      const seen = [[words(), el.renders - before]]
      for (let i = 1; i <= 20; i++) el.rows = [{ id: 'a', label: `change ${i}` }]
      await Promise.resolve()
      seen.push([words(), el.renders - before])
      turn(false)
      held.forEach((callback) => callback(0))
      seen.push([words(), el.renders - before])
      el.rows = [{ id: 'a', label: 'seen again' }]
      await Promise.resolve()
      seen.push([words(), held.length]) // it waits for a frame again: the third, after its first and the one of the element that breaks
      return seen
    })
    expect(seen).toEqual([
      ['asked before it went to the background', 1],
      ['change 20', 2],
      ['change 20', 2],
      ['change 20', 3],
    ])
  })

  test('an element that is off the page does not draw, and draws the last data when it returns', async ({ page }) => {
    await load(page)
    await frame(page)
    await page.evaluate(() => {
      const el = document.querySelector<TestTally>('test-tally')!
      el.rows = [{ id: 'a', label: 'while on the page' }]
      el.remove()
      el.rows = [{ id: 'a', label: 'while off the page' }]
      Object.assign(window, { away: el })
    })
    await frame(page)
    expect(await page.evaluate(() => (window as unknown as { away: TestTally }).away.renders)).toBe(1)
    await page.evaluate(() => document.body.append((window as unknown as { away: TestTally }).away))
    await expect(page.locator('test-tally li')).toHaveText('while off the page')
  })

  test('an error in one drawing does not stop the next', async ({ page }) => {
    await load(page)
    await page.locator('test-tally').evaluate((el: TestTally) => {
      el.breaks = true
      el.rows = []
    })
    await frame(page)
    expect(said.join()).toContain('broken on purpose')
    await page.locator('test-tally').evaluate((el: TestTally) => {
      el.breaks = false
      el.rows = [{ id: 'a', label: 'well again' }]
    })
    await expect(page.locator('test-tally li')).toHaveText('well again')
  })
})

test.describe('properties', () => {
  test('one that is set before the element is defined is kept, and goes through the setter', async ({ page }) => {
    await page.evaluate(() => {
      document.querySelector<TestTally>('test-tally')!.rows = [{ id: 'a', label: 'early' }]
    })
    await load(page)
    await expect(page.locator('test-tally li')).toHaveText('early')
    await page.evaluate(() => {
      document.querySelector<TestTally>('test-tally')!.rows = [{ id: 'a', label: 'later' }]
    })
    await expect(page.locator('test-tally li')).toHaveText('later')
  })

  test('bad data is refused with one warning, early or late, and the last good data stays', async ({ page }) => {
    await page.evaluate(() => {
      Object.assign(document.querySelector('test-tally')!, { rows: 'early and wrong' })
    })
    await load(page)
    await frame(page)
    expect(await page.locator('test-tally').evaluate((el: TestTally) => el.rows)).toEqual([])
    await page.locator('test-tally').evaluate((el: TestTally) => {
      el.rows = [{ id: 'a', label: 'good' }]
      for (const bad of [null, {}, [null], [{ id: 1 }]]) Object.assign(el, { rows: bad })
    })
    await expect(page.locator('test-tally li')).toHaveText('good')
    expect(said).toHaveLength(1)
    expect(said[0]).toContain('<test-tally> rows must be a list of { id: string, label: string }.')
  })
})

test.describe('attributes', () => {
  test('an unknown one warns once, and the warning gives the nearest real one and the right form', async ({ page }) => {
    await page.locator('test-tally').evaluate((el) => {
      el.setAttribute('totl', '30')
      el.setAttribute('signin', '')
    })
    await load(page)
    await frame(page)
    expect(said).toHaveLength(2)
    expect(said[0]).toContain(
      '<test-tally> has no attribute "totl". The nearest is "total": write <test-tally total="…">.',
    )
    expect(said[1]).toContain(
      '<test-tally> has no attribute "signin". The nearest is "sign-in": write <test-tally sign-in>.',
    )

    await page.locator('test-tally').evaluate((el) => {
      el.setAttribute('totl', '31')
      el.setAttribute('units', 'people')
      const parent = el.parentElement!
      el.remove()
      parent.append(el)
    })
    await frame(page)
    expect(said).toHaveLength(3)
    expect(said[2]).toContain('has no attribute "units". The nearest is "unit": write <test-tally unit="…">.')
  })

  test('when none is near, the warning gives them all and does not suggest a wrong one', async ({ page }) => {
    await load(page)
    await page.evaluate(() => {
      const plain = document.createElement('test-plain')
      plain.setAttribute('colour', 'red')
      document.querySelector('test-tally')!.setAttribute('colour', 'red')
      document.body.append(plain)
    })
    await frame(page)
    expect(said).toHaveLength(2)
    expect(said.find((text) => text.includes('<test-tally>'))).toContain(
      'has no attribute "colour". It has: total, unit, sign-in, wide.',
    )
    expect(said.find((text) => text.includes('<test-plain>'))).toContain(
      'has no attribute "colour". It has none of its own.',
    )
  })

  test('data that is written as an attribute says that it is a property', async ({ page }) => {
    await page.locator('test-tally').evaluate((el) => {
      el.setAttribute('rows', '[{"id":"a"}]')
    })
    await load(page)
    await frame(page)
    expect(said).toHaveLength(1)
    expect(said[0]).toContain('<test-tally> rows is a property: set it in a script.')
  })

  test('the attributes of other libraries do not warn', async ({ page }) => {
    await page.locator('test-tally').evaluate((el) => {
      const names = [
        'hx-get',
        'x-data',
        'x-on:click',
        'v-cloak',
        'ng-version',
        '_nghost-abc-c1',
        '_ngcontent-ng-c2',
        ':total',
        '@click',
      ]
      const html = document.createElement('template')
      html.innerHTML = `<i ${names.map((name) => `${name}="1"`).join(' ')}></i>` // only the parser takes a name such as @click
      for (const each of [...html.content.firstElementChild!.attributes]) el.setAttributeNode(each.cloneNode() as Attr)
      if (el.attributes.length !== names.length + 1) throw new Error('an attribute is not there')
    })
    await load(page)
    await frame(page)
    expect(said).toEqual([])
  })

  test('a word that only begins like an event handler warns', async ({ page }) => {
    await page.locator('test-tally').evaluate((el) => {
      el.setAttribute('one', '')
      el.setAttribute('only', '')
    })
    await load(page)
    await frame(page)
    expect(said).toHaveLength(2)
    expect(said[0]).toContain('<test-tally> has no attribute "one".')
    expect(said[1]).toContain('<test-tally> has no attribute "only".')
  })

  test('its own, and those of every HTML element, do not warn', async ({ page }) => {
    await page.locator('test-tally').evaluate((el) => {
      for (const name of [
        'unit',
        'sign-in',
        'id',
        'class',
        'slot',
        'part',
        'exportparts',
        'role',
        'title',
        'lang',
        'xml:lang',
        'dir',
        'hidden',
        'inert',
        'tabindex',
        'accesskey',
        'autofocus',
        'contenteditable',
        'draggable',
        'enterkeyhint',
        'inputmode',
        'is',
        'itemprop',
        'itemscope',
        'nonce',
        'popover',
        'spellcheck',
        'translate',
        'aria-label',
        'data-any',
      ])
        el.setAttribute(name, '')
    })
    await load(page)
    await page.locator('test-tally').evaluate((el) => {
      for (const name of ['aria-busy', 'data-more', 'style', 'onclick', 'ontouchstart']) el.setAttribute(name, '')
    })
    await frame(page)
    // The policy refuses the style and onclick attributes, and the browser says so. That is not the matter here.
    expect(said.filter((text) => text.includes('has no attribute'))).toEqual([])
  })
})

test.describe('a setting as a property', () => {
  const tally = (page: Page) => page.locator('test-tally')

  test('does what the attribute does: true, false, nothing, a number and text', async ({ page }) => {
    await load(page)
    const read = await tally(page).evaluate((el: TestTally) => {
      const seen: unknown[] = []
      for (const value of [100, 'many', 0, '', true, false, 7, null, 7, undefined]) {
        el.total = value as number
        seen.push([el.getAttribute('total'), el.total])
      }
      for (const value of [true, false, '', null, 'false', true, 0, 1, '0', true, 0n]) {
        el.wide = value as boolean
        seen.push([el.getAttribute('wide'), el.wide])
      }
      el.signIn = '/login'
      return [...seen, el.getAttribute('sign-in'), el.signIn]
    })
    expect(read).toEqual([
      ['100', '100'],
      ['many', 'many'],
      ['0', '0'],
      ['', ''],
      ['', ''],
      [null, null],
      ['7', '7'],
      [null, null],
      ['7', '7'],
      [null, null],
      ['', true],
      [null, false],
      ['', true],
      [null, false],
      ['false', false],
      ['', true],
      [null, false],
      ['1', true],
      ['0', false],
      ['', true],
      [null, false],
      '/login',
      '/login',
    ])
    await tally(page).evaluate((el: TestTally) => {
      el.total = 12
      el.unit = 'people'
    })
    await expect(page.locator('test-tally p')).toHaveText('12 people')
  })

  test('that is set before the element is defined is kept, and draws once', async ({ page }) => {
    await tally(page).evaluate((el: TestTally) => {
      Object.assign(el, { total: 5, unit: 'votes', signIn: '/in', wide: true })
    })
    await load(page)
    await frame(page)
    await expect(page.locator('test-tally p')).toHaveText('5 votes')
    await expect(page.locator('test-tally ul')).toHaveClass('wide')
    expect(
      await tally(page).evaluate((el: TestTally) => [
        el.getAttribute('sign-in'),
        Object.keys(el).filter((name) => name !== 'renders' && name !== 'breaks'),
        el.renders,
      ]),
    ).toEqual(['/in', [], 1])
    await tally(page).evaluate((el: TestTally) => {
      el.total = 6
    })
    await expect(page.locator('test-tally p')).toHaveText('6 votes')
    expect(said).toEqual([])
  })

  test('with the value that it has writes nothing', async ({ page }) => {
    await load(page)
    await frame(page) // the first drawing, or else both are one
    await tally(page).evaluate((el: TestTally) => {
      el.total = 5
      el.wide = true
    })
    await frame(page)
    expect(
      await tally(page).evaluate(async (el: TestTally) => {
        const before = el.renders
        const seen = new MutationObserver(() => {})
        seen.observe(el, { attributes: true })
        el.setAttribute('wide', 'wide') // another way to write it
        seen.takeRecords()
        for (let i = 0; i < 20; i++) Object.assign(el, { total: 5, wide: true, signIn: undefined })
        return [seen.takeRecords().length, el.getAttribute('wide'), before]
      }),
    ).toEqual([0, 'wide', 2])
  })
})

test.describe('a setting that is on or off', () => {
  test('is off with "false", and one warning says how to write that', async ({ page }) => {
    await load(page)
    await page.locator('test-tally').evaluate((el) => {
      el.setAttribute('wide', 'false')
    })
    await frame(page)
    await expect(page.locator('test-tally ul')).not.toHaveClass('wide')
    await page.locator('test-tally').evaluate((el) => {
      el.setAttribute('wide', ' FALSE ')
    })
    await frame(page)
    await expect(page.locator('test-tally ul')).not.toHaveClass('wide')
    expect(said).toHaveLength(1)
    expect(said[0]).toContain('<test-tally> has wide="false", so it is off. To turn it off, remove the attribute.')
    for (const value of ['', 'wide', 'true']) {
      await page.locator('test-tally').evaluate((el, value) => {
        el.setAttribute('wide', value)
      }, value)
      await frame(page)
      await expect(page.locator('test-tally ul')).toHaveClass('wide')
    }
    expect(said).toHaveLength(1)
  })

  test('is off with "0" too, because a database can give 0 for false', async ({ page }) => {
    await page.locator('test-tally').evaluate((el) => {
      el.setAttribute('wide', '0')
      el.setAttribute('total', '0')
    })
    await load(page)
    await frame(page)
    await expect(page.locator('test-tally ul')).not.toHaveClass('wide')
    await expect(page.locator('test-tally p')).toHaveText('0 null')
    expect(said).toHaveLength(1)
    expect(said[0]).toContain('<test-tally> has wide="0", so it is off. To turn it off, remove the attribute.')
  })
})

test('an event bubbles out of a shadow root, and send says when a listener prevented it', async ({ page }) => {
  await load(page)
  expect(
    await page.evaluate(() => {
      const host = document.body.appendChild(document.createElement('div'))
      const el = document.createElement('test-tally') as TestTally
      host.attachShadow({ mode: 'open' }).append(el)
      const got: unknown[] = [el.press()]
      document.addEventListener(
        'ubc-press',
        (event) => {
          got.push((event as CustomEvent).detail)
          event.preventDefault()
        },
        { once: true },
      )
      got.push(el.press())
      return got
    }),
  ).toEqual([true, { id: 'one' }, false])
})

test('loading the script twice does nothing', async ({ page }) => {
  await load(page)
  const first = await page.evaluateHandle(() => customElements.get('test-tally'))
  await load(page, '?again')
  await frame(page)
  expect(await page.evaluate((was) => customElements.get('test-tally') === was, first)).toBe(true)
  expect(await page.locator('test-tally').evaluate((el: TestTally) => el.renders)).toBe(1)
  expect(said).toEqual([])
})

test('styles are one shared sheet for each class, and the strict policy refuses nothing', async ({ page }) => {
  await load(page)
  await frame(page)
  const seen = await page.evaluate(() => {
    const [one, two, plain] = ['test-tally', 'test-tally', 'test-plain'].map(
      (tag) => document.body.appendChild(document.createElement(tag)).shadowRoot!,
    )
    return {
      shared: one!.adoptedStyleSheets.length === 1 && one!.adoptedStyleSheets[0] === two!.adoptedStyleSheets[0],
      own: one!.adoptedStyleSheets[0] !== plain!.adoptedStyleSheets[0],
      color: getComputedStyle(one!.host).color,
      inline: document.querySelectorAll('style, [style]').length + one!.querySelectorAll('style, [style]').length,
    }
  })
  expect(seen).toEqual({ shared: true, own: true, color: 'rgb(1, 2, 3)', inline: 0 })
  expect(said).toEqual([])
})

test('`hidden` hides an element and the parts inside it, whatever display they have', async ({ page }) => {
  await load(page)
  const display = () => page.locator('test-tally').evaluate((el) => getComputedStyle(el).display)
  expect(await display()).toBe('flex')
  await page.locator('test-tally').evaluate((el: HTMLElement) => {
    el.hidden = true
  })
  expect(await display()).toBe('none')
  await page.locator('test-tally').evaluate((el) => el.setAttribute('hidden', 'until-found'))
  expect(await display()).toBe('flex')
  expect(
    await page.locator('test-tally').evaluate((el) => {
      const part = el.shadowRoot!.querySelector('ul')!
      const sheet = new CSSStyleSheet()
      sheet.replaceSync('ul { display: grid }')
      el.shadowRoot!.adoptedStyleSheets.push(sheet)
      part.hidden = true
      return getComputedStyle(part).display
    }),
  ).toBe('none')
})

test('the focus shows without theme.css, and takes the colour of the theme with it', async ({ page }) => {
  await load(page)
  await page.locator('test-tally').evaluate((el: TestTally) => {
    el.rows = [{ id: 'a', label: 'row a' }]
  })
  const input = page.locator('test-tally input')
  await input.focus()
  const ring = () =>
    input.evaluate((el) => {
      const { outlineStyle, outlineWidth, outlineColor } = getComputedStyle(el)
      return [outlineStyle, outlineWidth, outlineColor]
    })
  expect(await ring()).toEqual(['solid', '3px', 'rgb(0, 0, 0)'])
  await page.evaluate(() => document.documentElement.style.setProperty('--ubc-color-focus', 'rgb(4, 5, 6)'))
  expect(await ring()).toEqual(['solid', '3px', 'rgb(4, 5, 6)'])
})

test.describe('drawing a list again', () => {
  const draw = (page: Page, ids: string) =>
    page.locator('test-tally').evaluate(async (el: TestTally, all) => {
      el.rows = [...all].map((id) => ({ id, label: `row ${id}` }))
      await new Promise<void>((done) => requestAnimationFrame(() => requestAnimationFrame(() => done())))
      return [...el.shadowRoot.querySelectorAll('li span')].map((span) => span.textContent.at(-1)).join('')
    }, ids)

  test('keeps the focus, the selection and the scroll position, in any order', async ({ page }) => {
    await load(page)
    await draw(page, 'abcdefgh')
    await page.locator('test-tally').evaluate((el: TestTally) => {
      const input = el.shadowRoot.querySelectorAll('input')[3]!
      input.value = 'half an answer'
      input.focus()
      input.setSelectionRange(5, 7)
      el.shadowRoot.querySelector('ul')!.scrollTop = 90
      Object.assign(window, { blurs: 0 })
      input.addEventListener('blur', () => {
        ;(window as unknown as { blurs: number }).blurs++
      })
    })
    const state = () =>
      page.locator('test-tally').evaluate((el: TestTally) => {
        const input = el.shadowRoot.activeElement as HTMLInputElement
        return [
          input?.value,
          input?.selectionStart,
          input?.selectionEnd,
          input?.parentElement!.textContent,
          (window as unknown as { blurs: number }).blurs,
        ]
      })
    const kept = ['half an answer', 5, 7, 'row d', 0]
    // Where the row is on the screen. The browser changes scrollTop when rows go in front of it, so that it stays there.
    const seen = () =>
      page
        .locator('test-tally')
        .evaluate(
          (el: TestTally) =>
            el.shadowRoot.activeElement!.parentElement!.getBoundingClientRect().top -
            el.shadowRoot.querySelector('ul')!.getBoundingClientRect().top,
        )
    const at = await seen()
    expect(at).toBe(30)
    for (const order of ['abcdefghi', 'ihgfedcba', 'adbcefghi', 'xabcydefgh']) {
      expect(await draw(page, order)).toBe(order)
      expect(await seen(), order).toBe(at)
      expect(await state(), order).toEqual(kept)
    }
    // These are too short to scroll.
    for (const order of ['d', 'zdy']) {
      expect(await draw(page, order)).toBe(order)
      expect(await state(), order).toEqual(kept)
    }
    expect(await draw(page, '')).toBe('')
  })

  test('keeps words that a person selected, when they did not change', async ({ page }) => {
    await load(page)
    await draw(page, 'ab')
    const selected = () => page.evaluate(() => getSelection()!.toString())
    await page.locator('test-tally').evaluate((el: TestTally) => {
      const words = el.shadowRoot.querySelector('span')!.firstChild!
      getSelection()!.setBaseAndExtent(words, 1, words, 4)
    })
    expect(await selected()).toBe('ow ')
    await page.locator('test-tally').evaluate((el: TestTally) => {
      el.rows = [
        { id: 'a', label: 'row a' },
        { id: 'b', label: 'new words' },
        { id: 'c', label: 'row c' },
      ]
    })
    await expect(page.locator('test-tally span').nth(1)).toHaveText('new words')
    expect(await selected()).toBe('ow ')
  })

  test('moves as few children as it can, and never the one that has the focus', async ({ page }) => {
    await load(page)
    /** Goes from one order to another, and returns the rows that moved. */
    const moved = async (from: string, to: string, focus?: string) => {
      await draw(page, '')
      await draw(page, from)
      await page.locator('test-tally').evaluate((el: TestTally, focus) => {
        el.shadowRoot.querySelector<HTMLElement>(`[data-key="${focus}"] input`)?.focus()
        const keys: string[] = []
        const watcher = new MutationObserver((records) => {
          for (const { removedNodes } of records)
            for (const node of removedNodes) keys.push((node as HTMLElement).dataset.key!)
        })
        watcher.observe(el.shadowRoot.querySelector('ul')!, { childList: true })
        Object.assign(window, { keys, watcher })
      }, focus)
      expect(await draw(page, to)).toBe(to)
      return page.evaluate(() => {
        const { keys, watcher } = window as unknown as { keys: string[]; watcher: MutationObserver }
        watcher.disconnect()
        return keys.sort().join('')
      })
    }
    expect(await moved('abc', 'bca')).toBe('a')
    expect(await moved('abc', 'cab')).toBe('c')
    expect(await moved('abcdef', 'xbcaefyd')).toBe('ad')
    expect(await moved('abcdef', 'abcdef')).toBe('')
    expect(await moved('abc', 'bca', 'a')).toBe('bc')
    expect(await moved('abcdef', 'bcdeaf', 'c')).toBe('a')
    expect(await moved('abcd', 'dcba', 'b')).toBe('acd')
  })

  test('a reorder keeps the words that a person selected in a row that does not need to move', async ({ page }) => {
    await load(page)
    await draw(page, 'abc')
    await page.locator('test-tally').evaluate((el: TestTally) => {
      const words = el.shadowRoot.querySelectorAll('span')[1]!.firstChild!
      getSelection()!.setBaseAndExtent(words, 1, words, 4)
    })
    expect(await draw(page, 'bca')).toBe('bca')
    expect(await page.evaluate(() => getSelection()!.toString())).toBe('ow ')
  })

  test('makes a child from its key alone, also when two items have that key', async ({ page }) => {
    await load(page)
    await draw(page, 'aba')
    expect(await page.locator('test-tally li').evaluateAll((all) => all.map((item) => item.dataset.key))).toEqual([
      'a',
      'b',
      'a',
    ])
  })

  test('draws both of two items that have the same key', async ({ page }) => {
    await load(page)
    expect(await draw(page, 'aba')).toBe('aba')
    expect(await draw(page, 'aab')).toBe('aab')
  })
})

test('the build removes old files, and every file stays readable while it runs', async ({ browserName }) => {
  test.skip(browserName !== 'chromium', 'it opens no page')
  const old = `${root}dist/removed-element.js`
  await writeFile(old, '')
  let running = true
  const build = new Promise<void>((done, fail) =>
    execFile('npm', ['run', 'build'], { cwd: root }, (error) => (error ? fail(error) : done())),
  ).finally(() => {
    running = false
  })
  const reads = (async () => {
    while (running)
      for (const file of ['ubc.js', 'prose.js', 'node.js', 'theme.css', 'scripts/check-theme.js'])
        expect((await readFile(`${root}dist/${file}`)).length, file).toBeGreaterThan(0)
  })()
  await Promise.all([build, reads])
  expect(existsSync(old)).toBe(false)
})

test('a build with no tsc says so', async ({ browserName }, info) => {
  test.skip(browserName !== 'chromium', 'it opens no page')
  const copy = info.outputPath('repository')
  await mkdir(join(copy, 'node_modules/@esbuild'), { recursive: true })
  for (const folder of ['scripts', 'src']) await cp(join(root, folder), join(copy, folder), { recursive: true }) // the build imports from both
  await symlink(join(root, 'node_modules/esbuild'), join(copy, 'node_modules/esbuild'))
  const { status, stderr } = spawnSync(process.execPath, ['scripts/build.ts'], { cwd: copy, encoding: 'utf8' })
  expect(status).toBe(1)
  expect(stderr).toMatch(/ENOENT[\s\S]*tsc/)
})

test('a server can serve the built files from assetsDir, and ubc.js loads alone', async ({ page }) => {
  // A real server and a real import by name, as in an app.
  const assetsDir = execFileSync(
    process.execPath,
    ['--input-type=module', '-e', `import { assetsDir } from 'ubc-web-components'; process.stdout.write(assetsDir)`],
    { cwd: root, encoding: 'utf8' },
  )
  expect(isAbsolute(assetsDir)).toBe(true)
  const missing: string[] = []
  const answerTo = async (request: IncomingMessage, response: ServerResponse) => {
    const { pathname } = new URL(request.url!, 'http://localhost')
    response.setHeader('content-security-policy', policy)
    if (pathname === '/') {
      response.setHeader('content-type', 'text/html')
      return response.end(
        '<!doctype html><link rel="stylesheet" href="/ui/theme.css"><script type="module" src="/ui/ubc.js"></script><script type="module" src="/ui/ubc.js?again"></script>',
      )
    }
    const file = pathname.startsWith('/ui/')
      ? await readFile(join(assetsDir, pathname.slice(4))).catch(() => null)
      : null
    if (!file) missing.push(pathname)
    response.setHeader('content-type', pathname.endsWith('.css') ? 'text/css' : 'text/javascript')
    response.writeHead(file ? 200 : 404).end(file)
  }
  const server = createServer((request, response) => void answerTo(request, response))
  await new Promise<void>((done) => server.listen(0, '127.0.0.1', done))
  try {
    const { port } = server.address() as AddressInfo
    expect(port < 7100 || port > 7199).toBe(true)
    const answer = page.waitForResponse((response) => response.url().endsWith('/ui/ubc.js?again'))
    await page.goto(`http://127.0.0.1:${port}/`)
    expect((await answer).ok()).toBe(true)
    expect(await page.evaluate(() => getComputedStyle(document.documentElement).getPropertyValue('--ubc-radius'))).toBe(
      '0.25rem',
    )
    // Each address runs the whole script, so it has run twice here. The elements of the first one work.
    await page.evaluate(() => {
      document.body.append(Object.assign(document.createElement('ubc-chart'), { rows: [{ label: 'Ozone', count: 1 }] }))
    })
    await expect(page.getByText('Ozone')).toHaveCount(1)
    expect(missing.filter((path) => path !== '/favicon.ico')).toEqual([])
    expect(said).toEqual([])
  } finally {
    server.closeAllConnections()
    server.close()
  }
})

test('an element that moves to the document of a frame keeps its look', async ({ page }) => {
  await open(page, 'examples/app/smallest.html')
  const look = await page.evaluate(async () => {
    const frame = document.body.appendChild(document.createElement('iframe'))
    const message = document.createElement('ubc-message')
    message.textContent = 'Saved'
    document.body.append(message)
    await new Promise((done) => requestAnimationFrame(() => requestAnimationFrame(done)))
    frame.contentDocument!.body.append(message)
    const voice = message.shadowRoot.querySelector('.voice')!
    return {
      sheets: message.shadowRoot.adoptedStyleSheets.length,
      position: frame.contentWindow!.getComputedStyle(voice).position,
    }
  })
  expect(look).toEqual({ sheets: 1, position: 'absolute' })
})
