import { expect, test, type Page } from '@playwright/test'
import { anchorFor } from '../src/notes/find.ts'
import { extrasReady, open } from './open.ts'
import { adjust, background, checkExamples, listen, settle, sideways, visit } from './pages.ts'

// The shared part of ubc-notes, with any layout. The look of each layout has a file of its own.

const path = 'examples/notes/between.html'
checkExamples(['smallest', 'margin', 'between', 'one'].map((name) => `examples/notes/${name}.html`))

let said: string[]
test.beforeEach(({ page }) => {
  said = listen(page)
})

const names = [
  'Note 1, on: store heat',
  'Note 2, on: Dark materials such as asphalt reflect only a small part of it, so they become very hot.',
  'Note 3, on: reflect only a small part',
  'Note 4, on: Everybody knows that trees fix this.',
]
const number = (page: Page, n: number) => page.getByRole('button', { name: new RegExp(`^Note ${n}, on: `) })
const item = (page: Page, id: string) => page.locator(`[data-note="${id}"]`)
const numbers = (page: Page) =>
  page.locator('.ubc-notes-number').evaluateAll((all) => all.map((each) => each.textContent))
/** The words that a highlight paints. */
const painted = (page: Page, name: string) =>
  page.evaluate(
    (name) =>
      [...(CSS.highlights.get(name) ?? [])]
        .map((range) => (range as Range).toString().trim())
        .filter(Boolean)
        .join('|'),
    name,
  )
/** A page with any HTML in it, under the strict policy. */
const write = async (page: Page, html: string) => {
  await open(page, 'examples/app/smallest.html')
  await page.evaluate((html) => {
    document.body.innerHTML = `<main><h1>Essay</h1>${html}</main>`
  }, html)
  await extrasReady(page)
  await settle(page)
}

test('the numbers follow the text, each has its name, and its words are painted', async ({ page }) => {
  await visit(page, path)
  // The order of the list is not the order of the text.
  await page.evaluate(() => {
    const list = document.querySelector('ubc-notes > ol')!
    list.prepend(document.querySelector('[data-note="n4"]')!)
  })
  await settle(page)
  expect(
    await page.locator('ubc-notes article button').evaluateAll((all) => all.map((each) => each.ariaLabel)),
  ).toEqual([names[0], names[2], names[1], names[3]])
  expect(await numbers(page)).toEqual(['1', '3', '2', '4'])
  expect(await page.locator('article p').first().textContent()).toContain('store heat1. During')
  expect(await painted(page, 'ubc-note')).toBe(
    'store heat|Dark materials such as asphalt reflect only a small part|of it, so they become very hot.|reflect only a small part|Everybody knows that trees fix this.',
  )
  expect(await painted(page, 'ubc-note-over')).toBe('reflect only a small part')
  for (const box of await page
    .locator('article button')
    .evaluateAll((all) => all.map((each) => each.getBoundingClientRect().toJSON() as DOMRect)))
    expect(Math.min(box.width, box.height)).toBeGreaterThanOrEqual(24)
  expect(said).toEqual([])
})

test('two notes that end at one word both have a number there, and a number is never in a link', async ({ page }) => {
  await write(
    page,
    `<ubc-notes><article><p>Snow melts <a href="/x">because of dark dust</a> each year.</p></article><ol>
    <li data-note="b"><blockquote>dark dust</blockquote><p>B</p></li><li data-note="a"><blockquote>because of dark dust</blockquote><p>A</p></li></ol></ubc-notes>`,
  )
  expect(await numbers(page)).toEqual(['1', '2'])
  await expect(number(page, 1)).toHaveAccessibleName('Note 1, on: because of dark dust')
  await expect(page.locator('a button')).toHaveCount(0)
  expect(await page.locator('article').textContent()).toBe('Snow melts because of dark dust12 each year.')
})

for (const layout of ['margin', 'between', 'one'])
  test(`${layout}: a number opens its note and the focus goes there, and Escape, Close and the number close it`, async ({
    page,
  }) => {
    await visit(page, `examples/notes/${layout}.html`)
    await page.evaluate(() => {
      addEventListener('ubc-note-open', (event) => console.log(JSON.stringify((event as CustomEvent).detail)))
    })
    const close = item(page, 'n3').getByRole('button', { name: 'Close' })
    await expect(number(page, 3)).toHaveAttribute('aria-expanded', 'false')
    for (const way of ['Escape', 'Close', 'number']) {
      await number(page, 3).press('Enter')
      await expect(number(page, 3)).toHaveAttribute('aria-expanded', 'true')
      await expect(item(page, 'n3')).toBeFocused()
      await expect(item(page, 'n3')).toBeVisible()
      await expect(item(page, 'n3')).toContainText('The word for this is albedo.')
      expect(await painted(page, 'ubc-note-lit')).toBe('reflect only a small part')
      if (way === 'Escape') await page.keyboard.press('Escape')
      else if (way === 'Close') await close.press('Enter')
      else await number(page, 3).click()
      await expect(number(page, 3)).toHaveAttribute('aria-expanded', 'false')
      await expect(number(page, 3)).toBeFocused()
      await expect(close).toHaveCount(0)
      expect(await painted(page, 'ubc-note-lit')).toBe('')
    }
    expect(said).toEqual(Array(3).fill('{"id":"n3"}'))
  })

