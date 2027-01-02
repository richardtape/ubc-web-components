// The choice of `npm run test:changed`: which tests a change can touch. It reads files, and opens no page.
import { globSync, mkdtempSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { expect, test } from '@playwright/test'
import { choose, pageOf, type Choice } from '../scripts/tests/choose.ts'
import { pathsIn, readFacts, scripts, tagsIn, type Facts, type Test } from '../scripts/tests/facts.ts'
import { linesFor, listTests } from '../scripts/tests/list.ts'
import { slowReport, type Time } from '../scripts/tests/slow.ts'

test.skip(({ browserName }) => browserName !== 'chromium', 'It reads files, and opens no page.')

/** A small repository: a core element, two extras that share a file, and one spec of each kind. */
const facts: Facts = {
  elements: {
    'ubc-app': ['src/elements/app.ts', 'src/base.ts'],
    'ubc-timer': ['src/elements/timer.ts', 'src/base.ts', 'src/clock.ts', 'src/extras.ts', 'src/timer.ts'],
    'ubc-upload': [
      'src/elements/upload.ts',
      'src/base.ts',
      'src/send-file.ts',
      'src/upload.ts',
      'src/theme/upload.css',
    ],
    'ubc-record': ['src/elements/record.ts', 'src/base.ts', 'src/send-file.ts', 'src/record.ts'],
  },
  core: ['src/index.ts', 'src/extras.ts'],
  specs: {
    'tests/timer.spec.ts': {
      tags: ['ubc-timer'],
      imports: ['tests/pages.ts', 'tests/open.ts', 'src/extras.ts'],
      names: ['examples/timer/*'],
    },
    'tests/upload.spec.ts': {
      tags: ['ubc-upload'],
      imports: ['tests/pages.ts', 'tests/open.ts', 'src/extras.ts', 'tests/upload-server.ts'],
      names: ['examples/upload/plain.html', 'examples/themes/*'],
    },
    // It reads each file of tests/, as a spec that checks all titles does.
    'tests/clock.spec.ts': { tags: [], imports: ['src/clock.ts'], names: ['tests/*'] },
    'tests/docs.spec.ts': {
      tags: [],
      imports: ['tests/pages.ts', 'tests/open.ts', 'src/extras.ts'],
      names: ['examples/**/*', 'docs/*', 'README.md', 'custom-elements.json'],
    },
    'tests/styles.spec.ts': { tags: ['ubc-app'], imports: ['scripts/theme.ts'], names: [] },
    'tests/reference.spec.ts': { tags: ['ubc-upload'], imports: [], names: ['custom-elements.json'] },
    'content/tests/formula.spec.ts': { tags: [], imports: ['content/tests/open.ts', 'tests/open.ts'], names: [] },
  },
  pages: {
    'examples/timer/smallest.html': ['ubc-app', 'ubc-timer'],
    'examples/upload/plain.html': ['ubc-app', 'ubc-upload'],
    'examples/upload/voice.html': ['ubc-record', 'ubc-upload'],
    'docs/ubc-timer.html': ['ubc-app', 'ubc-timer'],
  },
  inNoScript: ['src/types.ts'],
  files: [
    'README.md',
    'examples/themes/quiet.css',
    'examples/timer/smallest.html',
    'examples/timer/server.js',
    'examples/upload/plain.html',
    'examples/upload/voice.html',
    'pages/ubc-timer.html',
    'src/node.ts',
    'src/types.ts',
    'tests/bands/plain.html',
  ],
}

const docs = { file: 'tests/docs.spec.ts', isOnePage: true }
const tests: Test[] = [
  { file: 'tests/timer.spec.ts', title: ['examples/timer/smallest.html', 'axe finds nothing, light'], isOnePage: true },
  { file: 'tests/timer.spec.ts', title: ['the last minute moves nothing'] },
  { file: 'tests/upload.spec.ts', title: ['examples/upload/plain.html', 'axe finds nothing, light'], isOnePage: true },
  { file: 'tests/upload.spec.ts', title: ['a file goes to the server'] },
  { file: 'tests/clock.spec.ts', title: ['a minute has 60 seconds'] },
  { ...docs, title: ['each example', 'examples/timer/smallest.html writes nothing in the console'] },
  { ...docs, title: ['each example', 'examples/upload/plain.html writes nothing in the console'] },
  { ...docs, title: ['each example', 'examples/upload/voice.html writes nothing in the console'] },
  { ...docs, title: ['each page of the docs', 'docs/ubc-timer.html has room for the text spacing'] },
  { file: 'tests/docs.spec.ts', title: ['the files', 'no link is broken'] },
  { file: 'tests/reference.spec.ts', title: ['each attribute of the source is in the reference'] },
  { file: 'content/tests/formula.spec.ts', title: ['a fraction has a line'] },
  { file: 'tests/styles.spec.ts', title: ['theme.css in dist/ gives the same rules'] },
]

/** The chosen tests, as numbers of the list above, from 1. */
const chosen = (...changed: string[]) => {
  const choice = choose(changed, facts, tests)
  return { ...choice, tests: choice.tests.map((each) => tests.indexOf(each) + 1) }
}
const all = tests.map((_, index) => index + 1)

test.describe('a change of an element', () => {
  test('runs the tests that name it, the pages that have it, and the tests that name no element', () => {
    const { tests: run, elements, everything } = chosen('src/elements/timer.ts')
    // 1 and 6 are its example, 2 names it, 5 names no element, 9 is a page of the docs that shows it, 10 reads all examples, 11 reads a made file.
    expect(run).toEqual([1, 2, 5, 6, 9, 10, 11])
    expect(elements).toEqual(['ubc-timer'])
    expect(everything).toBeUndefined()
  })

  test('a file that two elements share runs both, and not the others', () => {
    const { tests: run, elements } = chosen('src/send-file.ts')
    expect(elements).toEqual(['ubc-record', 'ubc-upload'])
    expect(run).toEqual([3, 4, 5, 7, 8, 10, 11])
  })

  test('the styles of an element in the page run its tests, and the tests that read all the styles', () => {
    const { tests: run, elements, everything } = chosen('src/theme/upload.css')
    expect(elements).toEqual(['ubc-upload'])
    // 13 reads all the files of src/theme/. The others are those of any file of the element.
    expect(run).toEqual([...chosen('src/elements/upload.ts').tests, 13])
    expect(everything).toBeUndefined()
  })

  test('the file that defines an extra is a file of that element', () => {
    expect(chosen('src/timer.ts').elements).toEqual(['ubc-timer'])
  })

  test('an element that is on a page of another element runs the tests of that page', () => {
    // ubc-record has no spec here. It is on a page of ubc-upload: test 8 is about that page.
    // Test 4 names another page of that folder, and the server of a folder gives each of its pages. Test 3 is about that other page alone.
    const { tests: run } = chosen('src/elements/record.ts')
    expect(run).toEqual([4, 5, 8, 10, 11])
  })

  test('a test with a page in its title and no mark is as wide as its spec, because it can add an element to the page', () => {
    const added: Test = { file: 'tests/upload.spec.ts', title: ['examples/timer/smallest.html with a list of files'] }
    expect(pageOf(added, facts)).toBeUndefined()
    expect(choose(['src/elements/upload.ts'], facts, [added]).tests).toEqual([added])
    expect(choose(['src/elements/upload.ts'], facts, [{ ...added, isOnePage: true }]).tests).toEqual([])
  })

  test('a core element runs each page that has it, and each spec that opens such a page', () => {
    expect(chosen('src/elements/app.ts').tests).toEqual([1, 2, 3, 4, 5, 6, 7, 9, 10, 11, 13])
  })
})

test.describe('a shared file', () => {
  for (const [file, why] of [
    ['src/base.ts', /each element/],
    ['src/theme/controls.css', /ordinary HTML/],
    ['src/theme/values.txt', /ordinary HTML/],
    ['src/index.ts', /each page loads/],
    ['src/extras.ts', /each page loads/],
    ['src/node.ts', /no element/],
    ['scripts/build.ts', /build/],
    ['package-lock.json', /tools/],
    ['playwright.config.ts', /tools/],
    ['tests/build.ts', /tools/],
    ['content/playwright.config.ts', /tools/],
    ['tests/setup.ts', /no spec names it/],
    ['tests/bands/plain.html', /no spec names it/],
  ] as const)
    test(`${file} runs everything, and says why`, () => {
      const { tests: run, everything } = chosen(file)
      expect(run).toEqual(all)
      expect(everything).toMatch(why)
    })

  test('a file that each page loads runs everything, also when one element imports it too', () => {
    // ubc-timer imports src/extras.ts. But src/index.ts imports it for each page, so it is no file of ubc-timer alone.
    expect(chosen('src/extras.ts').elements).toEqual([])
    expect(chosen('src/extras.ts').tests).toEqual(all)
  })

  test('a file that is in no script changes only the types of the package: no element runs for it', () => {
    // 5 names no element, so it runs for each change of src/. 10 and 11 read what `npm run docs` makes. The types are checked before the run.
    const { tests: run, reasons, everything } = chosen('src/types.ts')
    expect(run).toEqual([5, 10, 11])
    expect(reasons[0]!.why).toMatch(/in no script/)
    expect(everything).toBeUndefined()
  })

  test('a file of src/ that is gone runs nothing by itself: the files that imported it changed too', () => {
    // As after `git mv src/upload-rows.ts src/upload/rows.ts`: the new path is a file of its element.
    const { tests: run, reasons, everything } = chosen('src/upload-rows.ts')
    expect(run).toEqual([5, 10, 11])
    expect(reasons[0]!.why).toMatch(/it is gone/)
    expect(everything).toBeUndefined()
  })

  test('a helper runs the specs that import it, and the ones that name it', () => {
    // 5 reads each file of tests/.
    expect(chosen('tests/upload-server.ts').tests).toEqual([3, 4, 5])
    // A spec of content/ imports this one too.
    expect(chosen('tests/open.ts').tests).toEqual([1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 12])
  })

  test('a spec that reads the whole folder of a helper does not know what the helper is for', () => {
    // Only `tests/*` names these two, so everything runs. Without this, a helper that a page loads would run one spec.
    expect(chosen('tests/words/allowed.ts').everything).toMatch(/no spec names it/)
    expect(chosen('tests/setup.ts').tests).toEqual(all)
  })
})

test.describe('a change of a test, an example or a page', () => {
  test('a spec runs itself, and the specs that read it', () => {
    expect(chosen('tests/clock.spec.ts').tests).toEqual([5])
    expect(chosen('content/tests/formula.spec.ts').tests).toEqual([12])
    // 5 reads each file of tests/, so also this spec.
    expect(chosen('tests/timer.spec.ts').tests).toEqual([1, 2, 5])
  })

  test('an example runs the tests of its folder, the specs that name it, and the docs', () => {
    // 1 and 6 have a page of the folder in the title. 2 names the folder. 9, 10 and 11 read what `npm run docs` makes.
    expect(chosen('examples/timer/smallest.html').tests).toEqual([1, 2, 6, 9, 10, 11])
    // The docs name each script of examples/ with a made path, so each of their tests runs.
    expect(chosen('examples/timer/server.js').tests).toEqual([1, 2, 6, 7, 8, 9, 10, 11])
  })

  test('a file that a spec names with a made path runs the whole spec, also its tests of one page', () => {
    expect(chosen('examples/themes/quiet.css').tests).toEqual([3, 4, 6, 7, 8, 9, 10, 11])
  })

  test('a page of the docs runs the docs', () => {
    expect(chosen('pages/ubc-timer.html').tests).toEqual([9, 10, 11])
  })

  test('a made page of the docs runs its own tests, and a made file of all pages runs each page', () => {
    // After a change of the source, `npm run docs` writes the pages that have its words. A spec fails when nobody ran it.
    expect(chosen('docs/ubc-timer.html').tests).toEqual([9, 10, 11])
    expect(chosen('docs/ubc-upload.html').tests).toEqual([10, 11])
    expect(chosen('docs/own.css').tests).toEqual([9, 10, 11])
  })

  test('a file of the root runs the specs that name it', () => {
    // Not its tests of one page: such a test opens the page, and reads nothing else.
    expect(chosen('README.md').tests).toEqual([10])
  })

  test('a file of content/ or src/content/ runs all tests of content/, and the docs that show it', () => {
    expect(chosen('src/content/formula.ts').tests).toEqual([9, 10, 11, 12])
  })
})

test.describe('what it says', () => {
  test('a file that no test reads runs nothing, and it says so', () => {
    const { tests: run, reasons } = chosen('plans/a-plan.md', '.github/workflows/check.yml')
    expect(run).toEqual([])
    expect(reasons).toEqual([
      { file: '.github/workflows/check.yml', why: 'no test reads it' },
      { file: 'plans/a-plan.md', why: 'no test reads it' },
    ])
  })

  test('each changed file has its reason', () => {
    const { reasons }: Choice = choose(['src/send-file.ts', 'tests/clock.spec.ts', 'src/base.ts'], facts, tests)
    expect(reasons).toEqual([
      { file: 'src/base.ts', why: 'each element uses it, so everything runs' },
      { file: 'src/send-file.ts', why: 'a file of ubc-record and ubc-upload' },
      { file: 'tests/clock.spec.ts', why: 'a spec runs itself, and the specs that read it' },
    ])
  })

  test('no change runs nothing', () => {
    expect(chosen().tests).toEqual([])
  })
})

test.describe('what it gives to Playwright', () => {
  test('one line for each test with the file of its code, and one for each spec so that Playwright loads it', () => {
    const made = { ...tests[0]!, helper: 'tests/pages.ts' }
    expect(linesFor([made, tests[1]!])).toEqual([
      'timer.spec.ts ›',
      'pages.ts › examples/timer/smallest.html › axe finds nothing, light',
      'timer.spec.ts › the last minute moves nothing',
    ])
  })

  test('Playwright finds each test of the real list by its line', () => {
    const all = listTests()
    const made = all.filter(({ file }) => file === 'tests/upload-plain.spec.ts' || file === 'tests/number.spec.ts')
    expect(made.filter(({ helper }) => helper === 'tests/pages.ts').length).toBeGreaterThan(30)
    expect(made.filter(({ helper }) => !helper).length).toBeGreaterThan(10)
    const file = join(mkdtempSync(join(tmpdir(), 'ubc-test-changed-')), 'tests.txt')
    writeFileSync(file, `${linesFor(made).join('\n')}\n`)
    expect(listTests([`--test-list=${file}`])).toEqual(made)
  })
})

test.describe('how it reads a spec', () => {
  test('the page of a test is the path in its title', () => {
    expect(pageOf(tests[0]!, facts)).toBe('examples/timer/smallest.html')
    expect(pageOf(tests[5]!, facts)).toBe('examples/timer/smallest.html')
    expect(pageOf(tests[8]!, facts)).toBe('docs/ubc-timer.html')
    const theme = {
      file: 'tests/themes.spec.ts',
      title: ['in each theme, examples/upload/plain.html'],
      isOnePage: true,
    }
    expect(pageOf(theme, facts)).toBe('examples/upload/plain.html')
    expect(pageOf(tests[1]!, facts)).toBeUndefined()
    // A page that is not there is no page: the test is then as wide as its spec.
    const gone = { file: 'tests/a.spec.ts', title: ['examples/none/gone.html is quiet'], isOnePage: true }
    expect(pageOf(gone, facts)).toBeUndefined()
  })

  test('a tag counts when it is an element, also in the name of a value', () => {
    const known = new Set(['ubc-table', 'ubc-timer'])
    expect(tagsIn(`<ubc-timer end="5"> 'ubc-web-components' --ubc-table-gap --ubc-color-brand`, known)).toEqual([
      'ubc-table',
      'ubc-timer',
    ])
  })

  test('a path counts, and one that the spec makes later is the start of a path', () => {
    const text =
      "import type { Clock } from '../src/types.ts'\nimport('/src/menu/place.ts') `examples/menu/${name}.html` 'examples/' '/ui/timer.js' see README.md. find('src/**/*.ts')"
    expect(pathsIn(text)).toEqual([
      'README.md',
      'dist/timer.js',
      'examples/*',
      'examples/menu/*',
      'src/**/*.ts',
      'src/menu/place.ts',
    ])
  })
})

test.describe('with the real repository', () => {
  const real = readFacts()

  test('each element has its files, and an extra has the file that defines it', () => {
    expect(Object.keys(real.elements)).toContain('ubc-timer')
    expect(real.elements['ubc-timer']).toEqual(expect.arrayContaining(['src/elements/timer.ts', 'src/timer.ts']))
    expect(real.elements['ubc-app']).toContain('src/base.ts')
    for (const [tag, files] of Object.entries(real.elements)) expect(files, tag).toContain('src/base.ts')
  })

  test('an element has its files of src/theme/ too, and a file for two elements is in both', () => {
    expect(choose(['src/theme/upload.css'], real, [])).toMatchObject({ elements: ['ubc-upload'] })
    expect(choose(['src/theme/asking.css'], real, [])).toMatchObject({ elements: ['ubc-choice', 'ubc-writing'] })
    for (const file of ['upload', 'asking'])
      expect(choose([`src/theme/${file}.css`], real, []).everything, file).toBeUndefined()
    expect(choose(['src/theme/controls.css'], real, []).everything).toMatch(/ordinary HTML/)
  })

  test('a page has the elements that its elements make while they run', () => {
    // No page writes <ubc-cite>: ubc-prose makes one for each source, and one script defines both.
    expect(real.pages['examples/cite/streaming.html']).toContain('ubc-cite')
    // ubc-chat makes a ubc-turn for each message, and that makes a ubc-sources.
    expect(real.pages['examples/chat/smallest.html']).toEqual(expect.arrayContaining(['ubc-turn', 'ubc-sources']))
    expect(real.pages['examples/timer/smallest.html']).not.toContain('ubc-upload')
  })

  test('a page of the docs has the elements of the examples that it shows', () => {
    expect(real.pages['examples/timer/smallest.html']).toContain('ubc-timer')
    // The overview of an element shows one example. Its other examples are on “Build with it”.
    expect(real.pages['docs/ubc-timer-build.html']).toEqual(expect.arrayContaining(['ubc-timer', 'ubc-stage']))
  })

  test('a spec has the helpers that it imports, and the paths that it names', () => {
    const spec = real.specs['tests/menu.spec.ts']!
    expect(spec.tags).toContain('ubc-menu')
    expect(spec.imports).toEqual(expect.arrayContaining(['tests/pages.ts', 'tests/open.ts', 'src/extras.ts']))
    // It loads this file in a page, with no import that the compiler sees.
    expect(spec.imports).toContain('src/menu/place.ts')
  })

  test('a path that is no file is the start of a path, as a folder with no / at its end', () => {
    // tests/join-phone.spec.ts writes `const folder = 'examples/join'`, and makes each path from it.
    expect(real.specs['tests/join-phone.spec.ts']!.names).toContain('examples/join*')
    const run = choose(['examples/join/in.js'], real, [
      { file: 'tests/join-phone.spec.ts', title: ['in.js asks the app'] },
    ])
    expect(run.tests).toHaveLength(1)
  })

  test('a script of examples/ counts as a page, because a server can write an element', () => {
    expect(real.pages['examples/question/server.js']).toContain('ubc-message')
    const server = { file: 'tests/question-server.spec.ts', title: ['the server answers'] }
    expect(choose(['src/elements/message.ts'], real, [server]).tests).toHaveLength(1)
  })

  test('a spec of content/ writes its paths from that folder, and its pages have elements of the core', () => {
    expect(real.specs['content/tests/examples.spec.ts']!.names).toContain('content/examples/*')
    const page = Object.keys(real.pages).find(
      (path) => path.startsWith('content/examples/') && real.pages[path]!.includes('ubc-choice'),
    )
    expect(page).toBeDefined()
    const examples = { file: 'content/tests/examples.spec.ts', title: [] }
    expect(choose(['src/elements/choice.ts'], real, [examples]).tests).toHaveLength(1)
  })

  test('the files that each page loads are the start file of the core and what it imports itself', () => {
    expect(real.core).toEqual(expect.arrayContaining(['src/index.ts', 'src/extras.ts']))
    expect(real.core.filter((file) => file.startsWith('src/elements/'))).toEqual([])
  })

  test('a file of maths, molecules and diagrams runs the tests of the package that has them', () => {
    const packaged = { file: 'tests/content.spec.ts', title: [] }
    for (const file of ['src/content/formula.ts', 'content/fonts/OFL.txt', 'content/scripts/build.ts'])
      expect(choose([file], real, [packaged]).tests, file).toHaveLength(1)
  })

  test('the files that are in no script are known: the types of the package, and a file with only types', () => {
    // src/content/ has a build of its own, which makes its scripts.
    expect(real.inNoScript.filter((file) => file.startsWith('src/content/'))).toEqual([])
    expect(real.inNoScript).toEqual(expect.arrayContaining(['src/types.ts', 'src/record/look.ts']))
    for (const file of ['src/node.ts', 'src/base.ts', 'src/speak-pieces.ts', 'src/join.ts', 'src/timer.ts'])
      expect(real.inNoScript, file).not.toContain(file)
  })

  test('each script of dist/ has a start file that the choice knows', () => {
    // When scripts/build.ts builds a new script, scripts/tests/facts.ts must know its start file. Else its files would count as in no script.
    // dist/content/ has more files: the parts that content.js loads.
    const built = globSync(['*.js', 'content/content.js'], { cwd: new URL('../dist/', import.meta.url) }).map((file) =>
      file.slice(0, -3),
    )
    expect(built.length).toBeGreaterThan(10)
    expect(built.sort()).toEqual(scripts.map((file) => (file === 'src/index.ts' ? 'ubc' : file.slice(4, -3))).sort())
  })

  test('a spec has the files that a helper imports, also when a page loads the helper by its path', () => {
    // tests/markdown.spec.ts gives tests/markdown/page.ts to the page with addScriptTag, and imports only a type from it.
    const { imports, names } = real.specs['tests/markdown.spec.ts']!
    expect(names).toContain('tests/markdown/page.ts')
    expect(imports).toEqual(expect.arrayContaining(['tests/markdown/page.ts', 'tests/markdown/allowed.ts']))
  })

  test('the file that builds before each run runs everything, though this spec writes its name', () => {
    expect(choose(['tests/build.ts'], real, []).everything).toMatch(/tools/)
  })

  test('a helper that serves a whole folder names no file for the specs that import it', () => {
    expect(real.specs['tests/upload-list.spec.ts']!.names).not.toContain('src/**/*.ts')
    expect(real.specs['tests/menu-server.spec.ts']!.names).not.toContain('examples/*')
  })
})

test.describe('the times of the tests', () => {
  const times: Time[] = [
    {
      file: 'tests/timer.spec.ts',
      title: 'the last minute moves nothing',
      browser: 'chromium',
      ms: 4000,
      status: 'passed',
    },
    { file: 'tests/timer.spec.ts', title: 'a pause holds the clock', browser: 'firefox', ms: 61_000, status: 'passed' },
    { file: 'tests/clock.spec.ts', title: 'a minute has 60 seconds', browser: 'chromium', ms: 20, status: 'passed' },
    { file: 'tests/clock.spec.ts', title: 'it opens no page', browser: 'webkit', ms: 0, status: 'skipped' },
  ]

  test('the report has the time of each browser and each file, and the slowest tests first', () => {
    expect(slowReport(times, 2)).toEqual([
      '3 tests ran, in 1.1 minutes of test time. 1 did not run.',
      'By browser: firefox 1.0 min, chromium 0.1 min',
      'By file:',
      '     1.1 min  tests/timer.spec.ts',
      '     0.0 min  tests/clock.spec.ts',
      'The slowest 2 tests:',
      '      61 s  firefox   tests/timer.spec.ts › a pause holds the clock',
      '       4 s  chromium  tests/timer.spec.ts › the last minute moves nothing',
    ])
  })

  test('with no times it says how to get them', () => {
    expect(slowReport([], 30)).toEqual([
      'There are no times yet. Run some tests first: the times are then in test-results/times.json.',
    ])
  })
})
