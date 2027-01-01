# Make an extra component

An extra is an element that few pages need. It has a script of its own, and only a page with its tag loads that. This text is for an agent or a person who makes one, in any faculty. Do the steps in order. Read the files that a step names. Your code follows [STANDARDS.md](STANDARDS.md).

**The name.** Until we adopt your extra, its tag has the prefix of your faculty, such as `arts-`, and never `ubc-`. A tag must not say that it is ours when nobody here has read it. Its events and its own named values have the same prefix: `arts-raffled`, `--arts-raffle-size`. When we adopt it, the prefix becomes `ubc-`, and each app that uses it changes that one word. After the prefix comes one word in small letters.

The example here is `arts-raffle`. Its files have the name `raffle`.

## 1. Decide if it is an extra
Look for what is there. Stop when one of these is enough.

1. Ordinary HTML. `src/theme/` gives headings, forms, tables and dialogs their look. `docs/look.html` lists them.
2. A few lines of CSS in the app, or a named value from `docs/look.html`. A class of ours, such as `steps`, is enough for the steps of a long form.
3. An element that is there. `SKILL.md` lists them, and `guide/<tag>.md` says what each is for.

Make an extra for one clear need of many classes. What only one app needs belongs in that app.

## 2. Get the repository
You need git and Node 24. Make a fork of the repository that `package.json` names.

```sh
git clone <address of your fork> ubc-web-components
cd ubc-web-components
git switch -c raffle
npm ci
npx playwright install chromium firefox webkit
npx playwright test tests/extras.spec.ts --project=chromium
```

The last line says how many tests passed.

## 3. Ask, then show designs
Do not build yet.

1. Say what you understand. Ask the person who wants it: who uses it, when, and on which screens. Ask at most four questions at a time, with choices and your advice.
2. Make at least three designs that differ in layout and character, not only in colour. Use the same content in each, and make it true: real names of things, not filler.
3. Run `npm run docs`: it builds `dist/`. Make each design a page in a folder `designs/`, with `../dist/theme.css` and `../dist/ubc.js`. Write the content and put the pictures there too. Git ignores this folder.
4. Show each state: nothing yet, a lot, wrong, finished. Show a laptop, a phone of 390 px, dark, and 1280 × 720 for a projector.
5. Look at each page yourself first. Then say who each design is best for, what it costs, and which one you recommend.
6. Wait until the person chooses.

If the person says “you choose”, or nobody can answer, take the design that you recommend. Say so in step 8.

To see the pages, run `python3 -m http.server 8000 --bind 127.0.0.1`. Open `http://127.0.0.1:8000/designs/`.

## 4. Write it
The files, in order:

| File | What you write |
|---|---|
| `examples/<name>/smallest.html` | A whole page with the smallest use. Add a page for each other use, and its pictures (svg, png, jpg, webp) |
| `examples/<name>/projector.html` | Only when a class would see it on a projector: a page with `ubc-stage` |
| `tests/<name>.spec.ts` | The tests. See them fail before you write the element |
| `src/elements/<name>.ts` | The element |
| `src/<name>.ts` | The script of the extra. It defines the element |
| `src/extras.ts` | One line: the tag, and the name of the script. The name must be free in `src/` |
| `src/types.ts` | The class of the element, in the same three places as the others |
| `src/theme/<name>.css` | Only its early rules: how it looks before the script comes, when it never comes, and on paper. Its other rules for the page go in its script, with `addSheet` in `src/sheet.ts` |
| `scripts/theme.ts` | One line at the end of `themeFiles`: that file, and the tag |
| `pages/<tag>.html` | The words for people: an overview, the line `<!-- build -->`, then the eight headings of `scripts/docs/parts.ts`. The build makes three pages. Each example has its place there, with `live`. The first comment of `scripts/docs.ts` lists the marks |
| `pages/guide/<tag>.md` | For agents, who know only what it says. It names each setting, property, method, event and slot, and says “Do not use it” for what. It has at most 1,000 characters, with the example. The build makes the file of its look. `pages/guide/look/<tag>.md` can add a few lines of CSS there |

Then run `npm run docs`. It makes `dist/`, `docs/`, `guide/` and `custom-elements.json`. Never edit the last three, but commit them. Each page of `docs/` changes, because its menu has the new element: `git add docs` is right. `npx tsc` must print nothing. A test measures your sentences: keep them under 20 words.

A whole extra:

`examples/raffle/smallest.html`:
```html
<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>Who speaks next, Group work</title>
  <link rel="stylesheet" href="/ui/theme.css">
  <script type="module" src="/ui/ubc.js"></script>
</head>
<body>
  <ubc-app name="Group work">
    <h1>Who speaks next?</h1>
    <arts-raffle unit="group">
      <ul>
        <li>Clouds</li>
        <li>Oceans</li>
        <li>Forests</li>
      </ul>
    </arts-raffle>
  </ubc-app>
</body>
</html>
```