test('several can be open in "between", and one in the others', async ({ page }) => {
  for (const [layout, count] of [
    ['between', 2],
    ['one', 1],
    ['margin', 1],
  ] as const) {
    await visit(page, `examples/notes/${layout}.html`)
    await number(page, 1).click()
    await number(page, 4).click()
    await expect(page.locator('[aria-expanded="true"]')).toHaveCount(count)
    await expect(number(page, 4)).toHaveAttribute('aria-expanded', 'true')
  }
})

test('a note whose words are gone is at the end with its words, and comes back with them', async ({ page }) => {
  await visit(page, path)
  await number(page, 1).click()
  await expect(page.locator('article').locator('[data-note="n1"]')).toBeVisible()
  const change = (from: string, to: string) =>
    page.evaluate(
      ([from, to]) => {
        const all = document.createTreeWalker(document.querySelector('article')!, NodeFilter.SHOW_TEXT)
        while (all.nextNode())
          if (!all.currentNode.parentElement!.closest('li'))
            all.currentNode.textContent = all.currentNode.textContent!.replace(from!, to!)
      },
      [from, to],
    )
  await change('store heat', 'keep it')
  const gone = page
    .locator('ubc-notes > section')
    .filter({ has: page.getByRole('heading', { name: 'Words that are gone' }) })
  await expect(gone.getByRole('listitem')).toHaveCount(1)
  await expect(gone.locator('blockquote')).toHaveText('store heat')
  await expect(gone.locator('blockquote')).toBeVisible()
  await expect(gone).toContainText('Which property of the material matters here?')
  await expect(gone.getByRole('list')).toHaveCSS('list-style-type', 'none')
  await expect(gone.getByRole('button')).toHaveCount(0)
  expect(await numbers(page)).toEqual(['2', '1', '3'])
  await change('keep it', 'store heat')
  await expect(gone).toHaveCount(0)
  expect(await numbers(page)).toEqual(['1', '3', '2', '4'])
  await expect(item(page, 'n1')).toBeVisible()
  expect(said).toEqual([])
})

test('`notes` set twice keeps the focus, the scroll and what is open. A wrong list warns, and the last one stays', async ({
  page,
}) => {
  await visit(page, path, 1000, 300)
  const give = (extra: object[]) =>
    page.evaluate((extra) => {
      document.querySelector('ubc-notes')!.notes = [
        { id: 'a', quote: 'store heat', kind: 'Question', by: 'Priya', text: 'Which one?' },
        { id: 'b', quote: 'cools faster', text: 'Why?' },
        ...extra,
      ] as never
    }, extra)
  await give([])
  await settle(page)
  await expect(page.locator('[data-note]')).toHaveCount(2)
  await expect(item(page, 'a')).toContainText('Question from Priya')
  await number(page, 2).click()
  await expect(item(page, 'b')).toBeFocused()
  const top = await page.evaluate(() => scrollY)
  await give([{ id: 'c', quote: 'After sunset', text: 'New' }])
  await settle(page)
  await expect(number(page, 3)).toHaveAccessibleName('Note 3, on: cools faster')
  await expect(number(page, 3)).toHaveAttribute('aria-expanded', 'true')
  await expect(item(page, 'b')).toBeFocused()
  // The app draws its text again, so the button with the focus is a part that it took away.
  await number(page, 3).focus()
  await page.evaluate(() => {
    const text = document.querySelector('article')!
    text.replaceChildren(
      ...[...text.querySelectorAll('p')].map((p) => {
        const copy = document.createElement('p')
        copy.textContent = p.textContent.replace(/\d/g, '')
        return copy
      }),
    )
  })
  await settle(page)
  await expect(number(page, 3)).toBeFocused()
  await expect(item(page, 'b')).toBeVisible()
  expect(await page.evaluate(() => scrollY)).toBe(top)
  expect(said).toEqual([])
  for (const wrong of ['no list', [{ id: 'a' }]]) {
    await page.evaluate((wrong) => {
      document.querySelector('ubc-notes')!.notes = wrong as never
    }, wrong)
    await settle(page)
    await expect(page.locator('[data-note]')).toHaveCount(3)
  }
  expect(said.join()).toContain('notes must be a list')
})

