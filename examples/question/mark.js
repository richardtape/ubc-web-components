// Compares what a person sent with the right answers. server.js uses it. Each part is one field: see `partsOf` there.
import { readNumber } from 'ubc-web-components'

/** Typed words. Capitals, the kind of apostrophe, and more spaces do not count. An accent counts, and 10² is not 102. */
const tidyWords = (words) => words.normalize('NFC').replace(/['‘’`´ʼ]/g, '’').replace(/\s+/g, ' ').trim().toLowerCase()

/**
 * Typed units. m², m2 and m^2 are the same, and so are the dots of N·m. Capitals count, because mW is not MW.
 * The author lists each other spelling, such as J and joules, or m/s and m s⁻¹.
 */
const tidyUnit = (unit) => unit.normalize('NFKC').replace(/ *\^ */g, '').replace(/[−–‐‑]/g, '-').replace(/\s*[·⋅•∙*]\s*/g, '·').replace(/\s*\/\s*/g, '/').replace(/\s+/g, ' ').trim()

/** Whether a number is near enough. A computer has 3.232 - 3.2 a little over 0.032. So a very small part more is right too. */
function isNear(typed, right, near = 0) {
  const wanted = readNumber(String(right)).number
  return Math.abs(readNumber(typed).number - wanted) <= Math.abs(wanted) * (near + 1e-12)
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

/** Stops the server at its start when nobody can give a right answer. Else each person would get a wrong mark, and nobody would know why. */
export function check({ id }, parts) {
  const stop = (value, why) => { throw new Error(`The question "${id}" has ${why}: ${JSON.stringify(value)}.`) }
  const isWords = (value) => typeof value === 'string' && value.trim() !== ''
  const checkNumber = (value) => { if (readNumber(String(value)).problem) stop(value, 'a right answer that is not one clear number') }
  const checkWords = (value, choices) => {
    if (!isWords(value)) stop(value, 'a right answer that is not words')
    if (choices && !choices.includes(value)) stop(value, 'a right answer that is not one of its choices')
  }
  for (const { pairs, right, choices, reads, near = 0 } of parts) {
    if (!(Number.isFinite(near) && near >= 0)) stop(near, '`near` that is not a number from 0')
    const all = pairs ?? right
    if (!all.length) stop(all, 'no right answer')
    for (const each of all) {
      if (!pairs) reads === 'number' ? checkNumber(each) : checkWords(each, choices)
      else if (!Array.isArray(each) || each.length !== 2) stop(each, 'a right answer that is not a pair of a number and its unit')
      else {
        checkNumber(each[0])
        checkWords(each[1], parts[1].choices)
      }
    }
  }
}
