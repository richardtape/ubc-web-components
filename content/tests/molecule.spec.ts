import { expect, test } from '@playwright/test'
import { Molecule } from 'openchemlib'
import render from '../../src/content/molecule.ts'
import { notAllowed, partsOf } from '../../src/content/safe.ts'
import { readSmiles } from '../../src/content/smiles.ts'
import { molecules, wrong } from './molecule-list.ts'

// These need no page, so they run once.
test.beforeEach(({ browserName }) => {
  test.skip(browserName !== 'chromium', 'no page')
})

type Options = Parameters<typeof render>[1]
const draw = (smiles: string, options?: Options) => {
  const made = render(smiles, options)
  if ('mistake' in made) throw new Error(`${smiles}: ${made.mistake}`)
  expect(notAllowed(made.html, 'molecule'), smiles).toEqual([])
  expect(notAllowed(made.words!, 'molecule'), smiles).toEqual([])
  expect(made.html, smiles).not.toMatch(/style|event|rgb|NaN|undefined|Infinity|Atom:/)
  return { ...made, words: made.words!, formula: made.formula!, warnings: made.warnings! }
}
/** The time of a drawing. A slow one gets two more tries, because other work on the computer takes time too. */
const timeOf = (smiles: string, options?: Options) => {
  let least = Infinity
  for (let i = 0; i < 3 && least > 100; i++) {
    const start = performance.now()
    render(smiles, options)
    least = Math.min(least, performance.now() - start)
  }
  return least
}
const mistakeOf = (smiles: string) => {
  const made = render(smiles)
  return 'mistake' in made ? made.mistake : 'no mistake'
}
const plain = (html: string) => html.replace(/<[^>]*>/g, '')
const items = (words: string) => [...words.matchAll(/<li>(.*?)<\/li>/g)].map(([, item = '']) => plain(item))
const textsOf = (html: string) =>
  [...html.matchAll(/<text([^>]*)>([^<]*)</g)]
    .filter(([, written = '']) => !written.includes('stereo'))
    .map(([, , text = '']) => text)
const count = (html: string, name: string) => html.split(`<${name} `).length - 1
/** The letters in the list: (R) and (S) of atoms, then (E) and (Z), each once. */
const lettersOf = (words: string) => {
  const all = items(words)
  return (
    all.map((item) => /^[^:]*\(([RSrs])\)/.exec(item)?.[1] ?? '').join('') +
    all
      .flatMap((item, at) =>
        [...item.matchAll(/ (\d+) \(([EZez])\)/g)]
          .filter(([, other]) => Number(other) > at + 1)
          .map(([, , letter]) => letter),
      )
      .join('')
  )
}
const symbolOf: Record<string, string> = {
  Hydrogen: 'H',
  Boron: 'B',
  Carbon: 'C',
  Nitrogen: 'N',
  Oxygen: 'O',
  Fluorine: 'F',
  Sodium: 'Na',
  Magnesium: 'Mg',
  Silicon: 'Si',
  Phosphorus: 'P',
  Sulfur: 'S',
  Chlorine: 'Cl',
  Calcium: 'Ca',
  Iron: 'Fe',
  Copper: 'Cu',
  Bromine: 'Br',
  Uranium: 'U',
}

/** In these, bonds cross, and the author gets a warning. */
const crossed = ['morphine', 'adamantane', 'cubane']
const crossing = 'has bonds that cross. It can be hard to read. Look at it before you use it.'

test.describe('molecules that we know', () => {
  test('there are enough', () => {
    expect(molecules.length).toBeGreaterThan(100)
    expect(molecules.filter(({ letters }) => letters).length).toBeGreaterThan(20)
  })
  for (const { name, smiles, formula, letters = '', rings } of molecules)
    test(name, () => {
      const made = draw(smiles)
      expect(plain(made.formula)).toBe(formula)
      expect(made.madeName).toBe(`Molecule, ${formula}`)
      expect(made.warnings).toEqual(crossed.includes(name) ? [crossing] : [])
      expect(made.note).toBeUndefined()

      // The list has each atom, and each bond twice: once from each end, with the same words.
      const list = items(made.words)
      expect(list).toHaveLength(made.atoms!)
      const joins = list.map((item) =>
        [...item.slice(item.indexOf(':')).matchAll(/(\w+) bond to (\w+(?:-\d+)?) (\d+)/g)].map(
          ([, kind = '', element = '', number]) => ({ kind, element, other: Number(number) - 1 }),
        ),
      )
      for (const [at, all] of joins.entries())
        for (const { kind, element, other } of all) {
          expect(list[other]!.toLowerCase().startsWith(element)).toBe(true)
          expect(joins[other]!.filter((back) => back.other === at && back.kind === kind)).toHaveLength(1)
        }
      const read = readSmiles(smiles)
      if ('mistake' in read) throw new Error(read.mistake)
      expect(joins.flat()).toHaveLength(read.bonds.length * 2)
      const parts = formula.split('·').reduce((sum, part) => sum + Number(/^\s*(\d+) /.exec(part)?.[1] ?? 1), 0)
      expect(made.atoms! - read.bonds.length + rings! - parts, 'atoms, bonds, rings and parts fit').toBe(0)

      // The letters that a person sees are those of the list.
      const seen = textsOf(made.html)
      const expected = list.flatMap((item, at): string[] => {
        const [, element = '', mass = '', rest = ''] = /^(\w+)(?:-(\d+))?([^:]*)/.exec(item)!
        const symbol = symbolOf[element] ?? `no symbol for ${element}`
        const hydrogens = Number(/with (\d+) hydrogen/.exec(rest)?.[1] ?? 0)
        const charge = /charge ([+−])(\d+)/.exec(rest)
        const chargeText = charge ? [`${charge[2] === '1' ? '' : charge[2]}${charge[1]}`] : []
        if (symbol === 'C' && charge && joins[at]!.length)
          return [symbol, ...chargeText, ...Array<string>(hydrogens).fill('H')]
        if (symbol === 'C' && !charge && !mass && joins[at]!.length && !rest.includes('unpaired')) return []
        return [
          symbol,
          ...chargeText,
          ...(mass ? [mass] : []),
          ...(hydrogens ? ['H'] : []),
          ...(hydrogens > 1 ? [String(hydrogens)] : []),
        ]
      })
      expect(seen.sort()).toEqual(expected.sort())

      // One line for each order of a bond, two shapes for a wedge, and some short lines for a dashed one.
      const single = new Molecule(0, 0)
      single.addMolecule(Molecule.fromSmiles(smiles))
      const orders = Array.from({ length: single.getAllBonds() }, (_, bond) => single.getBondOrder(bond)).reduce(
        (sum, order) => sum + order,
        0,
      )
      // A carbon with a charge has a line to each of its hydrogens.
      const extra = list.reduce(
        (sum, item, at) =>
          sum + (joins[at]!.length ? Number(/^Carbon, with (\d+) hydrogens?, charge/.exec(item)?.[1] ?? 0) : 0),
        0,
      )
      const wedges = (made.words.match(/wedge: this atom/g) ?? []).length
      const dashes = (made.words.match(/dashed: this atom/g) ?? []).length
      expect(count(made.html, 'polygon')).toBe(wedges * 2)
      if (dashes) expect(count(made.html, 'line')).toBeGreaterThan(orders + extra - wedges)
      else expect(count(made.html, 'line')).toBe(orders + extra - wedges)

      // Without `stereo` nobody gets the answer, in the drawing or in the words.
      expect(made.words + made.html).not.toMatch(/\([RSEZrsez]\)/)
      const known = draw(smiles, { stereo: true })
      expect(lettersOf(known.words)).toBe(letters)
      expect(
        [...known.html.matchAll(/class="ubc-mol-stereo"[^>]*>\((\w)\)</g)].map(([, letter]) => letter).join(''),
      ).toBe(lettersOf(known.words))
      // The mirror has the other letter at each atom, and the same at each double bond.
      const mirror = draw(
        smiles.replace(/@@?/g, (turn) => (turn === '@' ? '@@' : '@')),
        { stereo: true },
      )
      expect(lettersOf(mirror.words)).toBe(
        lettersOf(known.words).replace(/[RS]/g, (letter) => (letter === 'R' ? 'S' : 'R')),
      )

      // What the library writes from the molecule is the same molecule for us.
      const again = Molecule.fromSmiles(smiles).toIsomericSmiles()
      const inOrder = (text: string) => [...text].sort().join('')
      // It writes both parts on one side of an atom of tamoxifen. That is a mistake of the library, and our reader finds it.
      if (name === 'tamoxifen') expect(mistakeOf(again)).toContain('do not agree')
      else {
        const other = draw(again, { stereo: true })
        expect(inOrder(plain(other.formula))).toBe(inOrder(formula))
        expect(inOrder(lettersOf(other.words))).toBe(inOrder(lettersOf(known.words)))
      }
      expect(Molecule.fromSmiles(again).getCanonizedIDCode(0)).toBe(Molecule.fromSmiles(smiles).getCanonizedIDCode(0))

      // With all hydrogens, the drawing has more atoms and the list has the same.
      const full = draw(smiles, { hydrogens: true, stereo: true })
      if (!full.warnings.some((each) => each !== crossing)) {
        expect(items(full.words).map((item) => item.replace(/ \((?:wedge|dashed)[^)]*\)/g, ''))).toEqual(
          items(known.words).map((item) => item.replace(/ \((?:wedge|dashed)[^)]*\)/g, '')),
        )
        const all = [...full.words.matchAll(/with (\d+) hydrogen/g)].reduce(
          (sum, [, number]) => sum + Number(number),
          0,
        )
        const written = list.filter((item) => item.startsWith('Hydrogen')).length
        expect(textsOf(full.html).filter((each) => each === 'H')).toHaveLength(all + written)
      }
    })
})

