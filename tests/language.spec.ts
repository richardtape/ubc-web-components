// A page in Arabic. The words that the elements add are in English, and each part says its own language (WCAG 3.1.2).
import { expect, test, type Page } from '@playwright/test'
import { axe, listen, settle, visit } from './pages.ts'

type Said = { words: string; lang: string }

const write = async (page: Page, html: string) => {
  await page.evaluate((html) => {
    document.documentElement.lang = 'ar'
    document.documentElement.dir = 'rtl'
    document.querySelector('ubc-app')?.remove()
    document.body.innerHTML = html
  }, html)
  await settle(page)
  await settle(page)
}
const start = async (page: Page, html: string) => {
  await visit(page, 'examples/app/smallest.html', 390)
  await write(page, html)
}

/** The words in the page and in its elements, each with the language that the browser gives it. An option can have two languages, and HTML has no way to say it. */
const said = (page: Page): Promise<Said[]> =>
  page.evaluate(() => {
    const found: Said[] = []
    const languageOf = (element: Element | null): string => {
      const holder = element?.closest('[lang]')
      if (holder) return holder.getAttribute('lang')!
      const root = element?.getRootNode()
      return root instanceof ShadowRoot ? languageOf(root.host) : ''
    }
    const read = (root: Node) => {
      const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT | NodeFilter.SHOW_ELEMENT)
      while (walker.nextNode()) {
        const node = walker.currentNode
        if (node instanceof Element) {
          if (node.shadowRoot) read(node.shadowRoot)
          if (node.matches('svg[aria-label]'))
            found.push({ words: node.getAttribute('aria-label')!, lang: languageOf(node) })
        } else if (/\p{L}/u.test(node.textContent!) && !node.parentElement!.closest('option:not([value=""])'))
          found.push({ words: node.textContent!, lang: languageOf(node.parentElement) })
      }
    }
    read(document.body)
    return found
  })

/** In these pages, words in Latin letters are ours, and words in Arabic letters are of the page. */
const expectRight = async (page: Page, ours: string[]) => {
  const all = await said(page)
  expect(all.filter(({ words, lang }) => lang !== (/[A-Za-z]/.test(words) ? 'en' : 'ar'))).toEqual([])
  expect(
    all.filter(({ words }) => /[A-Za-z]/.test(words) && /[ء-ي]/.test(words)),
    'two languages in one part',
  ).toEqual([])
  const text = all.map(({ words }) => words.trim())
  for (const words of ours) expect(text).toContain(words)
}

const rows = [
  { label: 'أوزون', count: 4 },
  { label: 'ميثان', count: 1 },
]

test('ubc-app', async ({ page }) => {
  await start(
    page,
    `<ubc-app name="المناخ" person="ليلى" sign-in="/in" sign-out="/out">${Array.from({ length: 9 }, () => '<a slot="nav" href="/x">الصفحة الأولى</a>').join('')}<h1>سؤال</h1></ubc-app>`,
  )
  await expectRight(page, ['Skip to the content', 'Menu', 'Sign out'])
  await page.locator('ubc-app').evaluate((el) => el.removeAttribute('person'))
  await settle(page)
  await expectRight(page, ['Sign in'])
})

test('ubc-stage', async ({ page }) => {
  await page.setViewportSize({ width: 1024, height: 768 })
  await start(page, `<ubc-stage><h1 slot="title">سؤال</h1><ul>${'<li>كلمات كثيرة</li>'.repeat(60)}</ul></ubc-stage>`)
  await page.setViewportSize({ width: 1024, height: 768 })
  await settle(page)
  expect((await said(page)).filter(({ lang }) => lang === 'en').map(({ words }) => words)).toEqual([
    expect.stringMatching(/more below\. Scroll to see them\./),
  ])
  await expectRight(page, [])
})

test('ubc-chart', async ({ page }) => {
  await start(page, '<ubc-chart unit="أصوات"></ubc-chart><ubc-chart></ubc-chart>')
  await expectRight(page, ['No', 'أصوات', 'yet', 'No answers yet'])
  await page.evaluate((rows) => {
    for (const el of document.querySelectorAll('ubc-chart'))
      Object.assign(el, { rows: [...rows, { label: null, count: 0 }], total: 30 })
  }, rows)
  await settle(page)
  await expectRight(page, ['(no label)', 'of 30'])
  await page.evaluate((rows) => {
    for (const el of document.querySelectorAll('ubc-chart'))
      Object.assign(el, { rows: rows.map((row) => ({ ...row, count: 4 })) })
  }, rows)
  await expect(page.locator('ubc-chart').first().getByRole('status')).toHaveText(
    'أصوات: 8. أوزون and ميثان tie for first with 4 each.',
  )
  await expectRight(page, ['tie for first with 4 each.', 'and'])
})