test('hostile words in `notes` stay words', async ({ page }) => {
  await visit(page, path)
  const bad = '<img src=x onerror="document.title=1">'
  await page.evaluate((bad) => {
    document.querySelector('article p')!.append(` ${bad} `)
    document.querySelector('ubc-notes')!.notes = [{ id: bad, quote: bad, kind: bad, by: bad, text: `${bad}\n${bad}` }]
  }, bad)
  await settle(page)
  await expect(number(page, 1)).toHaveAccessibleName(`Note 1, on: ${bad}`)
  await number(page, 1).click()
  await expect(page.locator('ubc-notes li')).toContainText(`${bad} from ${bad}`)
  await expect(page.locator('ubc-notes img')).toHaveCount(0)
  expect(said).toEqual([])
})

test('the app can write its list again, or one note of it, and nothing of the old one stays', async ({ page }) => {
  await visit(page, path)
  await number(page, 1).click()
  // One note, where it stands now.
  await page.evaluate(() => {
    const old = document.querySelector('[data-note="n1"]')!
    const now = old.cloneNode(true) as HTMLElement
    now.querySelector('p:last-of-type')!.textContent = 'New words'
    old.replaceWith(now)
  })
  await settle(page)
  await expect(item(page, 'n1')).toHaveCount(1)
  await expect(item(page, 'n1')).toContainText('New words')
  await expect(item(page, 'n1').getByRole('button', { name: 'Close' })).toHaveCount(1)
  await page.evaluate(() => {
    document.querySelector('ubc-notes > ol')!.innerHTML =
      '<li data-note="n1"><blockquote>After sunset</blockquote><p>Newer</p></li>'
  })
  await settle(page)
  await expect(page.locator('[data-note]')).toHaveCount(1)
  await expect(item(page, 'n1')).toContainText('Newer')
  expect(await numbers(page)).toEqual(['1'])
  await expect(number(page, 1)).toHaveAttribute('aria-expanded', 'true')
})

const note = (id: string, quote: string, more = '') =>
  `<li data-note="${id}"><blockquote>${quote}</blockquote><p>Why?</p>${more}</li>`

test('a framework that writes its own piece of text again finds it whole, and the page shows the text once', async ({
  page,
}) => {
  const words = 'Cities store heat at night. They cool slowly.'
  await write(
    page,
    `<ubc-notes><article><p>${words}</p></article><ol>${note('a', 'store heat')}${note('b', 'cool')}</ol></ubc-notes>`,
  )
  await page.evaluate(() => {
    Object.assign(window, { own: document.querySelector('article p')!.firstChild })
  })
  /** The framework knows only the one node that it made. */
  const set = async (text: string) => {
    await page.evaluate((text) => {
      ;(window as unknown as { own: Text }).own.data = text
    }, text)
    await settle(page)
  }
  const seen = () =>
    page.locator('article p').evaluate((p) =>
      [...p.childNodes]
        .filter((node) => node instanceof Text)
        .map((node) => node.textContent)
        .join(''),
    )
  for (const text of [`Big ${words}`, `Big ${words}`, `Very big ${words}`]) {
    await set(text)
    expect(await seen()).toBe(text)
    expect(await painted(page, 'ubc-note')).toBe('store heat|cool')
    expect(await numbers(page)).toEqual(['1', '2'])
  }
  // A change in the words after the cut, and then another text.
  for (const text of [
    'Very big Cities store heat at night. They cool very slowly.',
    'Snow reflects the light of the sun, and dark water does not.',
  ]) {
    await set(text)
    expect(await seen()).toBe(text)
  }
  await set(words)
  // One number goes, then all. Then the node is whole.
  await page.evaluate(() => document.querySelector('[data-note="b"]')!.remove())
  await settle(page)
  expect(
    await page.evaluate(() => (window as unknown as { own: Text }).own.nextSibling!.nextSibling!.textContent),
  ).toBe(' at night. They cool slowly.')
  await page.evaluate(() => document.querySelector('ubc-notes')!.remove())
  expect(await page.evaluate(() => (window as unknown as { own: Text }).own.data)).toBe(words)
  expect(said).toEqual([])
})

