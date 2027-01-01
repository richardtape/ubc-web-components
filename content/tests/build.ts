import { execFileSync } from 'node:child_process'
import { fileURLToPath } from 'node:url'

const from = (path: string) => fileURLToPath(new URL(path, import.meta.url))

/** Builds the core and this package before the tests. The test build has the renderers of tests/renderers/, and is in tests/dist/.
 * The one with the real renderers is in tests/real/dist/. */
export default function build() {
  const stdio = ['ignore', 'ignore', 'inherit'] as const
  execFileSync('npm', ['run', 'build'], { cwd: from('../../'), stdio: [...stdio] })
  execFileSync('node', [from('../scripts/build.ts'), '--out', from('./dist'), '--renderers', from('./renderers')], {
    stdio: [...stdio],
  })
  // The same with the real renderers of src/content/. `open(page, body, { real: true })` uses it.
  execFileSync('node', [from('../scripts/build.ts'), '--out', from('./real/dist')], { stdio: [...stdio] })
}
