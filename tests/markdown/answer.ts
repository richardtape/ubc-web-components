// The text in examples/prose/sources.html, as a model wrote it, and what the app knows about its sources.
import type { ProseOptions } from '../../src/markdown.ts'

export const answer = `Ice reflects most of the light that falls on it.[^week3] When it melts, dark water takes its place and keeps the heat.[^week3:2]

So a small change becomes larger. One blog says that this makes the Arctic warm four times faster.[^blog1]`

export const options: ProseOptions = {
  key: 'a12',
  heading: 2,
  links: ['/notes'],
  sources: [
    {
      id: 'week3',
      title: 'Week 3: Ice and light',
      by: 'Dr. Lee',
      href: '/notes/3',
      known: true,
      places: [{ page: '14', quote: 'Fresh snow reflects 80 to 90% of the light.', checked: true }, { page: '15' }],
    },
    { id: 'blog1', title: 'The fast Arctic', href: 'https://example.com/arctic' },
  ],
}