/** How a search box marks a word: it cuts each piece of text at the word, and puts <mark> around it. */
for (const [word, how] of [
  ['Cities', 'split'],
  ['heat', 'split'],
  ['slowly', 'split'],
  ['Cities store', 'surround'],
  ['Cities store heat', 'replace'],
] as const)
  test(`a script that marks "${word}" takes no words away (${how})`, async ({ page }) => {
    const words = 'Cities store heat at night. They cool slowly.'
    await write(page, `<ubc-notes><article><p>${words}</p></article><ol>${note('a', 'store heat')}</ol></ubc-notes>`)
    await page.evaluate(
      ([word, how]) => {
        const node = [...document.querySelector('article p')!.childNodes].find(
          (each): each is Text => each instanceof Text && each.data.includes(word),
        )!
        const at = node.data.indexOf(word)
        const mark = document.createElement('mark')
        if (how === 'split') {
          const hit = node.splitText(at)
          hit.splitText(word.length)
          hit.replaceWith(mark)
          mark.append(hit)
        } else if (how === 'surround') {
          const range = document.createRange()
          range.setStart(node, at)
          range.setEnd(node, at + word.length)
          range.surroundContents(mark)
        } else {
          mark.textContent = node.data
          node.replaceWith(mark)
        }
      },
      [word, how] as const,
    )
    for (let i = 0; i < 2; i++) {
      await settle(page)
      expect((await page.locator('article p').textContent())!.replace('1', '')).toBe(words)
      await expect(page.locator('article mark')).toContainText(word)
    }
    await expect(number(page, 1)).toBeVisible()
    // The box is empty again. Our number must not become a part of the words.
    await page.locator('article mark').evaluate((mark) => mark.replaceWith(mark.textContent))
    await settle(page)
    expect(
      await page.locator('article p').evaluate((p) =>
        [...p.childNodes]
          .filter((node) => node instanceof Text)
          .map((node) => node.data)
          .join(''),
      ),
    ).toBe(words)
    await expect(number(page, 1)).toBeVisible()
  })

test('a script that changes only the words before a number takes none away after it', async ({ page }) => {
  await write(
    page,
    `<ubc-notes><article><p>Cities store heat at night.</p></article><ol>${note('a', 'store heat')}</ol></ubc-notes>`,
  )
  await page.evaluate(() => {
    const own = document.querySelector('article p')!.firstChild as Text
    own.data = own.data.replace('Cities', 'Towns')
  })
  await settle(page)
  await expect(page.locator('article p')).toHaveText('Towns store heat1 at night.')
})

test('in a tab in the background, `notes` and then new text show the text once', async ({ page }) => {
  const words = 'Cities store heat at night. They cool slowly.'
  await write(page, `<ubc-notes><article><p>${words}</p></article><ol>${note('a', 'store heat')}</ol></ubc-notes>`)
  await background(page, true)
  await page.evaluate((words) => {
    document.querySelector('ubc-notes')!.notes = [{ id: 'a', quote: 'store heat', text: 'New' }]
    ;(document.querySelector('article p')!.firstChild as Text).data = `Big ${words}`
  }, words)
  await settle(page)
  await background(page, false)
  await settle(page)
  await expect(page.locator('article p')).toHaveText('Big Cities store heat1 at night. They cool slowly.')
})

test('a person who types in a text with notes loses no words', async ({ page }) => {
  await write(
    page,
    `<ubc-notes><article contenteditable="true"><p>Cities store heat at night.</p></article><ol>${note('a', 'store heat')}</ol></ubc-notes>`,
  )
  await page.evaluate(() => {
    document.querySelector('article')!.focus()
    getSelection()!.collapse(document.querySelector('article p')!.firstChild, 0)
  })
  await page.keyboard.type('Big ')
  await settle(page)
  expect((await page.locator('article').textContent())!.replace(/\s/g, ' ')).toBe('Big Cities store heat1 at night.')
})

test('`notes` writes only the quotation and the words of an item, and a reply that a person types stays', async ({
  page,
}) => {
  await write(
    page,
    `<ubc-notes><article><p>Cities store heat at night.</p></article><ol>${note('a', 'store heat', '<form><textarea aria-label="Reply"></textarea></form>')}</ol></ubc-notes>`,
  )
  const reply = page.getByRole('textbox', { name: 'Reply' })
  await reply.fill('My long answer')
  await page.evaluate(() => {
    document.querySelector('ubc-notes')!.notes = [{ id: 'a', quote: 'at night', text: 'New words' }]
  })
  await settle(page)
  await expect(reply).toHaveValue('My long answer')
  await expect(reply).toBeFocused()
  await expect(number(page, 1)).toHaveAccessibleName('Note 1, on: at night')
  expect(await item(page, 'a').evaluate((each) => [...each.children].map((part) => part.localName))).toEqual([
    'blockquote',
    'p',
    'form',
  ])
  await expect(item(page, 'a')).toContainText('New words')
  await expect(item(page, 'a')).not.toContainText('Why?')
})