`tests/raffle.spec.ts`:
```ts
import { expect, test } from '@playwright/test'
import { checkExamples, settle, tooSmall, visit } from './pages.ts'

const path = 'examples/raffle/smallest.html'
checkExamples([path])

test('each line has one turn, and the page does not jump', async ({ page }) => {
  const height = () => page.locator('arts-raffle').evaluate((element) => element.getBoundingClientRect().height)
  await visit(page, path, 390, 844, false) // without the script
  const before = await height()
  await visit(page, path, 390, 844)
  await page.getByRole('button', { name: 'Next group' }).focus()
  const picked: (string | null)[] = []
  for (let turn = 0; turn < 3; turn++) {
    await page.keyboard.press('Enter')
    await settle(page)
    picked.push(await page.getByRole('status').textContent())
  }
  expect(picked.sort()).toEqual(['Clouds', 'Forests', 'Oceans'])
  expect(Math.abs(await height() - before)).toBeLessThan(2)
  expect(await tooSmall(page)).toEqual([])
})
```

`src/elements/raffle.ts`:
```ts
import { UbcElement, setText, type Setting } from '../base.ts'
import { setWords } from '../language.ts'
import { quietButton } from '../quiet.ts'

/**
 * Picks one line of the list inside it.
 * @element arts-raffle
 * @attr {string} unit - What a line is, in the singular. The default is "name".
 * @fires {CustomEvent<{ text: string }>} arts-raffled - A person pressed the button.
 * @slot - The list.
 */
export class ArtsRaffle extends UbcElement {
  static tag = 'arts-raffle'
  static observedAttributes = ['unit']
  static styles = `
    :host { display: block }
    p { min-block-size: 1.5em; margin: 0; font-size: 2em; font-weight: 700; line-height: 1.5; overflow-wrap: anywhere }
    ${quietButton}
  `
  declare unit: Setting
  #picked = document.createElement('p')
  #button = document.createElement('button')
  #had = new Set<Element>()
  #text = ''

  constructor() {
    super()
    this.#picked.role = 'status' // a screen reader says it
    this.#button.addEventListener('click', () => this.#pick())
    this.shadowRoot.append(this.#picked, this.#button, document.createElement('slot'))
  }

  #pick(): void {
    const all = [...this.querySelectorAll('li')]
    if (all.every((line) => this.#had.has(line))) this.#had.clear()
    const left = all.filter((line) => !this.#had.has(line))
    const line = left[Math.floor(Math.random() * left.length)]
    if (!line) return this.warn('has no <li> to pick.')
    this.#had.add(line)
    this.#text = line.textContent.trim()
    this.changed()
    this.send('arts-raffled', { text: this.#text })
  }

  protected render(): void {
    const unit = this.getAttribute('unit')
    setText(this.#picked, this.#text)
    setWords(this.#button, ['Next ', unit ? { theirs: unit } : 'name'])
  }
}
```

`src/raffle.ts`:
```ts
import { define } from './base.ts'
import { ArtsRaffle } from './elements/raffle.ts'

define(ArtsRaffle)
```

`src/extras.ts`, inside the braces of `extras`:
```ts
  'arts-raffle': 'raffle',
```

`src/theme/raffle.css`, so that the page does not jump:
```css
@layer ubc {
  arts-raffle:not(:defined) { display: block; padding-block-start: calc(3em + var(--ubc-control-height, 3rem)) }
}
```

`scripts/theme.ts`, at the end of `themeFiles`:
```ts
  { file: 'raffle.css', tags: ['arts-raffle'] },
```

`pages/arts-raffle.html`:
```html
<h1>Raffle <code>arts-raffle</code></h1>
<p class="lead">Picks one line of a list, such as the group that speaks next.</p>
<!-- pair raffle/smallest.html wide | The group that speaks next | <arts-raffle | </arts-raffle> -->
<h2 id="not">Use something else when</h2>
<ul>
<li>A person must choose. Use <a href="ubc-choice.html">ubc-choice</a>.</li>
</ul>
<!-- build -->
<h2 id="smallest">The smallest example</h2>
<!-- live raffle/smallest.html wide | The group that speaks next -->
<h2 id="layouts">Layouts</h2>
<p>This element has one layout.</p>
<h2 id="data">Data and events</h2>
<p>Each <code>&lt;li&gt;</code> is one line. <code>arts-raffled</code> comes after each press.</p>
<h2 id="server">What your server does</h2>
<p>This element sends nothing, so it needs no server.</p>
<h2 id="wrong">When things go wrong</h2>
<p>With no <code>&lt;li&gt;</code>, the console warns.</p>
<h2 id="keyboard">Keyboard and screen reader</h2>
<p>A program tests that Enter picks a line. No person has tried this element with a real screen reader yet.</p>
<h2 id="no-script">Without the script</h2>
<p>The list shows, and nothing picks a line.</p>
<h2 id="limits">Limits</h2>
<p>Each line has one turn before a line has a second one.</p>
```

