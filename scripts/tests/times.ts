// A reporter of Playwright: writes the time of each test to times.json in the folder of the results, for `npm run test:slow`.
import { mkdirSync, writeFileSync } from 'node:fs'
import { join, relative } from 'node:path'
import type { FullConfig, Reporter, TestCase, TestResult } from '@playwright/test/reporter'
import type { Time } from './slow.ts'

const root = join(import.meta.dirname, '../..')

/** Playwright needs a default export for a reporter. */
export default class Times implements Reporter {
  #folder = join(root, 'test-results')
  #times = new Map<TestCase, Time>()

  onBegin(config: FullConfig): void {
    this.#folder = config.projects[0]?.outputDir ?? this.#folder
  }

  onTestEnd(test: TestCase, result: TestResult): void {
    // The path of the titles is: nothing, the browser, the spec file, the groups, the test.
    const [, browser = '', spec = '', ...title] = test.titlePath()
    const before = this.#times.get(test)?.ms ?? 0
    this.#times.set(test, {
      file: relative(root, join(test.parent.project()?.testDir ?? root, spec)),
      title: title.join(' › '),
      browser,
      ms: before + result.duration,
      status: result.status,
    })
  }

  onEnd(): void {
    mkdirSync(this.#folder, { recursive: true })
    writeFileSync(join(this.#folder, 'times.json'), JSON.stringify([...this.#times.values()]))
  }

  printsToStdio(): boolean {
    return false
  }
}
