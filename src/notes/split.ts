// Cuts a text into its words and its sentences, by the rules of its language. It needs no page.
import type { Read } from './desk.ts'
import { isCut, type Place } from './find.ts'

/** Whether a text has a letter or a number, and not only signs. */
export const hasWord = (text: string): boolean => /[\p{L}\p{N}]/u.test(text)

const splitter = (language: string, granularity: 'word' | 'sentence') => {
  try {
    return new Intl.Segmenter(language || undefined, { granularity })
  } catch {
    return new Intl.Segmenter(undefined, { granularity }) // the page has a language that is none, such as "english"
  }
}

/** The words of a text, each with its place. */
export const wordsOf = (text: string, language: string): Intl.SegmentData[] =>
  [...splitter(language, 'word').segment(text)].filter(({ isWordLike }) => isWordLike)

/** The sentences of the text. One never goes from a paragraph into the next. */
export const sentencesOf = ({ text, starts }: Pick<Read, 'text' | 'starts'>, language: string): Place[] => {
  const split = splitter(language, 'sentence')
  return starts.flatMap((from, i) =>
    [...split.segment(text.slice(from, starts[i + 1]))]
      .filter(({ segment }) => hasWord(segment))
      .map(({ segment, index }) => ({ start: from + index, end: from + index + segment.trimEnd().length })),
  )
}

/** Half a word at an end becomes a whole one, where the language has a space between words. */
export const grow = (text: string, { start, end }: Place, language: string): Place => {
  const all = splitter(language, 'word').segment(text)
  const cutAt = (i: number) => isCut(text.slice(Math.max(0, i - 2), i), text.slice(i, i + 2))
  const last = all.containing(end - 1)!
  return {
    start: cutAt(start) ? all.containing(start)!.index : start,
    end: cutAt(end) ? last.index + last.segment.length : end,
  }
}
