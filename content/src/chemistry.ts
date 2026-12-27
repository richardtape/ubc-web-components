// What people write in `\ce` and `\pu`, and mhchem reads in another way. mhchem gives no message then: `\ce{SO4^-2}` had its 2 on the line,
// and `\pu{1,234.5 kg}` was 1,234 times 5 kg. So this changes the words before mhchem reads them.
import { Wrong } from './physics.ts'

type Warn = (warning: string) => void
type Token = { text: string; loc?: { start: number } }

// ---- What a chemist knows

/** Metals with no ion of two atoms, so `Ca2+` is Ca²⁺. `Na2+` stays as mhchem reads it. */
const metal =
  /^(?:A[glu]|B[aei]|C[adeoru]|Eu|Fe(?:SCN|NCS)?|G[ad]|H[fg]|I[nr]|L[an]|M[gno]|N[bdip]|Os|P[bdtu]|R[aehu]|S[cmnr]|T[ahil]|[UVWY]|Z[nr])$/
/** Before these digits, nothing else that can have an index: `ATP4-`, `HA2-`, `MgY2-`, `S2-`. */
const onlyCharge =
  /^(?:[MXL]|(?:H\d?)?A|(?:H\d?|M|[A-Z][a-z])?Y|(?:H\d?|[A-Z][a-z])?(?=[A-Z]*[ADEGMT])[A-Z]{2,}[APD])\d[+-]$|^(?:(?:Si|Ge)4|(?:As|Sb)[35])\+$|^(?:(?:Se?|Te)2|P3)-$|1[+-]$/
/** Known ions whose digit counts atoms. Carbon with hydrogen is one too, and what ends in hydrogen. */
const known =
  /^(?:(?:H|He|Li|Na|K|N|F|Cl|Br|I)2[+-]|(?:H|N|O|Br|I)3[+-]|NO[23][+-]|CO2-|O2\+|(?:Mn|Cl|Br|I|Re|Tc|HS|H2P|HC2|HCr)O4-|(?:Cl|Br|I|HC|HS|H2P|Bi|V)O3-|(?:Cl|Br|I|HC?|HS|H2P|P|Al|B|V|U)O2[+-]|BF4-|(?:P|As|Sb)(?:F|Cl)6-|(?:Al|Fe|Au|Ga|B|I)(?:Cl|Br|I|F)4-|PCl4\+|(?:Cu|Ag|Au|I)(?:Cl|Br|I)2-|HF2-|SnCl3-|AlH4-|(?:Al|B)\(OH\)4-|(?:Fe|Al|Cr)\(OH\)2\+|(?:Ag|Cu)\(NH3\)2\+|(?:Ag|Au)\(CN\)2-)$|C(?![a-z]).*H|(?:^O?|[^a-zO]|[^a-z]O)H\d[+-]$/
/** What loses one electron, and what always has a plus. After them, `+Cl-` can be an ion or a sum. */
const cation = /^(?:H|Li|Na|K|Rb|Cs|Ag)$/
const isLoser = (word: string) => cation.test(word) || metal.test(word)
const alwaysPlus = /^(?:NH4|H3O|H3N)$|.NH3$/
/** What is common with one minus. In `OH-->H2O` the first sign is the charge, and in `H2O-->H2` there is none. */
const anion =
  /^(?:e|F|Cl|Br|I|I3|N3|OH|HO|HS|SH|S?CN|[NO]C[NOS]|NH2|NO3|BiO3|MnO4|[A-Za-z\d()]*COO|[A-Za-z\d()]+CO2|C2H3O2|HC2O4|OAc|AcO|CH3O|C2H5O|RO|(?:Cl|Br|I)O[34]?|O(?:Cl|Br|I)|HCO3|HSO[34]|H2PO4|BF4|PF6|Al(?:Cl4|\(OH\)4))$/
/** What is common with a minus and without it. */
const unsure = /^(?:H|O|S2|[NH]O2|ClO2|.*\])$/
/** With no arrow, a plus after these is a charge when a minus follows: `Na+Cl-`, but not `HF+OH-`. */
const ofSalt = /^[A-Z][a-z]?$|[^C][NP]2?$|.NH[23]?$|\)3C$|\]$/
const inSalt = /^(?:BF4|[AP]s?F6|SbF6|PCl6|ClO4|AlCl4)/
/** `SO42-`: the first digit counts atoms, and the second one is the charge. */
const twoDigits = /(?:(?:O[2-8]|(?:F|Cl|Br|I)[46])[2-4]-|\)[2-9][2-4][+-]|(?:Hg|UO)22\+|^[SC]22-)$/