test('ubc-cards', async ({ page }) => {
  await start(page, '<ubc-cards moderate unit="أسئلة"></ubc-cards>')
  await page.locator('ubc-cards').evaluate((el) => {
    Object.assign(el, { items: [] })
  })
  await settle(page)
  await expectRight(page, ['No', 'yet.'])
  await page.locator('ubc-cards').evaluate((el) => {
    const items = [
      { id: 1, text: 'لماذا؟', by: 'ليلى' },
      { id: 2, text: '', by: 'ليلى' },
      { id: 3, text: 'كيف؟', hidden: true },
    ]
    Object.assign(el, { items })
    addEventListener('ubc-moderate', () => {
      Object.assign(el, { items: [...items.map((item) => ({ ...item, hidden: true })), { id: 4, text: 'متى؟' }] })
    })
  })
  await settle(page)
  await expectRight(page, ['Hide', 'Show', 'Hidden', 'No words'])
  await page.locator('ubc-cards').getByRole('button', { name: /^Hide/ }).first().click()
  await expect(page.locator('ubc-cards').getByRole('status').last()).toHaveText('Hidden: “لماذا؟”')
  await expect(page.locator('ubc-cards').getByRole('status').first()).toHaveText('New أسئلة: 1. 4 in all.')
  await expectRight(page, ['Hidden: “', 'New', ': 1. 4 in all.'])
})

test('ubc-table', async ({ page }) => {
  await start(page, '<ubc-table sortable filter download="/all.csv"></ubc-table>')
  await page.locator('ubc-table').evaluate((el) => {
    Object.assign(el, {
      columns: [
        { key: 'a', label: 'الاسم', name: true },
        { key: 'b', label: 'حاضر' },
      ],
      rows: [],
    })
  })
  await settle(page)
  await expectRight(page, [
    'There are no rows yet.',
    'Download all rows (CSV)',
    'Find in this table',
    'Sort by',
    'First order',
  ])
  await page.locator('ubc-table').evaluate((el) => {
    Object.assign(el, {
      rows: [
        { a: 'ليلى', b: true },
        { a: 'سامي', b: false },
      ],
    })
  })
  await settle(page)
  await expectRight(page, ['Yes', 'No', '2 rows'])
  await page.getByRole('combobox').selectOption({ index: 1 })
  await expect(page.locator('ubc-table').getByRole('status')).toHaveText('Sorted by الاسم, ascending')
  await expectRight(page, ['Sorted by', ', ascending'])
  await page.getByRole('searchbox').fill('كلمة')
  await expect(page.locator('ubc-table').getByRole('status')).toHaveText('No row has “كلمة”.')
  await expectRight(page, ['No row has “', 'Show all rows'])
  await page.locator('ubc-table').evaluate((el) => {
    Object.assign(el, { rows: [{ a: 'ليلى', b: 'نعم' }] })
  })
  await page.getByRole('searchbox').fill('')
  await settle(page)
  await expectRight(page, ['1 row'])
})

test('ubc-message', async ({ page }) => {
  await start(
    page,
    '<ubc-message kind="failed">لم نرسل الإجابة.</ubc-message><ubc-message kind="saved">حفظنا الإجابة.</ubc-message>',
  )
  await expect(page.getByRole('alert').first()).toHaveText('Problem: لم نرسل الإجابة.')
  await expect(page.locator('ubc-message').last().getByRole('status')).toHaveText('حفظنا الإجابة.')
  await expectRight(page, ['Problem', 'Problem:'])
})

test('ubc-choice and ubc-writing', async ({ page }) => {
  await start(
    page,
    `<form><ubc-choice name="a" kind="many" required><fieldset><legend>سؤال</legend><label><input type="checkbox" name="a" value="1"> أوزون</label></fieldset></ubc-choice>
    <ubc-writing name="t" max="9"><label>لماذا؟ <textarea name="t"></textarea></label></ubc-writing></form>`,
  )
  await expectRight(page, ['9 characters left', 'At most 9 characters.'])
  await page.locator('textarea').fill('كلمات كثيرة جدا')
  await page.evaluate(() => {
    document.forms[0]!.checkValidity()
  })
  await settle(page)
  await expectRight(page, [
    'Choose at least one answer.',
    'Shorten this to 9 characters or fewer.',
    '6 characters too many',
  ])

  const said = listen(page)
  await write(
    page,
    `<ubc-choice name="a"><fieldset disabled><legend>سؤال</legend><p data-mark="wrong"></p><label><input type="radio" name="a" value="1" checked> أوزون <small data-mark="wrong"></small></label></fieldset></ubc-choice>`,
  )
  await expectRight(page, ['Not right.', 'You chose this. It is not right.'])
  expect(said).toHaveLength(1)
  await page.locator('p[data-mark]').evaluate((el) => {
    el.textContent = 'غير صحيح.'
    ;(el as HTMLElement).lang = 'ar'
  })
  await expect(page.locator('ubc-choice').getByRole('status')).toHaveText('غير صحيح.')
  await expectRight(page, [])
})

