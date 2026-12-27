// A number as a person types it. The page and the server read it with this, so both always agree.
// Never guess: what can mean two numbers is unclear, and what is not surely a number is not one.

export type Reading =
  { number: number; problem?: undefined } | { number?: undefined; problem: 'unclear' | 'not a number' }

/** No-break and thin spaces, which typeset pages have. */
const spaces = /[\u00a0\u2009\u202f]/g

/** One spelling for each sign: "3 × 10⁸" becomes "3e8". A power of ten with no number before it stays "10^8". */
const tidy = (typed: string) =>
  typed
    .trim()
    .replace(spaces, ' ')
    // NFKC lowers the raised signs. Only those of a power of ten: "3⁸" stays, and is not a number.
    .replace(/10([⁻⁺]?[⁰¹²³⁴-⁹]+)$/, (_, power: string) => '10^' + power.normalize('NFKC'))
    // Phones and word processors write an en dash for a minus. Typeset pages have the no-break hyphen.
    .replace(/[−–\u2011]/g, '-')
    .replace(/ *\^ */, '^')
    .replace(/ *[x×X*·⋅] *10\^/, 'e')

/** The sign, then a power of ten on its own, or a number that can have a power of ten. */
const parts = /^([-+]?)(?:10\^([-+]?\d+)|([\d., ]*)(?:[eE]([-+]?\d+))?)$/

/** A whole number, plain or in groups of three with one separator. Then decimals. */
const digitsOf = /^(\d*|[1-9]\d{0,2}([ ,.])\d{3}(?:\2\d{3})*)([.,]\d+)?$/

/** Reads what a person typed. Empty words are "not a number". */
export function readNumber(typed: string): Reading {
  const no = { problem: 'not a number' } as const
  // No number of a person is this long. The check is first, because the patterns are slow on very long words.
  const found = typed.trim().length <= 100 && parts.exec(tidy(typed))
  if (!found) return no
  const [, sign, alone, mantissa = '1', power = alone ?? '0'] = found
  const [all, whole = '', mark = '', rest = ''] = digitsOf.exec(mantissa) ?? []
  // The decimal mark is never the separator of the groups.
  if (all === undefined || rest[0] === mark) return no
  // "1,000" is a thousand in English and one in French. "0,125" can only be a decimal.
  if (rest[0] === ',' && rest.length === 4 && whole && whole.length < 4 && whole !== '0') return { problem: 'unclear' }
  const digits = whole.replace(/\D/g, '') + rest.replace(',', '.')
  const number = Number(`${sign}${digits}e${power}`)
  // Too big is Infinity and too small is 0. Both would be another number than the typed one.
  return Number.isFinite(number) && (number || !/[1-9]/.test(digits)) ? { number } : no
}

/** How people write it: "3 × 10⁸" for "3e8". Undefined when the words are already as people write them, or are not a number. */
export function writeNumber(typed: string): string | undefined {
  if (readNumber(typed).number === undefined) return
  const [, sign = '', alone, mantissa, power = alone] = parts.exec(tidy(typed)) ?? []
  if (power === undefined) return
  // The power stays text: a huge number would be written with an "e". Drop a plus, leading zeros and the minus of zero.
  // The minus has no digit at its place, so it becomes the raised minus.
  const up = power.replace(/^(?:\+|-(?=0+$))?(-?)0*(?=\d)/, '$1').replace(/./g, (digit) => '⁰¹²³⁴⁵⁶⁷⁸⁹'[+digit] ?? '⁻')
  const written = `${sign.replace('-', '−')}${mantissa ? `${mantissa} × ` : ''}10${up}`
  return written === typed.trim().replace(spaces, ' ') ? undefined : written
}