test('a number stands after a formula, and not in it. An element around whole paragraphs is no formula', async ({
  page,
}) => {
  await write(
    page,
    `<ubc-notes><article><x-text><p>Energy is <x-formula><b>E = mc</b></x-formula> here, and <math><mi>x</mi><mo>=</mo><mn>2</mn></math> there.</p><p>The end.</p></x-text></article><ol>
    ${note('a', 'Energy is E = mc')}${note('b', 'x=2')}</ol></ubc-notes>`,
  )
  expect(
    await page
      .locator('.ubc-notes-number')
      .evaluateAll((all) => all.map((each) => each.previousElementSibling!.localName)),
  ).toEqual(['x-formula', 'math'])
})

test('another layout gets each note, and an unknown one warns and gives margin', async ({ page }) => {
  await visit(page, path)
  await number(page, 1).click()
  for (const layout of ['one', 'margin', 'nothing']) {
    await page.locator('ubc-notes').evaluate((notes, layout) => notes.setAttribute('layout', layout), layout)
    await settle(page)
    await expect(page.locator('ubc-notes [data-note]')).toHaveCount(4) // the open one can be in the panel
    await expect(item(page, 'n1')).toBeVisible()
    await expect(item(page, 'n2')).toBeVisible({ visible: layout !== 'one' })
  }
  expect(said).toEqual([expect.stringContaining('has no layout "nothing"')])
})

test('a note with no data-note warns, and still has its place', async ({ page }) => {
  await write(
    page,
    '<ubc-notes><article><p>Snow melts in spring.</p></article><ol><li><blockquote>in spring</blockquote><p>When?</p></li></ol></ubc-notes>',
  )
  await expect(number(page, 1)).toBeVisible()
  expect(said).toEqual([expect.stringContaining('data-note')])
})

test('two elements in one page share the highlights, and one that goes takes only its own away', async ({ page }) => {
  const notes = (words: string) =>
    `<ubc-notes><article><p>Snow ${words} in spring.</p></article><ol><li data-note="a"><blockquote>${words}</blockquote><p>When?</p></li></ol></ubc-notes>`
  await write(page, notes('melts') + notes('falls'))
  expect(await painted(page, 'ubc-note')).toBe('melts|falls')
  await page
    .locator('ubc-notes')
    .first()
    .evaluate((each) => each.remove())
  expect(await painted(page, 'ubc-note')).toBe('falls')
})

test('at rest it draws nothing', async ({ page }) => {
  await visit(page, path)
  await number(page, 1).click()
  await settle(page)
  const changes = await page.evaluate(async () => {
    let count = 0
    const watcher = new MutationObserver((records) => {
      count += records.length
    })
    watcher.observe(document.querySelector('ubc-notes')!, {
      subtree: true,
      childList: true,
      attributes: true,
      characterData: true,
    })
    await new Promise((done) => setTimeout(done, 300))
    return count
  })
  expect(changes).toBe(0)
})

test('in forced colours the words have an underline, and the open number differs from the others', async ({ page }) => {
  await page.emulateMedia({ forcedColors: 'active' })
  await visit(page, path)
  await number(page, 1).click()
  await settle(page)
  const lines = await page
    .locator('article p')
    .first()
    .evaluate((p) =>
      ['ubc-note', 'ubc-note-over', 'ubc-note-lit'].map(
        (name) => getComputedStyle(p, `::highlight(${name})`).textDecorationLine,
      ),
    )
  expect(lines).toEqual(['underline', 'underline', 'underline'])
  const look = (n: number) => number(page, n).evaluate((each) => getComputedStyle(each).backgroundColor)
  expect(await look(1)).not.toBe(await look(2))
})

test('at 200% text and 320 px nothing goes off the side', async ({ page }) => {
  await visit(page, path, 320, 640)
  await adjust(page, ':root { font-size: 200% }')
  await number(page, 3).click()
  await settle(page)
  expect(await sideways(page)).toBe(0)
})

test('40 notes on 3,000 words: the page opens with no wait that a person notices', async ({ page }) => {
  const words = Array.from({ length: 3000 }, (_, i) => `word${i}`)
  const paragraphs = Array.from({ length: 60 }, (_, i) => words.slice(i * 50, i * 50 + 50).join(' '))
  const text = paragraphs.join(' ')
  const notes = Array.from({ length: 40 }, (_, i) => {
    const quote = words.slice(i * 70 + 5, i * 70 + 13).join(' ')
    const at = text.indexOf(quote)
    return { id: `n${i}`, ...anchorFor(text, at, at + quote.length), text: 'A note.' }
  })
  await write(page, `<ubc-notes><article>${paragraphs.map((each) => `<p>${each}</p>`).join('')}</article></ubc-notes>`)
  const time = await page.evaluate(async (notes) => {
    const element = document.querySelector('ubc-notes')!
    const start = performance.now()
    element.notes = notes
    while (element.querySelectorAll('article button').length < 40) await new Promise(requestAnimationFrame)
    return performance.now() - start
  }, notes)
  console.log(`40 notes: ${Math.round(time)} ms`)
  expect(time).toBeLessThan(500)
  await expect(page.locator('ubc-notes > section')).toHaveCount(0)
})