test('a message from the browser has the language of the browser, and one of the page has the language of the page', async ({
  page,
}) => {
  await start(
    page,
    '<form><ubc-writing name="t"><label>لماذا؟ <textarea name="t" required></textarea></label></ubc-writing></form>',
  )
  await page.evaluate(() => {
    document.forms[0]!.checkValidity()
  })
  await expect(page.locator('.ubc-error')).toHaveAttribute('lang', await page.evaluate(() => navigator.language))
  await page.locator('textarea').evaluate((el: HTMLTextAreaElement) => {
    el.setCustomValidity('اكتب جملة.')
    el.form!.checkValidity()
  })
  await expect(page.locator('.ubc-error')).toHaveText('اكتب جملة.')
  await expect(page.locator('.ubc-error')).not.toHaveAttribute('lang')
})

test('the offer of ubc-writing', async ({ page }) => {
  await start(
    page,
    '<ubc-writing name="t" keep="k"><label>لماذا؟ <textarea name="t" autocomplete="off"></textarea></label></ubc-writing>',
  )
  await page.locator('textarea').fill('كلمات')
  await write(
    page,
    '<ubc-writing name="t" keep="k"><label>لماذا؟ <textarea name="t" autocomplete="off">أخرى</textarea></label></ubc-writing>',
  )
  await expectRight(page, ['Put back the earlier draft', 'Remove the earlier draft'])
  await page.getByRole('button', { name: /^Remove/ }).click()
  await expect(page.locator('ubc-writing').getByRole('status')).toHaveText('The words are removed.')
  await expectRight(page, ['The words are removed.'])
})

test.describe('`lang` on what a person wrote', () => {
  const langs = (page: Page, tag: string) =>
    page
      .locator(`${tag} li`)
      .evaluateAll((all) => all.map((li) => li.querySelector('.text, .label bdi')!.getAttribute('lang')))

  test('on an item of ubc-cards: its words have it, its name and our words do not', async ({ page }) => {
    const said = listen(page)
    await visit(page, 'examples/app/smallest.html')
    const set = (items: unknown[]) =>
      page.evaluate((items) => {
        const el =
          document.querySelector('ubc-cards') ??
          document
            .querySelector('ubc-app')!
            .appendChild(Object.assign(document.createElement('ubc-cards'), { moderate: true }))
        Object.assign(el, { items })
      }, items)
    const items = [
      { id: 1, text: 'لماذا؟', by: 'Ada', lang: 'ar' },
      { id: 2, text: 'Why?' },
      { id: 3, text: 'Pourquoi ?', lang: 'fr' },
      { id: 4, text: '', lang: 'fr' },
      { id: 5, text: 'How?', lang: null },
    ]
    await set(items)
    await settle(page)
    expect(await langs(page, 'ubc-cards')).toEqual(['ar', null, 'fr', 'en', null])
    expect(
      await page
        .locator('ubc-cards')
        .evaluate((el) => (el as HTMLElement & { items: { lang?: string }[] }).items.map(({ lang }) => lang)),
    ).toEqual(['ar', undefined, 'fr', 'fr', undefined])
    await set(items.map((item) => ({ ...item, lang: item.id === 3 ? 'fr-CA' : item.id === 1 ? undefined : item.lang })))
    await settle(page)
    expect(await langs(page, 'ubc-cards'), 'a new language alone draws again').toEqual([
      null,
      null,
      'fr-CA',
      'en',
      null,
    ])
    expect(await axe(page)).toEqual([])
    expect(said).toEqual([])
  })

  test('on a row of ubc-chart, and on a cell or a row of its table', async ({ page }) => {
    const said = listen(page)
    await visit(page, 'examples/app/smallest.html')
    await page.evaluate(() => {
      const el = document.querySelector('ubc-app')!.appendChild(document.createElement('ubc-chart'))
      Object.assign(el, {
        rows: [
          { label: 'أوزون', count: 4, lang: 'ar' },
          { label: 'Methane', count: 1 },
        ],
      })
    })
    await settle(page)
    expect(await langs(page, 'ubc-chart')).toEqual(['ar', null])
    expect(await page.locator('ubc-chart').evaluate((el) => (el as HTMLElement & { rows: object[] }).rows)).toEqual([
      { label: 'أوزون', count: 4, lang: 'ar' },
      { label: 'Methane', count: 1 },
    ])
    await page.locator('ubc-chart').evaluate((el) => {
      Object.assign(el, { rows: [{ label: 'أوزون', count: 5, lang: 'ar' }] })
    })
    await expect(page.locator('ubc-chart').getByRole('status')).toHaveText('Answers: 5. أوزون is first with 5.')
    await expect(page.locator('ubc-chart').getByRole('status').locator('[lang="ar"]')).toHaveText('أوزون')

    await page.evaluate(() => {
      document
        .querySelector('ubc-chart')!
        .replaceWith(
          Object.assign(document.createElement('ubc-chart'), {
            innerHTML:
              '<table><caption lang="ar">الغازات</caption><tr><th scope="row" lang="ar">أوزون</th><td>4</td></tr><tr lang="fr"><th scope="row">Méthane</th><td>1</td></tr><tr><th scope="row">Water</th><td>1</td></tr></table>',
          }),
        )
    })
    await settle(page)
    expect(await langs(page, 'ubc-chart')).toEqual(['ar', 'fr', null])
    await expect(page.locator('ubc-chart [part="caption"]')).toHaveAttribute('lang', 'ar')
    expect(said).toEqual([])
  })
})
