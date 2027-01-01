// The files of src/theme/ and the list that puts them in order. The build makes dist/theme.css from them.
import { globSync } from 'node:fs'
import { join } from 'node:path'
import { expect, test } from '@playwright/test'
import { joinTheme, themeFiles } from '../scripts/theme.ts'

test.skip(({ browserName }) => browserName !== 'chromium', 'It reads files, and opens no page.')

const root = join(import.meta.dirname, '..')

test('each file of src/theme/ is in the list, once', () => {
  const listed = themeFiles.map(({ file }) => file)
  expect(new Set(listed).size).toBe(listed.length)
  expect([...listed].sort()).toEqual(globSync('*.css', { cwd: join(root, 'src/theme') }).sort())
})

test('joinTheme gives one layer, in order, and refuses a rule outside it', () => {
  const a = '/* One. */\n@layer ubc {\n  a {\n    color: red;\n  }\n}\n'
  const b = '@layer ubc {\n  b {\n    color: blue;\n  }\n}\n'
  const joined = joinTheme([a, b])
  expect(joined.match(/@layer/g)).toHaveLength(1)
  expect(joined).toContain('/* One. */')
  expect(joined.indexOf('color: red')).toBeLessThan(joined.indexOf('color: blue'))
  expect(() => joinTheme(['a { color: red }\n'])).toThrow('@layer ubc')
  // A rule after the end of the layer is outside it too.
  expect(() => joinTheme([`${b}a { color: red }\n`])).toThrow('@layer ubc')
})
