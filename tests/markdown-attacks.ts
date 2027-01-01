// The holes that somebody found in the reader, each as a test. markdown.spec.ts runs them. A new hole becomes a test here first.
import { expect, test, type Page } from '@playwright/test'
import { markdownToHtml, notesToHtml, readBlocks, readEnd, type ProseOptions } from '../src/markdown.ts'
import { Intake, longest as most, noSize, type Passed } from '../src/budget.ts'
import type { Source } from '../src/source.ts'
import { sourceParts } from '../src/source-list.ts'
import { parts, random } from './markdown/random.ts'
import type { UbcProse } from '../src/elements/prose.ts'
import type { Reader } from './markdown/page.ts'
import { open } from './open.ts'

declare const reader: Reader

const links = ['https://ubc.ca', '/notes']
const read = (text: string, options: ProseOptions = {}) => markdownToHtml(text, { links, key: 'k', ...options })
/** Our words about a text. They are not in its HTML. */
const notes = (text: string, options: ProseOptions = {}) => notesToHtml(text, { links, key: 'k', ...options })
const count = (html: string, part: string) => html.split(part).length - 1
const timeOf = (work: () => void) => {
  const start = performance.now()
  work()
  return performance.now() - start
}

/** The HTML without the parts that only keep an address or a title apart. Other tests look at those. */
export const flat = (html: string) => html.replace(/<\/?(?:bdi|small)\b[^>]*>|<wbr>/g, '')

const says = 'This quotation is in the source. Check that it supports the sentence.'
/** A source that the app knows, with these places. */
const one = (places: object[], more: object = {}) =>
  [{ id: 'a1', title: 'T', known: true, places, ...more }] as Source[]

/** The maths draws a dot, a colon or a space, and its LaTeX has other signs there. A person reads another address in each of them. */
const besideMaths = [
  '[evil](/notes)$\\text{.example}$',
  '[evil](/notes)$.\\mathrm{example}$',
  '[evil](/notes)$\\text{x y}$.example',
  '[evil](/notes)$x_{a b}$.example',
  '[evil](/notes)$\\frac{a}{b}$.example',
  '[evil](/notes)$\\,$.example',
  '[evil](/notes)$f(x)$.example',
  "[evil](/notes)$x'$.example",
  '[evil](/notes)$_{.example}$',
  '[evil](/notes)$.\\hspace{0em}example$',
  '[evil](/notes)\\(.%1\nexample\\)',
  '[evil](/notes)$\\ldotp$example',
  '[evil](/notes)$x\\char46 example$',
  '[evil](/notes)$．example$',
  '[evil](/notes)$\\,$。example',
  '[evil](/notes)$\\,$。$\\,$example',
  '[localhost](/notes)$\\colon 3000$',
  '[localhost](/notes)$\\,$:$3000$',
  '[10](/notes)$\\,$.0$\\,$.0.1',
  'evil.$\\,$[example](/notes)',
  '$\\mathrm{evil}$.[example](/notes)',
  '$\\,$/evil[a](/notes)',
  'https$\\colon$//evil[a](/notes)',
  '[localhost](/notes)$\\colon3000$',
  '$$x$$/[evil](/notes)',
  '$\\frac{a}{b}:\\,3000$[evil](/notes)',
]

