// The pieces of the HTML of a list: its items, headings, groups and sentences.

import type { Mark } from '../words.ts'
import { html, read, toHtml } from './label.ts'

export const bold = (words: string) => `<b>${words}</b>`
export const ref = (number: number) => ` <span class="ubc-dia-ref">(${number})</span>`
export const mark = (words: string) => ` <span class="ubc-dia-mark">(${words})</span>`
/** With no number, it has a class, or a browser gives it one. */
export const item = (words: string, number?: number) =>
  number === undefined ? `<li class="ubc-dia-plain">${words}</li>` : `<li value="${number}">${words}</li>`
export const listOf = (items: string[]) =>
  !items.length
    ? ''
    : items.some((each) => each.startsWith('<li value'))
      ? `<ol class="ubc-dia-list">${items.join('')}</ol>`
      : `<ul class="ubc-dia-list">${items.join('')}</ul>`
/** A sentence that ends in the words of the author has no second full stop. */
export const stop = (words: string) => (/[.!?…。！？؟](?:<\/bdi>)?$/.test(words) ? words : `${words}.`)
/** What a person wrote, after a colon, or nothing. */
export const after = (words: string) => (words ? `: ${stop(words)}` : '.')
export const listed = (all: string[]) =>
  all.length < 2 ? all.join('') : `${all.slice(0, -1).join(', ')}, and ${all.at(-1)}`
export const heading = (words: string, depth: number) =>
  `<h${Math.min(4 + depth, 6)}>${words}</h${Math.min(4 + depth, 6)}>`

const allMarks: readonly Mark[] = ['important', 'warning', 'quiet']
export const marksOf = (classes: readonly string[]) => allMarks.filter((each) => classes.includes(each))
export const markWords = (classes: readonly string[]) => marksOf(classes).map(mark).join('')

export type Clause = { verb: string; rest: string }
/** "goes to B, and to C": the same verb stands there once. */
export const sentenceOf = (clauses: Clause[]) =>
  !clauses.length
    ? 'nothing follows'
    : listed(clauses.map(({ verb, rest }, i) => (clauses[i - 1]?.verb === verb ? rest : `${verb} ${rest}`)))
/** Words that cannot follow "if". */
export const noCase =
  /^(?:else|otherwise|then|when|while|until|unless|after|before|because|default|is|are|was|were|has|have)\b/i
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
export const noGroupName = 'A group'
export const titleOf = (model: { title?: string }) =>
  model.title && read(model.title) ? `<p>${bold(html(model.title))}</p>` : ''
