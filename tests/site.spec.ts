// The folder that GitHub Pages serves: the docs, and beside them the files of dist/ that a page loads.
import { existsSync, globSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
import { expect, test } from '@playwright/test'
import { makeSite } from '../scripts/site.ts'

const root = join(import.meta.dirname, '..')

test.describe('the site for GitHub Pages', () => {
  test.skip(({ browserName }) => browserName !== 'chromium', 'It reads files, and opens no page.')

  test('it has each page of the docs, each file that a page loads, and nothing that is for a server or for us', ({}, info) => {
    const site = info.outputPath('site')
    makeSite(site)
    const find = (pattern: string) => globSync(pattern, { cwd: site }).sort()
    // The address of the site leads to the first page of the docs, with no script.
    const first = readFileSync(join(site, 'index.html'), 'utf8')
    expect(first).toContain('<meta http-equiv="refresh" content="0; url=docs/index.html">')
    expect(first).toContain('<a href="docs/index.html">')
    expect(first).not.toMatch(/<script|\sstyle=/)

    const pages = find('docs/**/*.html')
    expect(pages.length).toBeGreaterThan(250)
    expect(find('docs/*.html')).toEqual(globSync('docs/*.html', { cwd: root }).sort())
    expect(existsSync(join(site, 'docs/llms.txt'))).toBe(true)
    // Each stylesheet, script, example and picture that a page asks for is in the folder, and inside it.
    for (const path of pages) {
      const html = readFileSync(join(site, path), 'utf8')
      const loaded = [...html.matchAll(/<(?:link|script|iframe|img)\b[^>]*?\s(?:href|src)="([^"]*)"/g)].map(
        (match) => match[1]!,
      )
      for (const address of loaded) {
        if (/^https?:/.test(address)) continue
        const { pathname } = new URL(address, `http://x/${path}`)
        expect(existsSync(join(site, pathname)), `${path} → ${address}`).toBe(true)
      }
    }
    // What an app serves from dist/, and no more: no file for a server, no types, no source.
    const served = ['dist/*.js', 'dist/theme.css', 'dist/theme-values.txt', 'dist/content/*.{js,css,woff2,txt}']
    expect(find('dist/**/*.*')).toEqual(
      globSync(served, { cwd: root })
        .filter((path) => path !== 'dist/node.js')
        .sort(),
    )
    // The drawn examples need the styles, and the notices go with each copy of the libraries.
    for (const file of ['content.css', 'content.js', 'THIRD_PARTY_NOTICES.txt', 'stix-two-math-OFL.txt'])
      expect(existsSync(join(site, 'dist/content', file)), file).toBe(true)
    expect(existsSync(join(site, 'dist/content-server'))).toBe(false)
    expect(find('**/*.{ts,map}')).toEqual([])
    // The guides for agents are beside docs/, as in the package, so the same link finds them in both places.
    expect(find('*').sort()).toEqual(['SKILL.md', 'dist', 'docs', 'guide', 'index.html', 'llms.txt'])
    expect(readFileSync(join(site, 'docs/index.html'), 'utf8')).toContain('<a href="../SKILL.md">')
    expect(readFileSync(join(site, 'docs/llms.txt'), 'utf8')).toContain('](../SKILL.md)')
    // Tools look for llms.txt at the root of a site. Its links start from there.
    const links = [...readFileSync(join(site, 'llms.txt'), 'utf8').matchAll(/\]\(([^)#]+)\)/g)].map(([, to]) => to!)
    expect(links.length).toBeGreaterThan(100)
    expect(links.filter((to) => to.startsWith('..') || !existsSync(join(site, to)))).toEqual([])
  })

  test('the workflow starts only when a person starts it, and gives that folder to GitHub Pages', () => {
    const workflow = readFileSync(join(root, '.github/workflows/pages.yml'), 'utf8')
    expect(workflow).toMatch(/^on:\n {2}workflow_dispatch:\n(?! {2}\w)/m)
    expect(workflow).not.toMatch(/^\s+(?:push|schedule|pull_request|release):/m)
    expect(workflow).toContain('npm run site')
    expect(workflow).toMatch(/upload-pages-artifact@[0-9a-f]{40} # v/)
    expect(workflow).toMatch(/deploy-pages@[0-9a-f]{40} # v/)
    expect(
      (JSON.parse(readFileSync(join(root, 'package.json'), 'utf8')) as { scripts: Record<string, string> }).scripts
        .site,
    ).toBe('node scripts/site.ts')
  })
})