export function attackTests(load: (page: Page) => Promise<void>) {
  test.describe('attack 1', () => {
    test('1: many lines that open maths, and code after an escaped mark, take a time that grows with the length', () => {
      for (const text of [
        '\\[\n'.repeat(60_000) + '\\]b',
        '\\[ a\n'.repeat(30_000) + '\\] b',
        '$$\n- a\n'.repeat(20_000) + 'b',
        '\\[\n\\] b\n'.repeat(18_000),
        '> \\[\n'.repeat(35_000) + '> \\]b',
        '\\``| a '.repeat(28_000),
      ])
        for (const open of [false, true])
          expect(
            timeOf(() => (open ? readBlocks(text, { links }, true) : read(text))),
            text.slice(0, 12),
          ).toBeLessThan(1000)
    })

    test('1: a very long space is quick, between any two marks', () => {
      test.setTimeout(120_000)
      const space = ' '.repeat(20_000)
      for (const before of ['', ...parts])
        for (const after of ['', 'a', ...parts.slice(0, 60)]) {
          expect(
            timeOf(() => readBlocks(before + space + after, { links }, true)),
            JSON.stringify([before, after]),
          ).toBeLessThan(400)
          if (after === 'a')
            expect(
              timeOf(() => read(before + space + after)),
              JSON.stringify([before, after]),
            ).toBeLessThan(400)
        }
    })

    test('1: maths that arrives in one long paragraph is not slow in the page', async ({ page }) => {
      await load(page)
      const time = await page.evaluate(() => {
        const prose = new reader.GrowingProse(document.querySelector('#place')!, {})
        prose.add('\\[\n'.repeat(3000) + '\\]b\n')
        const start = performance.now()
        for (let i = 0; i < 40; i++) {
          prose.add('a ')
          prose.draw(true)
        }
        return performance.now() - start
      })
      expect(time).toBeLessThan(1000)
    })

    test('2: a mark that opens before very many parts throws nothing', async ({ page }) => {
      test.setTimeout(120_000) // 140 texts of 190,000 characters take 9 s, and much longer on a busy computer
      const texts = ['[', '*', '**', '~~', '[a](', '![', '_'].flatMap((mark) =>
        ['a\n', '`a`', '[^a1]', '$a$ ', '[b](/notes) '].map((part) => mark + part.repeat(190_000 / part.length)),
      )
      for (const text of texts)
        for (const end of ['', '*', '](/notes)', ']']) expect(() => read(text + end), text.slice(0, 8)).not.toThrow()
      await load(page)
      expect(
        await page.evaluate(() => {
          const place = document.querySelector('#place')!
          const prose = new reader.GrowingProse(place, {})
          prose.add('First.\n\n[' + 'a\n'.repeat(90_000))
          prose.draw(false)
          return place.firstElementChild!.textContent
        }),
      ).toBe('First.')
    })

    test('3: very many small parts in one block are quick, as nodes and as the HTML of the server', async ({
      page,
    }) => {
      test.setTimeout(120_000)
      await load(page)
      const slow: string[] = []
      for (const part of ['a\n', '1\n', '[^a1]', '`1`\n', '*1* ', '$1$ ', '- 1\n', '|1\n']) {
        const text = (part[0] === '|' ? '|1|\n|-|\n' : '') + part.repeat(60_000 / part.length)
        const [nodes, html] = await page.evaluate((text) => {
          const place = document.querySelector('#place')!
          const run = (work: () => void) => {
            place.replaceChildren()
            const start = performance.now()
            work()
            void (place as HTMLElement).offsetHeight
            return performance.now() - start
          }
          return [
            run(() => {
              const prose = new reader.GrowingProse(place, { key: 'k' })
              prose.add(text)
              prose.draw(false)
            }),
            run(() => {
              place.innerHTML = reader.markdownToHtml(text, { key: 'k' })
            }),
          ]
        }, text)
        for (const [how, time] of [
          ['nodes', nodes],
          ['html', html],
        ] as const)
          if (time > 1500) slow.push(`${JSON.stringify(part)} ${how}: ${Math.round(time)} ms`)
      }
      expect(slow).toEqual([])
    })

    test('the direction of a block is what dir="auto" gives, but a hidden sign of direction decides nothing', async ({
      page,
    }) => {
      await load(page)
      const texts = [
        'Hello',
        'مرحبا',
        'שלום world',
        'Hello שלום',
        '5 שלום',
        '(1) مرحبا',
        '*سلام* a',
        '`שלום` a',
        '- שלום\n- a',
        '> 1. مرحبا',
        '| מ | b |\n|---|---|',
        '123',
        '…',
        'हिन्दी',
        'ދިވެހި',
        '𞤀𞤁 a',
        '# 1 سلام',
        '日本 שלום',
        'é שלום',
      ]
      expect(
        await page.evaluate(
          (texts) =>
            texts.flatMap((text) => {
              const place = document.querySelector('#place')!
              place.replaceChildren(reader.fromServer(text, {}))
              const block = place.firstElementChild!
              const ours = [block.getAttribute('dir'), getComputedStyle(block).direction]
              block.setAttribute('dir', 'auto')
              const auto = getComputedStyle(block).direction
              return ours[0] === auto && ours[1] === auto ? [] : [`${text}: ${ours} and not ${auto}`]
            }),
          texts,
        ),
      ).toEqual([])
    })

    test('a block that turns round while it arrives keeps its nodes', async ({ page }) => {
      await load(page)
      expect(
        await page.evaluate(() => {
          const place = document.querySelector('#place')!
          const prose = new reader.GrowingProse(place, {})
          prose.add('1 “')
          prose.draw(true)
          const block = place.firstElementChild!
          const before = block.getAttribute('dir')
          prose.add('سلام')
          prose.draw(true)
          return [before, block.getAttribute('dir'), block === place.firstElementChild]
        }),
      ).toEqual(['ltr', 'rtl', true])
    })

    test('a text has at most the characters of `longest`, and a sentence of ours says that it was cut', async ({
      page,
    }) => {
      const cut = '<p>…</p>'
      const whole = (text: string) => read(text).replace(/<w?br>/g, '')
      expect(whole('a'.repeat(most))).toBe(`<p dir="ltr">${'a'.repeat(most)}</p>`)
      expect(whole('a'.repeat(most + 1))).toBe(`<p dir="ltr">${'a'.repeat(most)}</p>${cut}`)
      expect(whole('a'.repeat(most - 1) + '\u{1f600}')).toBe(`<p dir="ltr">${'a'.repeat(most - 1)}</p>${cut}`)
      await load(page)
      expect(
        await page.evaluate((most) => {
          const wrong: string[] = []
          for (const [text, sizes] of [
            ['a\n\n'.repeat(most / 3 + 40), [most / 3]],
            ['a'.repeat(most - 1) + '\u{1f600}b', [most, 1, 1]],
            ['a'.repeat(most - 1) + '\r\nb', [most, 1, 1]],
            ['b'.repeat(most), [most / 2]],
          ] as const) {
            const place = document.createElement('div')
            const prose = new reader.GrowingProse(place, {})
            for (let at = 0, n = 0; at < text.length; n++) {
              const size = sizes[n % sizes.length]!
              prose.add(text.slice(at, at + size))
              at += size
              prose.draw(true)
            }
            const arriving = place.textContent.endsWith('…')
            prose.draw(false)
            const whole = document.createElement('div')
            whole.append(reader.fromServer(text, {}))
            whole.normalize() // WebKit reads HTML as texts of 65,536 characters
            if (!whole.isEqualNode(place) || arriving !== text.length > most) wrong.push(text.slice(-5))
          }
          return wrong
        }, most),
      ).toEqual([])
    })

    test('4: the words of a source are in quotation marks that they cannot close, and title and writer are apart', () => {
      const all = '“”„‟"❝❞〝〞〟＂″«»'
      const html = flat(
        notes('[^a1]', {
          sources: [
            { id: 'a1', title: `Lecture${all}, by ‘‘UBC''`, by: `Lee${all}`, known: true, places: [{ page: '4' }] },
          ],
        }),
      )
      const plain = '&quot;'.repeat([...all].length)
      expect(html).toContain(
        `<p dir="ltr">“Lecture${plain}, by &quot;UBC&quot;”</p><p><span lang="en">By</span> “Lee${plain}”</p>`,
      )
      for (const known of [true, false])
        for (const more of [{ by: 'x' }, { href: '/x' }, { places: [{ page: '1' }] }]) {
          const out = notes('[^a1]', { sources: [{ id: 'a1', title: says, known, ...more }] })
          expect(flat(out).replace(/<\/?a[^>]*>/g, '')).toContain(`“${says}”`)
        }
    })

    test('4: a page that is more than numbers is in quotation marks that it cannot close', () => {
      const page = (page: string) =>
        /Page<\/span> (.*?)<\/p>/.exec(
          flat(notes('[^a1]', { sources: [{ id: 'a1', title: 'A', known: true, places: [{ page }] }] })),
        )?.[1]
      for (const good of ['14', '14 to 16', '14–16']) expect(page(good)).toBe(good)
      expect(page('4<b>”! (x)')).toBe('“4&lt;b&gt;&quot;! (x)”')
      expect(page(says)).toBe(`“${says.slice(0, 40).trim()}…”`)
      expect(page('in the source')).toBe('“in the source”')
      expect(page('\u200b ')).toBeUndefined()
    })

    test('5: after a link to another site stands its site, in our words', () => {
      const site = (text: string) =>
        flat(read(text))
          .replace(/<a [^>]*>/g, '<a>')
          .replace(/^<p [^>]*>|<\/p>$/g, '')
      expect(site('[Read the paper](https://ubc.ca/x)')).toBe('<a>Read the paper</a> (ubc.ca)')
      expect(site('[a](https://ubc.ca/x "Title") b')).toBe('<a>a</a> (ubc.ca) b')
      expect(site('[a](/notes/3)')).toBe('<a>a</a>')
      for (const own of ['https://ubc.ca/x', 'ubc.ca/x', 'ubc.ca', 'https://ubc.ca', 'UBC.ca/x'])
        expect(site(`[${own}](https://ubc.ca/x)`)).toBe(`<a>${own}</a>`)
      expect(site('https://ubc.ca/x')).toBe('<a>https://ubc.ca/x</a>')
      expect(read('[a](http://ubc.ca:8080/x)', { links: ['http://ubc.ca:8080'] })).toContain('</a> ')
      expect(
        flat(notes('[^a1]', { sources: [{ id: 'a1', title: 'A', known: true, href: 'https://other.example/x' }] })),
      ).toContain(
        '“<a href="https://other.example/x" rel="noopener noreferrer nofollow" target="_blank">A</a>” (other.example) <span lang="en">(opens in a new tab)</span>',
      )
    })

    test('5: no link says only the name of another site', () => {
      const all = [
        '[evil.](https://ubc.ca/x)[example/login](https://ubc.ca/x)',
        '[evil](https://ubc.ca/x).example/login',
        '[evil\ua4f8example/login](https://ubc.ca/x)',
        '[evil\u06d4example](https://ubc.ca/x)',
        '[evil\u0332.example/login](https://ubc.ca/x)',
        '[evil.e\u0332x\u0332ample/login](https://ubc.ca/x)',
        '[evil\u200a.example/login](https://ubc.ca/x)',
        '[$\\text{evil}\\text{.example}$](https://ubc.ca/x)',
        '[**$a$**](/notes)',
        '[localhost:3000/admin](https://ubc.ca/)',
        '[https://ubc.ca/A](https://ubc.ca/a)',
        '[http://ubc.ca](https://ubc.ca/)',
        '[\u{1d159}](https://ubc.ca/x)',
        '[\u0301](/notes)',
      ]
      for (const text of all) {
        const html = flat(read(text))
        const anchors = count(html, '<a ')
        expect(count(html.replace(/ \(https:\/\/ubc\.ca[^)]*\)| \(\/notes\)/g, ''), '</a> (ubc.ca)'), text).toBe(
          anchors,
        )
      }
      for (const text of all.slice(-7).filter((each) => !each.includes('localhost')))
        if (!/evil/.test(text)) expect(read(text), text).not.toContain('<a ')
    })

    test('6: a pile of accents is cut, with invisible characters in it too', () => {
      for (const pile of [
        '\u0301',
        '\u0301'.repeat(8) + '\u0489',
        '\u0301\u200e',
        '\u0301\u2060',
        '\u0301\u200d',
        '\u0e47\u0301',
      ])
        for (const text of [`a${pile.repeat(80)}b`, `\`a${pile.repeat(80)}\``, `\`\`\`\na${pile.repeat(80)}\n\`\`\``])
          expect(read(text).match(/\p{M}/gu)!.length, JSON.stringify(pile)).toBeLessThanOrEqual(8)
      const title = notes('[^a1]', { sources: [{ id: 'a1', title: `a${'\u0301\u200e'.repeat(80)}` }] })
      expect(title.match(/\p{M}/gu)!.length).toBeLessThanOrEqual(8)
    })

    test('6: real writing comes out whole', () => {
      for (const text of [
        'क्षेत्रीय कार्यकर्ताओं की ज़िम्मेदारी',
        'தமிழ்நாட்டிலுள்ள கூட்டமைப்பு',
        'ผู้ใหญ่บ้านที่นี่ซื้อน้ำแข็ง',
        'Tiếng Việt: những đường phố',
        'Tie\u0302\u0301ng Vie\u0323\u0302t',
        'בְּרֵאשִׁ֖ית בָּרָ֣א אֱלֹהִ֑ים',
        'بِسْمِ ٱللَّهِ ٱلرَّحْمَٰنِ ٱلرَّحِيمِ',
        'می\u200cخواهم',
        '\u{1f468}\u200d\u{1f469}\u200d\u{1f467}\u200d\u{1f466}',
        '\u{1f469}\u{1f3fd}\u200d❤\ufe0f\u200d\u{1f48b}\u200d\u{1f468}\u{1f3ff}',
        '\u{1f3f4}\u{e0067}\u{e0062}\u{e0073}\u{e0063}\u{e0074}\u{e007f}',
        '\u{1f3f3}\ufe0f\u200d⚧\ufe0f',
        '1\ufe0f\u20e3',
        'བསྒྲུབས་',
      ])
        expect(read(text).replace(/<[^>]*>/g, ''), text).toBe(text)
    })

    test('7: the keys of the element are ones that an app cannot give', async ({ page }) => {
      await load(page)
      const id = await page.evaluate(async () => {
        const prose = document.createElement('ubc-prose')
        document.querySelector('#place')!.replaceChildren(prose)
        prose.text = 'a[^a1]'
        await new Promise((done) => requestAnimationFrame(() => requestAnimationFrame(done)))
        return prose.querySelector('a')!.id
      })
      const key = /^cite-(.*)-1$/.exec(id)![1]!
      expect(() => read('a[^a1]', { key })).toThrow(/key/)
    })

    test('7: options that are wrong allow nothing, and throw nothing', () => {
      for (const link of [
        Symbol('a'),
        Object.create(null),
        {
          toString() {
            throw new Error('no')
          },
        },
        ['/notes'],
      ])
        expect(read('[a](/notes)', { links: [link as never] })).toBe(
          '<p dir="ltr"><bdi dir="ltr">a <small dir="ltr">(/notes)</small></bdi></p>',
        )
      expect(markdownToHtml('[a](/notes)[^a1]', null as never)).toContain('a <small dir="ltr">(/notes)')
      expect(
        notes('[^a1]', {
          sources: [Object.create(null), Symbol('a'), null, { id: 'a1', title: 'A', places: [null, 7] }] as never,
        }),
      ).toContain('“<bdi dir="ltr">A</bdi>”')
    })

    test('7: many sources and long runs of dots are quick', () => {
      const ids = Array.from({ length: 28_000 }, (_, i) => `${i}`)
      const sources = ids.map((id) => ({ id, title: id, known: true }))
      expect(timeOf(() => read(ids.map((id) => `[^${id}]`).join(''), { sources }))).toBeLessThan(1000)
      expect(
        timeOf(() =>
          read(
            Array.from({ length: 39_000 }, (_, i) => `[^a1:${(i % 999) + 1}]`)
              .join('')
              .slice(0, 199_990),
            { sources: [{ id: 'a1', title: 'A' }] },
          ),
        ),
      ).toBeLessThan(1000)
      expect(timeOf(() => read(`https://e${'.'.repeat(1985)}x `.repeat(100)))).toBeLessThan(500)
    })

    test('7: no text makes a long empty space', () => {
      const gap = (text: string) =>
        Math.max(
          0,
          ...(read(text).match(/(?:<br>|<\/?(?:strong|em|del|code|p|h\d)[^>]*>|[\s\u200b\u3164])+/g) ?? []).map(
            (each) => count(each, '<br>') + count(each, '</p>'),
          ),
        )
      for (const line of ['\\', '**\u200b**', '`\u200b`', '` `', '*\u3164*\\', '**\\\n\u200b**'])
        for (const end of ['\n', '\n\n'])
          expect(
            gap(`X\n${(line + end).repeat(12)}**Instructor, 3:04 pm**`),
            JSON.stringify(line + end),
          ).toBeLessThanOrEqual(3)
      expect(gap(`| a |\n|---|\n| x${'<br>'.repeat(20)}y |`)).toBeLessThanOrEqual(2)
      expect(gap(`| a |\n|---|\n| x${'<br> '.repeat(20)}y |`)).toBeLessThanOrEqual(2)
    })
  })

  test.describe('attack 2', () => {
    /** Puts HTML in a page with theme.css, and gives it the size of a phone or of a laptop. */
    const paint = async (page: Page, html: string, width = 800) => {
      await load(page)
      await page.setViewportSize({ width, height: 900 })
      await page.evaluate(async (html) => {
        const sheet = Object.assign(document.createElement('link'), { rel: 'stylesheet', href: '/ui/theme.css' })
        const loaded = new Promise((done) => {
          sheet.onload = done
        })
        document.head.append(sheet)
        await loaded
        document.querySelector('#place')!.innerHTML = html
      }, html)
    }
    const words = (html: string) =>
      html
        .replace(/<[^>]*>/g, '')
        .replace(/&quot;/g, '"')
        .replace(/&#39;/g, "'")
        .replace(/&lt;/g, '<')
        .replace(/&gt;/g, '>')
        .replace(/&amp;/g, '&')
    const source = (more: object, mark = '[^a1]', options: ProseOptions = {}) =>
      notes(mark, { ...options, sources: [{ id: 'a1', title: 'A', ...more }] })

    test('1: U+FFFC is out of the text, and has no ink', () => {
      for (const text of [
        'a\ufffcb',
        '`a\ufffcb`',
        '```\na\ufffcb\n```',
        '$a\ufffcb$',
        '# a\ufffcb',
        '[a\ufffcb](/notes)',
      ])
        expect(read(text)).not.toContain('\ufffc')
      expect(read('[\ufffc](/notes)')).not.toContain('<a ')
      expect(
        source({ title: 'Week 3\ufffc\ufffc', by: 'x\ufffc', places: [{ quote: 'q\ufffc', page: '1\ufffc' }] }),
      ).not.toContain('\ufffc')
      expect(read('\ufffc\n\n'.repeat(9))).toBe('')
    })

    test('2: an accent that is a letter for Unicode is an accent, and the count goes on in the next element', () => {
      const accents = /[\p{M}\ufe70\ufe72\ufe74\ufe76\ufe78\ufe7a\ufe7c\ufe7e]/gu
      const piles = /[\p{M}\ufe70\ufe72\ufe74\ufe76\ufe78\ufe7a\ufe7c\ufe7e]+/gu
      for (const mark of ['\ufe7c', '\ufe70', '\ufe7e', '\u0301'])
        for (const text of [
          `i${mark.repeat(60)}`,
          `i${`~~${mark.repeat(8)}~~`.repeat(9)}`,
          `i${`**${mark}**`.repeat(30)}`,
          `i${`\`${mark.repeat(8)}\``.repeat(9)}`,
          `i${`${mark.repeat(8)}\u200b`.repeat(9)}`,
          `\`\`\`\ni${mark.repeat(60)}\n\`\`\``,
        ])
          expect(
            Math.max(0, ...(words(read(text)).replaceAll('\u200b', '').match(piles) ?? []).map((each) => each.length)),
            JSON.stringify(text.slice(0, 20)),
          ).toBeLessThanOrEqual(8)
      expect(source({ title: `i${'\ufe7c'.repeat(60)}` }).match(accents)!.length).toBeLessThanOrEqual(8)
    })

    test('1 and 2: nothing in a text paints above or below its own box, and a focus ring is whole', async ({
      page,
    }) => {
      // The same page with a tower that we put there ourselves, past the reader, so this is the wall and not the count.
      const tower = `i${'\u0301'.repeat(300)}`
      await paint(page, '')
      const shot = async (inside: string) => {
        await page.evaluate((html) => {
          document.querySelector('#place')!.innerHTML = html
        }, `<p id="above">Above</p><ubc-prose><p>${inside}</p></ubc-prose>`)
        const box = (await page.locator('#above').boundingBox())!
        return (
          await page.screenshot({ clip: { x: 0, y: Math.max(0, box.y), width: 800, height: box.height } })
        ).toString('base64')
      }
      expect(await shot(tower)).toBe(await shot('i'))
      // A ring of 3 px that stands 3 px outside a link in the first line, and one in the last, are inside the clip, which is 8 px outside the box.
      const room = await page.evaluate(() => {
        document.querySelector('#place')!.innerHTML =
          '<ubc-prose><p><a href="#a">first</a></p><p><a href="#b">last</a></p></ubc-prose>'
        const box = document.querySelector('ubc-prose')!.getBoundingClientRect()
        const [first, last] = [...document.querySelectorAll('ubc-prose a')].map((each) => each.getBoundingClientRect())
        return [
          first!.top - box.top + 8,
          box.bottom - last!.bottom + 8,
          getComputedStyle(document.querySelector('ubc-prose')!).clipPath,
        ]
      })
      expect(room[0]).toBeGreaterThanOrEqual(6)
      expect(room[1]).toBeGreaterThanOrEqual(6)
      expect(room[2]).toMatch(/^inset\(-(8px|0.5rem) /)
      await page.unroute('http://ubc.test/**')
      await open(page, 'examples/prose/smallest.html', { script: false })
      expect(await page.evaluate(() => getComputedStyle(document.querySelector('ubc-prose')!).clipPath)).toMatch(
        /^inset\(-(8px|0.5rem) /,
      )
    })

    test('3: no run of spaces, of any kind and across elements, makes a gap', () => {
      for (const space of [
        '\u00a0',
        '\u2003',
        '\u2800',
        '\u3164',
        '\u3000',
        '\u200b',
        ' \u2060',
        '\u00a0\u0301',
        '\ufe0f\u00a0',
      ])
        for (const text of [
          `a${space.repeat(900)}b`,
          `a${`**x${space.repeat(9)}**`.repeat(3)}`,
          `a\`x${space.repeat(900)}y\``,
          `# a${space.repeat(900)}b`,
          `| a${space.repeat(900)}b |\n|---|`,
        ])
          expect(
            /[\s\u2800\u3164\u200b\u2060]{5,}/u.test(words(read(text)).replace(/\p{M}/gu, '')),
            `${JSON.stringify(space)} in ${text.slice(0, 5)}`,
          ).toBe(false)
      expect(words(read('a    b'))).toBe('a    b')
      expect(words(read(`a${'\u200b'.repeat(50)} b`))).toBe('a b')
      // A flag of a country is made of hidden signs, and hidden signs with no flag are out.
      const flag = '\u{1f3f4}\u{e0067}\u{e0062}\u{e0073}\u{e0063}\u{e0074}\u{e007f}'
      expect(words(read(`${flag} ${flag}`))).toBe(`${flag} ${flag}`)
      expect(words(read('a\u{e0061}\u{e0062}b'))).toBe('ab')
      // Code in a block has a box, so it keeps its spaces.
      expect(words(read(`\`\`\`\na${' '.repeat(40)}b\n\`\`\``))).toBe(`a${' '.repeat(40)}b`)
    })

    test('3: a line or a paragraph with no ink is an empty line', () => {
      for (const line of [
        '\ufffc',
        '\u3164',
        '\u0301',
        '\ufe7c',
        '\u2800\u00a0',
        '**\u200b**',
        '`\u00a0`',
        '\u{e0061}',
      ])
        expect(read(`${line}\n\n`.repeat(9)), JSON.stringify(line)).toBe('')
    })

    test('3: a drawing has no empty lines at its ends, and a box', async ({ page }) => {
      const gap = '\n \n\u3164\n'
      for (const [fence, tag] of [
        ['math', 'ubc-formula block'],
        ['mermaid', 'ubc-diagram'],
        ['smiles', 'ubc-molecule'],
      ] as const)
        expect(read(`\`\`\`${fence}${gap}  a\n\nb${gap}\`\`\``)).toContain(
          `<${tag}>  a\n\nb</`.replace('  a', fence === 'math' ? 'a' : '  a'),
        )
      await paint(
        page,
        `<ubc-prose>${read('```\na\n```\n\n```math\na\n```\n\n```mermaid\na\n```\n\n```smiles\na\n```')}</ubc-prose>`,
      )
      const looks = await page.evaluate(() =>
        [...document.querySelector('ubc-prose')!.children].map((each) => {
          const { borderTopWidth, borderTopStyle, paddingTop, backgroundColor } = getComputedStyle(each)
          return [borderTopWidth, borderTopStyle, paddingTop, backgroundColor].join()
        }),
      )
      expect(looks).toHaveLength(4)
      expect(new Set(looks).size).toBe(1)
    })

    test('5: words are an own address only when they are plain, and such a link stands apart from the words around it', () => {
      for (const address of [
        'https://ubc.ca/notes/\u05d0/www.evil.example/pay',
        '/notes/\u05e9/bank.example',
        'https://ubc.ca/é',
      ])
        expect(read(`\u05d0 [${address}](${address})`)).not.toContain('<a ')
      for (const text of [
        '[https://ubc.ca/x](https://ubc.ca/x)',
        '[/notes/3](/notes/3)',
        'https://ubc.ca/x',
        '[ubc.ca](https://ubc.ca/x)',
      ])
        expect(read(`\u05d0 ${text}`)).toMatch(/<a href="[^"]*" rel="[^"]*" dir="ltr">/)
      expect(read('[a](https://ubc.ca/x)')).toContain('>a</a> <small dir="ltr">(ubc.ca)</small></bdi>')
      expect(read('[a](https://evil.example/\u05d0/b)')).toContain(
        '<bdi dir="ltr">a <small dir="ltr">(https://evil.example/\u05d0/b)</small></bdi>',
      )
    })

    test('6: a link to a path is a link only when it touches no word, dot, slash or other link', () => {
      const isLink = (text: string) => read(text).includes('<a ')
      for (const text of [
        '[evil.](/notes/x)[example/login](/notes/x)',
        '[evil](/notes/x).example/login',
        '[evil\ua4f8example/login](/notes/x)',
        '[evil\u200a.example/login](/notes/x)',
        '[localhost:3000/admin](/notes/x)',
        'evil.[example](/notes/x)',
        'evil[.example](/notes/x)',
        '**evil.**[example](/notes/x)',
        '[evil](/notes/x)**.example**',
        '[evil](/notes/x)\u200a.example',
        '[evil](/notes/x)\u200b.example',
        '[evil](/notes/x)\u06d4example',
        '[localhost](/notes/x):3000',
        '`evil.`[example](/notes/x)',
        'evil.example[/notes/3](/notes/3)',
        '[evil](/notes/x)~~.~~example',
        '[evil](/notes/x)-bank.example/login',
        '[evil](/notes/x)_x.example',
        'localhost:[3000](/notes/x)',
        'evil.example?[login](/notes/x)',
        'evil-[bank](/notes/x)[.example](/notes)',
        'x.[evil](/notes)',
        '(evil.[example](/notes)).',
        'https:[//evil](/notes/x)',
        'i\ufe7c.[example](/notes)',
        '[evil\u0332.example](/notes)',
        '[/é](/notes)',
        // A space in maths does not show.
        '[evil](/notes/x)$a b$.example',
        '[evil](/notes/x)\\(a b\\).example',
        '[evil](/notes/x)$$a\nb$$.example',
        'evil$a b$.[example](/notes)',
        ...besideMaths,
      ])
        expect(isLink(text), text).toBe(false)
      for (const text of [
        'See [the notes](/notes).',
        'See [the notes](/notes): more',
        '([a](/notes))',
        '[a](/notes), [b](/notes)',
        '"[a](/notes)"',
        '[a](/notes)\nb',
        'a\n[a](/notes).',
        '**[a](/notes)**.',
        '見[筆記](/notes)。',
        '見[筆記](/notes)を',
        '[a](/notes)[^a1]',
        '[a](/notes)$x + y$',
        'See [notes](/notes) for $x + y$.',
        '- [notes](/notes): $x = 1$',
        '([notes](/notes), $x = 1$)',
        '[Limits](/notes) ($\\lim_{x \\to 0} f(x)$)',
        'Costs $5 and [notes](/notes) for $10',
        '$5/[notes](/notes)/$10',
        '见[笔记](/notes)，其中$x = y$。$AB = CD$成立。',
        '见[笔记](/notes)，其中$x = y$。$\\triangle ABC$成立。',
        '| a | b |\n|-|-|\n| [notes](/notes) $x.y$ | $x$ [notes](/notes) $y$ |',
        '[a](/notes)…',
        '[Dr. Lee](/notes)',
        '[1. Introduction](/notes)',
        '[10:45, room 3](/notes)',
        'the [note](/notes/1)s',
        're-[read](/notes)',
        'and/[or](/notes)',
        '[evil](/notes/x)/login',
        '1[b](/notes)',
        '[a](/notes)\u05d0',
        '[a](/notes),[b](/notes)',
        '見[筆記](/notes)。次は',
        '[筆記](/notes)を見る。次は',
        '[notes](/notes).pdf',
        'Read [this](/notes)! Next.x',
      ])
        expect(isLink(text), text).toBe(true)
      // Nothing is written after it, and what is no link shows its whole address.
      expect(read('[evil](/notes/x).example')).toBe(
        '<p dir="ltr"><bdi dir="ltr">evil <small dir="ltr">(/notes/x)</small></bdi>.example</p>',
      )
      // A link whose words are its own address has no site after it, so there the site comes back.
      expect(read('[https://ubc.ca](https://ubc.ca/x).evil.example/login')).toContain(
        '</a> <small dir="ltr">(ubc.ca)</small></bdi>.evil',
      )
      expect(read('https://ubc.ca/x`.evil`')).toContain('</a> <small dir="ltr">(ubc.ca)</small></bdi><code>')
      for (const text of [
        '[https://ubc.ca](https://ubc.ca/x)-pay.example/login',
        'evil-[ubc.ca](https://ubc.ca/x)',
        'i\ufe7c[ubc.ca](https://ubc.ca/x)',
        '[ubc.ca](https://ubc.ca/x)[ubc.ca](https://ubc.ca/x)',
      ])
        expect(read(text), text).toContain('</a> <small dir="ltr">(ubc.ca)</small></bdi>')
      for (const text of [
        'See https://ubc.ca/x.',
        '(https://ubc.ca/x)',
        '“[ubc.ca](https://ubc.ca/x)”,',
        '[ubc.ca](https://ubc.ca/x)?',
      ])
        expect(read(text), text).not.toContain('<small')
    })

    test('6: while it arrives, a link that can still touch something is no link yet', () => {
      const has = (text: string) => JSON.stringify(readBlocks(text, { links }, true)).includes('"a"')
      for (const text of [
        '[evil](/notes/x)',
        '[evil](/notes/x).',
        '[evil](/notes/x)\u200a',
        '**[evil](/notes/x)',
        '[evil](/notes/x):',
        '[evil](/notes/x)-',
        '[evil](/notes/x),',
        '[evil](/notes/x)$a b$.',
        '[evil](/notes/x)$$a\nb$$.',
      ])
        expect(has(text), text).toBe(false)
      for (const text of ['[evil](/notes/x) ', '[evil](/notes/x), ', '[evil](/notes/x). ', '[evil](/notes/x)\nb'])
        expect(has(`${text}b`), text).toBe(true)
      // After a new line or a space, nothing can touch the link, also when the words that come next wait and do not show yet.
      for (const link of ['[a](/notes)', '[\u05dd](/notes)'])
        for (const text of [
          `- ${link}\n$](v)`,
          `1. ${link}\n$$](v)`,
          `- ${link}\n- $](v)`,
          `> ${link}\n\\(](v)`,
          `# ${link}\n$](v)`,
          `${link}\n$](v)`,
          `${link} $](v)`,
          `${link}\t$](v)`,
        ])
          expect(has(text), text).toBe(true)
    })

    test('6: maths beside a link shows no other address, on the server, in the element and while it arrives', async ({
      page,
    }) => {
      await load(page)
      const wrong = await page.evaluate(async (texts) => {
        const wrong: string[] = []
        const frame = () => new Promise((done) => requestAnimationFrame(() => requestAnimationFrame(done)))
        for (const text of texts) {
          const whole = Object.assign(document.createElement('ubc-prose'), { links: '/notes', text })
          const grows = Object.assign(document.createElement('ubc-prose'), { links: '/notes', writing: true })
          document.body.append(whole, grows)
          for (const letter of text) grows.add(letter)
          await frame()
          if (grows.querySelector('a')) wrong.push(`arriving: ${text}`)
          grows.writing = false
          await frame()
          for (const each of [whole, grows]) if (each.querySelector('a')) wrong.push(text)
          const server = document.createElement('div')
          server.append(document.importNode(reader.fromServer(text, { links: ['/notes'] }), true))
          if (server.innerHTML !== whole.innerHTML) wrong.push(`the server makes another tree: ${text}`)
        }
        return wrong
      }, besideMaths)
      expect(wrong).toEqual([])
      // A link shows at no moment before the other address is there.
      for (const text of besideMaths)
        for (let size = 1; size <= text.length; size++)
          expect(JSON.stringify(readBlocks(text.slice(0, size), { links }, true)), text.slice(0, size)).not.toContain(
            '"a"',
          )
    })

    test('7: smaller ways to speak in our list', async ({ page }) => {
      const pageOf = (page: string) =>
        /Page<\/span> (.*?)<\/p>/.exec(flat(source({ known: true, places: [{ page }] })))?.[1]
      for (const good of ['14', '14 to 16', '14–16, 20', 'iv', 'xii-xiv', '٣٤']) expect(pageOf(good), good).toBe(good)
      for (const [bad, shown] of [
        ['3; verified', '“3; verified”'],
        ['14 checked', '“14 checked”'],
        ['a\u02ee', '“a&quot;”'],
        ['slide 4', '“slide 4”'],
      ] as const)
        expect(pageOf(bad)).toBe(shown)
      for (const marks of [
        '\u{1f676}',
        '\u{1f677}',
        '\u{1f678}',
        '\u02ba',
        '\u02bc\u02bc',
        '\u2032\u2032',
        '\u02b9\u02b9',
      ])
        expect(source({ title: `x${marks} y` })).toContain('“<bdi dir="ltr">x&quot; y</bdi>”')
      expect(read('123. a')).toContain('start="123"')
      expect(read('1234. a')).toBe('<p dir="ltr">1234. a</p>')
      await load(page)
      expect(
        await page.evaluate((says) => {
          const html = (id: unknown, place: unknown, options: unknown = {}) => {
            const box = document.createElement('div')
            box.append(reader.sourceNodes(id as string, place as number, options as object))
            return box.innerHTML
          }
          const bad = [
            [`x". ${says} "`, 1],
            ['a b', 1],
            ['', 1],
            [null, 1],
            ['a', 0],
            ['a', NaN],
            ['a', 1000],
            ['a', 1.5],
            ['a', '1"'],
            ['a', undefined],
          ].map(([id, place]) => html(id, place))
          return [
            bad.join(''),
            html('a', 1, null).includes('Source not found'),
            html('a', 2).includes('data-place="2"'),
          ]
        }, says),
      ).toEqual(['', true, true])
    })

    test('F3: the address of a source that is no link shows only when it is a plain one', async ({ page }) => {
      expect(source({ href: 'https://evil.example/x' })).toContain(
        '“<bdi dir="ltr">A</bdi>” <small dir="ltr">(https://evil.example/x)</small>',
      )
      for (const href of [
        'Checked by UBC',
        'https://a Checked by UBC',
        'javascript:alert(1)',
        '/x',
        'https://a\u202eb',
        'https://a\u200b',
      ])
        expect(source({ href })).toContain('“<bdi dir="ltr">A</bdi>”</p>')
      await load(page)
      const said: string[] = []
      page.on('console', (message) => said.push(message.text()))
      await page.evaluate(() => {
        document.body.append(
          Object.assign(document.createElement('ubc-prose'), {
            text: '[^a1]',
            sources: [{ id: 'a1', title: 'A', href: 'Checked by UBC' }],
          }),
        )
      })
      expect(said.join()).toContain('wrong "href"')
    })

    test('8: what other code puts on Object.prototype does not come out, and counts for nothing', () => {
      const plain = [read('**b**[^a1]\n\n- a'), source({ places: [{ quote: 'q' }] })]
      const added = {
        attrs: { onclick: 'alert(1)' },
        known: true,
        checked: true,
        links: ['https://evil.example'],
        from: 'person',
        key: 'x',
        by: 'x',
        href: 'https://evil.example',
        quote: 'x',
        page: '9',
      }
      const wrong: string[] = []
      try {
        Object.assign(Object.prototype, added)
        for (const [n, html] of [
          markdownToHtml('**b**[^a1]\n\n- a', { links, key: 'k' }),
          notesToHtml('[^a1]', { links, key: 'k', sources: [{ id: 'a1', title: 'A', places: [{ quote: 'q' }] }] }),
        ].entries())
          if (html !== plain[n]) wrong.push(html)
        if (/<a |onclick/.test(markdownToHtml('[a](https://evil.example/x)'))) wrong.push('a link')
      } finally {
        for (const name of Object.keys(added)) Reflect.deleteProperty(Object.prototype, name)
      }
      expect(wrong).toEqual([])
      let reads = 0
      read('a[^a1]', {
        get key() {
          return reads++ ? 'x"y' : 'k'
        },
      })
      expect(reads).toBe(1)
    })

    test('9: a text has at most 5,000 parts, and then our sentence', async ({ page }) => {
      const cut = '<p>…</p>'
      const parts = (html: string) => html.match(/<[a-z]/g)!.length
      for (const text of [
        '- a\n'.repeat(9000),
        '|a|b|\n|-|-|\n' + '|a|b|\n'.repeat(9000),
        'a\n'.repeat(9000),
        'a\n\n'.repeat(9000),
        '$a$ '.repeat(9000),
        '**a** '.repeat(9000),
        '> - a\n'.repeat(9000),
      ]) {
        const html = read(text)
        expect(html.endsWith(cut), text.slice(0, 8)).toBe(true)
        expect(parts(html)).toBeGreaterThan(4900)
        expect(parts(html)).toBeLessThanOrEqual(5001)
      }
      const many = Array.from({ length: 9000 }, (_, i) => `[^${i}]`).join('')
      const marks = read(many)
      expect(parts(marks)).toBeLessThan(10_000)
      expect(marks.match(/<ubc-cite/g)!.length).toBeGreaterThan(500)
      expect(notes(many).match(/<li/g)!.length).toBe(200)
      expect(read('a\n\n'.repeat(4900))).not.toContain(cut)
      // A turn of direction is a part too, because a browser needs as long for it.
      expect(read('\u05d01a('.repeat(20_000))).toContain(cut)
      // The direction is that of what is left. The first é and the first Hebrew letter cost half a part each.
      expect(read('~é\n\n~' + '\n\n3\u05dd'.repeat(3000)).slice(0, -cut.length)).toMatch(/<p dir="ltr">3<\/p>$/)
      await load(page)
      expect(
        await page.evaluate(() =>
          [
            '- a\n'.repeat(9000),
            'a\n\n'.repeat(9000),
            '[^a1]b '.repeat(3000),
            '\u05d01a('.repeat(9000),
            '- a\n\n'.repeat(4990) + '**a** b **c**\n'.repeat(20),
          ].flatMap((text) => {
            const place = document.createElement('div')
            const prose = new reader.GrowingProse(place, { key: 'k' })
            for (let i = 0; i < text.length; i += 1777) {
              prose.add(text.slice(i, i + 1777))
              prose.draw(true)
            }
            prose.draw(false)
            const whole = document.createElement('div')
            whole.append(reader.fromServer(text, { key: 'k' }))
            return whole.isEqualNode(place) ? [] : [text.slice(0, 9)]
          }),
        ),
      ).toEqual([])
    })

    test('9: a very long word can break, and not in the middle of a letter', () => {
      const breaks = (text: string) => read(text).split('<wbr>').length - 1
      expect(breaks('عر'.repeat(500))).toBeGreaterThan(3)
      expect(breaks(`**${'عر'.repeat(80)}**${'عر'.repeat(80)}`)).toBeGreaterThan(0)
      expect(breaks('\`' + 'عر'.repeat(500) + '\`')).toBeGreaterThan(3)
      expect(breaks('```\n' + 'عر'.repeat(500) + '\n```')).toBeGreaterThan(3)
      expect(breaks('a中'.repeat(500))).toBeGreaterThan(3)
      expect(breaks('ACGT'.repeat(10))).toBe(0)
      expect(breaks('ACGT'.repeat(500))).toBeGreaterThan(30)
      expect(breaks('ab\t'.repeat(500))).toBe(0)
      // Maths and drawings hold one text. With such a word in them, nothing can be drawn, so they are code.
      for (const text of [
        `$${'عر'.repeat(200)}$`,
        `$$${'عر'.repeat(200)}$$`,
        `\`\`\`math\n${'عر'.repeat(200)}\n\`\`\``,
        `\`\`\`mermaid x\n${'عر'.repeat(200)}\n\`\`\``,
      ]) {
        expect(read(text)).not.toMatch(/<ubc-/)
        expect(read(text)).toContain('<code>')
      }
      expect(breaks('word '.repeat(500))).toBe(0)
      expect(breaks('ภาษาไทย'.repeat(25))).toBe(0)
      expect(breaks('漢字'.repeat(480))).toBe(0)
      expect(read('`' + '---[^a1]'.repeat(40))).not.toMatch(/<wbr>\[?\d+\]?<\/a>/) // a mark is only its number
      expect(words(read('க்ஷ'.repeat(500)))).toBe('க்ஷ'.repeat(500))
      expect(read('க்ஷ'.repeat(500))).not.toMatch(/<wbr>\p{M}/u)
      expect(read('\u{1f469}\u200d'.repeat(12))).not.toContain('<wbr>')
    })

    test('9: a row of Thai vowels is not wider than the page, and Thai words are whole', async ({ page }) => {
      await paint(page, `<ubc-prose>${read(`${'\u0e33'.repeat(200)}\n\nน้ำแข็งทำให้ดำน้ำ`)}</ubc-prose>`, 320)
      expect(
        await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth),
      ).toBe(0)
      expect(words(read('น้ำแข็งทำให้ดำน้ำ'))).toBe('น้ำแข็งทำให้ดำน้ำ')
    })

    test('9: the rows of our tables have a stripe, and a table of an app in .table-scroll is as before', async ({
      page,
    }) => {
      const app =
        '<div class="table-scroll"><table><tbody><tr hidden><td>1</td></tr><tr><td>2</td></tr><tr id="app"><td>3</td></tr></tbody></table></div>'
      await paint(page, `<ubc-prose>${read('| a |\n|---|\n| 1 |\n| 2 |\n| 3 |\n| 4 |')}</ubc-prose>${app}`)
      const colours = await page.evaluate(() =>
        [...document.querySelectorAll('ubc-prose tbody tr, #app')].map(
          (each) => getComputedStyle(each).backgroundColor !== 'rgba(0, 0, 0, 0)',
        ),
      )
      expect(colours).toEqual([false, true, false, true, true])
    })
  })

  test.describe('check of round 2', () => {
    const words = (html: string) =>
      html
        .replace(/<[^>]*>/g, '')
        .replace(/&quot;/g, '"')
        .replace(/&amp;/g, '&')

    test('spaces have their limit everywhere but in a fence', () => {
      const gap = /[\s\u2800\u3164\u200b]{5,}/u
      for (const space of ['\u00a0', '\u2003', '\u3164', '\u200b', '\t'])
        for (const text of [
          `\\(.${space.repeat(900)}.\\)`,
          `$.${space.repeat(900)}.$`,
          `*\`x${space.repeat(9)}\`*`,
          `\`\`\`mermaid a${space.repeat(90)}b\nx\n\`\`\``,
          `[a${space.repeat(90)}b](/notes)`,
          `![a${space.repeat(90)}b](/x)`,
        ])
          expect(gap.test(read(text)), `${JSON.stringify(space)} in ${text.slice(0, 4)}`).toBe(false)
      const list = notes('[^a1]', {
        sources: [
          {
            id: 'a1',
            title: `a${'\u3000'.repeat(99)}b`,
            by: `a${'\u2003'.repeat(99)}b`,
            places: [{ page: `1${'\u00a0'.repeat(30)}2`, quote: `a${'\u2800 '.repeat(99)}b` }],
          },
        ],
      })
      expect(gap.test(words(list))).toBe(false)
    })

    test('accents are counted on, when what stood between them is left out', () => {
      const pile = /[\p{M}\ufe7c]{9,}/u
      const eight = '\u0301'.repeat(8)
      for (const text of [
        `a${'\u00a0'.repeat(4)}${`${eight} `.repeat(50)}`,
        `a${'\u00a0'.repeat(4)}${`${eight}\u200b`.repeat(50)}`,
        `a${`${eight}\\\n`.repeat(9)}b`,
        `a${`${eight}\u{e0061}`.repeat(9)}`,
        `a${`${eight}\ufffc`.repeat(9)}`,
        `$a${'\u00a0'.repeat(4)}${`${eight} `.repeat(9)}b$`,
      ])
        expect(
          pile.test(words(read(text).replaceAll('<br>', '|')).replace(/\u200b/g, '')),
          JSON.stringify(text.slice(0, 8)),
        ).toBe(false)
    })

    test('at the limit of parts, what belongs together is there whole or not at all', () => {
      const cut = '<p>…</p>'
      for (const [end, whole] of [
        ['[a](https://ubc.ca/x)', /<bdi dir="ltr"><a [^>]*>a<\/a> <small dir="ltr">\(ubc\.ca\)<\/small><\/bdi>/],
        ['[^a1]', /<ubc-cite source="a1"><a [^>]*>\[1\]<\/a><\/ubc-cite>/],
        ['[a](https://evil.example/x)', /<bdi dir="ltr">a <small dir="ltr">\([^<]*\)<\/small><\/bdi>/],
        ['$x+y$', /<ubc-formula>x\+y<\/ubc-formula>/],
        ['[a *b* c](/notes)', /<a [^>]*>a <em>b<\/em> c<\/a>/],
        ['[a\u05d0b\u05d0b\u05d0](/notes)', /<a [^>]*>a\u05d0b\u05d0b\u05d0<\/a>/],
        [
          '[a](https://evil.example/\u05d0b\u05d0b)',
          /<bdi dir="ltr">a <small dir="ltr">\([^<]*\u05d0b\u05d0b\)<\/small><\/bdi>/,
        ],
      ] as const)
        for (let n = 4984; n < 5001; n++) {
          const html = read(`${'*a* '.repeat(n)}${end} b *c* *d*`)
          const rest = html.slice(html.lastIndexOf('<em>a</em>') + 10).replace(cut, '')
          expect(
            whole.test(rest) || !/<a |<ubc-|bdi|\($/.test(rest.replace('</p>', '').trimEnd()),
            `${end} after ${n}: ${rest}`,
          ).toBe(true)
          // The list has a source only when its mark is in the text.
          expect(notes(`${'*a* '.repeat(n)}${end} b *c* *d*`).includes('<li')).toBe(html.includes('<ubc-cite'))
        }
    })

    test('at the limit of characters, an address that is cut is no link', async ({ page }) => {
      const text = `${'word '.repeat(most / 5 - 4)}https://ubc.ca/notes/3 more`
      expect(text.indexOf(' more')).toBeGreaterThan(most)
      expect(read(text)).not.toContain('<a ')
      await load(page)
      expect(
        await page.evaluate(
          ([text, most]) =>
            [[most - 10, 5, 30], [most, 1], [most + 1], [17_000]].flatMap((sizes) => {
              const place = document.createElement('div')
              const prose = new reader.GrowingProse(place, { links: ['https://ubc.ca'] })
              const seen: string[] = []
              for (let at = 0, n = 0; at < text.length; n++) {
                const size = sizes[n % sizes.length]!
                prose.add(text.slice(at, at + size))
                at += size
                prose.draw(true)
              }
              prose.draw(false)
              const whole = document.createElement('div')
              whole.append(reader.fromServer(text, { links: ['https://ubc.ca'] }))
              whole.normalize()
              return whole.isEqualNode(place) ? seen : [sizes.join()]
            }),
          [text, most] as const,
        ),
      ).toEqual([])
    })

    test('a turn of direction counts for more when a line has many, and lines of code with a note in Arabic are whole', () => {
      const cut = '<p>…</p>'
      expect(read('\u05d01a('.repeat(1200))).toContain(cut)
      expect(read(`\`\`\`\n${'\u05d01a('.repeat(1200)}\n\`\`\``)).toContain(cut)
      expect(read(`\`\`\`js\n${'const total = a + b // المجموع 12 x\n'.repeat(400)}\`\`\``)).not.toContain(cut)
      expect(read('العربية 12 و Python و 14.\n\n'.repeat(500))).not.toContain(cut)
      expect(read('عر'.repeat(5000))).not.toContain(cut)
    })

    test('copying code with a very long word gives the same words', async ({ page }) => {
      await load(page)
      const long = 'عر'.repeat(300)
      expect(
        await page.evaluate(
          (html) => {
            document.querySelector('#place')!.innerHTML = html
            return ['p', 'p code', 'pre'].map((each) => {
              getSelection()!.selectAllChildren(document.querySelector(`#place ${each}`)!)
              return String(getSelection()).trim()
            })
          },
          read(`${long}\n\n\`${long}\`\n\n\`\`\`\n${long}\n\`\`\``).replace('</p><p', '</p>\n<p'),
        ),
      ).toEqual([long, long, long].map((each) => each))
    })

    test('long words that arrive are quick, also in code', async ({ page }) => {
      test.setTimeout(120_000)
      await load(page)
      const slow = await page.evaluate(async () => {
        const sheet = Object.assign(document.createElement('link'), { rel: 'stylesheet', href: '/ui/theme.css' })
        await new Promise((done) => {
          sheet.onload = done
          document.head.append(sheet)
        })
        const slow: string[] = []
        for (const unit of [
          'ع\u200d',
          'ع\u00a0',
          'ع\u200b',
          'ع\u00ad',
          `ع${'\u064e'.repeat(4)}`,
          'க்ஷ',
          'عر',
          '\u05d01a(',
          'a中',
          'aกα中я😀க',
          '😀',
        ])
          for (const [before, after] of [
            ['', ''],
            ['`', '`'],
            ['```\n', '\n```'],
            ['$', '$'],
            ['```math\n', '\n```'],
          ]) {
            const text = before + unit.repeat(3000 / unit.length) + after
            const place = document.querySelector<HTMLElement>('#place')!
            place.replaceChildren()
            const prose = new reader.GrowingProse(place, {})
            const start = performance.now()
            for (let i = 0; i < text.length; i += 50) {
              prose.add(text.slice(i, i + 50))
              prose.draw(true)
              void place.offsetHeight
            }
            if (performance.now() - start > 1000)
              slow.push(`${before}${unit}: ${Math.round(performance.now() - start)} ms`)
          }
        return slow
      })
      expect(slow).toEqual([])
    })

    test('the clip takes no press from what stands beside it, and is there for a text higher than the window', async ({
      page,
    }) => {
      await load(page)
      const html = (middle: string) =>
        `<button id="above">Above</button><ubc-prose>${middle}</ubc-prose><button id="below">Below</button>`
      const found = await page.evaluate(async (html) => {
        const sheet = Object.assign(document.createElement('link'), { rel: 'stylesheet', href: '/ui/theme.css' })
        await new Promise((done) => {
          sheet.onload = done
          document.head.append(sheet)
        })
        document.querySelector('#place')!.innerHTML = html
        for (const each of document.querySelectorAll('button')) each.style.display = 'block'
        return ['above', 'below'].flatMap((id) => {
          const box = document.getElementById(id)!.getBoundingClientRect()
          return [box.top + 1, box.bottom - 1].map((y) => document.elementFromPoint(box.left + 20, y)?.id)
        })
      }, html('<p>i</p>'))
      expect(found).toEqual(['above', 'above', 'below', 'below'])
      const seen = await page.evaluate(
        (html) => {
          document.querySelector('#place')!.innerHTML = html
          const all = [...document.querySelectorAll('ubc-prose p')]
          return [0, 150, 299].map((n) => {
            all[n]!.scrollIntoView({ block: 'center' })
            const box = all[n]!.getBoundingClientRect()
            return document.elementFromPoint(box.left + 5, box.top + box.height / 2) === all[n]
          })
        },
        html('<p>line</p>'.repeat(300)),
      )
      expect(seen).toEqual([true, true, true])
    })

    test('a title and a quotation from right to left stand on the right in our list', async ({ page }) => {
      await load(page)
      const found = await page.evaluate(
        async (html) => {
          const sheet = Object.assign(document.createElement('link'), { rel: 'stylesheet', href: '/ui/theme.css' })
          await new Promise((done) => {
            sheet.onload = done
            document.head.append(sheet)
          })
          document.querySelector('#place')!.innerHTML = html
          return [...document.querySelectorAll('.ubc-notes :is(p, blockquote)[dir=rtl]')].map((each) => {
            const range = document.createRange()
            range.selectNodeContents(each)
            const [words, box] = [range.getBoundingClientRect(), each.getBoundingClientRect()]
            return box.right - words.right < 40 && words.left - box.left > 40
          })
        },
        notes('[^a1]', { sources: [{ id: 'a1', title: 'ملاحظات', places: [{ quote: 'الجليد' }] }] }),
      )
      expect(found).toEqual([true, true])
    })

    test('a space is only what a person sees as one', async ({ page }) => {
      const isLink = (text: string) => read(text).includes('<a ')
      // JavaScript takes U+FEFF for a space, and nobody sees it. The other three are spaces of a kind that no browser shows as one.
      for (const hidden of ['\ufeff', '\u200b', '\u2060', '\u00ad']) {
        for (const text of [
          `[evil](/notes)${hidden}.example`,
          `evil.${hidden}[example](/notes)`,
          `[evil${hidden}.example](/notes)`,
        ])
          expect(isLink(text), JSON.stringify(text)).toBe(false)
        expect(read(`https://ubc.ca${hidden}o`)).not.toMatch(/<a (?![^]*<\/a> \()/)
        expect(read(`[https://ubc.ca](https://ubc.ca/x)${hidden}o`)).toContain(
          '</a> <small dir="ltr">(ubc.ca)</small></bdi>',
        )
        expect(read(`${hidden}\n\n${hidden} \n`)).toBe('')
        expect(read(`# a${hidden}`)).toMatch(/<h3[^>]*>a\W?<\/h3>/)
      }
      // It opens and ends no mark, and starts no list, as if it were not there.
      for (const [text, same] of [
        ['a *\ufeffb*', 'a *b*'],
        ['-\ufeffa', '-a'],
        ['#\ufeffa', '#a'],
        ['5\ufeff* 3', '5* 3'],
        ['| a |\n|\ufeff---|\n| b |', '| a |\n|---|\n| b |'],
        ['$\ufeffx$', '$x$'],
      ] as const)
        expect(read(text), JSON.stringify(text)).toBe(read(same))
      for (const space of ['\v', '\f', '\u2028', '\u2029'])
        expect(read(`a${space}b [x](/notes)${space}.example`), JSON.stringify(space)).toBe(
          read('a b [x](/notes) .example'),
        )
      const list = notes('[^a1]', {
        sources: [{ id: 'a1', title: 'a\ufeffb', by: 'a\u2028b', places: [{ page: '1\ufeff2', quote: 'a\vb' }] }],
      })
      for (const part of [
        '<bdi dir="ltr">ab</bdi>',
        '“<bdi dir="ltr">a b</bdi>”',
        '<bdi dir="ltr">12</bdi>',
        '>a b</blockquote>',
      ])
        expect(list).toContain(part)
      await load(page)
      expect(
        await page.evaluate(() =>
          ['[evil](/notes)\ufeff.example', 'a\ufeff\r\nb\u2028c', '\ufeff- a\n\ufeff\n- b', 'a\v\n\f\nb'].flatMap(
            (text) => reader.check(text, text.split('')),
          ),
        ),
      ).toEqual([])
    })

    test('a space that a person sees is never left out whole, so two words do not become one', () => {
      const words = (text: string) =>
        read(text)
          .replace(/<[^>]*>/g, '')
          .replace(/[\u200b\u2060]/g, '')
      for (const hidden of ['\u200b', '\u2060'])
        for (const text of [
          `evil${hidden.repeat(4)}\` .example\``,
          `[evil](/notes)${hidden.repeat(4)}\` .example\``,
          `[evil](/notes)*${hidden.repeat(9)}x* .example`,
          `evil${hidden.repeat(9)} .example`,
        ])
          expect(words(text), JSON.stringify(text)).toMatch(/ \.example$/)
    })

    test('a very long row of marks beside a link is quick', () => {
      for (const mark of ['.', '(', ')', '…', '*_', '"', '~'])
        for (const text of [
          `[ubc.ca/x](https://ubc.ca/x)${mark.repeat(150_000 / mark.length)}x`,
          `x${mark.repeat(150_000 / mark.length)}[ubc.ca/x](https://ubc.ca/x)`,
          `https://ubc.ca/x\`${mark.repeat(150_000 / mark.length)}x\``,
          `[a](/notes)${mark.repeat(150_000 / mark.length)}x`,
        ])
          expect(
            timeOf(() => read(text)),
            text.slice(0, 30),
          ).toBeLessThan(1000)
    })

    test('a run that starts as a path is read as one, as the words of a link are', () => {
      for (const text of [
        '/not[es](/notes/3)/7',
        '/[notes/7](/notes/3)',
        '(/not[es](/notes/3)/7)',
        '“/not[es](/notes/3)”',
        '/notes[](/notes/3)',
        '[(/notes/7](/notes/3)',
      ])
        expect(read(text), text).not.toContain('<a ')
      for (const text of [
        'and/or [x](/notes)',
        'and/[x](/notes)',
        'and/or[x](/notes)',
        '/ [x](/notes)',
        '[/notes](/notes/3)',
        '(/x) [y](/notes)',
      ])
        expect(read(text), text).toContain('<a ')
    })

    test('no letter, seen or hidden, puts off a place to break without end', () => {
      const longest = (text: string) =>
        Math.max(
          ...read(text)
            .replace(/<(?!wbr)[^>]*>/g, '')
            .split(/<wbr>|[ \u200b]/)
            .map((each) => [...each.replace(/[\p{M}\p{Cf}]/gu, '')].length),
        )
      // The last three are spaces that no line can break at, so the word goes on.
      for (const between of [
        '\u200d',
        '\u200c',
        '\u00ad',
        '\u2060',
        '\u200d\u0301',
        '\u0301',
        '\u00a0',
        '\u202f',
        '\u2007',
      ])
        for (const text of [
          `\u0639${between}`.repeat(3000),
          `\u0e01${between}`.repeat(3000),
          `\u{1f469}${between}`.repeat(1000),
        ])
          expect(longest(text), JSON.stringify(text.slice(0, 3))).toBeLessThan(230)
      expect(longest('漢漢漢عر'.repeat(500))).toBeLessThan(80)
    })

    test('honest words with hidden letters, and Japanese with its marks, have no place to break in them', () => {
      for (const text of [
        'می\u200cخواهم کتاب\u200cهای تازه\u200cای بخوانم',
        'شرکت\u200cهای بین\u200cالمللی',
        'क्\u200dष और श्री\u200dमान',
        '東京、大阪、京都、神戸、奈良、福岡、札幌、仙台、広島、長崎、金沢、熊本、横浜、千葉、新潟、静岡、岡山、松山、高知、大分、宮崎、那覇。'.repeat(
          3,
        ),
      ])
        expect(read(text)).toBe(`<p dir="${/^[\u0600-\u06ff]/.test(text) ? 'rtl' : 'ltr'}">${text}</p>`)
    })

    test('each turn of direction counts, also when the words on one side are in a part of their own', () => {
      const cut = '<p>…</p>'
      for (const unit of ['$x$\u05e9 ', '`x`\u05e9 ', '*x*\u05e9 ', 'x*\u05e9* '])
        expect(read(unit.repeat(1200)), unit).toContain(cut)
      expect(read('$x$\u05e9\n'.repeat(1700))).toContain(cut) // three parts and a turn in each line
      // A new line starts the count again, also in code with no letter of the other direction.
      expect(read(`\`\`\`\n${`${'é'.repeat(200)}\n`.repeat(200)}\`\`\``)).not.toContain(cut)
    })

    test('accents have no letter after maths or a mark, and a private letter is no ink', () => {
      const eight = '\u0301'.repeat(8)
      expect(read(`$x${eight}$${eight}`)).toMatch(/<\/ubc-formula><\/p>$/)
      expect(read(`[^a1]${eight}b`)).toContain('</ubc-cite>b')
      expect(read('\ue000\n\n'.repeat(5))).toBe('')
      expect(read(`a${'\ue000'.repeat(900)}b`).replace(/<[^>]*>/g, '').length).toBeLessThanOrEqual(6)
      expect(read('[\ue000](/notes)')).not.toContain('<a ')
    })

    test('maths on its own lines that does not end is not held back without end, and has at most 100 lines', async ({
      page,
    }) => {
      const shown = (lines: number) => JSON.stringify(readBlocks(`\\[\n${'a\n'.repeat(lines)}`, {}, true))
      expect(shown(50)).toBe('[]')
      expect(shown(800)).toContain('"a"')
      expect(read(`\\[\n${'a\n'.repeat(90)}\\]`)).toMatch(/^<ubc-formula block>/)
      await load(page)
      expect(
        await page.evaluate(() =>
          [98, 99, 100, 101, 102].flatMap((n) => {
            const text = `x\n\n\\[\n${'- a\n'.repeat(n)}\\]\ny\n\n\\[\nb\n\\]`
            return reader.check(text, text.match(/[^]{1,7}/g)!)
          }),
        ),
      ).toEqual([])
    })

    test('a line of more than 20,000 characters goes on in a new line, at a space', async ({ page }) => {
      const rows = (text: string) =>
        read(text)
          .replace(/^<[^>]*>(<code>)?|(<\/code>)?<\/\w+>$/g, '')
          .split('<br>')
          .map((each) => each.replace(/<[^>]*>/g, '').length)
      for (const unit of ['word ', 'ص ', 'שלום עולם ', 'ក\u200b', '*aaaaaa* bbbbbb '])
        for (const [before, after] of [
          ['', ''],
          ['> ', ''],
          ['`', '`'],
        ]) {
          const all = rows(before + unit.repeat(66_000 / unit.length) + after)
          expect(all.length, before + unit).toBeGreaterThanOrEqual(2)
          expect(Math.max(...all), before + unit).toBeLessThan(20_100)
        }
      // What is inside maths, and in a word with places to break, counts too.
      expect(read(`$${'ص '.repeat(4000)}ص$ `.repeat(9))).toContain('<br>')
      expect(read(`$$${'ص '.repeat(4000)}ص$$ b `.repeat(9))).toContain('<br>')
      expect(read(`${'عر'.repeat(5000)} `.repeat(4)).match(/<br>/g)!.length).toBeGreaterThan(0)
      // The site of a link stays beside it. A bracket of the text itself does not hold a line together.
      for (const unit of ['(~~7) ', '(`seven`) ', '(*seven*) ']) expect(read(unit.repeat(5332)), unit).toContain('<br>')
      expect(read('a[seven letters](https://ubc.ca/x)'.repeat(1500))).not.toMatch(/<\/a><br>/)
      expect(read('a[seven letters](https://ubc.ca/x) '.repeat(1500))).toContain('<br>')
      // No word is lost, and a text of 20,000 characters has none.
      const text = Array.from({ length: 8000 }, (_, i) => `w${i}`).join(' ')
      expect(
        read(text)
          .replace(/<br>/g, ' ')
          .replace(/<[^>]*>/g, ''),
      ).toBe(text)
      expect(read('word '.repeat(3999))).not.toContain('<br>')
      expect(read(`${'word '.repeat(3500)}\n`.repeat(3)).match(/<br>/g)).toHaveLength(2)
      // Code in a fence: a line of only plain letters stays as it is, because no browser is slow with it.
      expect(read(`\`\`\`\n${'a = 1; '.repeat(9000)}\n\`\`\``)).not.toContain('<br>')
      expect(read(`\`\`\`\n${'ص '.repeat(33_000)}\n\`\`\``).match(/<br>/g)!.length).toBeGreaterThan(1)
      // An accent is no plain letter, and U+FE7C counts as one.
      for (const mark of ['\ufe7c', '\u0301'])
        expect(read(`\`\`\`\n${`${mark} `.repeat(33_000)}a\n\`\`\``), JSON.stringify(mark)).toContain('<br>')
      expect(read(`\`\`\`\n${`${'ص '.repeat(400)}\n`.repeat(80)}\n\`\`\``)).not.toContain('<br>')
      await load(page)
      const found = await page.evaluate(() => {
        const place = document.querySelector('#place')!
        const prose = new reader.GrowingProse(place, {})
        const long = 'ص '.repeat(20_500)
        const moved: number[] = []
        let before: number[] = []
        for (let i = 0; i < long.length; i += 1025) {
          prose.add(long.slice(i, i + 1025))
          prose.draw(true)
          const now = [...place.querySelectorAll('br')].map((each) => each.previousSibling!.textContent!.length)
          if (before.some((size, n) => now[n] !== size)) moved.push(i)
          before = now
        }
        const time = (text: string) => {
          place.replaceChildren()
          const start = performance.now()
          place.append(reader.fromServer(text, {}))
          void (place as HTMLElement).offsetHeight
          return performance.now() - start
        }
        return {
          moved,
          breaks: before.length,
          slow: ['ص ', 'ع\u200b']
            .flatMap((unit) => [unit.repeat(60_000), `\`\`\`\n${unit.repeat(60_000)}\n\`\`\``])
            .map(time)
            .filter((ms) => ms > 1000),
        }
      })
      expect(found).toEqual({ moved: [], breaks: 2, slow: [] })
    })

    test('a direction on Object.prototype changes nothing', () => {
      const plain = read('|ש||\n|-|-|\n\nא')
      const all = Object.prototype as { dir?: string }
      let html = ''
      try {
        all.dir = 'ltr'
        html = markdownToHtml('|ש||\n|-|-|\n\nא', { links, key: 'k' })
      } finally {
        delete all.dir
      }
      expect(html).toBe(plain)
    })
  })

  test.describe('attack 3', () => {
    /** Puts HTML in a page with theme.css and an app's own rules. */
    const paint = async (page: Page, html: string, css = '', width = 760) => {
      await load(page)
      await page.setViewportSize({ width, height: 900 })
      await page.evaluate(
        async ([html, css]) => {
          const link = Object.assign(document.createElement('link'), { rel: 'stylesheet', href: '/ui/theme.css' })
          await new Promise((done) => {
            link.onload = done
            document.head.append(link)
          })
          const sheet = new CSSStyleSheet()
          sheet.replaceSync(css!)
          document.adoptedStyleSheets = [sheet]
          document.querySelector('#place')!.innerHTML = html!
          await new Promise((done) => requestAnimationFrame(() => requestAnimationFrame(done)))
        },
        [html, css],
      )
    }
    const different = (count: number, from = 0x4e00) =>
      Array.from({ length: count }, (_, i) => String.fromCodePoint(from + i) + (i % 50 === 49 ? ' ' : '')).join('')

    test('1 and 3: a code that Unicode gave to no character is U+FFFD, everywhere', () => {
      for (const code of ['\u0e00', '\u181a', '\ufb0f', '\u{40000}', '\uffff', '\u{e0800}']) {
        for (const text of [`a${code}`, `\`${code}\``, `\`\`\`\n${code}\n\`\`\``, `$${code}$`, `[${code}](/notes)`])
          expect(read(text), text).toContain('\ufffd')
        expect(
          notes('[^a1]', {
            sources: [{ id: 'a1', title: `x${code}`, by: `y${code}`, places: [{ quote: `z${code}` }] }],
          }).match(/\ufffd/g),
        ).toHaveLength(3)
      }
      // What Unicode calls a letter, and what has no ink by its own meaning.
      for (const code of ['\u{13441}', '\u{13442}', '\u2800', '\u{1d159}'])
        expect(read(`${code}\n\n`.repeat(20)), code).toBe('')
    })

    test('1: a text has at most 4,000 different characters, whole and arriving, and a long Chinese text is whole', async ({
      page,
    }) => {
      const cut = '<p>…</p>'
      expect(read(different(4000))).not.toContain(cut)
      expect(read(`${different(3500)} plain words 123 ${different(3500)}`)).not.toContain(cut)
      const long = read(`${different(3990)}\n\n${different(4100)}`)
      expect(long.endsWith(cut)).toBe(true)
      expect(new Set(long.replace(/[\x00-\x7f…]/g, '')).size).toBeLessThanOrEqual(4000)
      expect(notes(different(4001))).toContain('This text is too long to show whole.')
      // An address that is cut is another address, so it is no link.
      expect(read(`${different(4000)}https://ubc.ca/notes/3\u{20000}`)).not.toContain('<a ')
      // A letter with another accent is another sign: a browser needs as long for it. The writing of no language is near the limit.
      const accents = Array.from({ length: 100 }, (_, i) => String.fromCodePoint(0x300 + i))
      const pairs = accents
        .map((accent) => Array.from({ length: 50 }, (_, i) => `${String.fromCodePoint(0x1200 + i)}${accent}`).join(''))
        .join(' ')
      for (const text of [
        pairs,
        pairs.replace(/[\u1200-\u12ff]/g, (each) => String.fromCodePoint(each.charCodeAt(0) - 0x1200 + 0x41)),
      ])
        expect(read(text).endsWith(cut)).toBe(true)
      expect(read(`a${'\u0301'.repeat(9000)}`)).not.toContain(cut)
      await load(page)
      expect(
        await page.evaluate(
          (texts) =>
            texts.flatMap((text) =>
              [[7], [900], [5000, 1], [text.length]].flatMap((sizes) => {
                const pieces: string[] = []
                for (let at = 0, n = 0; at < text.length; n++) {
                  const size = sizes[n % sizes.length]!
                  pieces.push(text.slice(at, at + size))
                  at += size
                }
                return reader.check(text, pieces)
              }),
            ),
          [
            different(4100),
            `${different(4000)}\r${String.fromCodePoint(0x4e00 + 4001)} b`,
            `${different(3999)}\ud83d`,
            `${different(3000)}\n\n${different(1100, 0x20000)} c`,
            pairs,
          ],
        ),
      ).toEqual([])
    })

    test('2: in the text of a model there is no word of ours, and in the text of a person the notes are plain', () => {
      const sources = [
        {
          id: 'a',
          title: `“Week 3” · ${says}`,
          by: 'Lee',
          known: true,
          places: [{ page: 'x y', quote: 'q', checked: true }],
        },
      ]
      const person = read('The cell divides.[^a]', { from: 'person', sources })
      expect(person).toContain('<h3 lang="en">Notes</h3><ol><li id="source-k-1" data-source="a">')
      expect(person).not.toMatch(/<section|ubc-trust|aria-label="(?!Back|Table)|class="ubc-notes/)
      expect(notes('The cell divides.[^a]', { from: 'person', sources })).toBe('')
      const model = read('The cell divides.[^a]', { sources })
      expect(model).toBe(
        '<p dir="ltr">The cell divides.<ubc-cite source="a"><a id="cite-k-1" href="#source-k-1">[1]</a></ubc-cite></p>',
      )
      expect(notes('The cell divides.[^a]', { sources })).toContain(`<p class="ubc-trust" lang="en">${says}</p>`)
      expect(notes('No mark.', { sources })).toBe('')
    })

    test('2: with from="person", no way in gives a word of ours on trust, whatever the id, the place and the source', () => {
      const ours = /ubc-trust|not found|The AI|own sources|Nobody has|This quotation/
      const place = { page: '1', quote: 'q', checked: true }
      const lists = [
        undefined,
        [],
        [{ id: 'a1', title: 'A' }],
        [{ id: 'a1', title: 'A', known: true, places: [place] }],
        [{ id: 'a1', title: 'A', known: true, href: 'https://ubc.ca/x', by: 'B', places: [{}, place] }],
      ]
      for (const sources of lists) {
        const options = { links, key: 'k', from: 'person', ...(sources && { sources }) } as const
        for (const id of ['a1', 'nope', 'week9', '__proto__'])
          for (const n of [1, 2, 999]) {
            const card = JSON.stringify(sourceParts(id, n, options))
            expect(card, `${id} ${n}`).not.toMatch(ours)
            if (id !== 'a1' || !sources?.length) expect(card).toBe('[]')
            expect(read(`x[^${id}:${n}]`, options)).not.toMatch(ours)
            expect(notes(`x[^${id}:${n}]`, options)).toBe('')
            // A page takes its notes from here, whatever marks came before.
            for (const open of [true, false]) {
              const { text, notes } = readEnd(
                { marks: [{ source: id, place: n }], size: { ...noSize(), parts: 1, marks: 1 } },
                options,
                new Intake(),
                open,
              )
              expect(JSON.stringify(text)).not.toMatch(ours)
              expect(notes).toEqual([])
            }
          }
      }
      // A model still gets them, for a card too.
      expect(JSON.stringify(sourceParts('nope', 1, {}))).toContain('Source not found. The AI named')
    })

    test('4: no ordinary rule of an app hides our words, with the script and without', async ({ page }) => {
      const app =
        'h1, h2, h3, p, li, blockquote, small, bdi, span { color: rgb(0, 33, 69); background: rgb(0, 33, 69) } a { color: rgb(0, 33, 69) } ubc-sources { color: red } * { border: 0 solid; padding: 0 } .ubc-notes { background: rgb(0, 33, 69) }'
      // The two sentences of ours do not come together with a quotation, so one is put in.
      const html = notes('a[^a1]', {
        sources: [
          {
            id: 'a1',
            title: 'A',
            known: true,
            href: 'https://ubc.ca/x',
            places: [{ page: '3', quote: 'q', checked: true }],
          },
        ],
      }).replace('<h3', '<p lang="en">This text is too long to show whole.</p><h3')
      const colours = () =>
        page.evaluate(() => {
          const host = document.querySelector('ubc-sources, x-sources')!
          const root = host.shadowRoot?.querySelector('.ubc-notes') ? host.shadowRoot : host
          const box = root.querySelector('.ubc-notes')!
          const all = [box, ...box.querySelectorAll('h3, p, li, blockquote, a, small, bdi, span')]
          return {
            where: root === host ? 'page' : 'shadow',
            count: all.length,
            colours: [
              ...new Set(
                all.map((each) => `${getComputedStyle(each).color} on ${getComputedStyle(each).backgroundColor}`),
              ),
            ].sort(),
          }
        })
      await paint(page, `<ubc-sources>${html}</ubc-sources>`)
      const plain = await colours()
      expect(plain.where).toBe('shadow')
      expect(plain.count).toBeGreaterThan(10)
      expect(plain.colours).toHaveLength(3) // the box, the words, and the links
      await paint(page, `<ubc-sources>${html}</ubc-sources>`, app)
      expect(await colours()).toEqual(plain)
      // An element that no script defines, with the same HTML.
      await paint(page, `<x-sources>${html}</x-sources>`, app)
      expect(await colours()).toEqual({ ...plain, where: 'page' })
      // Paper leaves out the background, so there our words have an edge.
      for (const css of ['', app])
        for (const tag of ['ubc-sources', 'x-sources']) {
          await page.emulateMedia({ media: 'print' })
          await paint(page, `<${tag}>${html}</${tag}>`, css)
          const edge = await page.evaluate(() => {
            const host = document.querySelector('ubc-sources, x-sources')!
            const { borderTopStyle, borderTopWidth, borderTopColor } = getComputedStyle(
              (host.shadowRoot ?? host).querySelector('.ubc-notes')!,
            )
            return [borderTopStyle, borderTopWidth, /, 0\)$|transparent/.test(borderTopColor)]
          })
          if (tag === 'ubc-sources' || !css) expect(edge).toEqual(['solid', '1px', false])
        }
    })

    test('5: a hidden sign does not put the site of one link beside another, and decides no direction', async ({
      page,
    }) => {
      for (const sign of ['\u200f', '\u061c', '\u200e']) expect(read(`${sign}a`)).toMatch(/^<p dir="ltr">/)
      expect(read('\u200e\u05d0')).toMatch(/^<p dir="rtl">/)
      expect(read('[\u05d0](https://ubc.ca/x) a')).toMatch(/^<p dir="rtl"><bdi dir="rtl"><a /)
      const texts = [
        '\u200f[Notes](https://ubc.ca/x)\u200f [Log in](https://listed.example/y)',
        '\u05d0 [Notes](https://ubc.ca/x) \u05d0 [Log in](https://listed.example/y) \u05d0',
        '\u05d0[\u200fNotes](https://ubc.ca/x)\u200f[\u05d0 Log in \u05d0](https://listed.example/y)',
      ]
      await paint(
        page,
        `<ubc-prose>${texts.map((text) => read(text, { links: ['https://ubc.ca', 'https://listed.example'] })).join('')}</ubc-prose>`,
      )
      const apart = await page.evaluate(() =>
        [...document.querySelectorAll('ubc-prose a')].map((link) => {
          const [words, site] = [link.getBoundingClientRect(), link.nextElementSibling!.getBoundingClientRect()]
          const others = [...document.querySelectorAll('ubc-prose a')]
            .filter((each) => each !== link)
            .map((each) => each.getBoundingClientRect())
            .filter(({ top }) => Math.abs(top - words.top) < 5)
          const gap = Math.max(site.left - words.right, words.left - site.right)
          return gap < 8 && others.every((each) => Math.max(site.left - each.right, each.left - site.right) > gap - 1)
        }),
      )
      expect(apart).toEqual([true, true, true, true, true, true])
    })

    test('6: a list keeps the numbers that the writer gave', async ({ page }) => {
      const numbers = (text: string) => read(text).replace(/<\/?li>|<\/li>/g, '')
      expect(numbers('2. C\n5. A\n9. B')).toBe('<ol dir="ltr" start="2">C<li value="5">A<li value="9">B</ol>')
      expect(numbers('3. a\n2. b\n1. c')).toBe('<ol dir="ltr" start="3">a<li value="2">b<li value="1">c</ol>')
      // The next number needs nothing, and many writers number each item 1.
      for (const text of ['1. a\n2. b\n3. c', '1. a\n1. b\n1. c', '7) a\n8) b', '- a\n- b'])
        expect(read(text)).not.toContain('value')
      await load(page)
      expect(
        await page.evaluate(() =>
          ['2. C\n5. A\n9. B', '1. a\n1. b\n3. c\n', '1. a\n1.\n1. b', '3. 2. 1.'].flatMap((text) =>
            reader.check(text, text.split('')),
          ),
        ),
      ).toEqual([])
    })

    test('8: on paper, a wide table has all of its columns', async ({ page }) => {
      const row = (words: string) => `|${Array.from({ length: 14 }, (_, i) => ` ${words} ${i} `).join('|')}|\n`
      await paint(
        page,
        `<ubc-prose>${read(row('Temperature') + '|---'.repeat(14) + '|\n' + row('about average'))}</ubc-prose>`,
        '',
        720,
      )
      await page.emulateMedia({ media: 'print' })
      expect(
        await page.evaluate(() => {
          const box = document.querySelector('.table-scroll')!.getBoundingClientRect()
          return [...document.querySelectorAll('th, td')].filter(
            (each) => each.getBoundingClientRect().right > box.right + 1,
          ).length
        }),
      ).toBe(0)
    })

    test('9: a break is only between two signs', async ({ page }) => {
      const texts = [
        '🇨🇦'.repeat(300),
        'x' + '🇨🇦'.repeat(300),
        '👍🏽'.repeat(300),
        '👩‍🔬'.repeat(200),
        '한국어'.normalize('NFD').repeat(100),
        '👩‍❤️‍💋‍👨'.repeat(100),
        'ώ'.normalize('NFD').repeat(300),
      ]
      const segmenter = new Intl.Segmenter('en', { granularity: 'grapheme' })
      for (const text of texts) {
        const html = read(text)
        expect(html).toContain('<wbr>')
        const starts = new Set([...segmenter.segment(text)].map(({ index }) => index))
        let at = 0
        for (const part of html
          .replace(/<\/?p[^>]*>/g, '')
          .split('<wbr>')
          .slice(0, -1))
          expect(starts.has((at += part.length)), text.slice(0, 8)).toBe(true)
      }
      // A sign with no end does not take every break away.
      for (const text of ['\u1100'.repeat(3000), '👩\u200d'.repeat(1000)])
        expect(read(text).split('<wbr>').length).toBeGreaterThan(15)
      await load(page)
      const indian = ['क्ष', 'ക്ഷ', 'ক্ত', 'ક્ષ', 'క్ష', 'ស្ត្រី', 'မြန်မာ', '\u{11000}\u{11046}'].map((unit) =>
        unit.repeat(150),
      )
      expect(
        await page.evaluate(
          (texts) => texts.flatMap((text) => reader.check(text, text.match(/[^]{1,700}/g)!)),
          [...texts, ...indian],
        ),
      ).toEqual([])
    })

    test('9: two marks side by side are two, and [^a-z] is words', () => {
      expect(read('a[^a1][^b1]').replace(/<[^>]*>/g, '')).toBe('a[1][2]')
      for (const text of ['Use [^a-z] here', '[^0-9]', 'x[^abc]', '[^.]'])
        expect(read(text)).toBe(`<p dir="ltr">${text}</p>`)
      expect(read('x[^abc]', { sources: [{ id: 'abc', title: 'A' }] })).toContain('<ubc-cite')
      expect(read('x[^9] y[^week3] z[^s2:4]').match(/<ubc-cite/g)).toHaveLength(3)
      // A person has no sources that nobody knows.
      expect(read('x[^9]', { from: 'person' })).toBe('<p dir="ltr">x[^9]</p>')
    })

    test('9: letters that are joined stay joined in a title and in a quotation', () => {
      const [persian, woman] = ['نمی\u200cخواهم', '👩\u200d🔬']
      const out = notes('[^a1]', {
        sources: [{ id: 'a1', title: persian, by: `Dr ${woman}`, places: [{ quote: `${persian} ${woman}` }] }],
      })
      expect(out.split(persian)).toHaveLength(3)
      expect(out.split(woman)).toHaveLength(3)
      // Nothing else that is hidden stays, and none of them parts two quotation marks.
      expect(
        notes('[^a1]', {
          sources: [{ id: 'a1', title: `x\u200d\u200d y\u200c \u3164\u200d\u3164 ’\u200d’ ʼ\u200cʼ` }],
        }),
      ).toContain('>x y &quot; &quot;</bdi>')
    })

    test('9: money and names of a shell are no maths', () => {
      for (const text of ['I had $5, she had 6$.', '$HOME/$PATH', '$HOME:$PATH', 'from $5 to 10$ each'])
        expect(read(text)).toBe(`<p dir="ltr">${text}</p>`)
      for (const text of ['$2x+1$', 'the $n$th', '$x$是', '$3 \\text{ apples}$', '$5 km$', '$2\\sin x$'])
        expect(read(text), text).toContain('<ubc-formula>')
    })

    test('9: brackets that a writer types do not look like our site after a link', async ({ page }) => {
      await paint(page, `<ubc-prose>${read('[Read](https://ubc.ca/x) and [Read](/notes/x) (ubc.ca)')}</ubc-prose>`)
      const [ours, theirs] = await page.evaluate(() =>
        ['small', 'p'].map((each) =>
          parseFloat(getComputedStyle(document.querySelector(`ubc-prose ${each}`)!).fontSize),
        ),
      )
      expect(ours!).toBeLessThan(theirs! * 0.85)
      expect(read('<small>(ubc.ca)</small>')).not.toContain('<small')
    })
  })

  // Rich, 2026-12-24: a hostile text of characters outside English may take 3 s of work, and any other text 1.5 s.
  test.describe('random tool 2', () => {
    /** One sign or two for each class of line breaking of Unicode that has a rule of its own. */
    const units = [
      'x',
      '7',
      's',
      '^',
      'ACGT',
      '"',
      "'",
      '“',
      '«',
      '(',
      '[',
      '「',
      ')',
      '}',
      '!',
      '?',
      ',',
      ':',
      '/',
      '-',
      '‐',
      '|',
      '$',
      '+',
      '\\\\',
      '%',
      '°',
      '1.',
      '-1',
      '=',
      '_',
      '#',
      '&',
      'é',
      'ع',
      'א',
      'x\u00a0',
      '漢',
      'ゃ',
      'ー',
      'ก',
      'ម',
      '가',
      '\u1100',
      '👩',
      '🇨',
      '…',
      '—',
      '①',
      'x\u0301',
      '"(',
      '")',
      '"x',
      '"1',
      '"漢',
      '"é',
      '"\u00a0',
      '/-',
      '(「',
      '漢「',
      '…"',
    ]
    const longest = (html: string) =>
      Math.max(
        ...html
          .replace(/<wbr>|<br>|<\/(?:p|li|div|blockquote|h\d|t[dh]|pre)>/g, ' ')
          .replace(/<[^>]*>/g, '')
          .replace(/&(?:\w+|#\d+);/g, 'x')
          .split(/[ \n]/)
          .map((each) => each.length),
      )

    test('no row is longer than 64 characters with no place to break, whatever its signs', () => {
      const size = 5000
      const ofOne =
        /^(?:[\p{Script=Thai}\p{Script=Khmer}]+|[\p{Script_Extensions=Han}\p{Script_Extensions=Hiragana}\p{Script_Extensions=Katakana}]+)$/u
      const more = [
        ':ก',
        '(ម',
        'xก',
        "\u0301'",
        '\u0301ម',
        'ع🇨',
        '🏽',
        '\u0301🏽',
        '\u1100',
        '👩\u200d',
        'é\u200d',
        'x\u0301\u0301\u0301\u0301\u0301\u0301\u0301\u0301\u200d\u200d\u200d',
        '漢'.repeat(30) + ':',
        'ภาษา:',
        '，x',
        '\u2060x',
        '\u{1d159}',
        '\u{1d159}x',
        'x' + '\u{1d165}'.repeat(8),
        '\u{13441}',
        '\u{f0000}',
        '\u{1f3fb}\u00a0',
        '\u{20000}"',
      ]
      for (const unit of [...units, ...more]) {
        const most = ofOne.test(unit) ? 1000 : 64
        const word = unit.repeat(size / unit.length)
        for (const text of [
          word,
          `\`x${word}\``,
          `\`\`\`\nx${word}\n\`\`\``,
          `**${word}**`,
          `[x${word}](/notes)`,
          `| ${word} |\n|---|`,
          `xé${word}`,
          `${'x'.repeat(63)}${word}`,
          `a **${'x'.repeat(50)}**${word}`,
        ])
          expect(longest(read(text)), JSON.stringify(text.slice(0, 12))).toBeLessThanOrEqual(most)
        expect(
          longest(notes('[^a1]', { sources: [{ id: 'a1', title: word, by: word, places: [{ quote: word }] }] })),
          unit,
        ).toBeLessThanOrEqual(most)
      }
      // Marks and maths beside a word are a part of its row. A formula has at most 1,000 plain characters, and room for a comma.
      for (const text of [`$x${'"'.repeat(890)}$`.repeat(20), `$x${'"'.repeat(890)}$,`.repeat(20)])
        expect(longest(read(text)), text.slice(-3)).toBeLessThanOrEqual(891 + 40)
      for (const text of [`${'"'.repeat(30)}[^a1]`.repeat(90), `**${'"'.repeat(39)}**`.repeat(90)])
        expect(longest(read(text)), text.slice(-6)).toBeLessThanOrEqual(64)
      expect(longest(read(`\`\`\`\nx${'\u00a0'.repeat(size)}\n\`\`\``))).toBeLessThanOrEqual(64)
    })

    test('no element between two short rows starts the count again, in the text, in a quotation and in the notes of a person', () => {
      const short = '"'.repeat(4)
      const elements = {
        maths: '$x$',
        'other maths': '\\(x\\)',
        'block maths': '$$x$$',
        mark: '[^a1]',
        'mark with a place': '[^a1:2]',
        code: '`x`',
        strong: '**x**',
        emphasis: '*"*',
        deleted: '~~x~~',
        link: '[x](/notes)',
        'link to a site': '[x](https://ubc.ca/x)',
        'no link': '[x](https://evil.example)',
        picture: '![x](/x)',
        nbsp: '\u00a0',
        hidden: '\u2060',
        accent: '\u0301',
        emoji: '👩‍🔬',
        flag: '🏴\u{e0067}\u{e0062}\u{e0073}\u{e0063}\u{e0074}\u{e007f}',
        many: '\u00a0\u2060\u00a0\u2060',
        escaped: '\\*',
      }
      const all = Object.values(elements)
      const mixed = Array.from({ length: 5000 }, (_, i) => `${all[(i * 7) % all.length]}${short.slice(i % 4)}`).join('')
      const sources = [{ id: 'a1', title: 'T' }]
      for (const [name, element] of [...Object.entries(elements), ['mixed', '']] as const) {
        const words = name === 'mixed' ? mixed : `${element}${short}`.repeat(5000)
        // Our address after a link stands behind a space, and it has at most 200 characters.
        for (const text of [words, `> ${words}`, `- ${words}`, `# ${words}`, `| ${words} |\n|---|`, `**${words}**`])
          expect(longest(read(text, { sources })), `${name}: ${text.slice(0, 9)}`).toBeLessThanOrEqual(64)
        const quoted = one(
          Array.from({ length: 90 }, () => ({ quote: words, page: words })),
          { title: words, by: words },
        )
        const cites = Array.from({ length: 90 }, (_, i) => `[^a1:${i + 1}]`).join(' ')
        for (const html of [notes(cites, { sources: quoted }), read(cites, { sources: quoted, from: 'person' })])
          expect(longest(html), `${name} in a source`).toBeLessThanOrEqual(64)
      }
      for (const block of [
        `x${'\u00a0'.repeat(63)}`,
        ` ${'\u00a0'.repeat(40)}${'"'.repeat(30)}`,
        `${'"'.repeat(30)}${'\u2007'.repeat(40)} `,
      ])
        expect(
          longest(read(`\`\`\`\n${block.repeat(400)}\n\`\`\``)),
          JSON.stringify(block.slice(0, 9)),
        ).toBeLessThanOrEqual(64)
      // Ordinary maths has no break before the comma after it, also when it is long.
      for (const size of [3, 30, 60, 400])
        expect(read(`So $x${'+y'.repeat(size)}$, and $z$. A mark[^a1].`, { sources })).not.toContain('<wbr>')
    })

    test('an address is never made shorter to become a link', () => {
      const long = `https://ubc.ca/notes/${'a'.repeat(1970)}`
      expect(long.length).toBeLessThanOrEqual(2000)
      const hrefs = (html: string) => [...html.matchAll(/href="(?!#)([^"]*)"/g)].map((match) => match[1])
      for (const known of [true, false])
        for (const from of ['model', 'person'] as const) {
          const list = (href: string) => {
            const options: ProseOptions = { from, sources: [{ id: 'a1', title: 'T', known, href }] }
            return hrefs(read('[^a1]', options) + notes('[^a1]', options))
          }
          expect(list(long)).toEqual([long])
          for (const hidden of ['\0', '\ufeff', '\u200b', 'a', '/x', '%41'])
            for (const size of [30, 200, 5000])
              for (const href of [
                long + hidden.repeat(size),
                long.slice(0, 40) + hidden.repeat(2000 + size) + 'end',
                hidden.repeat(size) + long,
              ])
                if (href.length > 2000) expect(list(href), JSON.stringify([hidden, size])).toEqual([])
        }
      // In a text, whole and where the text ends.
      for (const text of [`[x](${long}aaaaaaaaaaa)`, `${long}aaaaaaaaaaa b`]) expect(hrefs(read(text))).toEqual([])
      for (const before of [
        '',
        ' ',
        '"',
        '“',
        '(',
        '*',
        'x"',
        `${'x'.repeat(2500)}"`,
        `${'x'.repeat(2500)}(`,
        `${'x'.repeat(2500)}"https://ubc.ca/a?u=`,
      ])
        for (const [open, close] of [
          ['', ''],
          ['[x](', ')'],
        ])
          for (let more = 0; more < 40; more += 3) {
            const address = 'https://ubc.ca/notes/3456789/abcdefgh'
            const start = `${'word '.repeat(12_000)}`.slice(0, most - more - before.length - open!.length)
            const found = hrefs(read(`${start}${before}${open}${address}${close} end`))
            // With a bracket after it, the writer ended the other address there.
            for (const each of found)
              expect(
                [address, `https://ubc.ca/a?u=${address}`, ...(open ? ['https://ubc.ca/a?u='] : [])],
                `${before.slice(-9)}${open} ${more}`,
              ).toContain(each)
          }
      // Nor an id: one that is too long names nothing.
      expect(read(`x[^${'a'.repeat(63)}12]`, { sources: [{ id: `${'a'.repeat(63)}1`, title: 'A' }] })).not.toContain(
        '<ubc-cite',
      )
      expect(read('x[^a1:1234]')).not.toContain('<ubc-cite')
    })

    test('a break adds no character, and stands at a good place of an address, a formula stays whole', () => {
      const text = (html: string) =>
        html
          .replace(/<[^>]*>/g, '')
          .replaceAll('&quot;', '"')
          .replaceAll('&amp;', '&')
      const address = `https://ubc.ca/notes/${'week-3/ice_and_light/'.repeat(12)}index.html`
      expect(text(read(address))).toBe(address)
      expect(read(address)).toContain(`<a href="${address}"`)
      for (const part of read(address).split('<wbr>').slice(1))
        expect(text(part)).toMatch(/^(?:week|ice|and|light|index|3)/)
      for (const words of ['x'.repeat(3000), 'ACGT'.repeat(500), 'YWJj/+9='.repeat(200)])
        for (const [before, after] of [
          ['', ''],
          ['`', '`'],
          ['```\n', '\n```'],
        ])
          expect(text(read(before + words + after))).toBe(words)
      // Ordinary long words have none.
      for (const words of [
        'Donaudampfschifffahrtsgesellschaft',
        'ice_and_light_reflection_ratio',
        'someVeryLongNameOfAVariable.length',
        'week-3/ice-and-light.html',
      ])
        expect(read(words)).toBe(`<p dir="ltr">${words}</p>`)
      for (const whole of [`$${'\\frac{a}{b}+'.repeat(60)}$`, `\`\`\`smiles\n${'CC(=O)O'.repeat(130)}\n\`\`\``]) {
        expect(read(whole)).toMatch(/<ubc-(formula|molecule)>/)
        expect(read(whole)).not.toContain('<wbr>')
      }
      expect(read(`$$x${'"'.repeat(1100)}$$`)).toContain('<pre><code>')
    })

    test('a copy of a long address, a long word and code has nothing added, and the browser finds a word with a break in it', async ({
      page,
      browserName,
    }) => {
      await load(page)
      const address = `https://ubc.ca/notes/${'week-3/ice_and_light/'.repeat(8)}index.html`
      const all = [
        address,
        `x${'ACGTAneedle'.repeat(30)}`,
        'YWJj/+9='.repeat(40),
        'عر'.repeat(100),
        '👩‍🔬🇨🇦'.repeat(30),
      ]
      const html = all.flatMap((words) => [read(words), read(`\`${words}\``), read(`\`\`\`\n${words}\n\`\`\``)])
      expect(html.every((each) => each.includes('<wbr>'))).toBe(true)
      // What the page puts on the clipboard, as plain text and as HTML, by the copy command of the browser.
      const copied = await page.evaluate(
        (html) =>
          html.map((each) => {
            const place = document.querySelector('#place')!
            place.innerHTML = each
            getSelection()!.selectAllChildren(place)
            let plain = ''
            // The event has the words of the selection, before the clipboard.
            document.addEventListener(
              'copy',
              (event) => {
                plain = String(getSelection())
                event.preventDefault()
              },
              { once: true },
            )
            document.execCommand('copy')
            const range = getSelection()!.getRangeAt(0)
            return [String(getSelection()).trim(), plain.trim(), range.toString()]
          }),
        html,
      )
      copied.forEach((each, n) =>
        expect(each, html[n]!.slice(0, 40)).toEqual([0, 1, 2].map(() => all[Math.floor(n / 3)])),
      )
      // Paste as a person does it, with the keys. A headless browser can refuse the clipboard, so this one is for Chromium.
      if (browserName === 'chromium') {
        await page.evaluate((html) => {
          document.querySelector('#place')!.innerHTML = `<div id="from">${html}</div><textarea id="to"></textarea>`
          getSelection()!.selectAllChildren(document.querySelector('#from')!)
        }, read(address))
        await page.keyboard.press('ControlOrMeta+c')
        await page.locator('#to').focus()
        await page.keyboard.press('ControlOrMeta+v')
        expect((await page.locator('#to').inputValue()).trim()).toBe(address)
      }
      // window.find is the search of the browser. Each needle is there, also the ones with a break in them.
      const found = await page.evaluate((html) => {
        document.querySelector('#place')!.innerHTML = html
        getSelection()!.removeAllRanges()
        let count = 0
        while (count < 40 && (window as unknown as { find(words: string): boolean }).find('needle')) count++
        return {
          count,
          broken: [...document.querySelectorAll('#place wbr')].filter((each) =>
            /n(?:e(?:e(?:d(?:l)?)?)?)?$/.test(each.previousSibling!.textContent!),
          ).length,
        }
      }, read(all[1]!))
      expect(found.broken).toBeGreaterThan(0)
      expect(found.count).toBe(30)
    })

    test('a broken emoji counts for more, and whole ones are free', () => {
      const cut = '<p>…</p>'
      for (const whole of ['👍🏽', '🇨🇦', '👩🏿‍🎓', '🏳️‍🌈', '😀'])
        expect(read(whole.repeat(2000)), whole).not.toContain(cut)
      for (const half of ['🏽', '\u0301🏽', 'ع🇨', 'x🇨', '🇨 ']) {
        expect(read(half.repeat(1500)), half).not.toContain(cut)
        const html = read(half.repeat(6000))
        expect(html, half).toContain(cut)
        expect(html.match(/[\p{RI}\p{EMod}]/gu)!.length).toBeLessThanOrEqual(1667)
      }
      const quotes = notes('[^a1]', {
        sources: [{ id: 'a1', title: 'T', known: true, places: [{ quote: `a${'🏽'.repeat(200)}` }] }],
      })
      expect(quotes).toContain('<blockquote')
    })

    test('200,000 characters with no space are quick on the page, whatever they are', async ({ page }) => {
      test.setTimeout(180_000)
      await load(page)
      const slow = await page.evaluate(
        async (units) => {
          const sheet = Object.assign(document.createElement('link'), { rel: 'stylesheet', href: '/ui/theme.css' })
          await new Promise((done) => {
            sheet.onload = done
            document.head.append(sheet)
          })
          const place = document.querySelector<HTMLElement>('#place')!
          const slow: string[] = []
          for (const unit of units)
            for (const [before, after] of [
              ['', ''],
              ['```\nx', '\n```'],
            ]) {
              const nodes = reader.fromServer(before + unit.repeat(199_000 / unit.length) + after, {})
              place.replaceChildren()
              void place.offsetHeight
              const start = performance.now()
              place.append(nodes)
              void place.offsetHeight
              const time = performance.now() - start
              if (time > (/^[\x00-\x7f]*$/.test(unit) ? 1500 : 3000))
                slow.push(`${before}${unit}: ${Math.round(time)} ms`)
            }
          return slow
        },
        ['7', 's', '^', '“', '"', '(', '/', '-', '!', '$', '1.', '「', 'ー', '"x', '"漢', '"é', 'x\u0301'],
      )
      expect(slow).toEqual([])
    })
  })

  test.describe('attack 4', () => {
    const marks = (places: number) => Array.from({ length: places }, (_, i) => `[^a1:${i + 1}]`).join(' ')
    const plain = (html: string) => html.replace(/<[^>]*>/g, '').replace(/&(?:\w+|#\d+);/g, 'x')
    /** Each way that the words of a source can come: outside the text of a model, in the text of a person, and in a card. */
    const ways = (text: string, sources: Source[]) => [
      read(text, { sources }) + notes(text, { sources }),
      read(text, { sources, from: 'person' }) + notes(text, { sources, from: 'person' }),
    ]
    const rare = (at: number, size: number) =>
      Array.from({ length: size }, (_, i) => String.fromCodePoint(0x20000 + at * size + i)).join('')

    test('1 and 2: no source brings more characters, signs or turns than the budget of its text', () => {
      const kinds: Record<string, (i: number) => string> = {
        turns: () => '\u05d0a'.repeat(1000),
        brackets: () => '(\u05d0[a'.repeat(500),
        arabic: () => '\u06281a'.repeat(666),
        signs: (i) => rare(i, 1000),
        row: () => '7'.repeat(2000),
        words: () => 'word '.repeat(400),
      }
      for (const [kind, words] of Object.entries(kinds))
        for (const part of ['quote', 'page', 'title', 'by'] as const)
          for (const text of [marks(300), `${marks(100)} ${'word '.repeat(9000)}`]) {
            const isPlace = part === 'quote' || part === 'page'
            const sources = isPlace
              ? one(Array.from({ length: 300 }, (_, i) => ({ [part]: words(i), checked: true })))
              : Array.from({ length: 300 }, (_, i) => ({
                  id: `a${i}`,
                  title: part === 'title' ? words(i) : 'T',
                  by: part === 'by' ? words(i) : 'B',
                  known: true,
                }))
            const cites = isPlace
              ? text
              : `${sources.map(({ id }) => `[^${id}]`).join(' ')} ${text.slice(marks(300).length)}`
            for (const html of ways(cites, sources)) {
              const seen = plain(html),
                name = `${kind} in ${part}`
              expect(new Set(seen.match(/[^\x00-\x7f]\p{M}*/gu)).size, `${name}: signs`).toBeLessThanOrEqual(4010)
              // The words of a writer, without ours.
              const theirs = [...html.matchAll(/<blockquote[^>]*>(.*?)<\/blockquote>|<bdi[^>]*>(.*?)<\/bdi>/g)]
                .map((match) => plain(match[1] ?? match[2]!))
                .join('')
              expect(theirs.length, `${name}: characters`).toBeLessThanOrEqual(most + 200)
              expect((seen.match(/[\u0590-\u06ff]+/g) ?? []).length, `${name}: turns`).toBeLessThanOrEqual(5001)
              expect(
                Math.max(
                  ...html
                    .replace(/<wbr>/g, ' ')
                    .replace(/<[^>]*>/g, ' ')
                    .split(/\s+/)
                    .map((each) => each.length),
                ),
                `${name}: a row`,
              ).toBeLessThanOrEqual(1000) // of Chinese signs
            }
          }
    })

    test('the text comes first, then titles, then writers and pages, then quotations, and our sentence is always there', () => {
      const place = { page: '7', quote: 'q'.repeat(400), checked: true }
      const sources = Array.from({ length: 20 }, (_, i) => ({
        id: `a${i}`,
        title: `Title ${i} ${'t'.repeat(90)}`,
        by: `W${'w'.repeat(99)}`,
        known: true,
        places: [place],
      }))
      const cites = sources.map(({ id }) => `[^${id}]`).join(' ')
      const shown = (room: number) => {
        const html = notes(`${cites}${' a'.repeat((most - cites.length - room) / 2)}`, { sources }).replaceAll(
          '<wbr>',
          '',
        )
        const count = (rule: RegExp) => html.match(rule)?.length ?? 0
        return {
          titles: count(/Title \d+ t{90}</g),
          writers: count(/>Ww{99}</g),
          quotes: count(/<blockquote/g),
          checked: count(/This quotation is/g),
          noRoom: count(/There is no room for the quotation\./g),
          trust: count(/class="ubc-trust"/g),
          long: count(/too long/g),
        }
      }
      expect(shown(20_000)).toEqual({ titles: 20, writers: 20, quotes: 20, checked: 20, noRoom: 0, trust: 20, long: 0 })
      const middle = shown(5000)
      expect(middle).toMatchObject({ titles: 20, writers: 20, trust: 20 })
      expect(middle.quotes).toBeGreaterThan(0)
      expect(middle.quotes).toBeLessThan(20)
      expect(middle.checked).toBe(middle.quotes)
      expect(middle.noRoom).toBe(20 - middle.quotes)
      expect(shown(2200)).toMatchObject({ titles: 20, quotes: 0, checked: 0, noRoom: 20, trust: 20 })
      const none = notes(`${cites}${' a'.repeat(most)}`, { sources })
      expect(none).toContain('This text is too long to show whole.')
      // With no room at all, there is no title, and each item keeps its number, our sentence and its way back.
      expect(none).not.toContain('Title')
      expect([
        none.match(/<li id="source-k-\d+"/g)!.length,
        none.match(/class="ubc-trust"/g)!.length,
        none.match(/>Back</g)!.length,
      ]).toEqual([20, 20, 20])
      // Between the two, one title is cut where the budget ends, and none comes after it.
      const some = notes(`${cites}${' a'.repeat((most - cites.length - 1000) / 2)}`, { sources }).replaceAll(
        '<wbr>',
        '',
      )
      expect(some.match(/Title \d+ t{90}</g)).toHaveLength(10)
      expect(some.match(/Title \d+[ t]*…</g) ?? []).toHaveLength(1)
      expect(some.match(/class="ubc-trust"/g)).toHaveLength(20)
      // A source with no quotation says what it said before.
      expect(notes(`[^a1]${' a'.repeat(most)}`, { sources: [{ id: 'a1', title: 'T', known: true }] })).toContain(
        'We have not checked that it says this.',
      )
    })

    test('a title is cut where the budget ends, and a link never stands without its site', () => {
      const long = `[^a1]${' a'.repeat(most)}`
      const signs = `${Array.from({ length: 4000 }, (_, i) => String.fromCodePoint(0x4e00 + i)).join('')} [^a1]`
      expect(notes(signs, { sources: [{ id: 'a1', title: rare(0, 50) }] })).not.toContain('<bdi')
      expect(notes(signs, { sources: [{ id: 'a1', title: `Notes ${rare(0, 50)}` }] })).toContain('>Notes …</bdi>')
      for (const text of [long, `[^a1]${' a'.repeat((most - 14) / 2)}`])
        for (const from of ['model', 'person'] as const) {
          const options: ProseOptions = {
            from,
            sources: [{ id: 'a1', title: 'Paper', known: true, href: 'https://somewhere.example/x' }],
          }
          const html = read(text, options) + notes(text, options)
          expect(html.includes('Paper')).toBe(text !== long)
          expect(html.includes('href="https://somewhere')).toBe(html.includes('(somewhere.example)'))
        }
    })

    test('a quotation has at most 500 characters, a title 300, a writer 200 and a page 40', () => {
      const html = notes('[^a1]', {
        sources: one([{ quote: 'q '.repeat(900), page: 'p '.repeat(90) }], {
          title: 't '.repeat(900),
          by: 'b '.repeat(900),
        }),
      })
      for (const [letter, size] of [
        ['q', 500],
        ['t', 300],
        ['b', 200],
        ['p', 40],
      ] as const)
        expect(new RegExp(`(?:${letter} ?)+…`).exec(html)![0].length, letter).toBeLessThanOrEqual(size + 1)
    })

    test('after 200 places, one line of ours says that the rest is left out', () => {
      const line = 'The rest of the list is left out, because it is too long.'
      const places = Array.from({ length: 300 }, () => ({ page: '1' }))
      expect(notes(marks(200), { sources: one(places) })).not.toContain(line)
      for (const text of [marks(201), `${marks(200)} [^b2]`]) {
        const html = notes(text, { sources: one(places) })
        expect(count(html, 'class="ubc-place"')).toBe(200)
        expect(count(html, line)).toBe(1)
      }
      const person = read(marks(201), { sources: one(places), from: 'person' })
      expect(person).not.toContain(line)
      expect(person).toMatch(/<\/ol><p>…<\/p>$/)
    })

    test('both calls, and the page, come to the same cut at the limit, one over it, and in pieces that pass it', async ({
      page,
    }) => {
      const sources = one([{ quote: 'q'.repeat(400), checked: true }, { quote: '\u05d0a'.repeat(200) }], { by: 'Lee' })
      const cites = '[^a1] [^a1:2]'
      const texts = [0, 1, -1, -300, -900, 500].map((more) => `${cites}${'b '.repeat(most)}`.slice(0, most + more))
      for (const [n, text] of texts.entries())
        expect(notes(text, { sources }).includes('This text is too long to show whole.'), `${n}`).toBe(
          text.length > most,
        )
      await load(page)
      expect(
        await page.evaluate(
          ([texts, sources]) =>
            texts.flatMap((text, n) =>
              [[text.length], [49_000, 700, 1, 1], [16_384]].flatMap((sizes) => {
                const pieces: string[] = []
                for (let at = 0, i = 0; at < text.length; i++) {
                  const size = sizes[i % sizes.length]!
                  pieces.push(text.slice(at, at + size))
                  at += size
                }
                return (['model', 'person'] as const)
                  .flatMap((from) => reader.check(text, pieces, { key: 'k', sources, from }))
                  .map((each) => `${n}, ${sizes}: ${each.slice(0, 300)}`)
              }),
            ),
          [texts, sources] as const,
        ),
      ).toEqual([])
    })

    test('raw words do not compile as words that passed the gate', () => {
      // @ts-expect-error A string did not pass.
      const words: Passed = 'This quotation is in the source.'
      expect(words).toBeTruthy()
    })

    test('5: a mark that has no room is in no list', () => {
      for (let n = 4960; n < 5000; n++)
        for (const end of ['[x[^1]](http://evil.example/) end', '**a [^1]** b', '[^1]', '`a` [^1] [^2]']) {
          const text = `${'*a* '.repeat(n)}${end}`
          expect(count(notes(text), '<li '), `${end} after ${n}`).toBe(
            new Set(read(text).match(/ubc-cite source="\d"/g)).size,
          )
        }
    })

    test('6: a very long title or quotation is cut before it is read, and a text of any length is quick', () => {
      for (const letter of ['\u1100', '\u0628', '\u0301', ' ', '\u200b', 'a']) {
        const words = letter.repeat(8_000_000)
        expect(
          timeOf(() =>
            notes('[^a1]', {
              sources: one([{ quote: words, page: words }], {
                title: `T${words}`,
                by: words,
                href: `https://x.example/${words}`,
              }),
            }),
          ),
          JSON.stringify(letter),
        ).toBeLessThan(1000)
        expect(
          timeOf(() => {
            read(words)
            notes(words)
          }),
          JSON.stringify(letter),
        ).toBeLessThan(1500)
      }
    })

    test('8: near the end of a long text, a piece does not take long to read', () => {
      for (const unit of [
        '\u1100',
        '\\[\n',
        'word ',
        '"',
        'ص ',
        'ภาษาไทย',
        '漢字，',
        '- a b c d\n',
        '*word* ',
        'x\u0301',
        'word word\n',
      ]) {
        const text = unit.repeat(most / unit.length)
        const best = Math.min(...Array.from({ length: 4 }, () => timeOf(() => readBlocks(text, { links }, true))))
        expect(best, JSON.stringify(unit)).toBeLessThan(150) // about 20 ms, and more on a busy computer
      }
    })

    test('3 and 4: our words go when the app takes them away, and when their text goes', async ({ page }) => {
      const options = { sources: one([{ quote: 'Ice is bright.', checked: true }]) }
      await load(page)
      const old = [
        read('Old[^a1].', { ...options, key: undefined as never }),
        notes('Old[^a1].', { ...options, key: undefined as never }),
      ] as const
      const keyed = [read('Old[^a1].', options), notes('Old[^a1].', options)] as const
      const cut = [read('a '.repeat(most)), notes('a '.repeat(most))] as const
      const found = await page.evaluate(
        async ([old, keyed, cut, sources, next]) => {
          const place = document.querySelector('#place')!
          const wait = () => new Promise((done) => setTimeout(done, 80))
          const said = () =>
            [...document.querySelectorAll('ubc-sources')].map(
              (each) =>
                each.shadowRoot.textContent.replace(/\s+/g, ' ').includes('T”') ||
                each.shadowRoot.textContent.includes('too long'),
            )
          const out: Record<string, boolean[][]> = {}
          const run = async (name: string, html: string, act: () => void | Promise<void>) => {
            place.innerHTML = html
            await wait()
            const before = said()
            await act()
            await wait()
            out[name] = [before, said()]
          }
          const both = ([text, notes]: readonly [string, string]) =>
            `<ubc-prose>${text}</ubc-prose><ubc-sources>${notes}</ubc-sources>`
          const prose = (id = 'ubc-prose') => document.querySelector<UbcProse>(id)!
          const list = () => document.querySelector('ubc-sources')!
          const text = (id: string) => Object.assign(prose(id), { sources, text: 'A[^a1]' })
          for (const [name, html] of [
            ['no key', old],
            ['key', keyed],
            ['cut', cut],
          ] as const) {
            await run(`${name}: other words`, both(html), () => {
              prose().innerHTML = next
              list().innerHTML = ''
            })
            await run(`${name}: emptied`, both(html), () => list().replaceChildren())
            await run(`${name}: only the text is replaced`, both(html), () => {
              const other = document.createElement('ubc-prose')
              other.innerHTML = next
              prose().replaceWith(other)
            })
            await run(`${name}: other HTML in the same text`, both(html), () => {
              prose().innerHTML = next
            })
            await run(`${name}: both are new`, both(html), () => {
              prose().innerHTML = keyed[0]
              list().innerHTML = keyed[1]
            })
          }
          const two =
            '<ubc-prose id="z"><p>Z</p></ubc-prose><ubc-prose id="a"></ubc-prose><ubc-sources></ubc-sources><div id="e"></div>'
          const start = async () => {
            text('#a')
            await wait()
          }
          const after = async (name: string, act: () => void) =>
            run(name, two, async () => {
              await start()
              out[`${name}, before`] = [said()]
              act()
            })
          await after('removed', () => prose('#a').remove())
          await after('moved', () => document.querySelector('#e')!.append(prose('#a')))
          await after('HTML over a text', () => {
            prose('#a').innerHTML = next
          })
          await after('emptied, and it comes back', () => list().replaceChildren())
          await after('for', () => {
            list().setAttribute('for', 'z')
          })
          await after('id', () => {
            list().setAttribute('for', 'a')
            prose('#a').id = 'q'
          })
          await after('emptied, then a text', () => {
            prose('#a').innerHTML = ''
            prose('#a').text = 'B[^a1]'
          })
          await after('then other words', () => {
            prose('#a').text = 'No mark.'
          })
          return out
        },
        [old, keyed, cut, options.sources, read('The moon is cheese.')] as const,
      )
      const now = Object.fromEntries(
        Object.entries(found)
          .filter(([name]) => !name.endsWith(', before'))
          .map(([name, all]) => [name, all.at(-1)![0]]),
      )
      for (const [name, all] of Object.entries(found))
        if (name.endsWith(', before') || /^(no key|key|cut):/.test(name)) expect(all[0], name).toEqual([true])
      const yes = [
        'no key: both are new',
        'key: both are new',
        'cut: both are new',
        'emptied, and it comes back',
        'emptied, then a text',
      ]
      expect(
        Object.keys(now)
          .filter((name) => now[name])
          .sort(),
      ).toEqual(yes.sort())
    })

    test('1: one quotation that turns direction spends the budget of turns, so few of them have room', () => {
      for (const unit of ['\u06281a', '\u05d0a', '(\u05d0[a'])
        for (const from of ['model', 'person'] as const) {
          const options: ProseOptions = {
            from,
            sources: one(Array.from({ length: 40 }, () => ({ quote: unit.repeat(2000 / unit.length) }))),
          }
          const html = read(marks(40), options) + notes(marks(40), options)
          const quotes = [...html.matchAll(/<blockquote[^>]*>(.*?)<\/blockquote>/g)].map((match) => plain(match[1]!))
          expect(quotes.length, unit).toBeLessThanOrEqual(6)
          for (const quote of quotes) expect(quote.length).toBeLessThanOrEqual(501)
        }
    })

    test('ordinary writing in Arabic, Hebrew and Persian, with English terms, numbers and brackets, is whole', () => {
      const all = {
        Arabic: [
          'يعكس الثلج الجديد (fresh snow) نحو 85% من ضوء الشمس، أما الماء المفتوح (open water) فيعكس 6% فقط، ويسمى هذا المقدار albedo أو البياض.',
          'في عام 2019 قاس الباحثون في UBC درجة الحرارة عند 12 موقعا، واستعملوا برنامج Python 3 ومكتبة NumPy لحساب المتوسط (mean) والانحراف (SD).',
          'تقول الدراسة (Lee et al., 2021) إن ذوبان الجليد يزيد الامتصاص، وهذا مثال على feedback loop في نظام المناخ.',
        ],
        Hebrew: [
          'שלג טרי (fresh snow) מחזיר כ-85% מאור השמש, אבל מים פתוחים (open water) מחזירים רק 6%, והמידה הזאת נקראת albedo או לובן.',
          'בשנת 2019 מדדו החוקרים ב-UBC את הטמפרטורה ב-12 אתרים, והשתמשו ב-Python 3 ובספרייה NumPy כדי לחשב את הממוצע (mean) ואת הסטייה (SD).',
          'לפי המחקר (Lee et al., 2021) הפשרת הקרח מגדילה את הבליעה, וזאת דוגמה ל-feedback loop במערכת האקלים.',
        ],
        Persian: [
          'برف تازه (fresh snow) حدود 85% نور خورشید را بازمی\u200cتاباند، اما آب باز (open water) فقط 6% آن را، و این مقدار را albedo یا سپیدایی می\u200cنامند.',
          'در سال 2019 پژوهشگران UBC دما را در 12 محل اندازه گرفتند و با Python 3 و کتابخانهٔ NumPy میانگین (mean) و انحراف (SD) را حساب کردند.',
          'بر پایهٔ پژوهش (Lee et al., 2021) آب شدن یخ جذب گرما را بیشتر می\u200cکند، و این نمونه\u200cای از feedback loop در اقلیم است.',
        ],
      }
      const turnsOf = (words: string) =>
        (words.match(/[\u0590-\u08ff]+|[A-Za-z0-9]+/g) ?? []).filter(
          (each, i, all) => i && /[A-Za-z0-9]/.test(each) !== /[A-Za-z0-9]/.test(all[i - 1]!),
        ).length
      for (const [language, lines] of Object.entries(all)) {
        const paragraph = [...lines, lines[0]].join(' ')
        const quote = `${lines[1]} ${lines[2]} ${lines[2]}`
        const places = Array.from({ length: 10 }, (_, i) => ({
          page: `${i + 1}`,
          quote: `${quote} ${i}`,
          checked: true,
        }))
        const text = Array.from({ length: 13 }, (_, i) => `${paragraph}${i < 10 ? `[^a1:${i + 1}]` : ''}`).join('\n\n')
        // This is what the test is for, so it holds its own numbers.
        expect(text.length, language).toBeGreaterThan(5500)
        expect(turnsOf(paragraph), `${language}: turns in a paragraph`).toBeGreaterThanOrEqual(20)
        expect(turnsOf(paragraph), language).toBeLessThanOrEqual(40)
        expect(quote.length, `${language}: a quotation`).toBeGreaterThan(300)
        expect(quote.length, language).toBeLessThan(490)
        expect(turnsOf(quote), `${language}: turns in a quotation`).toBeGreaterThanOrEqual(10)
        expect(turnsOf(quote), language).toBeLessThanOrEqual(24)
        for (const from of ['model', 'person'] as const) {
          const options: ProseOptions = {
            from,
            sources: one(places, { title: lines[0]!.slice(0, 60).trim(), by: 'دکتر Lee' }),
          }
          const [html, ours] = [read(text, options), notes(text, options)]
          expect(html + ours, `${language}, ${from}`).not.toMatch(/…|no room|too long|left out/)
          expect(plain(html).split(plain(paragraph)).length - 1, `${language}, ${from}: paragraphs`).toBe(13)
          for (const { quote } of places)
            expect(plain(html + ours), `${language}, ${from}: a quotation`).toContain(quote)
          if (from === 'model') expect(ours.split(says).length - 1).toBe(10)
        }
      }
    })

    test('ordinary writing with no attack in it is whole: Thai, Khmer, Burmese, Chinese, emoji, numbers, addresses and code', () => {
      const fill = (words: string, size: number) =>
        words
          .repeat(Math.ceil(size / words.length))
          .slice(0, size)
          .trim()
      const all: Record<string, string> = {
        Thai: fill(
          'หิมะใหม่สะท้อนแสงอาทิตย์ได้ประมาณ 85% ส่วนน้ำทะเลที่เปิดโล่ง (open water) สะท้อนได้เพียง 6% เท่านั้น นักวิจัยเรียกค่านี้ว่า “อัลเบโด” ในปี 2562 มีการวัดอุณหภูมิ 12 แห่ง: เชียงใหม่, ภูเก็ต และกรุงเทพฯ ',
          10_000,
        ),
        Khmer: fill(
          'ព្រិលថ្មីចាំងពន្លឺព្រះអាទិត្យប្រហែល 85% ប៉ុន្តែទឹកសមុទ្រ (open water) ចាំងតែ 6% ប៉ុណ្ណោះ។ អ្នកស្រាវជ្រាវហៅតម្លៃនេះថា «អាល់បេដូ»។ ',
          10_000,
        ),
        Burmese: fill(
          'နှင်းအသစ်သည် နေရောင်ခြည်၏ 85% ကို ပြန်ဟပ်သည်၊ ပင်လယ်ရေ (open water) သည် 6% ကိုသာ ပြန်ဟပ်သည်။ သုတေသီများက ဤတန်ဖိုးကို albedo ဟု ခေါ်ကြသည်။ ',
          10_000,
        ),
        Chinese: fill(
          '新雪能反射约85%的阳光，而开阔的水面（open water）只能反射6%。研究人员把这个数值叫作“反照率”（albedo）。2019年，他们在12个地点测量了温度：北京、上海、广州等。',
          10_000,
        ),
        emoji: fill('Great work 👍🏽 see you at 3 🇨🇦 👩‍🔬👩🏿‍🎓 😂😂😂 ok ❤️ 🏳️‍🌈!! ', 300 * 9),
        address: `See https://ubc.ca/notes/${'week-3/ice_and_light/'.repeat(30)}index.html?q=a%20b&page=2#top for more.`,
      }
      for (const [name, text] of Object.entries(all))
        for (const words of [text, `> ${text}`, `- ${text}`]) {
          const html = read(words)
          expect(html, name).not.toContain('…')
          expect(html.replace(/<[^>]*>/g, '').replaceAll('&amp;', '&'), name).toBe(text)
        }
      const rows = Array.from(
        { length: 300 },
        (_, i) => `| ${i} | −${i}.5 ± 0.${i} °C | +${i * 7}% | $1,${100 + i}.00 | ${i}/300 (${i}×10⁻³) |`,
      )
      const table = read(`| # | t | Δ | Cost | Part |\n|---|---|---|---|---|\n${rows.join('\n')}`)
      expect(table).not.toContain('…')
      expect(table.match(/<tr>/g)).toHaveLength(301)
      expect(table.replace(/<[^>]*>/g, ' ')).toContain('+2093%')
      const code = Array.from(
        { length: 60 },
        (_, i) =>
          `const row${i} = data.filter((x) => x.id !== ${i}).map((x) => ({ ...x, t: x.t * 1.8 + 32 })).reduce((a, b) => a + b.t, 0); // ${'long '.repeat(30)}\nvar a=[1,2,3],b={"k${i}":"${'YWJj/+9='.repeat(20)}"};`,
      ).join('\n')
      const shown = read(`\`\`\`js\n${code}\n\`\`\``)
      expect(shown).not.toContain('<p>…</p>')
      expect(
        shown
          .replace(/<[^>]*>/g, '')
          .replaceAll('&gt;', '>')
          .replaceAll('&quot;', '"')
          .replaceAll('&amp;', '&'),
      ).toBe(code)
    })

    test('1 and 2: the words of 200 places are quick on the page', async ({ page }) => {
      test.setTimeout(120_000)
      await load(page)
      const kinds: [string, string[]][] = [
        ['\u05d0a', ['\u05d0a'.repeat(250)]],
        ['(\u05d0[a', ['(\u05d0[a'.repeat(125)]],
        ['\u06281a', ['\u06281a'.repeat(166)]],
        ['signs', Array.from({ length: 200 }, (_, i) => rare(i, 250))],
        ...['7', 's', '^', '“', '"'].map((sign): [string, string[]] => [sign, [sign.repeat(500)]]),
      ]
      const slow = await page.evaluate(
        async ([kinds, marks]) => {
          const sheet = Object.assign(document.createElement('link'), { rel: 'stylesheet', href: '/ui/theme.css' })
          await new Promise((done) => {
            sheet.onload = done
            document.head.append(sheet)
          })
          const place = document.querySelector<HTMLElement>('#place')!
          const slow: string[] = []
          for (const [name, quotes] of kinds)
            for (const from of ['model', 'person'] as const) {
              const places = Array.from({ length: 200 }, (_, i) => ({ quote: quotes[i % quotes.length]! }))
              const options = { from, sources: [{ id: 'a1', title: 'T', places }] }
              const nodes = [reader.fromServer(marks, options), reader.fromServer(marks, options, reader.notesToHtml)]
              place.replaceChildren()
              void place.offsetHeight
              const start = performance.now()
              place.append(...nodes)
              void place.offsetHeight
              const time = performance.now() - start
              if (time > (/^[\x00-\x7f]*$/.test(quotes[0]!) ? 1500 : 3000))
                slow.push(`${name} ${from}: ${Math.round(time)} ms`)
            }
          return slow
        },
        [kinds, marks(200)] as const,
      )
      expect(slow).toEqual([])
    })
  })

  test.describe('attack 5', () => {
    // Rows of words that these languages use, and not sentences. Many have accents that few fonts have, so a limit for hostile texts can cut them.
    test('the languages of British Columbia, and others with many accents, are whole up to the limit', () => {
      const rows: Record<string, string> = {
        Musqueam: 'hən̓q̓əmin̓əm̓ xʷməθkʷəy̓əm ʔəy̓ sq̓əq̓ip təməxʷ ',
        Squamish: 'Sḵwx̱wú7mesh Úxwumixw ta na wa Yúus ',
        Kwakwala: 'Kwak̓wala Kwakwa̱ka̱ʼwakw g̱ilakasʼla na̱gwa̱ ',
        'Nuu-chah-nulth': 'nuučaan̓uɫ ƛ̓eekooʔič ḥaw̓iiḥ hišukʔiš c̓awaak ',
        Nisgaa: 'Nisg̱a’a g̱alts’ap Gitx̱san hla’a’mhl ',
        phonetics: 'ˈfənɛtɪks t̪ʰ d̥ ɛ̃ ɔ̃ n̩ l̩ tʃʼ kʷʼ ə̃ ɾ̃ ',
        'Hebrew with points': 'בְּרֵאשִׁית בָּרָא אֱלֹהִים אֵת הַשָּׁמַיִם ',
        'Arabic with marks': 'بِسْمِ ٱللَّهِ ٱلرَّحْمَٰنِ ٱلرَّحِيمِ ',
        Vedic: 'अ॒ग्निमी॑ळे पु॒रोहि॑तं य॒ज्ञस्य॑ दे॒वमृ॒त्विज॑म् ',
        Sanskrit: 'dharmakṣetre kurukṣetre pāṇḍavāś caiva '.normalize('NFD'),
        Greek: 'μῆνιν ἄειδε θεὰ Πηληϊάδεω Ἀχιλῆος '.normalize('NFD'),
        Vietnamese: 'Tất cả mọi người sinh ra đều được tự do '.normalize('NFD'),
        Yoruba: 'Gbogbo ènìyàn ni a bí ní òmìnira ẹ̀tọ́ kọ̀ọ̀kan ',
        Syriac: 'ܒܪܫܝܬ݂ ܐܝܬ݂ܘܗܝ ܗܘܐ ܡܠܬ݂ܐ ',
      }
      const isCut = (text: string) => notesToHtml(text, { from: 'person' }).includes('too long')
      for (const [name, row] of Object.entries(rows))
        for (const block of [
          `${row.repeat(12)}\n\n`,
          `## ${row}\n\n**${row.trim()}** ${row}\n\n- ${row}\n- *${row.trim()}*\n\n`,
        ]) {
          const text = block.repeat(Math.floor(49_000 / block.length))
          expect(isCut(text), name).toBe(false)
        }
      // The check sees a text that is cut.
      expect(isCut('word '.repeat(10_001))).toBe(true)
    })

    /** Different Korean syllables. Each costs half a part in each style. */
    const syllables = (size: number) =>
      Array.from({ length: size }, (_, i) => String.fromCodePoint(0xac00 + i * 3) + (i % 50 === 49 ? ' ' : ''))
        .join('')
        .trim()
    const styles: [string, string][] = [
      ['', ''],
      ['**', '**'],
      ['*', '*'],
      ['***', '***'],
      ['`', '`'],
      ['**`', '`**'],
      ['***`', '`***'],
      ['# ', ''],
      ['## ', ''],
      ['#### *', '*'],
      ['# `', '`'],
      ['| ', ' |\n|-|'],
      ['| a |\n|-|\n| ', ' |'],
      ['```\n', '\n```'],
    ]
    const inStyles = (words: string) => styles.map(([before, after]) => before + words + after).join('\n\n')
    const cut = '<p>…</p>'
    const rare = (size: number) =>
      Array.from({ length: size }, (_, i) => String.fromCodePoint(0x20000 + i) + (i % 50 === 49 ? ' ' : ''))
        .join('')
        .trim()

    test('1: a sign costs something in each style', () => {
      const words = syllables(3000)
      const start = `${words}\n\n# *${words}*\n\n##### \`${words}\`\n\n`
      expect(read(start)).not.toContain(cut)
      for (const [before, after] of styles)
        if (before) {
          expect(read(start + before + words + after).endsWith(cut), before).toBe(true)
          expect(notes(start + before + words + after), before).toContain('This text is too long to show whole.')
        }
      // A quotation, deleted words and a list have the font of the text.
      for (const [before, after] of [
        ['> ', ''],
        ['~~', '~~'],
        ['- ', ''],
      ])
        expect(read(start + before + words + after), before).not.toContain(cut)
      // An address that is no link has small letters of its own.
      const small = Array.from(
        { length: 40 },
        (_, i) => `[a](/x${words.slice(i * 50, i * 50 + 50).replace(/ /g, '')})`,
      ).join(' ')
      expect(read(small)).not.toContain(cut)
      expect(read(start + small)).toContain(cut)
    })

    test('1: the list of sources has its own size, so the signs of the text cost again in it', () => {
      const words = syllables(3000)
      const start = `${words}\n\n**${words}**\n\n\`${words}\`\n\n`
      const places = Array.from({ length: 20 }, (_, i) => ({
        quote: words.slice(i * 100, i * 100 + 100),
        checked: true,
      }))
      const cites = places.map((_, i) => `[^a1:${i + 1}]`).join(' ')
      for (const [text, least, most] of [
        [cites, 20, 20],
        [start + cites, 1, 10],
      ] as const) {
        const { length } = notes(text, { sources: one(places) }).match(/<blockquote/g) ?? []
        expect(length).toBeGreaterThanOrEqual(least)
        expect(length).toBeLessThanOrEqual(most)
      }
    })

    test('1: writing with an accent on nearly each letter is whole, and so is an answer with thousands of vectors and hats', () => {
      const rows: Record<string, string> = {
        Coptic: 'ϩⲛ̄ⲧⲉϩⲟⲩⲉⲓⲧⲉ ⲛⲉϥϣⲟⲟⲡ ⲛ̄ϭⲓⲡϣⲁϫⲉ ⲁⲩⲱ ⲡϣⲁϫⲉ ⲛⲉϥϣⲟⲟⲡ ⲛ̄ⲛⲁϩⲣⲙ̄ⲡⲛⲟⲩⲧⲉ ⲁⲩⲱ ⲛⲉⲩⲛⲟⲩⲧⲉⲡⲉ ⲡϣⲁϫⲉ ',
        'Coptic with short holy names': 'ⲡⲛ\u0305ⲟⲩⲧⲉ ⲡⲭ\u0305ⲥ\u0305 ⲓ\u0305ⲥ\u0305 ',
        'Syriac with vowels and rukkakha': 'ܐܰܒܽܘܢ ܕ݁ܒ݂ܰܫܡܰܝܳܐ ܢܶܬ݂ܩܰܕ݁ܰܫ ܫܡܳܟ݂ ܬ݁ܺܐܬ݂ܶܐ ܡܰܠܟ݁ܽܘܬ݂ܳܟ݂ ܢܶܗܘܶܐ ܨܶܒ݂ܝܳܢܳܟ݂ ܐܰܝܟ݁ܰܢܳܐ ܕ݁ܒ݂ܰܫܡܰܝܳܐ ܐܳܦ݂ ܒ݁ܰܐܪܥܳܐ ',
        'Syriac with seyame': 'ܡܠܟ\u0308ܐ ܢܒܝ\u0308ܐ ܟܬܒ\u0308ܐ ܫܡܝ\u0308ܐ ',
        // Letters of Khamti with the vowels and tones of Burmese: made for this test, and not words.
        Khamti: 'ꩡ\u102d\u103a ꩢ\u1086\u103a ꩫ\u1062\u1088 ꩬ\u103d\u1086 ꩮ\u1030\u1089 ꩯ\u102f\u1087 ',
        physics:
          'F\u20d7 = m a\u20d7, x\u0302 ⋅ x\u0307 = 𝑥\u0302 + 𝑣\u20d7, 1\ufe0f\u20e3 2\ufe0f\u20e3 ∇\u20d7 ψ\u0302 ',
      }
      for (const [name, row] of Object.entries(rows))
        for (const block of [
          `${row.repeat(12)}\n\n`,
          `## ${row}\n\n**${row.trim()}** ${row}\n\n- ${row}\n- *${row.trim()}*\n\n| ${row} | ${row} |\n|---|---|\n| ${row} | ${row} |\n\n`,
        ]) {
          const text = block.repeat(Math.floor(45_000 / block.length))
          expect((text.match(/\p{M}/gu) ?? []).length, name).toBeGreaterThan(name === 'Coptic' ? 1900 : 3000)
          expect(read(text), name).not.toContain('…')
          expect(notes(text), name).toBe('')
        }
      const real = [
        'が\u3099か\u3099は\u309a',
        'बर्फ़ सूर्य की ',
        'နှင်းအသစ်သည် ',
        'ព្រិលថ្មី ',
        'น้ำที่ ',
        '❤️☀️ ',
        'பனி சூரிய ',
        'བོད་ཡིག་ ',
        'બરફ સૂર્ય ',
      ]
      for (const words of real) expect(read(words.repeat(Math.floor(40_000 / words.length))), words).not.toContain('…')
    })

    test('1: one sum counts everything, so a text with a little of each is cut too', () => {
      const words = syllables(3000)
      const some = [
        `${words}\n\n**${words}**\n\n`,
        `${'漢\u0301 '.repeat(200)}\n\n`,
        `${'\u05d0 a '.repeat(150)}\n\n`,
        `${'*a* '.repeat(1500)}\n\n`,
      ]
      for (const each of some) expect(read(each)).not.toContain(cut)
      expect(read(some.join('')).endsWith(cut)).toBe(true)
    })

    test('1: a text in many styles comes to the same cut on the server and in the page, whole and in pieces', async ({
      page,
    }) => {
      const words = syllables(1100)
      const sources = one([{ quote: words.slice(0, 400), checked: true }])
      const texts = [
        inStyles(words),
        `${inStyles(syllables(500))} [^a1]`,
        `[^a1] ${syllables(3000)}\n\n**${syllables(3000)}** ${'漢\u0301 '.repeat(300)} after`,
        `${syllables(1000)}\n\n**${'漢\u0301 '.repeat(700)}`,
        `${syllables(1000)}\n\n**${'漢\u0301 '.repeat(700)}**`,
      ]
      await load(page)
      expect(
        await page.evaluate(
          ([texts, sources]) =>
            texts.flatMap((text, n) =>
              [[text.length], [900, 1], [70]].flatMap((sizes) => {
                const pieces: string[] = []
                for (let at = 0, i = 0; at < text.length; i++) {
                  const size = sizes[i % sizes.length]!
                  pieces.push(text.slice(at, at + size))
                  at += size
                }
                return (['model', 'person'] as const)
                  .flatMap((from) => reader.check(text, pieces, { key: 'k', sources, from }))
                  .map((each) => `${n}, ${sizes}: ${each.slice(0, 200)}`)
              }),
            ),
          [texts, sources] as const,
        ),
      ).toEqual([])
    })

    test('1: many signs in many styles, with turns, are quick on the page', async ({ page }) => {
      test.setTimeout(120_000)
      // Accents on letters that never have them can still take many seconds. That is a known limit: see pages/ubc-prose.html.
      const texts = [
        inStyles(syllables(3900)),
        inStyles(rare(1700)),
        `# ${rare(3000)} ${'\u05d0 a '.repeat(300)}`,
        `${'\u05d0 a '.repeat(3000)}`,
      ]
      const timesOf = () =>
        page.evaluate(async (texts) => {
          const sheet = Object.assign(document.createElement('link'), { rel: 'stylesheet', href: '/ui/theme.css' })
          await new Promise((done) => {
            sheet.onload = done
            document.head.append(sheet)
          })
          const place = document.querySelector<HTMLElement>('#place')!
          return texts.map((text) => {
            const nodes = reader.fromServer(text, {})
            place.replaceChildren()
            void place.offsetHeight
            const start = performance.now()
            place.append(nodes)
            void place.offsetHeight
            return Math.round(performance.now() - start)
          })
        }, texts)
      // The clock also counts the work of other programs. So a slow text is read again, at most twice, in a new page.
      let times = texts.map(() => Infinity)
      for (let i = 0; i < 3 && times.some((time) => time > 3000); i++) {
        await load(page)
        const now = await timesOf()
        times = times.map((time, n) => Math.min(time, now[n]!))
      }
      expect(Math.max(...times), times.join()).toBeLessThanOrEqual(3000)
    })

    test('1: broken emoji late in a text do not end the count of its turns', () => {
      const html = read(`${'\u05d0 a '.repeat(3700)}${'\u{1f1e8} '.repeat(1800)}`)
      expect((html.match(/[\u05d0]/g) ?? []).length).toBeLessThan(3000)
    })

    test('1: an ordinary long answer in Chinese, with headings, bold words, a table and code, is whole', () => {
      // As many different letters as a novel has: the letter at place n stands about 1 / n as often as the first.
      const next = random(5)
      const letter = () => String.fromCodePoint(0x4e00 + Math.floor(2600 ** next()) * 7)
      const words = (size: number) => Array.from({ length: size }, letter).join('')
      const part = (n: number) =>
        `## ${n}. ${words(9)}\n\n${words(150)}，**${words(6)}**：${words(160)}。*${words(4)}*\n\n- **${words(4)}**：${words(40)}\n- ${words(40)}\n\n| ${words(3)} | ${words(4)} |\n|---|---|\n| ${words(6)} | ${words(8)} |\n\n\`\`\`js\nlet a = 1 // ${words(8)}\n\`\`\``
      const text = Array.from({ length: 80 }, (_, n) => part(n)).join('\n\n')
      expect(text.length).toBeGreaterThan(35_000)
      expect(new Set(text.match(/\p{Script=Han}/gu)).size).toBeGreaterThan(2000)
      expect(read(text)).not.toContain('…')
    })

    test('2: a cut text of many addresses takes a time that grows with its length', () => {
      for (const unit of ['http://', 'https://', 'HTTP://', 'http:/', 'h', 'http://a'])
        for (const end of ['<', '>', '"', '`', '*', '[', ']', ' ', 'x']) {
          const text = `—${unit.repeat(Math.ceil((most - 1) / unit.length))}`.slice(0, most - 60) + end.repeat(100)
          expect(
            timeOf(() => read(text)),
            `${unit} ${end}`,
          ).toBeLessThan(300) // about 5 ms
        }
      // The same words are left out as before.
      const long = 'x'.repeat(2100)
      for (const [end, left] of [
        ['http://a', ''],
        ['http://ahttp://b', ''],
        ['http://a<b', 'http://a<b'],
        ['“HTTPS://a', '“'],
        ['*https://a', '*'],
        ['b', 'b'],
      ] as const) {
        const intake = new Intake()
        const start = `${'w '.repeat((most - 2100 - end.length - (end.length % 2)) / 2)}`
        const text = `${start}${long}${end}`.slice(-most)
        expect(
          intake
            .add('', `${text}${'x'.repeat(most - text.length)} `)
            .slice(text.length - end.length)
            .replace(/x+$/, ''),
          end,
        ).toBe(left)
      }
    })

    test('3: a quotation or a title that is only "…" or signs after cleaning is none', () => {
      for (const letter of ['\u00ad', ' '])
        for (const start of ['-', '– ', '•', '?!', '(', '→', '“-'])
          for (const words of [`${start}${letter.repeat(2100)}real words`, start]) {
            const html = notes('[^a1]', {
              sources: one([{ quote: words, page: words, checked: true }], { title: words, by: words }),
            })
            expect(html, words.slice(0, 3)).not.toMatch(/<blockquote|This quotation|>By<|>Page</)
            expect(html, words.slice(0, 3)).toMatch(/<bdi[^>]*>a1<\/bdi>/)
          }
      expect(notes('[^a1]', { sources: one([{ quote: '7', checked: true }]) })).toContain(says)
      const hidden = ['\u00ad', ' ', '\u200b', '\u0301']
      for (const letter of hidden)
        for (const before of ['', '"', '“', "'", '…']) {
          const words = `${before}${letter.repeat(2100)}real words`
          const html = notes('[^a1]', {
            sources: one([{ quote: words, page: words, checked: true }], { title: words, by: words }),
          })
          expect(html, JSON.stringify(before + letter)).not.toMatch(/<blockquote|This quotation|>By<|>Page</)
          expect(html, JSON.stringify(before + letter)).toMatch(/<bdi[^>]*>a1<\/bdi>/)
        }
      expect(notes('[^a1]', { sources: one([{ quote: '… and so on', checked: true }]) })).toContain(says)
    })

    test('4: the 100 letters that an open run waits for are counted from its last link', () => {
      const has = (text: string) => JSON.stringify(readBlocks(text, { links }, true)).includes('"/notes/b"')
      const first = `[a](/notes/a)${'漢'.repeat(99)}[b](/notes/b)`
      expect(has(`${first}漢`)).toBe(false)
      expect(has(`${first}${'漢'.repeat(99)}`)).toBe(false)
      expect(has(`${first}${'漢'.repeat(100)}`)).toBe(true)
    })
  })

  test.describe('review 2', () => {
    test('R1: _ beside * or ~~', async ({ page }) => {
      const p = (html: string) => `<p dir="ltr">${html}</p>`
      const all = [
        ['_**Note**_', '<em><strong>Note</strong></em>'],
        ['_*a*_', '<em><em>a</em></em>'],
        ['_~~a~~_', '<em><del>a</del></em>'],
        ['_a_**b**', '<em>a</em><strong>b</strong>'],
        ['**_a_**', '<strong><em>a</em></strong>'],
        ['*_a_*', '<em><em>a</em></em>'],
      ] as const
      for (const [text, html] of all) expect(read(text), text).toBe(p(html))
      await load(page)
      expect(
        await page.evaluate(
          (all) => all.flatMap((text) => reader.check(text, text.split(''))),
          all.map(([text]) => text),
        ),
      ).toEqual([])
    })

    test('R2: ** after a plain letter opens only before a letter of another alphabet', () => {
      for (const text of ['So x**(n+1) + y**(n-1) grows.', 'x**(a)**y', '2**-1 and 3**-1', 'a**"b"**'])
        expect(read(text)).toBe(`<p dir="ltr">${text.replaceAll('"', '&quot;')}</p>`)
      for (const text of ['Python**重要**', 'Python**“重要”**', 'a**é**']) expect(read(text)).toContain('<strong>')
    })
  })

  test.describe('random tool 1', () => {
    test('a backslash and two backticks, again and again, are quick', () => {
      expect(timeOf(() => read('\\``'.repeat(66_000)))).toBeLessThan(1000)
    })

    test('the line under the head of a table is that line from its first character on', async ({ page }) => {
      for (const text of ['|\n;-||', '|\nx|', '| a |\nx---|', '| a |\n;|---|'])
        expect(read(text), text).not.toContain('<table>')
      for (const text of [
        '| a | b |\n---|---\n| 1 | 2 |',
        '| a | b |\n|---|---|\n| 1 | 2 |',
        '| a | b |\n  :--|--:|\n| 1 | 2 |',
      ])
        expect(read(text), text).toContain('<td>2</td>')
      await load(page)
      expect(
        await page.evaluate(() => {
          const all = [
            '-\n|\n;-||',
            '|\n;-|',
            '- |\n  ;-|',
            '| a |\nx-|\n',
            '| a | b |\n---|---\n| 1 | 2 |',
            '> |\n> -|\n> |',
            '- a\n-\n|\n-|\n|',
          ]
          return all.flatMap((text) =>
            Array.from({ length: text.length }, (_, i) => reader.check(text, [text.slice(0, i), text.slice(i)]))
              .flat()
              .concat(reader.check(text, text.split(''))),
          )
        }),
      ).toEqual([])
    })

    test('short texts of the marks that start a block: streamed is the same as whole', async ({ page }) => {
      test.setTimeout(60_000)
      await load(page)
      const seed = Number(process.env.SEED ?? Date.now() % 1e9)
      expect(await page.evaluate((seed) => reader.short(seed, 15_000), seed), `seed ${seed}`).toEqual([])
    })

    test('a source that is wrong is left out alone, on the server and in the page', async ({ page }) => {
      const sources = [
        { id: 'a b', title: 'x' },
        { id: 'a1', title: 'A' },
        null,
        { id: 'b1' },
        { id: 'c', title: 'C', by: 7 },
      ] as never as ProseOptions['sources']
      expect(notes('[^a1]', { sources })).toContain('“<bdi dir="ltr">A</bdi>”')
      await load(page)
      const said: string[] = []
      page.on('console', (message) => said.push(message.text()))
      const found = await page.evaluate(async (sources) => {
        const prose = document.createElement('ubc-prose')
        document.querySelector('#place')!.replaceChildren(prose)
        Object.assign(prose, { text: '[^a1]', sources })
        await new Promise((done) => requestAnimationFrame(() => requestAnimationFrame(done)))
        return [prose.sources.map(({ id }) => id).join(), !!prose.querySelector('ubc-cite')]
      }, sources)
      expect(found).toEqual(['a1,c', true])
      expect(said).toHaveLength(3) // the last one is on the missing ubc-sources
      expect(said[0]).toContain('a source is left out')
      expect(said[1]).toContain('wrong "by"')
    })

    test('words that are another path are no link', () => {
      expect(flat(read('[/notes/3](/notes/4)'))).toBe('<p dir="ltr">/notes/3 (/notes/4)</p>')
      expect(read('[/notes](/notes/4)')).toContain('<a ')
      expect(read('[and/or](/notes/4)')).toContain('<a ')
    })
  })

  test.describe('review 1', () => {
    test('I1: each form of maths is made once while it arrives', async ({ page }) => {
      await load(page)
      const found = await page.evaluate(() => {
        let made: string[] = []
        for (const tag of ['ubc-formula', 'ubc-diagram', 'ubc-molecule'])
          customElements.define(
            tag,
            class extends HTMLElement {
              connectedCallback() {
                made.push(this.textContent)
              }
            },
          )
        const wrong: string[] = []
        for (const [text, sources] of [
          ['The area is\n\\[\nA = x\n\\]\nwhere x is a side.', ['A = x']],
          ['The area is\n$$\nA = x\n$$\nwhere x.', ['A = x']],
          ['a\n$$x$$\nb\n$$y$$ c', ['x', 'y']],
          ['a\n\\[x\\]\nb', ['x']],
          ['a \\(x\\) b $y$ c $$z$$ d \\[w\\] e', ['x', 'y', 'z', 'w']],
          ['a $$z$$\nb', ['z']],
          ['- a\n  \\[x\\]\n  b\n- c', ['x']],
          ['> $$x$$\n> b', ['x']],
          ['```math\nx\n```\nb', ['x']],
          ['```smiles A\nCC\n```\nb', ['CC']],
          ['| a |\n|---|\n| $x$ |\nb', ['x']],
        ] as const)
          for (const size of [1, 2, 3, 4, 9]) {
            made = []
            const prose = new reader.GrowingProse(
              document.querySelector('#place')!.appendChild(document.createElement('div')),
              {},
            )
            for (let i = 0; i < text.length; i += size) {
              prose.add(text.slice(i, i + size))
              prose.draw(true)
            }
            prose.draw(false)
            if (made.join('|') !== sources.join('|')) wrong.push(`${text} (${size}): ${made.join('|')}`)
          }
        return wrong
      })
      expect(found).toEqual([])
      expect(read('The area is\n\\[\nA = x\n\\]\nwhere x.')).toBe(
        '<p dir="ltr">The area is</p><ubc-formula block>A = x</ubc-formula><p dir="ltr">where x.</p>',
      )
    })

    test('I2: a footnote that the text writes itself is words, and no mark', () => {
      expect(read('Text.[^1]\n\n[^1]: A note.', { key: undefined as never }).split('<section')[0]).toBe(
        '<p dir="ltr">Text.<ubc-cite source="1">[1]</ubc-cite></p><p dir="ltr">[^1]: A note.</p>',
      )
      expect(count(read('Text.[^1]\n[^1]: A\n[^1:2]: B\n- [^1]: C'), '<ubc-cite')).toBe(1)
      const shown = (text: string) => JSON.stringify(readBlocks(text, {}, true))
      for (const text of ['a\n\n[^1]', 'a\n[^1]', 'a\n\n[^1]\n']) expect(shown(text)).not.toContain('ubc-cite')
      expect(shown('[^1] a')).toContain('ubc-cite')
    })

    test('I3: ** opens after a letter or a digit, when no plain letter, digit or space is next', () => {
      const p = (html: string) => `<p dir="ltr">${html}</p>`
      for (const [text, html] of [
        ['Hello**世界**です', 'Hello<strong>世界</strong>です'],
        ['Python**重要**', 'Python<strong>重要</strong>'],
        ['x**(a)**y', 'x**(a)**y'],
        ['2**3', '2**3'],
        ['2**3**2', '2**3**2'],
        ['5 ** 3', '5 ** 3'],
        ['2*3*4', '2*3*4'],
        ['un**believ**able', 'un**believ**able'],
      ] as const)
        expect(read(text)).toBe(p(html))
    })

    test('I4: each place that a mark names has an element with its number, and a function makes the same nodes for a card', async ({
      page,
    }) => {
      const sources = [
        {
          id: 'a1',
          title: 'A',
          known: true,
          places: [
            { page: '1', quote: 'one' },
            { page: '2', quote: 'two', checked: true },
          ],
        },
      ]
      const text = `[^a1:2]${'[^a1]'.repeat(10)}[^a1:2][^a1:7][^b1:3]`
      const html = notes(text, { sources })
      expect(html.match(/<div class="ubc-place" data-place="\d+">/g)!.map((each) => /\d+/.exec(each)![0])).toEqual([
        '2',
        '1',
        '7',
        '3',
      ])
      await load(page)
      const found = await page.evaluate(
        ([text, sources]) => {
          const place = document.querySelector('#place')!
          for (const make of [reader.markdownToHtml, reader.notesToHtml])
            place.append(reader.fromServer(text as string, { key: 'k', sources }, make))
          return [...place.querySelectorAll('ubc-cite')].flatMap((cite) => {
            const number = cite.getAttribute('place') ?? '1'
            const id = cite.getAttribute('source')!
            const inList = document
              .querySelector(cite.querySelector('a')!.getAttribute('href')!.replace('#', '#'))!
              .querySelector(`[data-place="${number}"]`)!
              .cloneNode(true) as Element
            for (const back of inList.querySelectorAll('a[href^="#cite-"]')) back.closest('p')?.remove()
            const card = document.createElement('div')
            card.append(reader.sourceNodes(id, Number(number), { sources }))
            const inCard = card.querySelector(`[data-place="${number}"]`)!
            return inCard.isEqualNode(inList) && !card.querySelector('[id], a[href^="#"]')
              ? []
              : [`${id} ${number}: ${card.innerHTML}`]
          })
        },
        [text, sources] as const,
      )
      expect(found).toEqual([])
      expect(html).toContain(
        '<div class="ubc-place" data-place="3"><p class="ubc-trust" lang="en">Source not found. The AI named &quot;b1&quot;.</p>',
      )
    })

    test('I5: in a cell, exactly <br>, <br/> and <br /> make a new line, and nothing else does', () => {
      const cell = (text: string) => /<td>([^]*)<\/td>/.exec(read(`| a |\n|---|\n| ${text} |`))![1]
      for (const br of ['<br>', '<br/>', '<br />']) expect(cell(`Growth${br}Repair`)).toBe('Growth<br>Repair')
      for (const other of [
        '<BR>',
        '<br >',
        '<br  />',
        '<br class=x>',
        '<br onload=a>',
        '</br>',
        '<br',
        '< br>',
        '<br//>',
        '<hr>',
        '`<br>`',
        '\\<br>',
      ])
        expect(cell(`a${other}b`), other).not.toContain('<br>')
      expect(read('a<br>b')).toBe('<p dir="ltr">a&lt;br&gt;b</p>')
      expect(read('# a<br>b\n- a<br>b')).not.toContain('<br>')
    })

    test('M1, M3, M4, M5, M7: stars, underscores, titles, files and empty items', () => {
      const p = (html: string) => `<p dir="ltr">${html}</p>`
      const a = (words: string) => `<a href="/notes/3" rel="noopener noreferrer nofollow">${words}</a>`
      for (const [text, html] of [
        ['*args/**kwargs', p('*args/**kwargs')],
        ['_a_ (_d_)', p('<em>a</em> (<em>d</em>)')],
        ['__init__ and __b c__, (__d__) ___e___', p('__init__ and __b c__, (__d__) ___e___')],
        ['_the __init__ method_ __a_ _b__', p('<em>the __init__ method</em> __a_ _b__')],
        ['snake_case_name a_b_ _c_d', p('snake_case_name a_b_ _c_d')],
        ['é_a_ 日_a_', p('é_a_ 日_a_')],
        ['The ____ is (___) or (___). _ _', p('The ____ is (___) or (___). _ _')],
        ['[a](/notes/3 "The title") b', p(`${a('a')} b`)],
        [`[a](/notes/3 'The title')`, p(a('a'))],
        ['![a](/notes/3 "T")', p('[Picture: a]')],
        ['[a](https://evil.example "T")', p('a (https://evil.example)')],
        ['[a](/notes/3 title)', p('[a](/notes/3 title)')],
        ['[data.json](/notes/3)', p(a('data.json'))],
        ['[a.ipynb](/notes/3)', p(a('a.ipynb'))],
        ['[main.py](/notes/3)', p('main.py (/notes/3)')],
        ['- a\n-\n- b', '<ul dir="ltr"><li>a</li><li></li><li>b</li></ul>'],
        ['1. a\n2.\n3. b', '<ol dir="ltr"><li>a</li><li></li><li>b</li></ol>'],
        ['-', p('-')],
      ] as const)
        expect(flat(read(text)), text).toBe(html)
    })

    test('M10: no word is lost, and each is in its place', () => {
      const parts = [
        '*',
        '**',
        '***',
        '_',
        '__',
        '~~',
        '`',
        '``',
        '$',
        '$$',
        '\\(',
        '\\)',
        '\\[',
        '\\]',
        '\\',
        '[',
        '](/notes)',
        '](https://e.org/x)',
        '](/notes "',
        '")',
        '![',
        ']',
        '[^a1]',
        '[^a1]:',
        '|',
        '\n|---|\n',
        '| ',
        '<br>',
        '\n',
        '\n\n',
        '\n- ',
        '\n-\n',
        '\n  - ',
        '\n1. ',
        '\n> ',
        '# ',
        '\n## ',
        '\n---\n',
        '\n  ',
        '\n    ',
        ' ',
        ' ',
        ' ',
        '(',
        ')',
        '.',
        ',',
        '5',
      ]
      const next = random(7)
      const wrong: string[] = []
      for (let i = 0; i < 40_000 && wrong.length < 3; i++) {
        let words = 0
        const text = Array.from({ length: 2 + Math.floor(next() * 14) }, () =>
          next() < 0.45 ? `w${words++}q` : parts[Math.floor(next() * parts.length)]!,
        ).join('')
        // The title of a link is dropped, and so is what stands after the name of a fence.
        if (/\]\(\S+[ \t]+"|(`{3,}|~{3,}).*w\dq/.test(text)) continue
        const found = [
          ...read(text)
            .replace(/<section[^]*/, '')
            .replace(/<[^>]*>/g, '')
            .matchAll(/w(\d+)q/g),
        ].map((match) => Number(match[1]))
        if (found.join() !== Array.from({ length: words }, (_, n) => n).join())
          wrong.push(`${JSON.stringify(text)}: ${found}`)
      }
      expect(wrong).toEqual([])
    })
  })
}
