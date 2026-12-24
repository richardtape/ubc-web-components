// What people write in `\ce` and `\pu`, and mhchem reads in another way. mhchem gives no message then: `\ce{SO4^-2}` had its 2 on the line,
// and `\pu{1,234.5 kg}` was 1,234 times 5 kg. So this changes the words before mhchem reads them.
import { Wrong } from './physics.ts'

type Token = { text: string; loc?: { start: number } }

/** The end of a formula, or of its charge. */
const end = String.raw`(?=$|[\s,;)\]}|/]|->|<|\([a-z])`
/** Metals with no ion of two atoms, so `Ca2+` is Ca²⁺. `O2-`, `S2-` and `Na2+` stay as mhchem reads them. */
const metals = 'Mg|Ca|Sr|Ba|Al|Zn|Fe|Cu|Ni|Co|Mn|Cr|Pb|Sn|Cd|Hg'
/** The third one says that it is a charge, and the developer hears about it. */
const inChemistry: [RegExp, string, true?][] = [
  // In `OH-->H2O` the first one is the charge.
  [/(?<=\s|^)(?:--+|=+)>/g, '->'], [/(?<=[^\s<]-)(?=->|<[-=])/g, ' '],
  // A sum with no spaces: `N2+3H2->2NH3`, but not `Na+Cl-`.
  [/(?<=\+|\([a-z]{1,3}\))\+(?=[\dA-Z[])|(?<=[\w)\]])(?<!\^\d*)\+(?=\d+\s?(?:[A-Z[]|\([A-Z])|[A-Z][\w()]*(?:$|[\s+<]|->|\^(?!\d*-)))/g, ' + '],
  // A charge: `Ca+2`, `SO4-2`, `Ca2+` and `[Fe(CN)6]4-`. `U-235` and `O2-` stay.
  [new RegExp(String.raw`(?<=[A-Z][a-z]?\d?|[)\]]\d?)\+(\d)${end}`, 'g'), '^{+$1}', true],
  [new RegExp(String.raw`(?<=[A-Z][a-z]?\d|[)\]]\d?)-(\d)${end}`, 'g'), '^{-$1}', true],
  [new RegExp(String.raw`((?<![A-Za-z])(?:${metals})(?=\d\+)|\])([2-6][+-])${end}`, 'g'), '$1^{$2}', true],
  [/\^([+-]\d+|[IVX]{2,})/g, '^{$1}'],
  // The arrow of a gas, with no space before it.
  [/(\S)\^(?=$|[\s,;)\]])/g, '$1 ^'],
  [/_(\([a-z]{1,3}\))/g, '_{$1}'],
  [/([A-Z][a-z]?)(\d+n[+-]\d+)/g, '$1_{$2}'],
  // Electrons: `[Ar]3d10 4s1`
  [/\](?=\d[spdf]\d)/g, '] '], [/(?<![\w^_{])(\d[spdf])(\d+)/g, '$1^{$2}'],
  [/(\d)[eE]([+-]?\d+)(?=\s|$)/g, '$1 \\times 10^{$2}'],
  // The number of a step over an arrow.
  [/\[(\d)\. /g, '[\\text{$1. }'],
]
const inUnits: typeof inChemistry = [[/±/g, '\\pm '], [/(\d)\s+[eE](?=[+-]?\d)/g, '$1e'], [/(\d)\s*--\s*(?=\d)/g, '$1-'], [/([x×*]\s*10)(?=[+-]\d)/g, '$1^']]
/** A power on a sign that is no unit: mhchem did not see that a number goes on. */
const lost = /(?:[/:,;=±]|\\\$)\^\{/

/** The words between the braces. A space can be missing in the tokens, and then their places show it. */
export function wordsOf(tokens: Token[]): string {
  let words = ''
  let at = tokens.at(-1)?.loc?.start ?? 0
  for (const { text, loc } of [...tokens].reverse()) {
    if (loc && loc.start > at) { words += ' '; at = loc.start }
    words += text
    at += text.length
  }
  return words
}

/** Gives `read`, which is mhchem, words that it reads as people do. */
export function chemistry(name: string, words: string, read: (words: string) => string, warn: (warning: string) => void): string {
  const isUnit = name === '\\pu'
  const commas: string[] = []
  // mhchem knows only a comma for a decimal point. The commas of thousands come back after it.
  const text = (isUnit ? inUnits : inChemistry).reduce((all, [from, to, isCharge]) => {
    const charge = isCharge && all.match(from)?.[0].replace(/^[^+-]*?(?=[\d+-]+$)/, '')
    if (charge) warn(`has the charge ${charge} with no ^. Write it as in \\ce{Ca^2+}.`)
    return all.replace(from, to)
  }, words)
    .replace(isUnit ? /(?<![\d.,])[1-9]\d{0,2}(?:(?:,| |\\,)\d{3})+(?!\d)/g : /(?<![\d.,])[1-9]\d{0,2}(?:,\d{3})+(?!\d)/g, (all) => {
      if (all.includes(',') && !all.includes('\\')) commas.push(all)
      return all.replace(/\D+/g, '')
    })
  let made = read(text)
  for (const each of commas) {
    const parts = each.split(',')
    made = made.replace(new RegExp(String.raw`(?<!\d)${parts.join(String.raw`(?:\\mkern2mu )?`)}(?!\d)`, 'g'), parts.join('{,}'))
  }
  if (isUnit && lost.test(made)) throw new Wrong('it has a number that \\pu does not know. Write the number before it')
  return made
}
