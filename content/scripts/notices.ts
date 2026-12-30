// Makes THIRD_PARTY_NOTICES.txt: the licence of each library that is in the files of dist/content/.
import { readFileSync } from 'node:fs'
import { join } from 'node:path'

const root = join(import.meta.dirname, '..')
const ours = (file: string) => readFileSync(join(root, 'licences', file), 'utf8').trim()
const theirs = (library: string, file: string) =>
  readFileSync(join(root, '../node_modules', library, file), 'utf8').trim()

/** Each library: its address, and the texts that go with it. The eight parts of Mermaid have one licence. */
const known: { name: string; is: (library: string) => boolean; from: string; texts: () => string[] }[] = [
  {
    name: 'Temml',
    is: (library) => library === 'temml',
    from: 'https://temml.org',
    texts: () => [
      theirs('temml', 'LICENSE'),
      `The part of Temml for chemistry is mhchem. It came from MathJax, and it has a licence of its own.
We changed it: we left out the words of its errors.

Copyright (c) 2011-2015 The MathJax Consortium
Copyright (c) 2015-2018 Martin Hensel

Licensed under the Apache License, Version 2.0.

${ours('apache-2.0.txt')}`,
    ],
  },
  {
    name: 'OpenChemLib',
    is: (library) => library === 'openchemlib',
    from: 'https://github.com/cheminfo/openchemlib-js',
    texts: () => [
      theirs('openchemlib', 'LICENSE'),
      `It is made from the Java library OpenChemLib, https://github.com/Actelion/openchemlib:\n\n${ours('openchemlib-java.txt')}`,
    ],
  },
  {
    name: 'Mermaid',
    is: (library) => library.startsWith('@mermaid-js/'),
    from: 'https://mermaid.js.org',
    texts: () => [theirs('@mermaid-js/core', 'LICENSE'), theirs('@mermaid-js/core', 'THIRD_PARTY_NOTICES')],
  },
]

/** The notices for these libraries. The build stops when a library is new here, so nobody forgets its licence. */
export function notices(libraries: Iterable<string>): string {
  const used = [...libraries]
  for (const library of used)
    if (!known.some(({ is }) => is(library)))
      throw new Error(
        `${library} is in the package, and scripts/notices.ts does not know its licence. Read it, then add it.`,
      )
  const line = '='.repeat(72)
  const parts = known
    .filter(({ is }) => used.some(is))
    .map(({ name, from, texts }) => `${line}\n${name}\n${from}\n${line}\n\n${texts().join('\n\n')}\n`)
  return `The files in this folder hold parts of these libraries. Keep this file with each copy.
The maths font has its licence in stix-two-math-OFL.txt.\n\n${parts.join('\n')}`
}
