// The words that ubc-flashcards adds.

/** Our words. `{number}` is the place of the card, and `{count}` is how many cards there are. `{pile}` is what the app calls a pile. After the number of a pile comes `cards` or `oneCard`. `front` and `back` are the names of the two sides, for a screen reader. `hide` and `think` are for the layout `beside`. */
export const defaults = {
  answer: 'Show the answer',
  question: 'Show the question',
  hide: 'Hide the answer',
  think: 'Think first. Then show the answer.',
  front: 'Question',
  back: 'Answer',
  previous: 'Previous',
  next: 'Next',
  card: 'Card {number} of {count}',
  end: 'That was the last card.',
  left: '{count} left',
  cards: 'cards',
  oneCard: 'card',
  sorted: 'You have been through all the cards',
  round: 'Go through “{pile}” once more ({count})',
  all: 'Start again with all',
} as const
/** The name of one of our words. */
export type WordName = keyof typeof defaults
/** The words of an app, by the name of ours. */
export type FlashcardsWords = Partial<Record<WordName, string>>

/** Puts numbers in the words, in place of their names. */
export const fill = (words: string, numbers: Readonly<Record<string, number>>): string =>
  words.replace(/\{(\w+)\}/g, (mark, name: string) => String(numbers[name] ?? mark))
