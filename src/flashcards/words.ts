// The words that ubc-flashcards adds.

/** Our words. `{number}` is the place of the card, and `{count}` is how many cards there are. */
export const defaults = {
  answer: 'Show the answer',
  question: 'Show the question',
  /** The names of the two sides, for a screen reader. */
  front: 'Question',
  back: 'Answer',
  previous: 'Previous',
  next: 'Next',
  card: 'Card {number} of {count}',
  end: 'That was the last card.',
} as const

/** Puts numbers in the words, in place of their names. */
export const fill = (words: string, numbers: Readonly<Record<string, number>>): string =>
  words.replace(/\{(\w+)\}/g, (mark, name: string) => String(numbers[name] ?? mark))
