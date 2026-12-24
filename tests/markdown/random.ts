// Random texts that are full of marks. The same seed gives the same texts.

export function random(seed: number): () => number {
  let state = seed >>> 0
  return () => {
    state = (state + 0x6d2b79f5) >>> 0
    let mixed = Math.imul(state ^ (state >>> 15), 1 | state)
    mixed = (mixed + Math.imul(mixed ^ (mixed >>> 7), 61 | mixed)) ^ mixed
    return ((mixed ^ (mixed >>> 14)) >>> 0) / 4294967296
  }
}

export const parts = [
  'a', 'b ', ' ', ' ', '  ', '    ', '\t', '\n', '\n', '\n', '\n\n', '\r\n', '\r', 'word ', 'Ada', '5', '1', '10', '.', ',', '!', '?', ':', ';', '_', '-', '+', '=',
  '*', '*', '**', '**', '***', '****', '~', '~~', '~~~', '`', '`', '``', '```', '````', '$', '$', '$$', '\\', '\\(', '\\)', '\\[', '\\]', '\\*', '\\\\', '\\\n',
  '_', '__', '_a_', 'x_', '<br>', '<br />', '<br', '[^a1]:', '\n[^week3]', '\n[^a1]: ', ' "t")', '](/notes "', '\n-\n', '\n\\\n', '**世', '\u0489', '\u0301\u0301\u0301\u0301\u0301\u200e',
  '[', ']', '(', ')', '](', '![', '[^', '[^a1]', '[^week3]', '[^week3:2]', '[^nobody]', '[^__proto__]', '|', '| a ', '|---|', '\n|---|---|\n', '\n| a | b |\n|---|---|\n| c | d |', '\\|',
  '# ', '## ', '\n# ', '\n### x', '#', '> ', '\n> ', '>', '- ', '\n- ', '\n  - ', '\n    - ', '1. ', '\n1. ', '\n2) ', '\n  ', '\n---', '\n***\n', '---',
  '\n```js\n', '\n```mermaid\n', '\n```mermaid How it <b>works\n', '\n```smiles x" onload="alert(1)\n', '\n```\n', '\n~~~math\n', '\n~~~\n', '\n$$\n', '\n\\[\n', '\n\\]\n',
  '<script>', '</script>', '<img src=x onerror=alert(1)>', '<svg onload=alert(1)>', '</ubc-prose>', '</pre>', '</code>', '</li>', '</table>', '</a>', '<!--', '-->', '<', '>', '"', "'", '&', '&lt;', '&#x6a;', '&quot;', ']]>', '<![CDATA[',
  'https://ubc.ca/notes', 'https://ubc.ca/notes/3', 'https://ubc.ca/auth', 'https://evil.example/?d=1', 'http://ubc.ca/notes', 'javascript:alert(1)', 'data:text/html,x', '//evil.example', '/notes', '/notes/3', '/notes/../auth', 'https://', 'http', '.evil.example', '@evil.example', '%2f', '%2e%2e/',
  '[x](https://ubc.ca/notes/3)', '[x](javascript:alert(1))', '[ubc.ca](/notes/3)', '![x](/notes/3)', '[a **b](/notes)', '[https://ubc.ca/notes](https://ubc.ca/notes)', '[x](/notes "t")', '[x](', '](/notes/3)', '](https://ubc.ca/notes)', '](/notes',
  '\u{1f600}', '\ud83d', '\ude00', '\u0000', '\u202e', '\u2066', '\u200b', '\u200d', '\u00a0', '\u2028', '\ufeff', '\u0301', '\u3002', 'é', 'سلام', 'שלום ', '日本語', '\u007f', '\u0085', '\f', '\v',
]

/** One random text. */
export function piecesOf(next: () => number): string {
  const count = 1 + Math.floor(next() * 28)
  return Array.from({ length: count }, () => parts[Math.floor(next() * parts.length)]!).join('')
}