test.describe('a wrong source', () => {
  for (const [smiles, sentence] of wrong)
    test(JSON.stringify(smiles), () => {
      if (typeof sentence === 'string') expect(mistakeOf(smiles)).toBe(sentence)
      else expect(mistakeOf(smiles)).toMatch(sentence)
      expect(mistakeOf(smiles)).not.toBe('no mistake')
    })
  test('space around the SMILES is only the form of the HTML', () => {
    expect(draw('\n      CCO\n    ').html).toBe(draw('CCO').html)
    expect(mistakeOf('CC O')).toContain('it has a space')
  })
  test('more than 150 atoms', () => {
    expect(mistakeOf('C'.repeat(151))).toBe('it has more than 150 atoms')
    expect(draw('C'.repeat(150)).atoms).toBe(150)
  })
})

test.describe('what the drawing and the words say', () => {
  test('aspirin', () => {
    const { formula, atoms, words, html } = draw('CC(=O)Oc1ccccc1C(=O)O')
    expect(formula).toBe('C<sub>9</sub>H<sub>8</sub>O<sub>4</sub>')
    expect(atoms).toBe(13)
    expect(items(words)[1]).toBe('Carbon: single bond to carbon 1, double bond to oxygen 3, single bond to oxygen 4.')
    expect(items(words)[12]).toBe('Oxygen, with 1 hydrogen: single bond to carbon 11.')
    expect(words).toContain(
      '<p lang="en">The drawing shows aromatic bonds as single and double lines in turn. 1 ring: 6 atoms (5 to 10).</p>',
    )
    expect(html).toMatch(
      /^<svg xmlns="http:\/\/www.w3.org\/2000\/svg" class="ubc-mol-pic" viewBox="[-\d]+ [-\d]+ \d+ \d+" width="[\d.]+em" height="[\d.]+em"><g class="ubc-mol-lines"><line x1=/,
    )
  })
  test('a salt has parts with charges, in the order of the source', () => {
    const { formula, words } = draw('[Na+].[Cl-]')
    expect(formula).toBe('Na<sup>+</sup> · Cl<sup>−</sup>')
    expect(items(words)).toEqual(['Sodium, charge +1: no bonds.', 'Chlorine, charge −1: no bonds.'])
    expect(words).toContain('2 parts, with no bond between them.')
    expect(plain(draw('[Cl-].[Na+]').formula)).toBe('Cl− · Na+')
  })
  test('a wedge and a dashed bond, from both ends', () => {
    const { words, html } = draw('C[C@H](N)C(=O)O')
    const isWedge = html.includes('<polygon')
    const [name, place] = isWedge ? ['wedge', 'in front'] : ['dashed', 'behind']
    expect(words).toContain(`(${name}: nitrogen 3 is ${place})`)
    expect(items(words)[2]).toContain(`single bond to carbon 2 (${name}: this atom is ${place})`)
    expect(items(draw('C[C@H](N)C(=O)O', { stereo: true }).words)[1]).toMatch(/^Carbon, with 1 hydrogen, \(S\):/)
  })
  test('the sides of a double bond', () => {
    expect(draw('C/C=C/C').words).toContain('double bond to carbon 3 (carbon 1 and carbon 4 are on opposite sides)')
    expect(draw('C/C=C\\C').words).toContain('double bond to carbon 3 (carbon 1 and carbon 4 are on the same side)')
    expect(draw('C/C=C/C', { stereo: true }).words).toContain(
      'double bond to carbon 3 (E) (carbon 1 and carbon 4 are on opposite sides)',
    )
    expect(draw('CC=CC').words).toContain('double bond to carbon 3 (crossed lines: the sides are not known)')
    // The two nearest in the list, also when they are not the ones that give the letter.
    expect(draw('C/C(Cl)=C(/C)Br', { stereo: true }).words).toContain('carbon 1 and carbon 5 are on opposite sides')
    for (const smiles of ['CC=C', 'CC(C)=CC', 'C1CCC=CC1', 'c1ccccc1']) expect(draw(smiles).words).not.toMatch(/side/)
  })
  test('two ways to write one molecule give one answer', () => {
    for (const [one, other] of [
      ['F/C=C/F', 'F\\C=C\\F'],
      ['C(/F)=C/F', 'F\\C=C/F'],
      ['C1CCC/C=C/CC1', 'C1CCC\\C=C\\CC1'],
      ['C/1=C/CCCCCC1', 'C1=C/CCCCCC\\1'],
      ['N[C@@H](C)C(=O)O', 'N[C@H](C(=O)O)C'],
      ['[C@H](N)(C)C(=O)O', 'C[C@@H](C(=O)O)N'],
      ['C[C@@]1(F)CCO1', 'F[C@]1(C)CCO1'],
      ['[H][C@](F)(Cl)Br', '[C@H](F)(Cl)Br'],
      ['F[C@]([H])(Cl)Br', 'F[C@H](Cl)Br'],
    ] as const) {
      const [first, second] = [one, other].map((smiles) => lettersOf(draw(smiles, { stereo: true }).words))
      expect(first, one).toMatch(/^[RSEZ]+$/)
      expect(first, `${one} ${other}`).toBe(second)
    }
  })
  test('an atom that has a letter only because of the atoms around it has a small one', () => {
    const { words } = draw('O[C@H](C)[C@@H](O)[C@H](C)O', { stereo: true })
    expect(lettersOf(words)).toBe('RsS')
    expect(lettersOf(draw('O[C@@H](C)[C@H](O)[C@@H](C)O', { stereo: true }).words)).toBe('SsR')
  })
  test('hydrogens draws each one, and the list has the same numbers', () => {
    const some = draw('CCO')
    const all = draw('CCO', { hydrogens: true })
    expect(textsOf(some.html).filter((each) => each === 'H')).toHaveLength(1)
    expect(textsOf(all.html).filter((each) => each === 'H')).toHaveLength(6)
    expect(all.words).toBe(some.words)
    expect(draw('C[C@H](N)C(=O)O', { hydrogens: true }).words).toMatch(
      /with 1 hydrogen \((?:wedge: it is in front|dashed: it is behind)\)/,
    )
  })
  test('the largest molecules take less than a quarter of a second', () => {
    render('C')
    for (const smiles of [
      'C'.repeat(150),
      'C(C)(C)'.repeat(50),
      'c1ccccc1'.repeat(25),
      'C' + '[C@H](F)'.repeat(36) + 'C',
      Array(150).fill('O').join('.'),
      'C'.repeat(49),
    ])
      for (const options of [{}, { stereo: true, hydrogens: true, mark: '1-150' }]) {
        draw(smiles, options)
        expect(timeOf(smiles, options), smiles.slice(0, 20)).toBeLessThan(250)
      }
  })
  test('a big molecule does not get all hydrogens, and says so', () => {
    const { warnings } = draw('C'.repeat(100), { hydrogens: true })
    expect(warnings.join()).toContain('So hydrogens does nothing.')
  })
  test('every atom can have a mark, also in the largest molecules', () => {
    for (const smiles of ['C'.repeat(150), 'C(O)'.repeat(72), `${'C.'.repeat(149)}C`, `${'O.'.repeat(149)}O`]) {
      const { html } = draw(smiles, { mark: '1-150' })
      expect(html).toContain('ubc-mol-ring')
      expect(
        notAllowed(`<div class="ubc-drawing" role="img" aria-label="x">${html}</div>`, 'molecule'),
        smiles.slice(0, 9),
      ).toEqual([])
      expect(timeOf(smiles, { mark: '1-150' })).toBeLessThan(250)
    }
  })
  test('double bonds in a row: the drawing has the sides of the source, or the words say that nobody knows', () => {
    const { words, warnings } = draw('C/C=C=C=C/C')
    expect(words).toContain(
      'double bond to carbon 3 (carbon 1 and carbon 6 are on opposite sides of these double bonds)',
    )
    expect(warnings).toEqual([])
    expect(draw('CC=C=C=CC').words).toContain(
      'double bond to carbon 3 (the sides of the ends of these double bonds are not known)',
    )
    expect(draw('C/C=C=C=CC').warnings.join()).toContain('at only one end')
    expect(draw('CC=C=CC').words).toContain('(the turn of the ends of these double bonds is not known)')
    for (const smiles of ['C=C=C', 'CC(C)=C=C', 'C=C=C=C', 'CC(C)=C=C=CC', 'O=C=O', 'CN=[N+]=[N-]', 'CN=C=NC'])
      expect(draw(smiles).words, smiles).not.toMatch(/not known|sides/)
  })
  test('a double bond in a small ring', () => {
    for (const smiles of ['C1CC/C=C\\CC1', 'C1C/C=C\\CC1', 'C1CCCC/C=C/CCCC1'])
      expect(draw(smiles).html, smiles).toContain('<line')
    for (const smiles of ['C/C=C(/C)C', 'C/C=C(\\C)C', 'C/C(C)=C(/C)C', 'C/C(C)=C(\\C)C'])
      expect(draw(smiles).warnings.join(), smiles).toContain('change nothing')
  })
  test('hydrogens never changes or hides a shape, and never makes a false ring', () => {
    const wedgesOf = (words: string) => (words.match(/this atom is|: it is/g) ?? []).length
    for (const smiles of [
      'CC[Se@](=O)C',
      'CC[As@](C)CCC',
      'C[C@H](N)C(=O)O',
      'C1N2Cc3cc(C)ccc3[N@]1Cc1cc(C)ccc12',
      'C[C@H]1C[C@@H](C)C1',
      'O[C@H]1C[C@@H](O)C[C@@H](O)C1',
      'CC(C)(C)C',
      'CC(C)C(C)C',
      'CN(C)C(=O)N(C)C',
      'C1CC2CCC1C2',
    ]) {
      const some = draw(smiles)
      const all = draw(smiles, { hydrogens: true })
      expect(all.warnings.join(), smiles).not.toContain('changes nothing')
      if (wedgesOf(some.words)) expect(wedgesOf(all.words), smiles).toBeGreaterThan(0)
      if (all.warnings.some((each) => each.includes('hydrogens does nothing'))) expect(all.html, smiles).toBe(some.html)
      else {
        const lines = [...all.html.matchAll(/<line x1="([\d.]+)" y1="([\d.]+)" x2="([\d.]+)" y2="([\d.]+)"/g)].map(
          ([, ...each]) => each.map(Number) as [number, number, number, number],
        )
        const turn = (a: number, b: number, c: number, d: number, e: number, f: number) =>
          (c - a) * (f - b) - (d - b) * (e - a)
        for (const [i, [a, b, c, d]] of lines.entries())
          for (const [e, f, g, h] of lines.slice(0, i)) {
            // Lines that only touch do not cross.
            const sides = [
              turn(a, b, c, d, e, f),
              turn(a, b, c, d, g, h),
              turn(e, f, g, h, a, b),
              turn(e, f, g, h, c, d),
            ] as const
            expect(
              sides.every((each) => Math.abs(each) > 25) && sides[0] * sides[1] < 0 && sides[2] * sides[3] < 0,
              smiles,
            ).toBe(false)
          }
      }
    }
    // These are clear.
    for (const smiles of ['CC(C)C', 'CCO', 'C[C@H]1C[C@@H](C)C1', 'C([C@@H]1[C@H]([C@@H]([C@H]([C@@H](O1)O)O)O)O)O'])
      expect(draw(smiles, { hydrogens: true }).warnings, smiles).toEqual([])
  })
  test('the hydrogens of a metal are drawn and counted', () => {
    for (const [smiles, formula, hydrogens] of [
      ['[LiH]', 'LiH', 1],
      ['[NaH]', 'NaH', 1],
      ['[CaH2]', 'CaH2', 2],
      ['[GaH3]', 'GaH3', 3],
      ['[SnH4]', 'SnH4', 4],
      ['[SnH]', 'SnH', 1],
      ['C[SnH3]', 'CH6Sn', 3],
      ['[H]C([H])([H])[SnH3]', 'CH6Sn', 3],
      ['[AlH3]', 'AlH3', 1],
    ] as const)
      for (const options of [{}, { hydrogens: true }]) {
        const made = draw(smiles, options)
        expect(plain(made.formula)).toBe(formula)
        if (!('hydrogens' in options))
          expect(
            textsOf(made.html).filter((each) => each === 'H'),
            smiles,
          ).toHaveLength(hydrogens)
      }
    expect(draw('CC[Sn@H](F)C').html).toContain('H')
  })
  test('hydrogen and deuterium together', () => {
    for (const smiles of ['[H][2H]', '[2H][H]']) expect(plain(draw(smiles).formula)).toBe('1H2H')
  })
  test('no sign of a charge is nearer to another atom than to its own', () => {
    for (const { smiles } of molecules)
      for (const options of [{}, { hydrogens: true }]) {
        const { html, words } = draw(smiles, options)
        const charges = [...words.matchAll(/<li>(\w+)[^:]*?, charge ([+\u2212])(\d+)/g)]
        if (!charges.length) continue
        const symbols = [...html.matchAll(/<text x="([\d.]+)" y="([\d.]+)" font-size="(\d+)">([^<]+)</g)].map(
          ([, x, y, size, text = '']) => ({
            x: Number(x) + (size === '14' ? 5 * Math.min(text.length, 1.6) : 2.6 * text.length),
            y: Number(y) - (size === '14' ? 5 : 3),
            size,
            text,
          }),
        )
        // Each sign belongs to the atom that the library named just before it.
        for (const [i, sign] of symbols.entries())
          if (/[+\u2212]$/.test(sign.text)) {
            const mine = symbols[i - 1]!
            const far = (each: typeof mine) =>
              Math.max(0, Math.abs(each.x - sign.x) - 5 * Math.min(each.text.length, 1.6) - 2.6) +
              Math.max(0, Math.abs(each.y - sign.y) - 7)
            const rest = symbols.filter(
              (each, at) => at !== i && at !== i - 1 && each.size === '14' && each.text !== 'H',
            )
            for (const other of rest) expect(far(mine), `${smiles} ${sign.text} ${other.text}`).toBeLessThan(far(other))
          }
      }
  })
  test('a letter of stereo is nearest to its own atom, and stands on nothing', () => {
    for (const { smiles, name } of molecules.filter(({ letters }) => letters)) {
      const { html } = draw(smiles, { stereo: true })
      const lines = [...html.matchAll(/<line x1="([\d.]+)" y1="([\d.]+)" x2="([\d.]+)" y2="([\d.]+)"/g)].map(
        ([, ...each]) => each.map(Number) as [number, number, number, number],
      )
      for (const [, x, y] of html.matchAll(/class="ubc-mol-stereo" x="([\d.]+)" y="([\d.]+)"/g))
        for (const [a, b, c, d] of lines)
          for (let t = 0; t <= 1; t += 0.05) {
            const [px, py] = [a + (c - a) * t, b + (d - b) * t]
            expect(
              Math.abs(px - Number(x)) < 6.5 && py < Number(y) && py > Number(y) - 7.5,
              `${name}: a line through a letter`,
            ).toBe(false)
          }
    }
  })
  test('the line around a mark does not go through a letter of stereo', () => {
    let count = 0
    let bad = 0
    for (const { smiles } of molecules.filter(({ letters }) => letters))
      for (let at = 1; at <= draw(smiles).atoms!; at++) {
        const { html } = draw(smiles, { stereo: true, mark: `${at}-${at + 1}` })
        const points = [...html.matchAll(/ubc-mol-mark" d="([^"]+)"/g)].flatMap(([, d = '']) =>
          [...d.matchAll(/M([\d.]+) ([\d.]+)L([\d.]+) ([\d.]+)/g)].map(
            ([, ...each]) => each.map(Number) as [number, number, number, number],
          ),
        )
        const far = (x: number, y: number) =>
          Math.min(
            ...points.flatMap(([a, b, c, d]) =>
              Array.from({ length: 21 }, (_, i) => Math.hypot(a + ((c - a) * i) / 20 - x, b + ((d - b) * i) / 20 - y)),
            ),
          )
        for (const [, x, y] of html.matchAll(/class="ubc-mol-stereo" x="([\d.]+)" y="([\d.]+)"/g)) {
          count++
          const all = [-5, 0, 5].flatMap((right) =>
            [-1, -4, -7].map((lower) => far(Number(x) + right, Number(y) + lower)),
          )
          if (Math.min(...all) < 11.5 && Math.max(...all) > 12) bad++
        }
      }
    expect(count).toBeGreaterThan(500)
    expect(bad / count).toBeLessThan(0.02)
  })
  test('the ring has one closed contour for each marked part, and none inside a ring of atoms, where it looks like bonds', () => {
    const contoursOf = (smiles: string, mark: string) =>
      [...draw(smiles, { mark }).html.matchAll(/ubc-mol-ring" d="([^"]+)"/g)].flatMap(
        ([, d = '']) => d.match(/M[^M]*/g)!,
      )
    for (const [smiles, mark, count] of [
      ['c1ccccc1O', '1-6', 1],
      ['c1ccccc1O', '1-7', 1],
      ['c1ccc2ccccc2c1', '1-10', 1],
      ['c1ccccc1O', '1 3 5', 3],
      ['CC(=O)Oc1ccccc1C(=O)O', '2-4 11-13', 2],
      ['C1CCCCCCCCCCC1', '1-12', 1],
      ['C1CC2CCC1C2', '1-7', 1],
      ['CC(=O)Oc1ccccc1C(=O)O', '2-4', 1],
      ['c1ccccc1-c1ccccc1', '1-12', 1],
    ] as const) {
      const contours = contoursOf(smiles, mark)
      expect(contours.length, `${smiles} ${mark}`).toBe(count)
      for (const each of contours) expect(each, `${smiles} ${mark}`).toMatch(/Z$/)
    }
  })
  test('mark', () => {
    const none = draw('CC(=O)Oc1ccccc1C(=O)O')
    expect(none.html).not.toContain('ubc-mol-edge')
    const marked = (mark: string) => {
      const { words, html, warnings } = draw('CC(=O)Oc1ccccc1C(=O)O', { mark })
      return { at: items(words).flatMap((item, at) => (/, marked:/.test(item) ? [at + 1] : [])), html, warnings }
    }
    expect(marked('2-4').at).toEqual([2, 3, 4])
    expect(marked('4-2').at).toEqual([2, 3, 4])
    expect(marked('2 - 4, 7').at).toEqual([2, 3, 4, 7])
    expect(marked('2,3').at).toEqual([2, 3])
    expect(marked('2-4').warnings).toEqual([])
    // The ring is only the line around the band: each point is as far from the nearest marked bond as the radius, and never nearer.
    const { html } = marked('2-4')
    const [ring = '', band = ''] = ['ring', 'mark'].map(
      (name) => new RegExp(`ubc-mol-${name}" d="([^"]+)"`).exec(html)![1],
    )
    const bonds = [...band.matchAll(/M([\d.]+) ([\d.]+)L([\d.]+) ([\d.]+)/g)].map(
      (each) => each.slice(1).map(Number) as [number, number, number, number],
    )
    const fromBond = (x: number, y: number) =>
      Math.min(
        ...bonds.map(([ax, ay, bx, by]) => {
          const t = Math.min(
            1,
            Math.max(0, ((x - ax) * (bx - ax) + (y - ay) * (by - ay)) / ((bx - ax) ** 2 + (by - ay) ** 2)),
          )
          return Math.hypot(x - ax - t * (bx - ax), y - ay - t * (by - ay))
        }),
      )
    const far = [...ring.matchAll(/(?:M|L|0 0 0 )([\d.]+) ([\d.]+)/g)].map(([, x, y]) => fromBond(Number(x), Number(y)))
    // Two bonds in an angle: a start, four sides, and three round ends.
    expect(far.length).toBe(8)
    expect(Math.min(...far)).toBeGreaterThan(11.6)
    expect(Math.max(...far)).toBeLessThan(11.9)
    expect(marked('2-4').html).toMatch(
      /<path class="ubc-mol-edge" d="[^"]+" fill="none" stroke-width="25"[^>]*\/><path class="ubc-mol-mark" d="[^"]+" fill="none" stroke-width="22"[^>]*\/><g class="ubc-mol-lines">/,
    )
    expect(marked('99')).toMatchObject({
      at: [],
      warnings: ['has mark="99", but its atoms have the numbers 1 to 13. Open "Read as text" to see them.'],
    })
    expect(marked('99').html).toBe(none.html)
    expect(marked('x 3')).toMatchObject({
      at: [3],
      warnings: ['has a mark that we cannot read: "x". Write the numbers of atoms, such as mark="2-4 7".'],
    })
    expect(marked('12-20')).toMatchObject({ at: [12, 13] })
    expect(marked('0 1').warnings).toHaveLength(1)
    expect(marked('1-999999').at).toHaveLength(13)
  })
  test('the numbers of mark are those of the source, also when it writes hydrogens', () => {
    const { words, html } = draw('[H]OC([H])([H])C', { mark: '1' })
    expect(items(words)[0]).toBe('Oxygen, with 1 hydrogen, marked: single bond to carbon 2.')
    // The band begins at the oxygen, where the letter stands.
    const [, x, y] = /ubc-mol-edge" d="M([\d.]+) ([\d.]+)/.exec(html)!.map(Number)
    const [, left, base] = /x="([\d.]+)" y="([\d.]+)" font-size="14">O</.exec(html)!.map(Number)
    expect(Math.abs(left! + 5.4 - x!)).toBeLessThan(3)
    expect(Math.abs(base! - 5 - y!)).toBeLessThan(3)
  })
  test('colors gives the letter of each element a class', () => {
    const { html } = draw('OCC(N)CBr', { colors: true })
    expect(html.match(/ class="ubc-mol-(?:O|N|Br)"/g)).toHaveLength(3)
    expect(html).not.toMatch(/ubc-mol-[HC]"/)
    expect(draw('OCCN').html).not.toMatch(/ubc-mol-[ON]"/)
  })
  test('too many bonds are drawn, and a sentence says so', () => {
    expect(draw('CC(C)(C)(C)C').note).toBe('Carbon 2 has 5 bonds. That is not usual.')
    expect(draw('C=C(=C)=C').note).toBe('Carbon 2 has 6 bonds. That is not usual.')
    expect(draw('CN(C)(C)C').note).toBe('Nitrogen 2 has 4 bonds. That is not usual.')
    expect(draw('[NH3][Pt]([NH3])(Cl)Cl').note).toBeUndefined()
    for (const smiles of ['OCl=O', 'OCl(=O)=O', 'FS(F)(F)F', 'CS', 'O=S=O', 'F[Cl](F)F', 'C[CH2]', '[O]Cl', 'O=P(O)O'])
      expect(draw(smiles).note, smiles).toBeUndefined()
    expect(draw('[SH4]').note).toBe('Sulfur 1 has 4 bonds. That is not usual.')
    expect(draw('C[Br]C').note).toBe('Bromine 2 has 2 bonds. That is not usual.')
    expect(draw('F[Cl]F').note).toBe('Chlorine 2 has 2 bonds. That is not usual.')
    expect(draw('[C]').note).toBe('Carbon 1 has no bonds. That is not usual.')
    expect(draw('CO(C)C').note).toBe('Oxygen 2 has 3 bonds. That is not usual.')
    expect(draw('[CH5]').note).toBe('Carbon 1 has 5 bonds. That is not usual.')
  })
  test('a nitro group and an azide with five bonds get their charges', () => {
    const { words, formula } = draw('CN(=O)=O')
    expect(formula).toBe('CH<sub>3</sub>NO<sub>2</sub>')
    expect(items(words)[1]).toMatch(
      /^Nitrogen, charge \+1: single bond to carbon 1, (?:single bond to oxygen 3, double|double bond to oxygen 3, single) bond to oxygen 4\.$/,
    )
    expect(draw('CN=N#N').words).toContain('charge −1')
  })
  test('dots, a mass, and an element on its own', () => {
    expect(items(draw('[CH3]').words)).toEqual(['Carbon, with 3 hydrogens, 1 unpaired electron: no bonds.'])
    expect(count(draw('[CH3]').html, 'circle')).toBe(1)
    for (const smiles of ['C[C](C)C', 'C[CH2]', 'C[O]', '[c]1ccccc1'])
      for (const hydrogens of [true, false]) expect(count(draw(smiles, { hydrogens }).html, 'circle'), smiles).toBe(1)
    expect(items(draw('CN1C=CN(C)[C]1').words)[6]).toBe(
      'Carbon, 2 electrons that are not in a bond: single bond to nitrogen 5, single bond to nitrogen 2.',
    )
    expect(items(draw('[13CH4]').words)).toEqual(['Carbon-13, with 4 hydrogens: no bonds.'])
    expect(items(draw('[2H]O[2H]').words)[0]).toBe('Hydrogen-2: single bond to oxygen 2.')
  })
  test('a cation of carbon shows its hydrogens', () => {
    expect(textsOf(draw('C[CH+]C').html).sort()).toEqual(['+', 'C', 'H'])
    expect(textsOf(draw('C[CH2-]').html).sort()).toEqual(['C', 'H', 'H', '−'])
  })
  test('@ and / that say nothing give a warning', () => {
    expect(draw('C[C@H]1CC[C@@H](O)CC1', { stereo: true }).warnings).toEqual([
      'has no (R) or (S) at carbon 2, carbon 5. The drawing shows its shape.',
    ])
    expect(draw('C/C=C(/C)C').warnings.join()).toContain('change nothing')
    expect(draw('C/C=CC').warnings.join()).toContain('at only one end')
  })
  test('a wide molecule says so', () => {
    expect(draw('CCO').html).toContain('class="ubc-mol-pic"')
    expect(draw('C'.repeat(20)).html).toContain('class="ubc-mol-pic ubc-mol-wide"')
    expect(draw('C'.repeat(60)).html).toContain('class="ubc-mol-pic ubc-mol-wide ubc-mol-very-wide"')
  })
  test('1em is one bond, also in the largest drawing', () => {
    for (const smiles of ['CC', 'C'.repeat(150)]) {
      const [, x1 = 0, y1 = 0, x2 = 0, y2 = 0] = /<line x1="([\d.]+)" y1="([\d.]+)" x2="([\d.]+)" y2="([\d.]+)"/
        .exec(draw(smiles).html)!
        .map(Number)
      expect(Math.abs(Math.hypot(x2 - x1, y2 - y1) - 24)).toBeLessThan(0.1)
    }
    const [, wide = 0, em = 0] = /viewBox="[-\d]+ [-\d]+ (\d+) \d+" width="([\d.]+)em"/
      .exec(draw('CCO').html)!
      .map(Number)
    expect(Math.abs(wide / 24 - em)).toBeLessThan(0.01)
  })
  test('a charge never stands on a line', () => {
    for (const smiles of [
      'CN=[N+]=[N-]',
      'C=[N+]=[N-]',
      '[NH3+][C@@H](C)C(=O)[O-]',
      'C[N+](C)(C)C',
      '[O-][n+]1ccccc1',
    ]) {
      const { html } = draw(smiles)
      const lines = [...html.matchAll(/<line x1="([\d.]+)" y1="([\d.]+)" x2="([\d.]+)" y2="([\d.]+)"/g)].map(
        ([, ...all]) => all.map(Number) as [number, number, number, number],
      )
      for (const [, x, y, text] of html.matchAll(/<text x="([\d.]+)" y="([\d.]+)" font-size="9">([+−])</g)) {
        const [left, middle] = [Number(x), Number(y) - (text === '+' ? 2.9 : 2.8)]
        for (const [x1, y1, x2, y2] of lines)
          for (let step = 0; step <= 40; step++) {
            const [px, py] = [x1 + ((x2 - x1) * step) / 40, y1 + ((y2 - y1) * step) / 40]
            expect(
              px > left && px < left + 5 && Math.abs(py - middle) < (text === '+' ? 2 : 0.6),
              `${smiles} ${text}`,
            ).toBe(false)
          }
      }
    }
  })
})

test.describe('a wrong drawing is not shown', () => {
  const smiles = 'C[C@H](N)/C=C/C(=O)[O-]'
  /** The renderer with a library that makes a mistake. */
  const withWrong = <
    Name extends 'getBondType' | 'getAtomCharge' | 'getAtomLabel' | 'getImplicitHydrogens' | 'getBondOrder' | 'toSVG',
  >(
    name: Name,
    change: (value: never) => unknown,
  ) => {
    const kept = Molecule.prototype[name] as (...all: unknown[]) => unknown
    Molecule.prototype[name] = function (this: Molecule, ...all: unknown[]) {
      return change(kept.apply(this, all) as never)
    } as never
    try {
      return mistakeOf(smiles)
    } finally {
      Molecule.prototype[name] = kept as never
    }
  }
  const { cBondTypeUp: up, cBondTypeDown: down } = Molecule
  const cases: Record<string, () => string> = {
    'a wedge that is a dashed bond': () =>
      withWrong('getBondType', (type: number) => (type === up ? down : type === down ? up : type)),
    'a wedge that is a plain bond, or one too many': () =>
      withWrong('getBondType', (type: number) => (type === 1 ? up : type)),
    'a lost charge': () => withWrong('getAtomCharge', () => 0),
    'another element': () => withWrong('getAtomLabel', (label: string) => (label === 'N' ? 'O' : label)),
    'a hydrogen too many': () => withWrong('getImplicitHydrogens', (number: number) => number + 1),
    'a lost double bond': () => withWrong('getBondOrder', () => 1),
    'a lost letter': () => withWrong('toSVG', (svg: string) => svg.replace(/<text[^>]*>N<\/text>/, '')),
    'a lost minus': () => withWrong('toSVG', (svg: string) => svg.replace('>-<', '> <')),
    'a word of the library': () =>
      withWrong('toSVG', (svg: string) => svg.replace('</svg>', '<text x="1" y="1" font-size="9">abs</text></svg>')),
    'a drawing seen from behind': () =>
      withWrong('toSVG', (svg: string) =>
        svg.replace(/ c?x[12]?="([\d.]+)"/g, (all, x: string) => all.replace(x, String(20_000 - Number(x)))),
      ),
    'an unknown shape': () => withWrong('toSVG', (svg: string) => svg.replace('</svg>', '<path d="M0 0"/></svg>')),
  }
  test('the molecule of these tests is good', () => {
    expect(mistakeOf(smiles)).toBe('no mistake')
  })
  for (const [what, run] of Object.entries(cases))
    test(what, () => {
      expect(run()).toMatch(/does not agree with the source|are not clear/)
    })
  test('the other sides of a double bond', () => {
    // The methyl group and the fluorine change places.
    const kept = Molecule.prototype.toSVG
    Molecule.prototype.toSVG = function (...all) {
      return kept.apply(this, all).replace(/Atom:([02])"/g, (_, at: string) => `Atom:${2 - Number(at)}"`)
    }
    try {
      expect(mistakeOf('C/C(F)=C/C')).toContain('does not agree')
    } finally {
      Molecule.prototype.toSVG = kept
    }
  })
  test('a source that would take the library many seconds is refused at once', () => {
    // Each of 9 atoms joins all others. The library took more than 2 seconds for this, and 16 for one of 190 characters.
    const net = wrong.find(([, mistake]) => String(mistake).includes('too many rings'))![0]
    expect(timeOf(net)).toBeLessThan(20)
    // C60, dodecahedrane and ferrocene have many rings too.
    for (const good of [
      'c12c3c4c5c1c1c6c7c2c2c8c3c3c9c4c4c%10c5c5c1c1c6c6c%11c7c2c2c7c8c3c3c8c9c4c4c9c%10c5c5c1c1c6c6c%11c2c2c7c3c3c8c4c4c9c5c1c1c6c2c3c41',
      'C12C3C4C5C1C6C7C2C8C3C9C4C1C5C6C2C7C8C9C12',
    ])
      expect(draw(good).html).toContain('<line')
  })
  test('many bridges between two atoms, and dense cages, are refused at once or take less than a quarter of a second', () => {
    // 38 bridges took 2 seconds, and 10 with all hydrogens. No way through them is 6 bonds long.
    const digits = Array.from({ length: 37 }, (_, i) => (i < 9 ? `${i + 1}` : `%${i + 1}`))
    const bridges = `C${digits.join('')}CC${digits
      .slice(0, -1)
      .map((each) => `(C${each})`)
      .join('')}C${digits.at(-1)}`
    expect(bridges.length).toBeLessThanOrEqual(300)
    expect(mistakeOf(bridges)).toBe('carbon 1 joins 38 other atoms, and we draw at most 8')
    const all = { hydrogens: true, stereo: true, mark: '1-150' }
    // Random nets that were the slowest, with at most 8 neighbours for each atom.
    for (const smiles of [
      bridges,
      'C12345P6[Si]78[Si]9%10%11C%12C88%13B%14[Fe]94[Fe]1[Fe]3([Fe]2P6%147)(B%13%11)C58%12%10',
      'C123[13C]456C789%10([N+]%11[Hg]51([CH-][13C]([13C]47[Hg])[Hg]212[CH-][Hg]9[13C][N+]845[N+]2%112[Hg]7C64([N+]1([13C]5C7[13C])[Hg])([CH-]%102)([CH-]3)[Hg])[13C])[13C]',
      '[Hg]12345[N+]67[Hg]8([N+]9[CH-]%10[Hg]99%11([N+]5%105%10([13C]([CH-]9C5([N+]%10)[CH-]7579[13C]88[Hg]3[Hg]25[CH-](C([Hg]%118([13C]9)[Hg])[CH-]7)C)C4)[CH-]16[CH-][Hg])[N+])[13C]',
    ]) {
      for (const options of [{}, { hydrogens: true }, { stereo: true }, all])
        expect(timeOf(smiles, options), smiles.slice(0, 20)).toBeLessThan(250)
    }
    // Real ones with many neighbours or rings.
    for (const good of [
      'FS(F)(F)(F)(F)F',
      'C12C3C4C1C5C2C3C45',
      'C12C3C1C1C2C31',
      'O=P12OP3(=O)OP(=O)(O1)OP(=O)(O2)O3',
    ])
      expect(draw(good).html).toContain('<line')
  })
  test('one source always gives one drawing', () => {
    for (const { smiles } of molecules)
      for (const options of [{}, { hydrogens: true }]) {
        const first = draw(smiles, options).html
        for (let i = 0; i < 4; i++) expect(draw(smiles, options).html, smiles).toBe(first)
      }
    // On its own, the library gave this one another drawing each time.
    expect(
      new Set(Array.from({ length: 12 }, () => draw('CC(C)(C(Cl)(SN)SC)C(=O)CCCP(C)(CCN)=PCCCCSC').html)).size,
    ).toBe(1)
  })
  test('each bond between two letters has a line that a person sees', () => {
    // Two horizontal letters with their numbers left no line, or a dot, so they looked like two parts. Then the whole drawing is turned.
    for (const smiles of [
      '[Hg+][Hg+]',
      'C[Mg]Br',
      '[13CH3][13C](=O)O',
      '[13CH3][13CH2][13CH3]',
      'Cl[Hg][Hg]Cl',
      '[14CH3][14CH2]O',
    ]) {
      const lengths = [
        ...draw(smiles).html.matchAll(/<line x1="([\d.]+)" y1="([\d.]+)" x2="([\d.]+)" y2="([\d.]+)"/g),
      ].map(([, a, b, c, d]) => Math.hypot(Number(a) - Number(c), Number(b) - Number(d)))
      expect(lengths.length, smiles).toBeGreaterThan(0)
      expect(Math.min(...lengths), smiles).toBeGreaterThan(3)
    }
  })
  test('atoms on top of each other give a warning', () => {
    expect(draw('C1CN2CC3=CCO[C@H]4CC(=O)N5[C@H]6[C@H]4[C@H]3C[C@H]2[C@@]61C7=CC=CC=C75').warnings.join()).toContain(
      'on top of another part',
    )
  })
})

test.describe('what the review of the night found', () => {
  test('no letter stands on a letter of another atom: sucrose', () => {
    const wide = (text: string) =>
      [...text].reduce((sum, each) => sum + (/[CHN]/.test(each) ? 0.72 : /O/.test(each) ? 0.78 : 0.56), 0)
    for (const smiles of [
      'OC[C@H]1O[C@H](O[C@]2(CO)O[C@H](CO)[C@@H](O)[C@@H]2O)[C@H](O)[C@@H](O)[C@@H]1O',
      'OC(O)C(O)C(O)O',
      'C([C@@H]1[C@H]([C@@H]([C@H]([C@@H](O1)O)O)O)O)O',
    ]) {
      const { html, warnings } = draw(smiles, { stereo: true })
      const boxes = [...html.matchAll(/<text x="([\d.]+)" y="([\d.]+)" font-size="14">([^<]+)</g)].map(
        ([, x, y, text = '']) => ({
          left: Number(x),
          right: Number(x) + wide(text) * 14,
          top: Number(y) - 10.2,
          bottom: Number(y),
        }),
      )
      for (const [i, a] of boxes.entries())
        for (const b of boxes.slice(0, i)) {
          expect(
            Math.min(a.right, b.right) - Math.max(a.left, b.left) > 2 &&
              Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top) > 2,
            smiles,
          ).toBe(false)
        }
      expect(warnings.join(), smiles).not.toContain('on top')
    }
    // Seven letters around one atom have no room in any direction, and then the author hears it.
    expect(draw('FI(F)(F)(F)(F)(F)F').warnings.join()).toContain('on top of another part')
  })
  test('many double bonds in a row are quick: the library ranks the atoms of a drawing once', () => {
    draw('CC=N', { hydrogens: true })
    // Each took 0.7 s and more when each bond asked again. It takes about 0.2 s, and the limit has room for a busy computer.
    for (const smiles of ['C(=C=C=N)'.repeat(33), 'N(C=C=C=N)'.repeat(20)]) {
      const times = [1, 2, 3].map(() => {
        const from = performance.now()
        draw(smiles, { hydrogens: true })
        return performance.now() - from
      })
      expect(Math.min(...times), smiles.slice(0, 20)).toBeLessThan(500)
    }
  })

  test('hydrogens never draws a side that the source does not give', () => {
    const said = 'crossed lines: the sides are not known'
    for (const smiles of [
      'N=N',
      'CC=N',
      'N=Cc1ccccc1',
      'CC(N)=N',
      'CN(C)C(=N)NC(=N)N',
      'CN(CC(=O)O)C(=N)N',
      'NC=N',
      'COC(C)=N',
      'CC=[OH+]',
    ]) {
      const { html, words, warnings } = draw(smiles, { hydrogens: true })
      expect(words, smiles).toContain(said)
      expect(warnings, smiles).toEqual([])
      expect(draw(smiles).words, smiles).not.toContain(said)
      // The two lines of that bond cross.
      const lines = [...html.matchAll(/<line x1="([\d.]+)" y1="([\d.]+)" x2="([\d.]+)" y2="([\d.]+)"/g)].map(
        ([, ...each]) => each.map(Number) as [number, number, number, number],
      )
      const turn = (a: number, b: number, c: number, d: number, e: number, f: number) =>
        (c - a) * (f - b) - (d - b) * (e - a)
      expect(
        lines.some(([a, b, c, d], i) =>
          lines
            .slice(0, i)
            .some(
              ([e, f, g, h]) =>
                turn(a, b, c, d, e, f) * turn(a, b, c, d, g, h) < 0 &&
                turn(e, f, g, h, a, b) * turn(e, f, g, h, c, d) < 0,
            ),
        ),
        smiles,
      ).toBe(true)
    }
    // A carbon with a charge has its hydrogens drawn in every drawing.
    expect(draw('CC=[CH-]').words).toContain(said)
    expect(draw('CC=C=C=N', { hydrogens: true }).words).toContain(
      'the sides of the ends of these double bonds are not known',
    )
    // Both parts are the same, so there is no side to know. And a sulfur is not flat.
    for (const smiles of ['CC(C)=N', 'NC(N)=N', 'C=N', 'CS(CC)(=O)=N', 'N=C=N', 'C/C=N/O', 'C=C', 'N=[N+]=[N-]'])
      expect(draw(smiles, { hydrogens: true }).words, smiles).not.toContain('not known')
  })
  test('a sulfur with a pair of electrons and no atom before it is refused', () => {
    // A hydrogen in the bracket of a first atom is the one from which one looks. In the place of it, the pair of electrons gives (R) for
    // [S@](C)(=O)CC, as C[S@@](=O)CC has. RDKit puts the pair last, and gives (S). So the source has two meanings.
    for (const smiles of ['[S@](C)(=O)CC', '[P@@](C)(CC)CCC', '[S@]1(=O)CCCC1C', 'CC.[S@](C)(=O)CC', '[Se@](C)(=O)CC'])
      expect(mistakeOf(smiles), smiles).toMatch(
        /^\w+ \d has @ and no atom before it, and programs do not agree on what that means\. Write another atom first, as in C\[S@]\(=O\)CC$/,
      )
    // All programs read these in the same way.
    for (const [smiles, letter] of [
      ['C[S@](=O)CC', 'S'],
      ['O=[S@](CC)C', 'S'],
      ['C[S@@](=O)CC', 'R'],
      ['[C@H](C)(O)CC', 'R'],
      ['C[P@](CC)CCC', 'R'],
    ] as const)
      expect(lettersOf(draw(smiles, { stereo: true }).words), smiles).toBe(letter)
  })
  test('bonds that cross give a warning', () => {
    expect(draw('CC1(C)[C@@H]2CC[C@@]1(C)C(=O)C2').warnings).toEqual([crossing])
    expect(draw('C1CC2CCC1C2').warnings).toEqual([])
  })
  test('hydrogen gas in one bracket is two atoms', () => {
    expect(draw('[HH]').html).toBe(draw('[H][H]').html)
    expect(draw('[HH]').words).toBe(draw('[H][H]').words)
    expect(plain(draw('[2HH]').formula)).toBe('1H2H')
    expect(plain(draw('[HH].O').formula)).toBe('H2 · H2O')
  })
  test('small letters that the library does not know get a true reason', () => {
    const reason = 'we cannot draw this ring with small letters. Write its double bonds, as in C1=CC=CC=C1'
    expect(mistakeOf('c1cc2cc3ccc(cc4ccc(cc5ccc(cc1n2)[nH]5)n4)[nH]3')).toBe(reason)
    expect(plain(draw('C1=CC2=CC3=CC=C(N3)C=C4C=CC(=N4)C=C5C=CC(=CC1=N2)N5').formula)).toBe('C20H14N4')
    for (const smiles of ['c1cccc1', 'n1cccc1'])
      expect(mistakeOf(smiles)).toContain('the small letters do not make an aromatic ring')
  })
  test('the edge of a mark goes around the number of the hydrogens', () => {
    for (const [smiles, mark] of [
      ['C[C@H](N)C(=O)O', '1-3'],
      ['NCC(=O)O', '1'],
      ['CC(N)C', '3'],
      ['NCCN', '1 4'],
    ] as const) {
      const { html } = draw(smiles, { mark })
      const bonds = [
        .../ubc-mol-mark" d="([^"]+)"/.exec(html)![1]!.matchAll(/M([\d.]+) ([\d.]+)L([\d.]+) ([\d.]+)/g),
      ].map((each) => each.slice(1).map(Number) as [number, number, number, number])
      const numbers = [...html.matchAll(/<text x="([\d.]+)" y="([\d.]+)" font-size="9">2</g)]
      expect(numbers.length, smiles).toBeGreaterThan(0)
      for (const [, x, y] of numbers)
        for (const right of [0, 5])
          for (const up of [0, 6.5]) {
            const [px, py] = [Number(x) + right, Number(y) - up]
            const far = Math.min(
              ...bonds.map(([ax, ay, bx, by]) => {
                const t = Math.min(
                  1,
                  Math.max(0, ((px - ax) * (bx - ax) + (py - ay) * (by - ay)) / ((bx - ax) ** 2 + (by - ay) ** 2)),
                )
                return Math.hypot(px - ax - t * (bx - ax), py - ay - t * (by - ay))
              }),
            )
            expect(far, smiles).toBeLessThan(11)
          }
    }
  })
})

test.describe('anything that a person can write', () => {
  test('never throws, is quick, and is safe to show', () => {
    test.setTimeout(240_000)
    let seed = 20261224
    const random = (most: number) => {
      seed = (Math.imul(seed, 1103515245) + 12345) >>> 0
      return Math.floor((seed / 2 ** 32) * most)
    }
    const signs = 'CNOPSFIBclnos[]()=#-+.123456%/\\@H:$*~!<>&" qé\u202e'
    render('C', { hydrogens: true, stereo: true })
    let drawn = 0
    let slowest = 0
    for (let i = 0; i < 6000; i++) {
      const good = molecules[random(molecules.length)]!.smiles
      const at = random(good.length)
      const sign = signs[random(signs.length)]!
      const smiles =
        i % 2
          ? good.slice(0, at) + [sign, '', sign + good[at]][random(3)] + good.slice(at + 1)
          : Array.from({ length: random(30) + 1 }, () => signs[random(i % 4 ? 26 : signs.length)]).join('')
      if (!smiles) continue
      const options = {
        hydrogens: !random(3),
        stereo: !random(2),
        colors: !random(2),
        mark: random(2) ? `${random(20)}-${random(20)} ${sign}` : '',
      }
      const start = performance.now()
      const made = render(smiles, options)
      if (performance.now() - start > 100) slowest = Math.max(slowest, timeOf(smiles, options))
      if ('mistake' in made) {
        expect(made.mistake.length, smiles).toBeGreaterThan(5)
        continue
      }
      drawn++
      expect([...notAllowed(made.html, 'molecule'), ...notAllowed(made.words!, 'molecule')], smiles).toEqual([])
      expect(partsOf(made.html), smiles).toBeLessThan(4000)
    }
    expect(drawn).toBeGreaterThan(500)
    expect(slowest).toBeLessThan(250)
  })
})