test('a sign that a person types beside a number stays, also when the words after the number are the same sign', async ({
  page,
}) => {
  await write(
    page,
    `<ubc-notes><article contenteditable="true"><p>Cities store heat!</p></article><ol>${note('a', 'store heat')}</ol></ubc-notes>`,
  )
  await page.evaluate(() => {
    document.querySelector('article')!.focus()
    const own = document.querySelector('article p')!.firstChild as Text
    getSelection()!.collapse(own, own.length)
  })
  await page.keyboard.type('!')
  await settle(page)
  await expect(page.locator('article')).toHaveText('Cities store heat1!!')
})

test('an element that leaves the page leaves the HTML of the app as it was, and comes back with each part once', async ({
  page,
}) => {
  for (const layout of ['margin', 'between', 'one']) {
    await visit(page, path)
    await page.locator('ubc-notes').evaluate((notes, layout) => notes.setAttribute('layout', layout), layout)
    await settle(page)
    await number(page, 2).click()
    await settle(page)
    const away = await page.evaluate(() => {
      const notes = document.querySelector('ubc-notes')!
      const place = document.createComment('')
      notes.before(place)
      notes.remove()
      Object.assign(window, { notes, place })
      return {
        ours: notes.querySelectorAll('[data-ubc-note]').length,
        pieces: [...notes.querySelectorAll('article p')].map((p) => p.childNodes.length),
        items: [...notes.querySelectorAll('ol > li')].map((item) => [
          (item as HTMLElement).dataset.note,
          item.querySelectorAll('button').length,
          (item as HTMLElement).hidden,
          item.hasAttribute('style') || item.hasAttribute('data-ubc-number') || item.hasAttribute('data-ubc-open'),
        ]),
        painted: ['ubc-note', 'ubc-note-lit', 'ubc-note-over'].map((name) => CSS.highlights.get(name)?.size ?? 0),
      }
    })
    expect(away).toEqual({
      ours: 0,
      pieces: [1, 1, 1],
      items: ['n1', 'n2', 'n3', 'n4'].map((id) => [id, 0, false, false]),
      painted: [0, 0, 0],
    })
    await page.evaluate(() => {
      const { notes, place } = window as unknown as { notes: Element; place: Comment }
      const opened: string[] = []
      document.addEventListener('ubc-note-open', (event) =>
        opened.push((event as CustomEvent<{ id: string }>).detail.id),
      )
      Object.assign(window, { opened })
      place.replaceWith(notes)
    })
    await settle(page)
    expect(await numbers(page)).toEqual(['1', '3', '2', '4'])
    await expect(number(page, 2)).toHaveAttribute('aria-expanded', 'true')
    await expect(item(page, 'n2').getByRole('button', { name: 'Close' })).toHaveCount(1)
    await number(page, 4).click()
    await expect(item(page, 'n4')).toBeFocused()
    expect(await page.evaluate(() => (window as unknown as { opened: string[] }).opened)).toEqual(['n4'])
  }
  expect(said).toEqual([])
})

test('Escape closes the note, and only the next one closes the dialog around it', async ({ page }) => {
  await visit(page, path)
  await page.evaluate(() => {
    const dialog = document.createElement('dialog')
    const notes = document.querySelector('ubc-notes')!
    notes.before(dialog)
    dialog.append(notes)
    dialog.showModal()
    dialog.addEventListener('keydown', ({ key }) => {
      if (key === 'Escape') dialog.dataset.heard = 'yes'
    })
  })
  await settle(page)
  const dialog = page.getByRole('dialog')
  await number(page, 1).click()
  await expect(item(page, 'n1')).toBeFocused()
  await page.keyboard.press('Escape')
  await expect(number(page, 1)).toHaveAttribute('aria-expanded', 'false')
  await expect(number(page, 1)).toBeFocused()
  await expect(dialog).toBeVisible()
  await expect(dialog).not.toHaveAttribute('data-heard')
  await page.keyboard.press('Escape')
  await expect(page.locator('dialog')).toBeHidden()
})

