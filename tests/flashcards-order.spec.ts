// The rules of src/flashcards/order.ts, in Node: which card comes, and what counts. No browser.
import { expect, test } from '@playwright/test'
import { choicesOf, firstOf, placeOf, stay, step, type Card } from '../src/flashcards/order.ts'

const card = (id: string, choice?: string): Card => ({ id, hasBack: true, choice })
const a = card('a')
const b = card('b', 'know')
const c = card('c')

test('the first card in piles is the first with no choice', () => {
  expect(firstOf([a, b, c], 'row')).toBe('a')
  expect(firstOf([b, c], 'piles')).toBe('c')
  expect(firstOf([b], 'piles')).toBeUndefined()
})

test('a step goes to the next card in the way, and stops at each end', () => {
  expect(step([a, b, c], 'row', 'a', 1)).toBe('b')
  expect(step([a, b, c], 'piles', 'a', 1)).toBe('c')
  expect(step([a, b, c], 'row', 'c', 1)).toBeUndefined()
  expect(step([a, b, c], 'row', 'a', -1)).toBeUndefined()
})

test('a step from a card that just got a choice looks from its place in the whole list', () => {
  expect(step([a, b, c], 'piles', 'b', 1)).toBe('c')
  expect(step([a, b, c], 'piles', 'b', -1)).toBe('a')
})

test('the card that shows stays by its id, or else the next one shows', () => {
  expect(stay(['a', 'b', 'c'], [c, a], 'row', 'a')).toBe('a') // moved
  expect(stay(['a', 'b', 'c'], [a, c], 'row', 'b')).toBe('c') // gone: the next one
  expect(stay(['a', 'b', 'c'], [a, b], 'row', 'c')).toBe('b') // gone from the end: the last one
  expect(stay([], [], 'row', undefined)).toBeUndefined()
})

test('with no card that showed, the first one in the way shows', () => {
  expect(stay([], [a, b, c], 'row', undefined)).toBe('a')
  expect(stay([], [b, c], 'piles', undefined)).toBe('c')
  expect(stay([], [b], 'piles', undefined)).toBeUndefined()
})

test('in piles, a card that got a choice gives way to the next one with none', () => {
  expect(stay(['a', 'b', 'c'], [a, b, c], 'piles', 'b')).toBe('c')
  expect(stay(['a', 'c', 'b'], [a, c, b], 'piles', 'b')).toBe('a') // none after it: the first one
  expect(stay(['b'], [b], 'piles', 'b')).toBeUndefined() // none is left
  expect(stay(['a', 'b', 'c'], [b, c], 'piles', 'a')).toBe('c') // gone, and the next one is in a pile
})

test('the place of a card counts only the cards in the way, from 1', () => {
  expect(placeOf([a, b, c], 'row', 'c')).toEqual({ at: 3, of: 3 })
  expect(placeOf([a, b, c], 'piles', 'c')).toEqual({ at: 2, of: 2 })
})

test('the choices are those of the whole deck', () => {
  expect(choicesOf([a, b, c])).toEqual([{ id: 'b', value: 'know' }])
})