// ---- Parts of the words. Each one reads from its place on, and none reads the same signs again and again.

const space = /[\s~&]+|\\\\|\\[\s,;:!]|\\q?quad(?![a-zA-Z])/y
const arrow =
  /<=>>|<<=>|<[-=]+>|<-|[-=]+>|[→⟶⇌⇄↔⇒]|\\(?:long)?(?:left)?rightarrow(?![a-z])|\\rightleftharpoons|\\to(?![a-zA-Z])/y
/** What a reaction has: an arrow, or an `=` that is no bond. */
const sides = /[-=]>|<-|[→⟶⇌⇄↔⇒]|\\(?:long)?(?:left)?rightarrow|\\rightleft|\\to(?![a-zA-Z])|=[\s\d]|\s=/
/** What can stand after a charge. */
const end = new RegExp(
  String.raw`$|${space.source}|[;,)\]}|/+=<*]|-+>|(?:_\{?)?\((?:[a-z]{1,3}[,)]|[\d.]+ ?m?M\))|[.:](?:\s|$)`,
  'y',
)
const manySigns = new RegExp(`(?:\\+{2,3}|-{2,3})(?=${end.source})`, 'y')
const nextPart = /(?!\\(?:bond|cdot|times|hyphen))[A-Za-z\d([{^_$\\…]|\.\.\./y
const shell = /\d[spdf](?![a-zA-Z])/y
const ofShell = /[spdf](?![a-zA-Z])/y

const refuse = (part: string): never => {
  throw new Wrong(
    `it has ${part.slice(-20)}, which can have two meanings. Write a charge with ^, and put a space at each side of a plus, as in \\ce{SO4^2- + 2H^+}`,
  )
}

const hasCharge = (words: string) =>
  /(?:[\w)\]}]|\^\d*)[+-](?=[+\s)\]]|\([a-z]|[-=]>|<|$)|\^\{?\d*[+-]|[⁺⁻]/.test(words)

/** Reads each `-->`. The first sign can be a charge, and the others are an arrow that somebody typed with more signs. */
const readArrows = (words: string, warn: Warn) =>
  words.replace(/(\^\d*|(?<![\w()[\]])[\w()[\]]+|(?<![\w()[\]<-]))--+>/g, (all, before: string, at: number) => {
    const word = before.replace(/^\d+/, '')
    const name = word.slice(-20)
    if (!word) return `${before}->`
    const left = words.slice(0, at)
    const others = () => hasCharge(`${left}${before} ${words.slice(at + all.length)}`.replace(/--+>/g, ' '))
    if (/^\^|\]\d$/.test(before) || anion.test(word) || twoDigits.test(`${word}-`)) {
      if (anion.test(word) && word !== 'e' && !others())
        warn(`has ${name}-->, which is read as a charge and an arrow. For an arrow alone, write ->.`)
      return `${before}- ->`
    }
    // `HA+B-->A-+HB` and `Mg2++O2-->MgO` have another charge.
    if (
      unsure.test(word) ||
      (/^(?:[A-Z]|Nu)$/.test(word) && others()) ||
      (word === 'O2' && hasCharge(left.replace(/[^]*[>→⇌]|[+-]?\s*$/g, '')))
    )
      refuse(`${word}-`)
    // After a state, such as `(l)`, there is no charge.
    if (!/\([a-z]+\)$/.test(word))
      warn(`has --> after ${name}, which is read as an arrow. A charge needs ^-, as in \\ce{OH^- -> A}.`)
    return `${before}->`
  })

type Last = 'start' | 'atom' | 'digits' | 'close' | 'charge' | 'state'

