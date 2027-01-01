// The settings of each element, as attributes and as properties.
import { expect, test, type Page } from '@playwright/test'
import { extrasReady } from './open.ts'
import { listen, settle, visit } from './pages.ts'

/** Each setting, with a value that is good for it. */
const settings: Record<string, Record<string, unknown>> = {
  'ubc-app': {
    name: 'Quiz',
    person: 'Ada',
    'sign-in': '/in',
    'sign-out': '/out',
    layout: 'side',
    'bar-place': 'end',
    'bar-look': 'filled',
    menu: 'over',
    'aside-name': 'Help',
  },
  'ubc-stage': { scheme: 'dark' },
  'ubc-chart': { total: 40, unit: 'votes' },
  'ubc-cards': { moderate: true, unit: 'questions' },
  'ubc-table': { sortable: true, filter: true, download: '/all.csv', wide: true },
  'ubc-message': { kind: 'failed' },
  'ubc-choice': { name: 'gas', kind: 'many', required: true, layout: 'tiles', max: 2 },
  'ubc-writing': { name: 'why', max: 90, keep: 'week-3', layout: 'line' },
}
const camel = (name: string) => name.replace(/-(\w)/g, (_, letter: string) => letter.toUpperCase())

const blank = 'examples/app/smallest.html'
const put = async (page: Page, html: string) => {
  await page.evaluate((html) => {
    document.body.innerHTML = html
  }, html)
  await extrasReady(page)
  await settle(page)
}
const inside: Record<string, string> = {
  'ubc-app': '<h1>Quiz</h1>',
  'ubc-stage': '<h1 slot="title">Which gas?</h1><p>Ozone</p>',
  'ubc-chart': '<table><tr><th scope="row">Ozone</th><td>10</td></tr></table>',
  'ubc-cards': '',
  'ubc-table':
    '<table><thead><tr><th>Name</th><th>Grade</th></tr></thead><tbody><tr><th>Ada</th><td>9</td></tr><tr><th>Bo</th><td>7</td></tr></tbody></table>',
  'ubc-message': 'We could not send it.',
  'ubc-choice':
    '<fieldset><legend>Which gas?</legend><fieldset><legend>In the air</legend><label><input type="checkbox" name="gas" value="ozone"> Ozone</label></fieldset></fieldset>',
  'ubc-writing': '<label>Why? <textarea name="why" autocomplete="off"></textarea></label>',
}

test('each setting of each element is a property that HTMLElement does not have', async ({ page }) => {
  await visit(page, blank)
  // Some of them are extras, and a page loads the script of an extra when it has the tag.
  await put(
    page,
    Object.keys(settings)
      .map((tag) => `<${tag}>${inside[tag]}</${tag}>`)
      .join(''),
  )
  for (const [tag, values] of Object.entries(settings)) {
    const found = await page.evaluate((tag) => {
      const element = customElements.get(tag) as typeof HTMLElement & { observedAttributes: string[] }
      const camel = (name: string) => name.replace(/-(\w)/g, (_, letter: string) => letter.toUpperCase())
      return {
        observed: element.observedAttributes,
        own: element.observedAttributes.filter(
          (name) => Object.getOwnPropertyDescriptor(element.prototype, camel(name))?.set,
        ),
        clash: element.observedAttributes.filter((name) => camel(name) in HTMLElement.prototype),
        // What a framework sets, and what an app calls.
        native: ['hidden', 'title', 'lang', 'dir', 'translate', 'scroll'].filter(
          (name) => !(name in element.prototype),
        ),
      }
    }, tag)
    expect(found, tag).toEqual({ observed: Object.keys(values), own: Object.keys(values), clash: [], native: [] })
  }
})

for (const [tag, values] of Object.entries(settings))
  test(`${tag} looks the same with its settings as attributes, as properties, and as properties that were set before the script`, async ({
    page,
  }) => {
    const said = listen(page)
    const written = Object.entries(values)
      .map(([name, value]) => ` ${name}="${value === true ? '' : value}"`)
      .join('')
    const props = Object.fromEntries(Object.entries(values).map(([name, value]) => [camel(name), value]))
    const look = () =>
      page.locator(tag).evaluate((el) => {
        const read = (part: Element | ShadowRoot): unknown =>
          part instanceof Element && part.matches('[role="status"], [role="alert"]')
            ? 'what it says'
            : [
                part instanceof Element
                  ? [
                      part.localName,
                      ...[...part.attributes]
                        .filter(({ name }) => !['id', 'aria-describedby', 'style'].includes(name))
                        .map(({ name, value }) => `${name}=${value}`)
                        .sort(),
                    ]
                  : 'root',
                part.childElementCount ? [...part.children].map(read) : part.textContent,
              ]
        return [read(el), read(el.shadowRoot!), el.getBoundingClientRect().height]
      })
    // `max` is for checkboxes, and checkboxes need their kind from the start.
    const first = tag === 'ubc-choice' ? 'ubc-choice kind="many"' : tag
    const twice = async () => {
      await settle(page)
      await settle(page)
    }
    await visit(page, blank)
    await put(page, `<${tag}${written}>${inside[tag]}</${tag}>`)
    await twice()
    const asAttributes = await look()

    await put(page, `<${first}>${inside[tag]}</${tag}>`)
    await page.locator(tag).evaluate((el, props) => Object.assign(el, props), props)
    await twice()
    expect(await look(), 'properties').toEqual(asAttributes)

    await page.addInitScript(
      ([tag, html, props]) => {
        document.addEventListener('readystatechange', () => {
          // the page is read, and the script did not run
          if (document.readyState !== 'interactive') return
          if (customElements.get(tag)) throw new Error('the script was first')
          document.body.innerHTML = html
          Object.assign(document.querySelector(tag)!, props)
        })
      },
      [tag, `<${first}>${inside[tag]}</${tag}>`, props] as const,
    )
    await visit(page, blank)
    await twice()
    expect(await look(), 'before the script').toEqual(asAttributes)
    expect(said).toEqual([])
  })