test('Escape closes the note that has the focus, and then the one that opened last', async ({ page }) => {
  await visit(page, path)
  for (const n of [1, 2, 4]) {
    await number(page, n).click()
    await settle(page)
  }
  const open = () =>
    page
      .locator('.ubc-notes-number[aria-expanded="true"]')
      .evaluateAll((all) => all.map((each) => each.textContent).join())
  await item(page, 'n2').focus()
  await page.keyboard.press('Escape')
  await expect.poll(open).toBe('1,4')
  await expect(number(page, 2)).toBeFocused()
  await page.keyboard.press('Escape')
  await expect.poll(open).toBe('1')
})

test('a person who left the notes keeps the focus where they are, when the app draws again', async ({ page }) => {
  await visit(page, path)
  await page.evaluate(() => {
    document
      .querySelector('ubc-notes')!
      .after(Object.assign(document.createElement('button'), { textContent: 'Other' }))
  })
  const again = () =>
    page.evaluate(() => {
      for (const p of document.querySelectorAll('article p')) {
        for (const each of p.querySelectorAll('.ubc-notes-number')) each.remove()
        p.replaceWith(Object.assign(document.createElement('p'), { textContent: p.textContent }))
      }
    })
  await number(page, 4).click()
  await expect(item(page, 'n4')).toBeFocused()
  const other = page.getByRole('button', { name: 'Other' })
  await other.focus()
  await again()
  await settle(page)
  await expect(other).toBeFocused()
  // Nothing has the focus now. The page gives it to no note.
  await other.evaluate((button) => button.blur())
  await again()
  await settle(page)
  expect(await page.evaluate(() => document.activeElement!.localName)).toBe('body')
})

/** What a script or a framework can do with the pieces of a text that a number cut in two. `own` is its own piece, and `tail` is ours. */
for (const [what, words, quote, change, after] of [
  [
    'nothing, and the end of the first piece is the same as the second',
    'The answer is no no no',
    'is no no',
    () => {},
    'The answer is no no no',
  ],
  [
    'it writes the same word in both',
    'Cities store heat at night.',
    'store heat',
    (own: Text, tail: Text) => {
      own.data = tail.data = 'Snow'
    },
    'SnowSnow',
  ],
  [
    'it keeps only its own piece, as it was',
    'Cities store heat at night.',
    'store heat',
    (own: Text) => own.parentElement!.replaceChildren(own),
    'Cities store heat at night.',
  ],
  [
    'it keeps only its own piece, and writes the whole text in it',
    'Cities store heat at night.',
    'store heat',
    (own: Text) => {
      own.parentElement!.replaceChildren(own)
      own.data = 'Big cities store heat at night.'
    },
    'Big cities store heat at night.',
  ],
  [
    'it puts the second piece in a part of its own',
    'Cities store heat at night.',
    'store heat',
    (_: Text, tail: Text) => {
      const part = document.createElement('i')
      tail.replaceWith(part)
      part.append(tail)
    },
    'Cities store heat at night.',
  ],
] as [string, string, string, (own: Text, tail: Text) => void, string][])
  test(`no words are lost and none stand twice when a script changes a cut text: ${what}`, async ({ page }) => {
    await write(page, `<ubc-notes><article><p>${words}</p></article><ol>${note('a', quote)}</ol></ubc-notes>`)
    await expect(number(page, 1)).toBeVisible()
    await page.evaluate(`{
      const [own, , tail] = document.querySelector('article p').childNodes
      ;(${change.toString()})(own, tail)
    }`)
    const seen = () =>
      page.locator('article').evaluate((text) => {
        const copy = text.cloneNode(true) as Element
        for (const each of copy.querySelectorAll('[data-ubc-note]')) each.remove()
        return copy.textContent
      })
    // Each drawing looks at the pieces again.
    for (const words of [{}, { close: 'Shut' }, {}]) {
      await page.locator('ubc-notes').evaluate((notes, words) => {
        ;(notes as HTMLElement & { words: object }).words = words
      }, words)
      await settle(page)
      expect(await seen()).toBe(after)
    }
    // Without the numbers, the text is still whole.
    await page.evaluate(() => document.querySelector('[data-note="a"]')!.remove())
    await settle(page)
    expect(await seen()).toBe(after)
  })

test('an app that writes its text again and takes the element away at once finds its text once', async ({ page }) => {
  const words = 'Cities store heat at night.'
  await write(page, `<ubc-notes><article><p>${words}</p></article><ol>${note('a', 'store heat')}</ol></ubc-notes>`)
  const text = await page.evaluate((words) => {
    const paragraph = document.querySelector('article p')!
    ;(paragraph.firstChild as Text).data = `Big ${words}`
    document.querySelector('ubc-notes')!.remove()
    return paragraph.textContent
  }, words)
  expect(text).toBe(`Big ${words}`)
})