/** Reads the words of `\ce` from the first to the last, and writes them so that mhchem reads them right. `charges` gets each charge that had no `^`. */
function reactions(words: string, charges: string[], hasSides: boolean, warn: Warn): string {
  let made = ''
  let at = 0
  /** The formula up to here, with no number before it, and what its last part is. */
  let word = ''
  let last = 'start' as Last
  const open: { before: string; isChain: boolean }[] = []
  const is = (part: RegExp, from = at) => {
    part.lastIndex = from
    return part.test(words)
  }
  const take = (part: RegExp) => {
    part.lastIndex = at
    const found = part.exec(words)
    if (found) at = part.lastIndex
    return found
  }
  const start = (text: string) => {
    made += text
    word = ''
    last = 'start'
  }
  const add = (text: string, kind: Last, name = text) => {
    made += text
    word += name
    last = kind
  }
  /** A charge, or the numbers before an isotope. */
  const up = (text: string) => {
    if (word) add(text, 'charge', '')
    else start(text)
  }
  const charge = (text: string) => {
    charges.push(text)
    add(`^{${text}}`, 'charge', '')
  }
  const unclear = (from: number) => refuse(word + /^\S*?(?=\s|[-=]?>|<|$)/.exec(words.slice(from, from + 12))![0])
  /** A group from its first sign to its last. Nothing in it is read. */
  const group = (closing: string) => {
    const from = at++
    for (let depth = 0; at < words.length; at++) {
      const sign = words[at]
      if (sign === '\\') at++
      else if (!depth && sign === closing) break
      else if (sign === '{') depth++
      else if (sign === '}') depth--
    }
    return words.slice(from, ++at)
  }
  /** What stands after a plus: its number, its formula, and whether that has a minus. */
  const following = (from = at) => {
    const [, count, text = ''] = /^\s*([\d./]*)((?:(?!->)[^\s+<>=|;,])*)/.exec(words.slice(from))!
    return {
      count,
      text,
      hasMinus: (text.startsWith('[') ? /\][\d^{]*-/ : /-(?:\}|[)\]]\d*|\d)?(?:\([a-z]{1,3}\))?[.:]?$/).test(text),
    }
  }

  /** `X+ Y` in a reaction, where the plus has lost its space. */
  const isSum = (name: string, from: number) =>
    hasSides &&
    /^\s+[A-Z\d]/.test(words.slice(from, from + 9)) &&
    !isLoser(name) &&
    !alwaysPlus.test(name) &&
    !name.endsWith('N') &&
    !following(from).hasMinus

  while (at < words.length) {
    const from = at
    let found: RegExpExecArray | null
    // `SO4 2-`
    if (/atom|digits|close/.test(last) && (found = take(/\s([1-7][+-])(?=$|[\s,;)\]]|->)/y))) {
      charge(found[1]!)
      continue
    }
    if ((found = take(space))) {
      start(found[0])
      continue
    }
    if ((found = take(arrow))) {
      start(
        found[0]
          .replace(/^[-=]+>$/, '->')
          .replace(/^<=+>$/, '<=>')
          .replace(/^<--+>$/, '<-->'),
      )
      // In `->[Al(OH)4]-` the brackets are a formula.
      if (is(/\[(?:[^[\]]*\](?:\^|\d?[+-](?![A-Z\d]))|[A-Z][a-z]?\([^[\]]*\]$)/y)) made += ' '
      else
        while (is(/[CTM]?\[/y)) {
          const [kind] = take(/[CTM]?/y)!
          const label = group(']')
          made +=
            kind +
            (/[TM]/.test(kind) || !label.endsWith(']')
              ? label
              : `[${reactions(label.slice(1, -1), charges, false, warn).replace(/^(\d)\. /, '\\text{$1. }')}]`)
        }
      continue
    }
    if ((found = take(/\$[^$]*\$/y))) {
      add(found[0], 'atom', '$')
      continue
    }
    if ((found = take(/\\[a-zA-Z]+\s*/y))) {
      let all = found[0]
      // `\bar\nu` has no braces.
      const letter = /^\\(?:bar|hat|vec|dot|tilde|overline)\s*$/.test(all) && take(/\\?[a-zA-Z]+/y)
      if (letter) all = `${all.trim()}{${letter[0]}}`
      while (words[at] === '{') all += group('}')
      add(all, 'atom', '\\')
      continue
    }
    if ((found = take(/\\[^]/y))) {
      start(found[0])
      continue
    }

    // An excited state
    if (last === 'charge' && take(/\*(?=$|[\s+<)\]-])/y)) {
      made += '^{*}'
      continue
    }

    // Above and below the line
    if ((found = take(/[_^](?=\{)/y))) {
      const [sign] = found
      const inside = group('}')
      if (sign === '^' && /[+-]/.test(inside)) up(sign + inside)
      else {
        add(sign + inside, 'digits', sign === '^' ? sign : word && inside.slice(1, -1))
        if (sign === '^' && is(shell)) start(' ')
      }
      continue
    }
    if ((found = take(/\^(?:([+-]\d+)|\d*[+-])/y))) {
      const isFirst = !!found[1]
      if (
        word &&
        is(/[A-Z\d[(e]/y) &&
        !is(end) &&
        (isFirst || (hasSides && (/^[\de]/.test(words.slice(at, at + 1)) || !following().hasMinus)))
      )
        unclear(from)
      up(isFirst ? `^{${found[1]}}` : found[0])
      continue
    }
    if ((found = take(/\^([IVX]{2,})/y))) {
      add(`^{${found[1]}}`, 'digits', '^')
      continue
    }
    if ((found = take(/\^(\d+)/y))) {
      let count = found[1]!
      const isShell = count.length > 1 && is(ofShell)
      if (isShell) {
        at--
        count = count.slice(0, -1)
      }
      add(`^${isShell ? `{${count}}` : count}`, 'digits', '^')
      if (isShell) start(' ')
      continue
    }
    // The arrow of a gas, with no space before it.
    if (take(/\^(?=$|[\s,;)\]])/y)) {
      start(!from || /[\s(]/.test(words[from - 1]!) ? '^' : ' ^')
      continue
    }
    if ((found = take(/\^[.*']|[⁰¹²³⁴-⁹]*[⁺⁻]/y))) {
      up(found[0])
      continue
    }
    if ((found = take(/[⁰¹²³⁴-⁹₀-₉]+/y))) {
      add(found[0], 'digits', found[0].normalize('NFKD'))
      continue
    }
    if ((found = take(/_(\([a-z]{1,3}\))/y))) {
      add(`_{${found[1]}}`, 'state', '')
      continue
    }
    const mark = word && take(/_(?=\d)/y) ? '_' : ''
    if (!mark && (found = take(/_(?:[+-]?\d+|[^\\${\s])/y))) {
      add(found[0], 'digits', word && found[0].slice(1))
      continue
    }

    // Numbers
    if (!word && (found = take(/(\d[spdf])(?![a-zA-Z])(\d*)/y))) {
      let [, name = '', count = ''] = found
      if (count && is(ofShell)) {
        at--
        count = count.slice(0, -1)
      }
      if (Number(count) > 14) unclear(from)
      add(name + (count && `^{${count}}`), count ? 'digits' : 'atom', name)
      if (is(shell)) start(' ')
      continue
    }
    if (!word && (found = take(/(?:d(\d?))?sp([23])(?:d(\d?))?(?![\w^(])/y))) {
      const index = (count = '') => count && `^{${count}}`
      const [all, before, count, after] = found
      add(
        `${all.startsWith('d') ? 'd' : ''}${index(before)}sp${index(count)}${after === undefined ? '' : 'd'}${index(after)}`,
        'digits',
        'sp',
      )
      continue
    }
    if (!word && (found = take(/(\d+(?:\.\d+)?)(?:[eE]|\s*[x×]\s*10\^\{?)([+-]?\d+)\}?(?=\s|$)/y))) {
      start(`${found[1]} \\times 10^{${found[2]}}`)
      continue
    }
    if (!word && (found = take(/\d+(?:[.,/]\d+)*/y))) {
      start(found[0])
      continue
    }
    if ((found = take(/\d+n[+-]\d+/y))) {
      add(`_{${found[0]}}`, 'digits')
      continue
    }
    if ((found = take(/\d+/y))) {
      const [count] = found
      const isOne = count.length === 1
      // `[Ar]3d10`
      if (isOne && !mark && word.endsWith(']') && is(ofShell)) {
        at--
        start(' ')
        continue
      }
      const sign = words[at]!
      const all = word.replaceAll('^', '') + count + sign
      const isMetal =
        isOne &&
        sign === '+' &&
        (metal.test(word) || word === 'M' || (/^(?:Si|Ge|As|Sb)$/.test(word) && onlyCharge.test(all)))
      const isClosed = isOne && word.endsWith(']')
      if (/[+-]/.test(sign) && is(end, at + 1)) {
        const isSpaced = sign === '+' && isSum(word + count, at + 1)
        const atoms =
          isMetal || isClosed || (isOne && !isSpaced && onlyCharge.test(all))
            ? ''
            : count.length === 2 && twoDigits.test(all)
              ? count[0]!
              : null
        if (atoms !== null) {
          at++
          if (atoms) add(mark + atoms, 'digits', atoms)
          charge(count.slice(-1) + sign)
          continue
        }
        // `C4H10+` is an ion, and `C12H22O11+ H2O ->` has no charge.
        if (!isOne && !/C(?![a-z])\d*(?:H|$)/.test(word) && !isSpaced) refuse(all)
        // Superoxide is real, and the author can mean the oxide ion.
        if (isOne && !isSpaced && !known.test(all)) {
          const name = all.replace(/[^\w()+-]/g, '').slice(-20)
          const read = name
            .replace(/\d/g, (each) => '₀₁₂₃₄₅₆₇₈₉'[Number(each)]!)
            .replace('+', '⁺')
            .replace(/-$/, '⁻')
          warn(
            `has ${name}, which is read as ${read}. For ${all === 'O2-' ? 'the oxide ion' : `a charge of ${count}${sign.replace('-', '−')}`}, write ${name.slice(0, -2)}^${count}${sign}.`,
          )
        }
      } else if (isMetal && words[at + 1] === '-') {
        at++
        charge(`${count}+`)
        continue
      } else if (isOne && sign === '+' && (isMetal || isClosed || /^(?:Li|Na|K)$/.test(word)) && is(nextPart, at + 1)) {
        const next = following(at + 1)
        if ((!isMetal && !isClosed) || (hasSides && !isClosed) || next.count || !next.hasMinus) unclear(at - 1)
        at++
        charge(`${count}+`)
        continue
      }
      add(mark + count, 'digits', count)
      continue
    }

    // `SO4--` and `Ca++`, but not `H++ OH-`
    if (
      word &&
      !cation.test(word) &&
      last !== 'charge' &&
      last !== 'state' &&
      is(manySigns) &&
      (words[at] === '-' || metal.test(word) || word.endsWith(']'))
    ) {
      const [signs] = take(manySigns)!
      if (signs.startsWith('+') && is(/\s+[A-Za-z\d([\\$^]/y)) unclear(from)
      charge(`${signs.length}${signs[0]}`)
      continue
    }
    if (take(/\+/y)) {
      if (!word) {
        made += '+'
        continue
      }
      const isIon = last === 'charge' || last === 'state'
      // `Ca+2`, but not `Ca+2H2O`
      if (!isIon && is(/\d(?!\/|\s?(?:[A-Z[]|\([A-Z]))/y) && is(end, at + 1)) {
        charge(`+${words[at++]}`)
        continue
      }
      const hasMore = is(/\s+[A-Za-z\d([\\$^]/y)
      if (is(end)) {
        // `N2+ 3H2 -> 2NH3`
        if (hasMore && (isIon || (last !== 'close' && isSum(word, at)))) start(' +')
        else {
          made += !isIon && is(/\+|\([\d.]/y) ? '^{+}' : '+'
          last = 'charge'
        }
        continue
      }
      if (!is(nextPart)) {
        made += '+'
        last = 'charge'
        continue
      }
      if (!isIon) {
        const { count, text, hasMinus } = following()
        const isClosed = word.endsWith(']')
        const isAlways = alwaysPlus.test(word)
        const isPair = hasMinus && !count
        if (
          (/^e\^?\{?-/.test(text) && isLoser(word)) ||
          ((cation.test(word) || /.NH$|\)3C$/.test(word)) && hasMinus && (hasSides || count)) ||
          (hasSides && isAlways) ||
          (isClosed && !isPair && !text.startsWith('[') && (hasSides || hasMinus))
        )
          unclear(from)
        if (isClosed ? isPair : !hasSides && (isAlways || (isPair && (ofSalt.test(word) || inSalt.test(text))))) {
          made += '+'
          last = 'charge'
          continue
        }
      }
      start(' + ')
      continue
    }
    if (take(/-/y)) {
      if (word && /digits|close/.test(last) && is(/\d/y) && is(end, at + 1)) {
        charge(`-${words[at++]}`)
        continue
      }
      if (!word || !is(end)) {
        start('-')
        continue
      }
      if (last !== 'charge' && is(/[)\]]/y) && open.at(-1)?.isChain) {
        start('\\bond{-}')
        continue
      }
      made += last === 'charge' || is(/$|[\s,;\]}/_]|\([a-z]/y) ? '-' : '^{-}'
      last = 'charge'
      continue
    }

    // Names and brackets
    if ((found = take(/\([a-z]{1,3}(?:,[^()]*)?\)(?![\d_])/y))) {
      add(found[0], 'state')
      continue
    }
    if (last === 'charge' || last === 'state') word = ''
    if ((found = take(/[[(]/y))) {
      open.push({ before: word + found[0], isChain: words[at] === '-' })
      start(found[0])
    } else if ((found = take(/[\])]/y))) {
      word = (open.pop()?.before ?? '') + word
      add(found[0], 'close')
    } else if (words[at] === '{') add(group('}'), 'atom', '{')
    else if ((found = take(/[A-Z][a-z]?/y))) {
      if (/^[a-z]$/.test(word)) word = '' // the number of `nH2O`
      add(found[0], 'atom')
    } else if ((found = take(/[a-zα-ωΑ-Ω']+/y))) add(found[0], 'atom')
    // mhchem makes the dot of a radical of a stop.
    else if (last === 'charge' && take(/\.$/y)) start('\\text{.}')
    else start(words[at++]!)
  }
  return made
}

/** A formula in a unit, such as `H2` in `mol H2`. It would be a henry with a power. */
const isFormula = (word: string) =>
  /^(?:[HONFIPS]|Cl|Br)[2-9]$/.test(word) ||
  (/^[A-Z(][A-Za-z\d()]*$/.test(word) &&
    /\d/.test(word) &&
    /[A-Z].*[A-Z]/.test(word) &&
    !/^[GM](?:Pa|Hz|[A-Z])\d$/.test(word))
const inUnits: [RegExp, string][] = [
  [/±/g, '\\pm '],
  [/(\d)\s+[eE](?=[+-]?\d)/g, '$1e'],
  [/(\d)\s*--\s*(?=\d)/g, '$1-'],
  [/([x×*]\s*10)(?=[+-]\d)/g, '$1^'],
]
/** A power on a sign that is no unit: mhchem did not see that a number goes on. */
const lost = /(?:[/:,;=±]|\\\$)\^\{/

/** The words between the braces. A space can be missing in the tokens, and then their places show it. */
export function wordsOf(tokens: Token[]): string {
  let words = ''
  let at = tokens.at(-1)?.loc?.start ?? 0
  for (const { text, loc } of [...tokens].reverse()) {
    if (loc && loc.start > at) {
      words += ' '
      at = loc.start
    }
    words += text
    at += text.length
  }
  return words
}

/** Gives `read`, which is mhchem, words that it reads as people do. */
export function chemistry(name: string, words: string, read: (words: string) => string, warn: Warn): string {
  const isUnit = name === '\\pu'
  // mhchem reads the rest again after each one.
  if (isUnit && words.split('/').length > 50) throw new Wrong('it has too many units under each other')
  const commas: string[] = []
  const charges: string[] = []
  let own = words.replace(/[−–—‐]/g, '-')
  let sign = ''
  if (isUnit) {
    if (own.split(/[\s/*.·⋅]+/).some(isFormula))
      throw new Wrong('it has a formula in \\pu. Write \\pu{5.0 g} \\ce{H2O}')
    own = own
      .replace(/^\s*([≈~≤≥])\s*/, (_, first: string) => {
        sign = first === '~' ? '{\\sim}' : `{${first}}`
        return ''
      })
      // The groups of `1.602 176 634e-19`. mhchem makes them again.
      .replace(/\.\d{3}(?: \d{3})* \d{1,3}(?=[eE\s]|$)/g, (all) => all.replaceAll(' ', ''))
    for (const [from, to] of inUnits) own = own.replace(from, to)
  } else own = reactions(readArrows(own, warn), charges, sides.test(own), warn)
  const all = [...new Set(charges)]
  if (all.length)
    warn(
      `has the charge${all[1] ? 's' : ''} ${all.join(', ')} with no ^. Write ${all[1] ? 'each one' : 'it'} as in \\ce{Ca^2+}.`,
    )
  // mhchem knows only a comma for a decimal point. The commas of thousands come back after it.
  const text = own.replace(
    isUnit ? /(?<![\d.,])[1-9]\d{0,2}(?:(?:,| |\\,)\d{3})+(?!\d)/g : /(?<![\d.,])[1-9]\d{0,2}(?:,\d{3})+(?!\d)/g,
    (all) => {
      if (all.includes(',') && !all.includes('\\')) commas.push(all)
      return all.replace(/\D+/g, '')
    },
  )
  let made = sign + read(text)
  for (const each of commas) {
    const parts = each.split(',')
    made = made.replace(
      new RegExp(String.raw`(?<!\d)${parts.join(String.raw`(?:\\mkern2mu )?`)}(?!\d)`, 'g'),
      parts.join('{,}'),
    )
  }
  if (isUnit && lost.test(made)) throw new Wrong('it has a number that \\pu does not know. Write the number before it')
  return made
}
