// The texts in examples/cite/, as an AI or a person wrote them, and what the app knows about their sources.
import type { ProseOptions } from '../../src/markdown.ts'

export const answer = `Fresh snow sends back most of the sunlight that falls on it.[^week3] The open sea does the opposite: it is dark, so it keeps almost all of that light and warms.[^week3:2]

So when the ice melts, more of it melts. Climate scientists call this loop the ice-albedo feedback.[^reading4] It is one reason why the Arctic warms faster than the rest of the world. One page says that it warms four times faster.[^blog1]

- In winter there is little sunlight, so the loop is weak.[^week3:3]
- Clouds change how much light arrives. That part is harder to measure.[^week9]`

export const answerOptions: ProseOptions = {
  key: 'm12',
  heading: 2,
  links: ['/notes', '/readings'],
  sources: [
    {
      id: 'week3',
      title: 'Week 3 notes: Ice and light',
      by: 'Dr. Lee',
      href: '/notes/3',
      known: true,
      places: [
        { page: '14', quote: 'Fresh snow reflects 80 to 90% of the light that reaches it.', checked: true },
        { page: '15', quote: 'Open water reflects about 6% of sunlight, and takes in the rest.', checked: true },
        { page: '17' },
      ],
    },
    {
      id: 'reading4',
      title: 'Reading 4: Loops in the climate',
      by: 'Mei Tanaka and Sam Okafor',
      href: '/readings/4',
      known: true,
      places: [{ page: '2 to 3' }],
    },
    { id: 'blog1', title: 'The fast Arctic', href: 'https://example.com/arctic' },
  ],
}

export const essay = `My grandmother’s house stands beside a lake that freezes each December.[^lake] When the ice goes, dark water takes in the sun, and the lake warms because it is melting.[^loop]

I left out the clouds.[^clouds] They matter, but I could not find a number that I trust.`

export const essayOptions: ProseOptions = {
  key: 'essay',
  heading: 2,
  from: 'person',
  sources: [
    { id: 'lake', title: 'It froze on 9 December in 2025. My uncle writes the date on the wall of the shed.' },
    { id: 'loop', title: 'Week 3 notes: Ice and light', by: 'Dr. Lee', places: [{ page: '15' }] },
    { id: 'clouds', title: 'Dr. Lee said in class that this is the hardest part.' },
  ],
}