`pages/guide/arts-raffle.md`:
```md
# arts-raffle
Picks one line of the list inside it. Each line has one turn before a line has a second one. Do not use it when a person must choose: use `ubc-choice`.

<!-- part raffle/smallest.html | <arts-raffle | </arts-raffle> -->

- `unit`: what a line is, in the singular. The default is "name".
- `arts-raffled`: the event after each press. Its `event.detail` is `{ text }`.
```

For more than this example has:

- `UbcElement` in `src/base.ts` says how settings and drawing work. Make the parts once, in the constructor.
- Data is a property with a setter. When it is wrong, call `warn` and keep the last good data, as `rows` in `src/elements/chart.ts`.
- For a list, use `drawEach` in `src/base.ts`.
- For words that a screen reader says later, use `makeVoice` in `src/announce.ts`.
- Your script has its own copy of each file that it imports, so a count can give one id twice. For an id in the page, use `makeNote` in `src/answer.ts`.
- To keep words in the browser, use `src/draft.ts`. Then `clearAll` of `ubc-writing` removes them too, at sign-out.
- In `connectedCallback`, call the one of `super` first. In `disconnectedCallback`, stop your timers and observers.
- Our words are in English. Set them with `setWords` in `src/language.ts`: it writes `lang="en"`, and the words of the page keep their language.
- For a named value of its own, read `var(--arts-raffle-size, 2em)`, and never set it. Add it to the list in `src/theme/values.txt`, under Layer 3, with the same fallback.
- The page must not jump when the script comes. If your element must take less room than its content, say so in its page. Do not hide the content before: when the script does not load, it is all that people have.
- `ubc-stage` gives the size of the words and has a limited height. So write sizes in `em`, and let your element grow with its content. When it needs more or less room, call `this.send('ubc-refit', null)`. That event keeps our prefix.

## 5. What always holds
| Rule | How to check it |
|---|---|
| It works before the script and without it. At 320 px and with wide text spacing, nothing is cut. axe finds nothing, in light and dark | `checkExamples` in `tests/pages.ts`, for each example |
| The strict policy: no inline style or script | `open` in `tests/open.ts` sends it, and `listen` in `tests/pages.ts` hears what the browser refuses |
| Words from people go in with `textContent` | Try `<img src=x onerror=alert(1)>`, Arabic, no words, and 2,000 letters with no space |
| A keyboard is enough, and the focus shows | the test “the keyboard focus is always visible” in `tests/theme.spec.ts` |
| Each control has a name, and is 44 px high | `getByRole` with a name, and `tooSmall` in `tests/pages.ts` |
| Text of 200% fits | `adjust` in `tests/pages.ts` with `:root { font-size: 200% }`, then `sideways` in `tests/pages.ts` |
| Words are 4.5 to 1, and edges 3 to 1 | `contrast` in `tests/look.ts` |
| Colour is never the only sign, and there is no logo. Forced colours and less motion work | `page.emulateMedia` with `forcedColors: 'active'`, then with `reducedMotion: 'reduce'` |
| It asks the network for nothing that the person did not ask for | `page.on('request')` |
| Nobody sees the data of another person | `startClass` in `tests/class-server.ts`, with two people |

## 6. Test it, and break it
```sh
npx playwright test tests/raffle.spec.ts tests/base.spec.ts tests/extras.spec.ts tests/docs.spec.ts tests/theme.spec.ts tests/themes.spec.ts
```

This uses three browsers. Add `--project=chromium` for one. While you work, `npm run test:changed` runs what your change can touch.

1. In a copy of the repository, take out one part of your element at a time. Run `npm run build` first: when that fails, the tests say nothing about your part. When no test fails, write one.
2. Ask a new agent or person to read the change, without your reasons. Mend what they find.
3. Run `npm ci --prefix tools/lint` once, then `npm run format` and `npm run check`. The last one must pass.
4. Before step 8, run `npm test` once. It runs all tests in three browsers, and takes a long time.

## 7. Use it before we adopt it
`dist/raffle.js` stands alone. So an app can use it beside our package.

1. Copy `dist/raffle.js` into a folder that your app serves, such as `/arts`.
2. After `ubc.js`, add `<script type="module" src="/arts/raffle.js"></script>` to each page that has the tag.
3. Copy your rules from `src/theme/raffle.css` into the stylesheet of the app.

Or use your fork as the package: run `npm pack` in it, then `npm install <path of the .tgz file>` in the app. The tag alone is enough then.

## 8. Give it to us
Commit each file by its name, and `docs` as a folder. Push the branch to your fork, and open a pull request. Say what the person chose, which apps use it, and what you did not test. We look at this:

- One clear need, and nothing there does it.
- Each rule of step 5 has a test, and the tests pass in three browsers.
- It is small. `tests/docs.spec.ts` has the limits of each script, and `STANDARDS.md` those of the code.
- No dependency, and we may use all of it.

We can say no: we must look after each element for years. We say no when it is for one app, or when something there does it. Your apps can still use it.
