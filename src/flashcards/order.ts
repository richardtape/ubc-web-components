// The order of the cards of ubc-flashcards: which card comes next, where it is, and what was chosen. It knows no page and no
// other part, so a test needs none.

/** What the order needs to know of one card. */
export type Card = { id: string; hasBack: boolean; choice: string | undefined }
/** In `row`, each card is in the way. In `piles`, only a card with no choice is. */
export type Kind = 'row' | 'piles'

/** Whether a person comes to this card. */
export const isInWay = ({ choice }: Card, kind: Kind): boolean => kind === 'row' || choice === undefined

/** The card to show first. There is none when no card is in the way. */
export function firstOf(cards: readonly Card[], kind: Kind): string | undefined {
  return cards.find((card) => isInWay(card, kind))?.id
}

/** The next card in the way after `current`, or the one before it. `current` can have a choice, so be out of the way. */
export function step(cards: readonly Card[], kind: Kind, current: string, by: 1 | -1): string | undefined {
  const at = cards.findIndex(({ id }) => id === current)
  if (at < 0) return undefined
  const beyond = by === 1 ? cards.slice(at + 1) : cards.slice(0, at).reverse()
  return firstOf(beyond, kind)
}

/**
 * The card to show after the cards changed. `before` is the old order. When the card is gone, it gives the next one that is
 * still there, or else the last. When it is there but out of the way, it gives the next one in the way, or else the first.
 */
export function stay(
  before: readonly string[],
  cards: readonly Card[],
  kind: Kind,
  current: string | undefined,
): string | undefined {
  if (current === undefined) return firstOf(cards, kind)
  const way = cards.filter((card) => isInWay(card, kind)).map(({ id }) => id)
  const at = cards.findIndex(({ id }) => id === current)
  // From its own place, so this card itself is found while it is in the way.
  const next =
    at < 0 ? before.slice(before.indexOf(current) + 1).find((id) => way.includes(id)) : firstOf(cards.slice(at), kind)
  return next ?? (at < 0 ? way.at(-1) : way[0])
}

/** For "Card 3 of 8", from 1. Only the cards in the way count. */
export function placeOf(cards: readonly Card[], kind: Kind, current: string): { at: number; of: number } {
  const end = cards.findIndex(({ id }) => id === current)
  const inWay = (some: readonly Card[]) => some.filter((card) => isInWay(card, kind)).length
  return { at: inWay(cards.slice(0, end)) + 1, of: inWay(cards) }
}

/** The cards with a choice, in their order, as `ubc-end` tells them. */
export function choicesOf(cards: readonly Card[]): { id: string; value: string }[] {
  return cards.flatMap(({ id, choice }) => (choice === undefined ? [] : [{ id, value: choice }]))
}
