// The words of ubc-timer: what a person sees beside the figures, and what a screen reader says. No DOM.
import { inWords } from '../clock.ts'
import type { Words } from '../language.ts'
import type { Moment } from './desk.ts'

/** The words beside the figures. `news` is "1 minute added", or empty. */
export function saidOf({ isUp, isLast, isHid, isRunning }: Moment, news: string): string {
  if (isUp) return 'Time is up'
  if (news) return news
  if (isLast) return 'Last minute'
  if (isHid) return isRunning ? 'Time hidden' : 'Paused, time hidden'
  return isRunning ? 'left' : 'Paused'
}

/** The words before the figures. Only a sentence has them. */
export function leadOf(said: string, isSentence: boolean, hasFigures: boolean): string {
  if (!isSentence || !hasFigures || said === 'left') return ''
  return said === 'Paused' ? 'Paused, with' : `${said}.`
}

/** The words after the figures. */
export function endOf(said: string, isSentence: boolean, hasFigures: boolean): string {
  if (!isSentence) return said
  return hasFigures ? 'left.' : `${said}.`
}

/** The words on the button that hides or shows the time. */
export const buttonOf = (isHid: boolean): string => (isHid ? 'Show the time' : 'Hide the time')

/** How much time was added, such as "1 minute added". */
export const addedOf = (ms: number): string => `${inWords(ms)} added`

/** What is left, for a screen reader. */
export const leftOf = (ms: number): string => `${inWords(ms)} left.`

/** A warning before the end. `due` is the time of the warning, and `more` is the words on the button for more time. */
export function warningOf(due: number, left: number, more: string | undefined): Words {
  const words = leftOf(due - left < 2000 ? due : left)
  return more === undefined ? [words] : [`${words} To get more time, press “`, { theirs: more }, '”.']
}