test.describe('"false" on a setting that is on or off', () => {
  for (const value of [0, '0'])
    test(`${JSON.stringify(value)} from a database turns each one off, and total and max keep it`, async ({ page }) => {
      await visit(page, blank)
      await put(
        page,
        `<ubc-cards moderate></ubc-cards><ubc-table sortable filter wide>${inside['ubc-table']}</ubc-table><form><ubc-choice name="gas" kind="many" required>${inside['ubc-choice']}</ubc-choice></form><ubc-chart></ubc-chart><ubc-writing name="why">${inside['ubc-writing']}</ubc-writing>`,
      )
      await page.evaluate((value) => {
        const set = (tag: string, props: object) => Object.assign(document.querySelector(tag)!, props)
        set('ubc-cards', {
          moderate: value,
          items: [
            { id: 1, text: 'Hello' },
            { id: 2, text: 'Secret', hidden: 1 },
          ],
        })
        set('ubc-table', { sortable: value, filter: value, wide: value })
        set('ubc-choice', { required: value })
        set('ubc-chart', { total: value })
        set('ubc-writing', { max: value })
      }, value)
      await settle(page)
      await expect(page.locator('ubc-cards li .text')).toHaveText(['Hello'])
      await expect(page.locator('ubc-cards').getByRole('button')).toHaveCount(0)
      await expect(page.locator('ubc-table').getByRole('button')).toHaveCount(0)
      await expect(page.getByRole('searchbox')).toHaveCount(0)
      await expect(page.locator('ubc-table table')).not.toHaveAttribute('data-ubc-scrolls')
      expect(await page.evaluate(() => document.querySelector('form')!.checkValidity())).toBe(true)
      await expect(page.locator('ubc-chart')).toHaveAttribute('total', '0')
      await expect(page.locator('ubc-writing')).toHaveAttribute('max', '0')
    })

  test('a class never sees a hidden card with moderate="false"', async ({ page }) => {
    const said = listen(page)
    await visit(page, blank)
    await put(page, '<ubc-cards moderate="false"></ubc-cards>')
    await page.locator('ubc-cards').evaluate((el) => {
      Object.assign(el, {
        items: [
          { id: 1, text: 'Hello' },
          { id: 2, text: 'Secret', hidden: true },
        ],
      })
    })
    await settle(page)
    await expect(page.locator('ubc-cards li .text')).toHaveText(['Hello'])
    await expect(page.locator('ubc-cards').getByRole('button')).toHaveCount(0)
    expect(
      said.filter((text) => text.includes('has moderate="false", so it is off. To turn it off, remove the attribute.')),
    ).toHaveLength(1)
  })

  test('turns off sortable, filter, wide and required, with one warning each', async ({ page }) => {
    const said = listen(page)
    await visit(page, blank)
    await put(
      page,
      `<ubc-table sortable="false" filter="false" wide="false">${inside['ubc-table']}</ubc-table><form><ubc-choice name="gas" kind="many" required="false">${inside['ubc-choice']}</ubc-choice></form>`,
    )
    await page.setViewportSize({ width: 390, height: 800 })
    await settle(page)
    await expect(page.locator('ubc-table').getByRole('button')).toHaveCount(0)
    await expect(page.getByRole('searchbox')).toHaveCount(0)
    await expect(page.locator('ubc-table table')).toHaveAttribute('data-ubc-stacked')
    expect(await page.evaluate(() => document.querySelector('form')!.checkValidity())).toBe(true)
    await page.evaluate(() => {
      for (const el of document.querySelectorAll('ubc-table, ubc-choice')) el.setAttribute('data-any', '')
    })
    await settle(page)
    expect(said.map((text) => /has (\w+)="false"/.exec(text)?.[1]).sort()).toEqual([
      'filter',
      'required',
      'sortable',
      'wide',
    ])
  })
})
