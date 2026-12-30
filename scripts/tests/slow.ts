// `npm run test:slow`: prints where the time of the last run went. `scripts/tests/times.ts` wrote the times.
// Give it other files to read: npm run test:slow -- a/times.json b/times.json
import { existsSync, readFileSync } from 'node:fs'
import { join } from 'node:path'

/** The time of one test in one browser, in ms, with all its tries. `status` is the one of Playwright: `passed`, `failed`, `skipped`. */
export type Time = { file: string; title: string; browser: string; ms: number; status: string }

const minutes = (ms: number) => (ms / 60_000).toFixed(1)

/** The total of each group, largest first. */
function totals(times: Time[], key: 'file' | 'browser'): [string, number][] {
  const sums = new Map<string, number>()
  for (const time of times) sums.set(time[key], (sums.get(time[key]) ?? 0) + time.ms)
  return [...sums].sort((a, b) => b[1] - a[1])
}

/** The lines of the report: the time of each browser and each file, and the slowest tests. */
export function slowReport(all: Time[], count: number): string[] {
  const times = all.filter(({ status }) => status !== 'skipped')
  if (!times.length)
    return ['There are no times yet. Run some tests first: the times are then in test-results/times.json.']
  const total = times.reduce((sum, { ms }) => sum + ms, 0)
  const slowest = [...times].sort((a, b) => b.ms - a.ms).slice(0, count)
  return [
    `${times.length.toLocaleString('en-CA')} tests ran, in ${minutes(total)} minutes of test time. ${all.length - times.length} did not run.`,
    `By browser: ${totals(times, 'browser')
      .map(([browser, ms]) => `${browser} ${minutes(ms)} min`)
      .join(', ')}`,
    'By file:',
    ...totals(times, 'file')
      .slice(0, 15)
      .map(([file, ms]) => `${minutes(ms).padStart(8)} min  ${file}`),
    `The slowest ${slowest.length} tests:`,
    ...slowest.map(
      ({ file, title, browser, ms }) =>
        `${String(Math.round(ms / 1000)).padStart(8)} s  ${browser.padEnd(8)}  ${file} › ${title}`,
    ),
  ]
}

if (import.meta.main) {
  const given = process.argv.slice(2)
  const files = given.length ? given : [join(import.meta.dirname, '../../test-results/times.json')]
  const times = files
    .filter((file) => existsSync(file))
    .flatMap((file) => JSON.parse(readFileSync(file, 'utf8')) as Time[])
  console.log(slowReport(times, 30).join('\n'))
}
