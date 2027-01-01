// What the pages show of the accessibility results: four marks on the overview of an element, and the tables of the page “Accessibility”.
// Each state has a sign and a word, because a colour alone says nothing to some people.
import {
  checks,
  fingerprintOf,
  readResults,
  sharedFiles,
  sharedFingerprint,
  stateOf,
  type Result,
  type State,
} from './results.ts'

const signs = { passed: '✓', changed: '↻', problem: '!', none: '–' }
const words = { passed: 'Passed', changed: 'Changed since', problem: 'Problem', none: 'Not yet' }
const sign = ({ state }: State) => `<b aria-hidden="true">${signs[state]}</b>`
const versionOf = (found: State) => (found.state === 'none' ? '' : ` ${found.result.version}`)

/** The four checks of each element, as the code is now. */
export function statesOf(tags: string[], results: Result[] = readResults()): Map<string, State[]> {
  return new Map(
    tags.map((tag) => {
      const now = fingerprintOf(tag)
      return [tag, checks.map(({ id }) => stateOf(results, tag, id, now))]
    }),
  )
}

/** The four checks of one element, for its overview. Each is a link to the line of the element in the table. */
export const marksOf = (tag: string, states: State[]) => `<p class="checks">
<span>Accessibility checks:</span>
${states
  .map(
    (found, at) =>
      `<a href="accessibility.html#check-${tag}" class="check ${found.state}">${sign(found)} <strong>${checks[at]!.name}</strong> ${words[found.state].toLowerCase()}${versionOf(found)}</a>`,
  )
  .join('\n')}
</p>
`

/**
 * One line above the table, when the code that all elements share is newer than a result that the table shows.
 * Such a change makes no result old. `now` is the fingerprint of the shared code as it is.
 */
export function sharedLine(states: Map<string, State[]>, now: string = sharedFingerprint()): string {
  const before = [...states.values()]
    .flat()
    .flatMap((each) => (each.state !== 'none' && each.result.shared !== now ? [each.result.version] : []))
  if (!before.length) return ''
  const newest = before.sort((a, b) => a.localeCompare(b, 'en', { numeric: true })).at(-1)
  const names = new Set(sharedFiles.map((file) => file.replace(/^(src\/theme\/).*/, '$1')))
  const files = [...names].map((name) => `<code>${name}</code>`)
  return `<p class="shared">The code that all elements share changed after version ${newest}. It is in ${files.slice(0, -1).join(', ')} and ${files.at(-1)}. That change makes no result old, so read the results with it in mind.</p>\n`
}

/** The table of all elements and their four checks. `names` has the name of each element in words. */
export function tableOf(states: Map<string, State[]>, names: Map<string, string>, version: string): string {
  return `<h2 id="checks">The checks of each element</h2>
<p>The current version is <strong>${version}</strong>. A number in the table is the version that was checked.</p>
${sharedLine(states)}<ubc-table><table class="matrix" aria-labelledby="checks">
<thead><tr><th scope="col">Element</th>${checks.map(({ name }) => `<th scope="col">${name}</th>`).join('')}</tr></thead>
<tbody>
${[...states]
  .map(
    ([tag, found]) =>
      `<tr id="check-${tag}"><th scope="row"><a href="${tag}.html">${names.get(tag)}</a> <code>${tag}</code></th>${found
        .map((each) => `<td class="${each.state}">${sign(each)} ${words[each.state]}${versionOf(each)}</td>`)
        .join('')}</tr>`,
  )
  .join('\n')}
</tbody>
</table></ubc-table>
`
}

/** Each result of the file, with who made it and how. The newest is first. */
export function listOf(names: Map<string, string>, escape: (text: string) => string): string {
  const results = [...readResults()].reverse().sort((a, b) => b.date.localeCompare(a.date))
  const nameOf = (id: string) => checks.find((check) => check.id === id)!.name
  return `<ubc-table><table aria-labelledby="results">
<thead><tr>${['Element', 'Check', 'Result', 'Version', 'Date', 'Who', 'With', 'More'].map((head) => `<th scope="col">${head}</th>`).join('')}</tr></thead>
<tbody>
${results
  .map(
    (each) =>
      `<tr><th scope="row">${names.get(each.element)} <code>${each.element}</code></th>${[
        nameOf(each.check),
        each.result === 'passed' ? 'Passed' : 'Problem',
        each.version,
        each.date,
        escape(each.who),
        escape([each.browser, each.screenReader].filter(Boolean).join(', ')),
        escape(each.words),
      ]
        .map((cell) => `<td>${cell}</td>`)
        .join('')}</tr>`,
  )
  .join('\n')}
</tbody>
</table></ubc-table>
`
}
