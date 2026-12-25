// Compares what a person sent with the right answers. server.js uses it. Each part is one field: see `partsOf` there.
import { readNumber } from 'ubc-web-components'

/** Typed words. Capitals, the kind of apostrophe, and more spaces do not count. An accent counts, and 10² is not 102. CO2 is CO₂, because keyboards have no ₂. */
const tidyWords = (words) => words.normalize('NFC').replace(/[₀-₉]/g, (digit) => digit.normalize('NFKC')).replace(/['‘’`´ʼ]/g, '’').replace(/\s+/g, ' ').trim().toLowerCase()

/**
 * Typed units. m², m2 and m^2 are the same, and so are the dots of N·m. Capitals count, because mW is not MW.
 * The author lists each other spelling, such as J and joules, or m/s and m s⁻¹.
 */
const tidyUnit = (unit) => unit.replace(/[º˚]/g, '°').normalize('NFKC').replace(/° +/g, '°').replace(/ *\^ */g, '').replace(/[−–‐‑]/g, '-').replace(/\s*[·⋅•∙*]\s*/g, '·').replace(/\s*[/∕⁄]\s*/g, '/').replace(/\s+/g, ' ').trim()

/** Whether a number is equal, or near enough. A computer has 3.232 - 3.2 a little over 0.032. So with `near`, the smallest part more is right too. */
function isNear(typed, right, near = 0) {
  const [given, wanted] = [readNumber(typed).number, readNumber(String(right)).number]
  return given === wanted || (near > 0 && Math.abs(given - wanted) <= Math.abs(wanted) * (near + 4 * Number.EPSILON))
}

/** Marks the parts of one question: { isRight, answer } for each part. `answer` is the right one to show. */
export function mark(parts, values) {
  const { pairs, near } = parts[0]
  if (!pairs) return parts.map(({ reads, right, near }, i) => ({
    isRight: right.some((each) => reads === 'number' ? isNear(values[i], each, near) : reads === 'words' ? tidyWords(each) === tidyWords(values[i]) : each === values[i]),
    answer: right[0],
  }))
  // A number and its unit belong together. Take the pair where both are right, else the one with this number, else the one with this unit.
  const fits = pairs.map(([number, unit]) => ({ number, unit, hasNumber: isNear(values[0], number, near), hasUnit: tidyUnit(unit) === tidyUnit(values[1]) }))
  const best = fits.find(({ hasNumber, hasUnit }) => hasNumber && hasUnit) ?? fits.find(({ hasNumber }) => hasNumber) ?? fits.find(({ hasUnit }) => hasUnit) ?? fits[0]
  return [{ isRight: best.hasNumber, answer: best.number }, { isRight: best.hasUnit, answer: best.unit }]
}

/** Stops the server at its start when nobody can give a right answer, or send the quiz. Else each person would find it, and you would not. */
export function check({ id, kind, shared }, parts) {
  const stop = (value, why) => { throw new Error(`The question "${id}" has ${why}: ${JSON.stringify(value)}.`) }
  // A browser takes spaces away: it sends "less" for "less ".
  const isWords = (value) => typeof value === 'string' && value !== '' && value === value.trim() && !/[\t\n\f\r]| {2}/.test(value)
  const checkNumber = (value, near) => {
    if (readNumber(String(value)).problem) stop(value, 'a right answer that is not one clear number')
    if (near && !readNumber(String(value)).number) stop(value, '`near` with this right number, and a part of 0 is 0. Leave `near` out')
  }
  const checkWords = (value, choices) => {
    if (choices && !choices.includes(value)) stop(value, 'a right answer that is not one of its choices')
    if (!isWords(value)) stop(value, 'a right answer that is not words, or has a space too many')
  }
  for (const { pairs, right, choices, reads, near = 0 } of parts) {
    for (const each of choices ?? []) if (!isWords(each)) stop(each, 'a choice that is not words, or has a space too many')
    if (!(Number.isFinite(near) && near >= 0)) stop(near, '`near` that is not a number from 0')
    const all = pairs ?? right
    if (!all.length) stop(all, 'no right answer')
    for (const each of all) {
      if (!pairs) reads === 'number' && !choices ? checkNumber(each, near) : checkWords(each, choices)
      else if (!Array.isArray(each) || each.length !== 2) stop(each, 'a right answer that is not a pair of a number and its unit')
      else {
        checkNumber(each[0], near)
        checkWords(each[1], parts[1].choices)
      }
    }
  }
  const partners = parts.map(({ right }) => right?.[0])
  const twice = partners.find((each, i) => partners.indexOf(each) !== i)
  if (kind === 'match' && !shared && twice) stop(twice, 'one partner for two lines, and no `shared`')
}
