/** Our words. `{time}` is a length, such as "1 minute", `{number}` is a number, and `{button}` is what the button there says. A name with `Help` says what to do. */
export const defaults = {
  record: 'Record',
  stop: 'Stop',
  again: 'Record again',
  listen: 'Listen',
  pause: 'Pause',
  retry: 'Try again',
  limit: 'Up to {time}',
  none: 'Nothing recorded yet',
  recording: 'Recording',
  start: 'Speak now, for up to {time}. Nothing is sent yet.',
  left: '{time} left.',
  silent: 'We hear nothing. Is the microphone on?',
  back: 'We hear you now.',
  stopped: 'Recorded: {time}. Nothing is sent yet.',
  full: 'It stopped at {time}, the longest that you can record. Nothing is sent yet.',
  lost: 'The recording stopped, because the microphone went away or the page was hidden. We kept {time}. Nothing is sent yet.',
  short: 'That was too short. Speak for at least 1 second.',
  kept: 'Your last recording is still here.',
  noSound: 'This browser cannot play your recording. You can still send it.',
  missing: 'Record your answer first.',
  missingFile: 'Choose a recording first.',
  // For `takes`.
  noTakes: 'No takes yet. Record up to {number}, and send the best one.',
  takes: 'Your takes. Choose the one to send.',
  take: 'Take {number}',
  listenTake: 'Listen to take {number}',
  pauseTake: 'Pause take {number}',
  another: 'Record another',
  most: 'You can keep {number} at most. Remove one to record another.',
  removeTake: 'Remove take {number}',
  removed: 'Take {number} is removed.',
  chosen: 'Take {number} is chosen now.',
  putBack: 'Put it back',
  isBack: 'Take {number} is back.',
  // For the layout `button`. `of` is for the eye, beside the time, so its {time} is figures.
  of: 'of {time}',
  recordHelp: 'Press to record. Nothing is sent until you say so.',
  stopHelp: 'Press to stop',
  // When a person chooses a file.
  chooseFile: 'Choose a file',
  anotherFile: 'Choose another file',
  noFile: 'No file chosen yet.',
  notSent: 'Not sent yet',
  remove: 'Remove',
  // After it is sent.
  heardTitle: 'What we heard',
  computer: 'A computer wrote this, and it can be wrong.',
  unsure: 'It is not sure of the underlined words.',
  // Why there is no microphone.
  refused: 'The microphone is off for this page.',
  refusedHelp: 'Allow it in the settings of your browser, then press {button}.',
  noMicrophone: 'We found no microphone.',
  noMicrophoneHelp: 'Connect one, then press {button}.',
  busy: 'Another app uses the microphone.',
  busyHelp: 'Close that app, then press {button}.',
  cannot: 'This browser cannot record.',
  cannotHelp: 'Try another browser.',
  insecure: 'This page cannot use the microphone, because its address does not begin with https.',
  insecureHelp: 'Tell the person who runs this page.',
  frame: 'The microphone is off for this part of the page.',
  frameHelp:
    'Allow it in the settings of your browser, then press {button}. If it stays off, open this page in its own tab.',
  file: 'Or record with another app or your phone, and choose the file below.',
} as const
export type WordName = keyof typeof defaults
export type RecordWords = Partial<Record<WordName, string>>

/** The words that the app gave, and only the good ones. `warn` tells the developer about the others. */
export function ownWords(words: RecordWords | null | undefined, warn: (text: string) => void): RecordWords {
  const now: RecordWords = {}
  for (const [name, text] of Object.entries(words ?? {})) {
    if (!Object.hasOwn(defaults, name))
      warn(`has no words with the name "${name}". It has: ${Object.keys(defaults).join(', ')}.`)
    else if (typeof text !== 'string') warn(`has words.${name}, and it is not text.`)
    else now[name as WordName] = text
  }
  return now
}

/** Figures for the eye, such as 0:47. */
export const clock = (seconds: number): string =>
  `${Math.floor(seconds / 60)}:${String(Math.floor(seconds % 60)).padStart(2, '0')}`

type Format = new (
  language: string,
  options: { style: 'long' },
) => { format(time: { minutes: number; seconds: number }): string }
/** Words that a screen reader says well: "1 minute, 5 seconds". */
export const spoken = (seconds: number): string =>
  new (Intl as unknown as { DurationFormat: Format }).DurationFormat('en', { style: 'long' }).format({
    minutes: Math.floor(seconds / 60),
    seconds: Math.floor(seconds % 60),
  })
