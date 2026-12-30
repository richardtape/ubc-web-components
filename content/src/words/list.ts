// The pieces of the HTML of a list: its items, headings, groups and sentences.

import type { Mark } from '../words.ts'
import { html, read, toHtml } from './label.ts'

/** The words in bold. */
export const bold = (words: string) => `<b>${words}</b>`
/** The number of a box, after its name, where something points to it. */
export const ref = (number: number) => ` <span class="ubc-dia-ref">(${number})</span>`
/** What we say of a box, in brackets after its name. */
export const mark = (words: string) => ` <span class="ubc-dia-mark">(${words})</span>`
/** With no number, it has a class, or a browser gives it one. */
export const item = (words: string, number?: number) =>
  number === undefined ? `<li class="ubc-dia-plain">${words}</li>` : `<li value="${number}">${words}</li>`
/** The items as one list, with numbers when an item has one. With no items, it is nothing. */
export const listOf = (items: string[]) => {
  if (!items.length) return ''
  const list = items.some((each) => each.startsWith('<li value')) ? 'ol' : 'ul'
  return `<${list} class="ubc-dia-list">${items.join('')}</${list}>`
}
/** A sentence that ends in the words of the author has no second full stop. */
const stop = (words: string) => (/[.!?…。！？؟](?:<\/bdi>)?$/.test(words) ? words : `${words}.`)
/** What a person wrote, after a colon, or nothing. */
export const after = (words: string) => (words ? `: ${stop(words)}` : '.')
/** "a, b, and c". */
export const listed = (all: string[]) =>
  all.length < 2 ? all.join('') : `${all.slice(0, -1).join(', ')}, and ${all.at(-1)}`
/** A heading of a group. `depth` is 0 for a group on the outside. */
export const heading = (words: string, depth: number) =>
  `<h${Math.min(4 + depth, 6)}>${words}</h${Math.min(4 + depth, 6)}>`

const allMarks: readonly Mark[] = ['important', 'warning', 'quiet']
/** The marks among the classes of a box, always in the same order. */
export const marksOf = (classes: readonly string[]) => allMarks.filter((each) => classes.includes(each))
/** The marks of a box or a group, as words after its name. */
export const markWords = (classes: readonly string[]) => marksOf(classes).map(mark).join('')

/** One thing that follows from a box or a state, such as "goes" and "to B". */
export type Clause = { verb: string; rest: string }
/** "goes to B, and to C": the same verb stands there once. */
export const sentenceOf = (clauses: Clause[]) =>
  !clauses.length
    ? 'nothing follows'
    : listed(clauses.map(({ verb, rest }, i) => (clauses[i - 1]?.verb === verb ? rest : `${verb} ${rest}`)))
/** Words that cannot follow "if". */
export const noCase =
  /^(?:else|otherwise|then|when|while|until|unless|after|before|because|default|is|are|was|were|has|have)\b/i
/** The words with no "if" at their start. */
export const withoutIf = (words: string) => words.replace(/^if\b\s*/i, '')
/** The words on an arrow. "if yes" is only for a short answer to a question. */
export function answer(words: string, isQuestion: boolean): string {
  if (!words) return ''
  return isQuestion && !/[,;:.()?]/.test(words) && !noCase.test(words) && withoutIf(words)
    ? ` if ${toHtml(withoutIf(words))}`
    : ` (${toHtml(words)})`
}

/** Groups with their own things, and groups in them. `parent` is empty for a group on the outside. */
export type Group = {
  id: string
  words: string
  parent: string | undefined
  before: string
  items: string[]
  isEmptyGood?: boolean
  isPart?: boolean
}
/** The groups, each under its heading with the groups in it, and then what stands outside them. */
export function inGroups(groups: Group[], outside: string[]): string {
  const under = (parent: string | undefined, depth: number): string =>
    groups
      .filter((each) => each.parent === parent)
      .map((group) => {
        const inside = under(group.id, depth + 1)
        const isEmpty = !inside && !group.items.length && !group.isEmptyGood
        const place = depth > 2 && !group.isPart ? groups.find(({ id }) => id === parent)?.words : ''
        return (
          heading(group.words + (place && `, in ${place}`), depth) +
          group.before +
          (isEmpty ? '<p>Nothing is in this group.</p>' : '') +
          listOf(group.items) +
          inside
        )
      })
      .join('')
  return (
    under(undefined, 0) + (groups.length && outside.length ? heading('Outside the groups', 0) : '') + listOf(outside)
  )
}
/** The name of a group that the author gave none. */
export const noGroupName = 'A group'
/** The title of the diagram, as a line over the list, or nothing. */
export const titleOf = (model: { title?: string }) =>
  model.title && read(model.title) ? `<p>${bold(html(model.title))}</p>` : ''
