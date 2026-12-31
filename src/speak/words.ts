// The sentences that ubc-speak says to a person. It knows no page and no other part.
import type { Words } from '../language.ts'
import type { MicProblem } from '../microphone.ts'

/** How long a person can speak. One of the sentences says it. */
export const maxMinutes = 5

const again = 'and press Speak again. You can still type.'
/** Why there is no microphone, and what to do. */
export const problems: Record<MicProblem, string> = {
  refused: 'The microphone is off for this page. Allow it in the settings of your browser. You can still type.',
  frame:
    'The microphone is off for this part of the page. Allow it in the settings of your browser, or open this part in its own tab. You can still type.',
  none: `We found no microphone. Connect one, ${again}`,
  busy: `Another app uses the microphone. Close that app, ${again}`,
  cannot: 'This browser cannot record your voice. Update it, or use another browser. You can still type.',
  insecure:
    'The address of this page is not secure, so the microphone stays off. Open the address that starts with https. You can still type.',
}
export const listens = 'Listening. Stop to see your words and to type.'
export const listensLive = 'Listening. Stop to type.'
export const goesOn = 'We cannot write your words down now. Your sound is still kept. Go on, or stop and try again.'
export const waits = 'You can type again when your words are here.'
/** The person stopped, or the recording ended by itself. */
export const ends = {
  stopped: waits,
  limit: `The recording ended after ${maxMinutes} minutes. What you said is kept. ${waits}`,
  lost: `The microphone went off. What you said until then is kept. ${waits}`,
}

export const shut = 'Nobody can write in this box now'
/** How many words that are not sure a person reads. After a noisy recording there can be a hundred. */
const mostUnsure = 5

/** "Check the words", and the ones that the service is not sure of. Those are not our words. */
export function checkWords(unsure: unknown): Words {
  const all = [...new Set(Array.isArray(unsure) ? unsure : [])].filter(
    (each) => typeof each === 'string' && each.trim(),
  ) as string[]
  if (!all.length) return ['Check the words.']
  const seen = all.slice(0, mostUnsure),
    more = all.length - seen.length
  const between = (at: number) => (!more && at === seen.length - 1 ? '” and “' : '”, “')
  return [
    'Check the words. We are not sure of ',
    ...seen.flatMap((theirs, at) => [at === 0 ? '“' : between(at), { theirs }]),
    more ? `” and ${more} more.` : '”.',
  ]
}