test('two notes with one id both show, each with its own number', async ({ page }) => {
  await write(
    page,
    `<ubc-notes layout="between"><article><p>Cities store heat at night.</p></article><ol>${note('a', 'store heat')}${note('a', 'at night')}</ol></ubc-notes>`,
  )
  expect(await numbers(page)).toEqual(['1', '2'])
  await number(page, 2).click()
  await expect(number(page, 2)).toHaveAttribute('aria-expanded', 'true')
  await expect(number(page, 1)).toHaveAttribute('aria-expanded', 'false')
})

test('beside the text, a note whose words come back stands in the list again', async ({ page }) => {
  await write(
    page,
    `<ubc-notes><article><p>Cities store heat at night.</p></article><ol>${note('a', 'store heat')}</ol></ubc-notes>`,
  )
  const set = async (text: string) => {
    await page.evaluate((text) => {
      document.querySelector('article p')!.textContent = text
    }, text)
    await settle(page)
  }
  await set('Snow melts.')
  await expect(page.locator('ubc-notes > section [data-note="a"]')).toBeVisible()
  await set('Cities store heat at night.')
  await expect(page.locator('ubc-notes > ol > [data-note="a"]')).toBeVisible()
  await expect(page.locator('ubc-notes > section')).toHaveCount(0)
})

test('the same `notes` again keep a selection in a note', async ({ page }) => {
  await visit(page, path)
  const give = () =>
    page.evaluate(() => {
      document.querySelector('ubc-notes')!.notes = [{ id: 'a', quote: 'store heat', text: 'Which one?' }]
    })
  await give()
  await settle(page)
  await number(page, 1).click()
  await expect(item(page, 'a')).toBeFocused()
  await page.evaluate(() => getSelection()!.selectAllChildren(document.querySelector('[data-note="a"] > p')!))
  await give()
  await settle(page)
  expect(await page.evaluate(() => getSelection()!.toString())).toBe('Which one?')
})

test('Escape that a menu of the app in the note took does not close the note', async ({ page }) => {
  await visit(page, path)
  await number(page, 1).click()
  await expect(item(page, 'n1')).toBeFocused()
  await page.evaluate(() => {
    const menu = Object.assign(document.createElement('button'), { textContent: 'Menu' })
    menu.addEventListener('keydown', (event) => event.preventDefault(), { once: true })
    document.querySelector('[data-note="n1"]')!.append(menu)
    menu.focus()
  })
  await page.keyboard.press('Escape')
  await settle(page)
  await expect(number(page, 1)).toHaveAttribute('aria-expanded', 'true')
  await page.keyboard.press('Escape')
  await expect(number(page, 1)).toHaveAttribute('aria-expanded', 'false')
})

test('new `words` go in the notes that the app gave before', async ({ page }) => {
  await visit(page, path)
  await page.evaluate(() => {
    document.querySelector('ubc-notes')!.notes = [{ id: 'a', quote: 'store heat', text: 'Which one?', by: 'Priya' }]
  })
  await settle(page)
  await expect(item(page, 'a')).toContainText('From Priya')
  await page.evaluate(() => {
    document.querySelector('ubc-notes')!.words = { from: 'De {by}' }
  })
  await settle(page)
  await expect(item(page, 'a')).toContainText('De Priya')
})

test('from a layout with several open notes to one with one, only the last one stays open', async ({ page }) => {
  await visit(page, path)
  for (const n of [1, 4]) {
    await number(page, n).click()
    await settle(page)
  }
  await page.locator('ubc-notes').evaluate((notes) => notes.setAttribute('layout', 'one'))
  await settle(page)
  await expect(number(page, 4)).toHaveAttribute('aria-expanded', 'true')
  await expect(number(page, 1)).toHaveAttribute('aria-expanded', 'false')
})

test('Escape that ends a word of an input method does not close a note', async ({ page }) => {
  await visit(page, path)
  await number(page, 1).click()
  await expect(item(page, 'n1')).toBeFocused()
  const escape = (isComposing: boolean) =>
    item(page, 'n1').evaluate(
      (note, isComposing) =>
        note.dispatchEvent(
          new KeyboardEvent('keydown', { key: 'Escape', isComposing, bubbles: true, cancelable: true }),
        ),
      isComposing,
    )
  await escape(true)
  await settle(page)
  await expect(number(page, 1)).toHaveAttribute('aria-expanded', 'true')
  await escape(false)
  await expect(number(page, 1)).toHaveAttribute('aria-expanded', 'false')
})
