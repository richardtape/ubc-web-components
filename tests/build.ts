import { execSync } from 'node:child_process'

/** Builds dist/ before the tests, so no test reads an old build. */
export default function build() {
  execSync('npm run build', { cwd: new URL('../', import.meta.url), stdio: ['ignore', 'ignore', 'inherit'] })
}
