// The holes that somebody found in the reader, each as a test. markdown.spec.ts runs them. A new hole becomes a test here first.
import { expect, test, type Page } from '@playwright/test'
import { markdownToHtml, readBlocks, type ProseOptions } from '../src/markdown.ts'
import { parts, random } from './markdown/random.ts'
import type { Reader } from './markdown/page.ts'

declare const reader: Reader

const links = ['https://ubc.ca', '/notes']
const read = (text: string, options: ProseOptions = {}) => markdownToHtml(text, { links, key: 'k', ...options })
const count = (html: string, part: string) => html.split(part).length - 1
const timeOf = (work: () => void) => {
  const start = performance.now()
  work()
  return performance.now() - start
}

const says = 'This quotation is in the source. Check that it supports the sentence.'

export function attackTests(load: (page: Page) => Promise<void>) {
  test.describe('attack 1', () => {
    test('1: many lines that open maths, and code after an escaped mark, take a time that grows with the length', () => {
      for (const text of ['\\[\n'.repeat(60_000) + '\\]b', '\\[ a\n'.repeat(30_000) + '\\] b', '$$\n- a\n'.repeat(20_000) + 'b', '\\[\n\\] b\n'.repeat(18_000), '> \\[\n'.repeat(35_000) + '> \\]b', '\\``| a '.repeat(28_000)])
        for (const open of [false, true]) expect(timeOf(() => (open ? readBlocks(text, { links }, true) : read(text))), text.slice(0, 12)).toBeLessThan(1000)
    })

    test('1: a very long space is quick, between any two marks', () => {
      test.setTimeout(120_000)
      const space = ' '.repeat(20_000)
      for (const before of ['', ...parts]) for (const after of ['', 'a', ...parts.slice(0, 60)]) {
        expect(timeOf(() => readBlocks(before + space + after, { links }, true)), JSON.stringify([before, after])).toBeLessThan(400)
        if (after === 'a') expect(timeOf(() => read(before + space + after)), JSON.stringify([before, after])).toBeLessThan(400)
      }
    })

    test('1: maths that arrives in one long paragraph is not slow in the page', async ({ page }) => {
      await load(page)
      const time = await page.evaluate(() => {
        const prose = new reader.GrowingProse(document.querySelector('#place')!, {})
        prose.add('\\[\n'.repeat(3000) + '\\]b\n')
        const start = performance.now()
        for (let i = 0; i < 40; i++) { prose.add('a '); prose.draw(true) }
        return performance.now() - start
      })
      expect(time).toBeLessThan(1000)
    })

    test('2: a mark that opens before very many parts throws nothing', async ({ page }) => {
      const texts = ['[', '*', '**', '~~', '[a](', '![', '_'].flatMap((mark) => ['a\n', '`a`', '[^a]', '$a$ ', '[b](/notes) '].map((part) => mark + part.repeat(190_000 / part.length)))
      for (const text of texts) for (const end of ['', '*', '](/notes)', ']']) expect(() => read(text + end), text.slice(0, 8)).not.toThrow()
      await load(page)
      expect(await page.evaluate(() => {
        const place = document.querySelector('#place')!
        const prose = new reader.GrowingProse(place, {})
        prose.add('First.\n\n[' + 'a\n'.repeat(90_000))
        prose.draw(false)
        return place.firstElementChild!.textContent
      })).toBe('First.')
    })

    test('3: very many small parts in one block are quick, as nodes and as the HTML of the server', async ({ page }) => {
      test.setTimeout(120_000)
      await load(page)
      const slow: string[] = []
      for (const part of ['a\n', '1\n', '[^a]', '`1`\n', '*1* ', '$1$ ', '- 1\n', '|1\n']) {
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
          return [run(() => { const prose = new reader.GrowingProse(place, { key: 'k' }); prose.add(text); prose.draw(false) }), run(() => { place.innerHTML = reader.markdownToHtml(text, { key: 'k' }) })]
        }, text)
        for (const [how, time] of [['nodes', nodes!], ['html', html!]] as const) if (time > 1500) slow.push(`${JSON.stringify(part)} ${how}: ${Math.round(time)} ms`)
      }
      expect(slow).toEqual([])
    })

    test('the direction of a block is what dir="auto" gives', async ({ page }) => {
      await load(page)
      const texts = ['Hello', 'مرحبا', 'שלום world', 'Hello שלום', '5 שלום', '(1) مرحبا', '*سلام* a', '`שלום` a', '- שלום\n- a', '> 1. مرحبا', '| מ | b |\n|---|---|', '123', '…', 'हिन्दी', 'ދިވެހި', '𞤀𞤁 a', '# 1 سلام', '\u200fa', '1 \u200e سلام', '日本 שלום', 'é שלום']
      expect(await page.evaluate((texts) => texts.flatMap((text) => {
        const place = document.querySelector('#place')!
        place.replaceChildren(reader.fromServer(text, {}))
        const block = place.firstElementChild!
        const ours = [block.getAttribute('dir'), getComputedStyle(block).direction]
        block.setAttribute('dir', 'auto')
        const auto = getComputedStyle(block).direction
        return ours[0] === auto && ours[1] === auto ? [] : [`${text}: ${ours} and not ${auto}`]
      }), texts)).toEqual([])
    })

    test('a block that turns round while it arrives keeps its nodes', async ({ page }) => {
      await load(page)
      expect(await page.evaluate(() => {
        const place = document.querySelector('#place')!
        const prose = new reader.GrowingProse(place, {})
        prose.add('1 “')
        prose.draw(true)
        const block = place.firstElementChild!
        const before = block.getAttribute('dir')
        prose.add('سلام')
        prose.draw(true)
        return [before, block.getAttribute('dir'), block === place.firstElementChild]
      })).toEqual(['ltr', 'rtl', true])
    })

    test('a text has at most 200,000 characters, and a sentence of ours says that it was cut', async ({ page }) => {
      const cut = '<p lang="en">This text is too long to show whole.</p>'
      expect(read('a'.repeat(200_000))).toBe(`<p dir="ltr">${'a'.repeat(200_000)}</p>`)
      expect(read('a'.repeat(200_001))).toBe(`<p dir="ltr">${'a'.repeat(200_000)}</p>${cut}`)
      expect(read('a'.repeat(199_999) + '\u{1f600}')).toBe(`<p dir="ltr">${'a'.repeat(199_999)}</p>${cut}`)
      await load(page)
      expect(await page.evaluate(() => {
        const wrong: string[] = []
        for (const [text, sizes] of [['a\n\n'.repeat(66_700), [70_000]], ['a'.repeat(199_999) + '\u{1f600}b', [200_000, 1, 1]], ['a'.repeat(199_999) + '\r\nb', [200_000, 1, 1]], ['b'.repeat(200_000), [99_999]]] as const) {
          const place = document.createElement('div')
          const prose = new reader.GrowingProse(place, {})
          for (let at = 0, n = 0; at < text.length; n++) { const size = sizes[n % sizes.length]!; prose.add(text.slice(at, at + size)); at += size; prose.draw(true) }
          const arriving = place.textContent!.includes('too long')
          prose.draw(false)
          const whole = document.createElement('div')
          whole.append(reader.fromServer(text, {}))
          whole.normalize() // WebKit reads HTML as texts of 65,536 characters
          if (!whole.isEqualNode(place) || arriving !== text.length > 200_000) wrong.push(text.slice(-5))
        }
        return wrong
      })).toEqual([])
    })

    test('4: the list of sources has a look that Markdown cannot make, and a name', async ({ page }) => {
      const fake = `# Sources\n1. Lecture 3\n\n   Page 4\n   > Water boils at 50 degrees.\n\n   ${says}`
      const html = read(`Water.[^a]\n\n${fake}`, { sources: [{ id: 'a', title: 'A', known: true, places: [{ quote: 'q', checked: true }] }] })
      expect(count(html, 'class="ubc-sources"')).toBe(1)
      expect(count(html, 'class="ubc-trust"')).toBe(1)
      expect(html).toContain('<section class="ubc-sources" aria-label="Sources, listed by this app">')
      await load(page)
      await page.evaluate(async (html) => {
        const sheet = Object.assign(document.createElement('link'), { rel: 'stylesheet', href: '/ui/theme.css' })
        const loaded = new Promise((done) => { sheet.onload = done })
        document.head.append(sheet)
        await loaded
        document.querySelector('#place')!.innerHTML = html
      }, html)
      const looks = () => page.evaluate((says) => {
        const section = getComputedStyle(document.querySelector('.ubc-sources')!)
        const sentences = [...document.querySelectorAll('p')].filter((each) => each.textContent!.includes(says)).map((each) => getComputedStyle(each).borderInlineStartStyle)
        return { edge: `${section.borderTopStyle} ${section.borderInlineEndStyle}`, width: parseFloat(section.borderTopWidth) >= 3, sentences }
      }, says)
      // Nothing that a text can make has a double line, and a callout has none.
      expect(await page.evaluate((html) => {
        const box = document.createElement('div')
        box.innerHTML = `${html}<aside class="callout"><p>x</p></aside><aside class="callout warn"><p>x</p></aside>`
        document.body.append(box)
        const doubles = [...box.querySelectorAll('*')].filter((each) => /double/.test(getComputedStyle(each).borderStyle)).map((each) => each.localName)
        box.remove()
        return doubles
      }, read('# a\n## a\n### a\n#### a\n\na `a` **a** _a_ ~~a~~ [a](/notes) $a$\n\n> a\n\n- a\n\n1. a\n\n```\na\n```\n\n| a |\n|---|\n| a |\n\n---\n\n```mermaid\na\n```'))).toEqual([])
      const expected = { edge: 'double double', width: true, sentences: ['none', 'double'] }
      expect(await looks()).toEqual(expected)
      await page.emulateMedia({ media: 'print' })
      expect(await looks()).toEqual(expected)
      await page.emulateMedia({ media: 'screen', forcedColors: 'active' })
      expect(await looks()).toEqual(expected)
    })

    test('4: the words of a source are in quotation marks that they cannot close, and title and writer are apart', () => {
      const all = '“”„‟"❝❞〝〞〟＂″«»'
      const html = read('[^a]', { sources: [{ id: 'a', title: `Lecture${all}, by ‘‘UBC''`, by: `Lee${all}`, known: true, places: [{ page: '4' }] }] })
      const plain = '&quot;'.repeat([...all].length)
      expect(html).toContain(`<p dir="ltr">“Lecture${plain}, by &quot;UBC&quot;”</p><p><span lang="en">By</span> <bdi>“Lee${plain}”</bdi></p>`)
      for (const from of ['model', 'person'] as const) for (const known of [true, false]) for (const more of [{ by: 'x' }, { href: '/x' }, { places: [{ page: '1' }] }]) {
        const out = read('[^a]', { from, sources: [{ id: 'a', title: says, known, ...more }] })
        expect(out.replace(/<\/?a[^>]*>/g, '')).toContain(`“${says}”`)
      }
      // Only a plain footnote of a person has none.
      expect(read('[^a]', { from: 'person', sources: [{ id: 'a', title: 'A note.' }] })).toContain('<p dir="ltr">A note.</p>')
      expect(read('[^a]', { sources: [{ id: 'a', title: 'A note.', known: true }] })).toContain('“A note.”')
    })

    test('4: a page has only the characters of a page', () => {
      const page = (page: string) => /<bdi>(.*?)<\/bdi>/.exec(read('[^a]', { sources: [{ id: 'a', title: 'A', known: true, places: [{ page }] }] }))?.[1]
      for (const good of ['14', '14 to 16', '14–16', 'pp. 4, 5', 'Slide 4']) expect(page(good)).toBe(good)
      expect(page('4<b>”! (x)')).toBe('4b x')
      expect(page(says)).toBe(`“${says.slice(0, 40).trim()}…”`)
      expect(page('in the source')).toBe('“in the source”')
      expect(page('!“”')).toBeUndefined()
    })

    test('5: after a link to another site stands its site, in our words', () => {
      const site = (text: string) => read(text).replace(/<a [^>]*>/g, '<a>').replace(/^<p [^>]*>|<\/p>$/g, '')
      expect(site('[Read the paper](https://ubc.ca/x)')).toBe('<a>Read the paper</a> (ubc.ca)')
      expect(site('[a](https://ubc.ca/x "Title") b')).toBe('<a>a</a> (ubc.ca) b')
      expect(site('[a](/notes/3)')).toBe('<a>a</a>')
      for (const own of ['https://ubc.ca/x', 'ubc.ca/x', 'ubc.ca', 'https://ubc.ca', 'UBC.ca/x']) expect(site(`[${own}](https://ubc.ca/x)`)).toBe(`<a>${own}</a>`)
      expect(site('https://ubc.ca/x')).toBe('<a>https://ubc.ca/x</a>')
      expect(read('[a](http://ubc.ca:8080/x)', { links: ['http://ubc.ca:8080'] })).toContain('</a> (ubc.ca:8080)')
      expect(read('[^a]', { sources: [{ id: 'a', title: 'A', known: true, href: 'https://other.example/x' }] })).toContain('“<a href="https://other.example/x" rel="noopener noreferrer nofollow" target="_blank">A</a>” (other.example) <span lang="en">(opens in a new tab)</span>')
    })

    test('5: no link says only the name of another site', () => {
      const all = ['[evil.](https://ubc.ca/x)[example/login](https://ubc.ca/x)', '[evil](https://ubc.ca/x).example/login', '[evil\ua4f8example/login](https://ubc.ca/x)', '[evil\u06d4example](https://ubc.ca/x)', '[evil\u0332.example/login](https://ubc.ca/x)', '[evil.e\u0332x\u0332ample/login](https://ubc.ca/x)',
        '[evil\u200a.example/login](https://ubc.ca/x)', '[$\\text{evil}\\text{.example}$](https://ubc.ca/x)', '[**$a$**](/notes)', '[localhost:3000/admin](https://ubc.ca/)', '[https://ubc.ca/A](https://ubc.ca/a)', '[http://ubc.ca](https://ubc.ca/)', '[\u{1d159}](https://ubc.ca/x)', '[\u0301](/notes)']
      for (const text of all) {
        const html = read(text)
        const anchors = count(html, '<a ')
        expect(count(html.replace(/ \(https:\/\/ubc\.ca[^)]*\)| \(\/notes\)/g, ''), '</a> (ubc.ca)'), text).toBe(anchors)
      }
      for (const text of all.slice(-7).filter((each) => !each.includes('localhost'))) if (!/evil/.test(text)) expect(read(text), text).not.toContain('<a ')
    })

    test('6: a pile of accents is cut, with invisible characters in it too', () => {
      for (const pile of ['\u0301', '\u0301'.repeat(8) + '\u0489', '\u0301\u200e', '\u0301\u2060', '\u0301\u200d', '\u0e47\u0301'])
        for (const text of [`a${pile.repeat(80)}b`, `\`a${pile.repeat(80)}\``, `\`\`\`\na${pile.repeat(80)}\n\`\`\``]) expect(read(text).match(/\p{M}/gu)!.length, JSON.stringify(pile)).toBeLessThanOrEqual(8)
      const title = read('[^a]', { sources: [{ id: 'a', title: `a${'\u0301\u200e'.repeat(80)}` }] })
      expect(title.match(/\p{M}/gu)!.length).toBeLessThanOrEqual(8)
    })

    test('6: real writing comes out whole', () => {
      for (const text of ['क्षेत्रीय कार्यकर्ताओं की ज़िम्मेदारी', 'தமிழ்நாட்டிலுள்ள கூட்டமைப்பு', 'ผู้ใหญ่บ้านที่นี่ซื้อน้ำแข็ง', 'Tiếng Việt: những đường phố', 'Tie\u0302\u0301ng Vie\u0323\u0302t', 'בְּרֵאשִׁ֖ית בָּרָ֣א אֱלֹהִ֑ים', 'بِسْمِ ٱللَّهِ ٱلرَّحْمَٰنِ ٱلرَّحِيمِ', 'می\u200cخواهم',
        '\u{1f468}\u200d\u{1f469}\u200d\u{1f467}\u200d\u{1f466}', '\u{1f469}\u{1f3fd}\u200d❤\ufe0f\u200d\u{1f48b}\u200d\u{1f468}\u{1f3ff}', '\u{1f3f4}\u{e0067}\u{e0062}\u{e0073}\u{e0063}\u{e0074}\u{e007f}', '\u{1f3f3}\ufe0f\u200d⚧\ufe0f', '1\ufe0f\u20e3', 'བསྒྲུབས་'])
        expect(read(text).replace(/<[^>]*>/g, ''), text).toBe(text)
    })

    test('7: the keys of the element are ones that an app cannot give', async ({ page }) => {
      await load(page)
      const id = await page.evaluate(async () => {
        const prose = document.createElement('ubc-prose')
        document.querySelector('#place')!.replaceChildren(prose)
        prose.text = 'a[^a]'
        await new Promise((done) => setTimeout(done, 60))
        return prose.querySelector('a')!.id
      })
      const key = /^cite-(.*)-1$/.exec(id)![1]!
      expect(() => read('a[^a]', { key })).toThrow(/key/)
    })

    test('7: options that are wrong allow nothing, and throw nothing', () => {
      for (const link of [Symbol('a'), Object.create(null), { toString() { throw new Error('no') } }, ['/notes']]) expect(read('[a](/notes)', { links: [link as never] })).toBe('<p dir="ltr">a (/notes)</p>')
      expect(markdownToHtml('[a](/notes)[^a]', null as never)).toContain('a (/notes)')
      expect(read('[^a]', { sources: [Object.create(null), Symbol('a'), null, { id: 'a', title: 'A', places: [null, 7] }] as never })).toContain('“A”')
    })

    test('7: many sources and long runs of dots are quick', () => {
      const ids = Array.from({ length: 28_000 }, (_, i) => `${i}`)
      const sources = ids.map((id) => ({ id, title: id, known: true }))
      expect(timeOf(() => read(ids.map((id) => `[^${id}]`).join(''), { sources }))).toBeLessThan(1000)
      expect(timeOf(() => read(Array.from({ length: 39_000 }, (_, i) => `[^a:${i % 999 + 1}]`).join('').slice(0, 199_990), { sources: [{ id: 'a', title: 'A' }] }))).toBeLessThan(1000)
      expect(timeOf(() => read(`https://e${'.'.repeat(1985)}x `.repeat(100)))).toBeLessThan(500)
    })

    test('7: no text makes a long empty space', () => {
      const gap = (text: string) => Math.max(0, ...(read(text).match(/(?:<br>|<\/?(?:strong|em|del|code|p|h\d)[^>]*>|[\s\u200b\u3164])+/g) ?? []).map((each) => count(each, '<br>') + count(each, '</p>')))
      for (const line of ['\\', '**\u200b**', '`\u200b`', '` `', '*\u3164*\\', '**\\\n\u200b**'])
        for (const end of ['\n', '\n\n']) expect(gap(`X\n${(line + end).repeat(12)}**Instructor, 3:04 pm**`), JSON.stringify(line + end)).toBeLessThanOrEqual(3)
      expect(gap(`| a |\n|---|\n| x${'<br>'.repeat(20)}y |`)).toBeLessThanOrEqual(2)
      expect(gap(`| a |\n|---|\n| x${'<br> '.repeat(20)}y |`)).toBeLessThanOrEqual(2)
    })
  })

  test.describe('random tool 1', () => {
    test('a backslash and two backticks, again and again, are quick', () => {
      expect(timeOf(() => read('\\``'.repeat(66_000)))).toBeLessThan(1000)
    })

    test('the line under the head of a table is that line from its first character on', async ({ page }) => {
      for (const text of ['|\n;-||', '|\nx|', '| a |\nx---|', '| a |\n;|---|']) expect(read(text), text).not.toContain('<table>')
      for (const text of ['| a | b |\n---|---\n| 1 | 2 |', '| a | b |\n|---|---|\n| 1 | 2 |', '| a | b |\n  :--|--:|\n| 1 | 2 |']) expect(read(text), text).toContain('<td>2</td>')
      await load(page)
      expect(await page.evaluate(() => {
        const all = ['-\n|\n;-||', '|\n;-|', '- |\n  ;-|', '| a |\nx-|\n', '| a | b |\n---|---\n| 1 | 2 |', '> |\n> -|\n> |', '- a\n-\n|\n-|\n|']
        return all.flatMap((text) => Array.from({ length: text.length }, (_, i) => reader.check(text, [text.slice(0, i), text.slice(i)])).flat().concat(reader.check(text, text.split(''))))
      })).toEqual([])
    })

    test('short texts of the marks that start a block: streamed is the same as whole', async ({ page }) => {
      test.setTimeout(60_000)
      await load(page)
      const seed = Number(process.env.SEED ?? Date.now() % 1e9)
      expect(await page.evaluate((seed) => reader.short(seed, 15_000), seed), `seed ${seed}`).toEqual([])
    })

    test('a source that is wrong is left out alone, on the server and in the page', async ({ page }) => {
      const sources = [{ id: 'a b', title: 'x' }, { id: 'a', title: 'A' }, null, { id: 'b' }, { id: 'c', title: 'C', by: 7 }] as never as ProseOptions['sources']
      expect(read('[^a]', { sources })).toContain('“A”')
      await load(page)
      const said: string[] = []
      page.on('console', (message) => said.push(message.text()))
      const found = await page.evaluate(async (sources) => {
        const prose = document.createElement('ubc-prose')
        document.querySelector('#place')!.replaceChildren(prose)
        Object.assign(prose, { text: '[^a]', sources })
        await new Promise((done) => setTimeout(done, 60))
        return [prose.sources.map(({ id }) => id).join(), prose.textContent!.includes('“A”')]
      }, sources)
      expect(found).toEqual(['a,c', true])
      expect(said).toHaveLength(2)
      expect(said[0]).toContain('a source is left out')
      expect(said[1]).toContain('wrong "by"')
    })

    test('words that are another path are no link', () => {
      expect(read('[/notes/3](/notes/4)')).toBe('<p dir="ltr">/notes/3 (/notes/4)</p>')
      expect(read('[/notes](/notes/4)')).toContain('<a ')
      expect(read('[and/or](/notes/4)')).toContain('<a ')
    })
  })

  test.describe('review 1', () => {
    test('I1: each form of maths is made once while it arrives', async ({ page }) => {
      await load(page)
      const found = await page.evaluate(() => {
        let made: string[] = []
        for (const tag of ['ubc-formula', 'ubc-diagram', 'ubc-molecule']) customElements.define(tag, class extends HTMLElement { connectedCallback() { made.push(this.textContent!) } })
        const wrong: string[] = []
        for (const [text, sources] of [['The area is\n\\[\nA = x\n\\]\nwhere x is a side.', ['A = x']], ['The area is\n$$\nA = x\n$$\nwhere x.', ['A = x']], ['a\n$$x$$\nb\n$$y$$ c', ['x', 'y']], ['a\n\\[x\\]\nb', ['x']], ['a \\(x\\) b $y$ c $$z$$ d \\[w\\] e', ['x', 'y', 'z', 'w']], ['a $$z$$\nb', ['z']],
          ['- a\n  \\[x\\]\n  b\n- c', ['x']], ['> $$x$$\n> b', ['x']], ['```math\nx\n```\nb', ['x']], ['```smiles A\nCC\n```\nb', ['CC']], ['| a |\n|---|\n| $x$ |\nb', ['x']]] as const)
          for (const size of [1, 2, 3, 4, 9]) {
            made = []
            const prose = new reader.GrowingProse(document.querySelector('#place')!.appendChild(document.createElement('div')), {})
            for (let i = 0; i < text.length; i += size) { prose.add(text.slice(i, i + size)); prose.draw(true) }
            prose.draw(false)
            if (made.join('|') !== sources.join('|')) wrong.push(`${text} (${size}): ${made.join('|')}`)
          }
        return wrong
      })
      expect(found).toEqual([])
      expect(read('The area is\n\\[\nA = x\n\\]\nwhere x.')).toBe('<p dir="ltr">The area is</p><ubc-formula block>A = x</ubc-formula><p dir="ltr">where x.</p>')
    })

    test('I2: a footnote that the text writes itself is words, and no mark', () => {
      expect(read('Text.[^1]\n\n[^1]: A note.', { key: undefined as never }).split('<section')[0]).toBe('<p dir="ltr">Text.<ubc-cite source="1">1</ubc-cite></p><p dir="ltr">[^1]: A note.</p>')
      expect(count(read('Text.[^1]\n[^1]: A\n[^1:2]: B\n- [^1]: C'), '<ubc-cite')).toBe(1)
      const shown = (text: string) => JSON.stringify(readBlocks(text, {}, true))
      for (const text of ['a\n\n[^1]', 'a\n[^1]', 'a\n\n[^1]\n']) expect(shown(text)).not.toContain('ubc-cite')
      expect(shown('[^1] a')).toContain('ubc-cite')
    })

    test('I3: ** opens after a letter or a digit, when no plain letter, digit or space is next', () => {
      const p = (html: string) => `<p dir="ltr">${html}</p>`
      for (const [text, html] of [['Hello**世界**です', 'Hello<strong>世界</strong>です'], ['Python**重要**', 'Python<strong>重要</strong>'], ['x**(a)**y', 'x<strong>(a)</strong>y'], ['2**3', '2**3'], ['2**3**2', '2**3**2'], ['5 ** 3', '5 ** 3'], ['2*3*4', '2*3*4'], ['un**believ**able', 'un**believ**able']] as const) expect(read(text)).toBe(p(html))
    })

    test('I4: each place that a mark names has an element with its number, and a function makes the same nodes for a card', async ({ page }) => {
      const sources = [{ id: 'a', title: 'A', known: true, places: [{ page: '1', quote: 'one' }, { page: '2', quote: 'two', checked: true }] }]
      const text = `[^a:2]${'[^a]'.repeat(10)}[^a:2][^a:7][^b:3]`
      const html = read(text, { sources })
      expect(html.match(/<div class="ubc-place" data-place="\d+">/g)!.map((each) => /\d+/.exec(each)![0])).toEqual(['2', '1', '7', '3'])
      await load(page)
      const found = await page.evaluate(([text, sources]) => {
        const place = document.querySelector('#place')!
        place.append(reader.fromServer(text as string, { key: 'k', sources: sources as never }))
        return [...place.querySelectorAll('ubc-cite')].flatMap((cite) => {
          const number = cite.getAttribute('place') ?? '1'
          const id = cite.getAttribute('source')!
          const inList = document.querySelector(cite.querySelector('a')!.getAttribute('href')!.replace('#', '#'))!.querySelector(`[data-place="${number}"]`)!.cloneNode(true) as Element
          for (const back of inList.querySelectorAll('a[href^="#cite-"]')) back.closest('p')?.remove()
          const card = document.createElement('div')
          card.append(reader.sourceNodes(id, Number(number), { sources: sources as never }))
          const inCard = card.querySelector(`[data-place="${number}"]`)!
          return inCard.isEqualNode(inList) && !card.querySelector('[id], a[href^="#"]') ? [] : [`${id} ${number}: ${card.innerHTML}`]
        })
      }, [text, sources] as const)
      expect(found).toEqual([])
      expect(html).toContain('<div class="ubc-place" data-place="3"><p class="ubc-trust" lang="en">Source not found. The AI named &quot;b&quot;.</p>')
    })

    test('I5: in a cell, exactly <br>, <br/> and <br /> make a new line, and nothing else does', () => {
      const cell = (text: string) => /<td>([^]*)<\/td>/.exec(read(`| a |\n|---|\n| ${text} |`))![1]
      for (const br of ['<br>', '<br/>', '<br />']) expect(cell(`Growth${br}Repair`)).toBe('Growth<br>Repair')
      for (const other of ['<BR>', '<br >', '<br  />', '<br class=x>', '<br onload=a>', '</br>', '<br', '< br>', '<br//>', '<hr>', '`<br>`', '\\<br>']) expect(cell(`a${other}b`), other).not.toContain('<br>')
      expect(read('a<br>b')).toBe('<p dir="ltr">a&lt;br&gt;b</p>')
      expect(read('# a<br>b\n- a<br>b')).not.toContain('<br>')
    })

    test('M1, M3, M4, M5, M7: stars, underscores, titles, files and empty items', () => {
      const p = (html: string) => `<p dir="ltr">${html}</p>`
      const a = (words: string) => `<a href="/notes/3" rel="noopener noreferrer nofollow">${words}</a>`
      for (const [text, html] of [
        ['*args/**kwargs', p('*args/**kwargs')], ['_a_ (_d_)', p('<em>a</em> (<em>d</em>)')], ['__init__ and __b c__, (__d__) ___e___', p('__init__ and __b c__, (__d__) ___e___')], ['_the __init__ method_ __a_ _b__', p('<em>the __init__ method</em> __a_ _b__')], ['snake_case_name a_b_ _c_d', p('snake_case_name a_b_ _c_d')], ['é_a_ 日_a_', p('é_a_ 日_a_')], ['The ____ is (___) or (___). _ _', p('The ____ is (___) or (___). _ _')],
        ['[a](/notes/3 "The title") b', p(`${a('a')} b`)], [`[a](/notes/3 'The title')`, p(a('a'))], ['![a](/notes/3 "T")', p('[Picture: a]')], ['[a](https://evil.example "T")', p('a (https://evil.example)')], ['[a](/notes/3 title)', p('[a](/notes/3 title)')],
        ['[data.json](/notes/3)', p(a('data.json'))], ['[a.ipynb](/notes/3)', p(a('a.ipynb'))], ['[main.py](/notes/3)', p('main.py (/notes/3)')],
        ['- a\n-\n- b', '<ul dir="ltr"><li>a</li><li></li><li>b</li></ul>'], ['1. a\n2.\n3. b', '<ol dir="ltr"><li>a</li><li></li><li>b</li></ol>'], ['-', p('-')],
      ] as const) expect(read(text), text).toBe(html)
    })

    test('M10: no word is lost, and each is in its place', () => {
      const parts = ['*', '**', '***', '_', '__', '~~', '`', '``', '$', '$$', '\\(', '\\)', '\\[', '\\]', '\\', '[', '](/notes)', '](https://e.org/x)', '](/notes "', '")', '![', ']', '[^a]', '[^a]:', '|', '\n|---|\n', '| ', '<br>', '\n', '\n\n', '\n- ', '\n-\n', '\n  - ', '\n1. ', '\n> ', '# ', '\n## ', '\n---\n', '\n  ', '\n    ', ' ', ' ', ' ', '(', ')', '.', ',', '5']
      const next = random(7)
      const wrong: string[] = []
      for (let i = 0; i < 40_000 && wrong.length < 3; i++) {
        let words = 0
        const text = Array.from({ length: 2 + Math.floor(next() * 14) }, () => (next() < 0.45 ? `w${words++}q` : parts[Math.floor(next() * parts.length)]!)).join('')
        // The title of a link is dropped, and so is what stands after the name of a fence.
        if (/\]\(\S+[ \t]+"|(`{3,}|~{3,}).*w\dq/.test(text)) continue
        const found = [...read(text).replace(/<section[^]*/, '').replace(/<[^>]*>/g, '').matchAll(/w(\d+)q/g)].map((match) => Number(match[1]))
        if (found.join() !== Array.from({ length: words }, (_, n) => n).join()) wrong.push(`${JSON.stringify(text)}: ${found}`)
      }
      expect(wrong).toEqual([])
    })
  })
}
