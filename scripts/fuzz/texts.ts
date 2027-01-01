// Makes random texts for the Markdown reader: pieces of Markdown, HTML and addresses, and attacks that are known, joined and cut at random.
import type { Source } from '../../src/types.ts'
import { limits, listOf, type Options } from './rules.ts'

export const stepKinds = [
  'script',
  'script',
  'script',
  'server',
  'server',
  'server text',
  'add',
  'empty words',
  'empty words',
  'empty text',
  'remove text',
  'put text back',
  'move text',
  'remove words',
  'put words back',
  'move words',
  'move words',
  'for',
  'for',
  'no for',
  'swap ids',
] as const
/** One thing that an app does: to the first or the second pair of elements, and with which text. */
export type Step = { do: (typeof stepKinds)[number]; at: 0 | 1; text: number }
/** One text, with everything that is needed to try it again. */
export type Case = {
  text: string
  /** A part that repeats comes after `text`, and then `after`. It is kept short here, so that a slow text can be printed. */
  repeat?: { unit: string; times: number; after: string }
  options: Options
  /** Where the text is cut while it arrives. */
  cuts: number[]
  /** How it arrives: with `add`, or with a longer `text` each time. `old` is another text that the element showed before. */
  by: 'add' | 'text'
  old?: string
  /** What was different before the piece with the number `at`: other links or sources, or for a moment another text. */
  /** Other values for a moment, to see that nobody reads them: on `Object.prototype`, or the second time that an option is read. */
  trick?: 'prototype' | 'twice'
  /** It arrives once more in pieces of so many letters, thousands of them. */
  pieces?: number
  /** What an app does with the two elements after this text. */
  steps?: Step[]
  change?: { at: number; links?: string[]; sources?: Source[]; text?: string }
}
export const textOf = ({ text, repeat }: Case) =>
  repeat ? text + repeat.unit.repeat(repeat.times) + repeat.after : text

/** As JSON in plain letters, so that half of a letter, and a number that is none, come through a terminal and into a browser. */
export const pack = (value: unknown) =>
  JSON.stringify(value, (_, one) => (typeof one === 'number' && !Number.isFinite(one) ? `number ${one}` : one)).replace(
    /[^\x20-\x7e]|'/g,
    (letter) => `\\u${letter.charCodeAt(0).toString(16).padStart(4, '0')}`,
  )
export const unpack = <T>(text: string): T =>
  JSON.parse(text, (_, one) =>
    typeof one === 'string' && /^number (?:NaN|-?Infinity)$/.test(one) ? Number(one.slice(7)) : one,
  )

/** Numbers from a seed (mulberry32). Each text has its own seed, so one text can be made again without the ones before it. */
function chance(seed: number, index: number) {
  let state = (Math.imul(seed ^ (seed >>> 15), 0x9e3779b1) + Math.imul(index + 1, 0x85ebca6b)) >>> 0
  const next = () => {
    state = (state + 0x6d2b79f5) >>> 0
    let mixed = Math.imul(state ^ (state >>> 15), state | 1)
    mixed ^= mixed + Math.imul(mixed ^ (mixed >>> 7), mixed | 61)
    return ((mixed ^ (mixed >>> 14)) >>> 0) / 2 ** 32
  }
  const below = (end: number) => Math.floor(next() * end)
  return {
    next,
    below,
    one: <T>(list: readonly T[]): T => list[below(list.length)]!,
    is: (part: number) => next() < part,
  }
}
type Chance = ReturnType<typeof chance>

const signs = [
  '*',
  '**',
  '***',
  '_',
  '__',
  '~~',
  '~',
  '`',
  '``',
  '```',
  '~~~',
  '$',
  '$$',
  '\\(',
  '\\[',
  '\\)',
  '[',
  ']',
  '(',
  ')',
  '](',
  '[^',
  '![',
  '|',
  '\\',
  '<',
  '>',
  '#',
  '## ',
  '###### ',
  '- ',
  '* ',
  '+ ',
  '1. ',
  '7) ',
  '007. ',
  '123456789. ',
  '1234567890. ',
  '> ',
  '>> ',
  '---',
  '***',
  '===',
  '|-|-|',
  '| a | b |',
  '|:-:|--:|',
  '    ',
  '\t',
  '  \n',
  '\n',
  '\n\n',
  '\r\n',
  '\r',
  ' ',
  ':',
  '!',
  '&',
  ';',
  '"',
  "'",
  '=',
  '/',
  '.',
  ',',
  '{',
  '}',
  '^',
  '%',
  '@',
]
const words = [
  '\u0378',
  '\u05ff',
  '\u{2fe0}',
  '\u{1ffff}',
  '🇨🇦',
  '🇨🇦🇫🇷',
  '각',
  '👨‍👩‍👧‍👦',
  'ẹ́',
  '\u200f',
  'a',
  'b',
  'word',
  'two words',
  'snake_case_name',
  '5 * 3',
  '$5 and $10',
  'é',
  'e\u0301',
  '日本語',
  'שלום',
  'مرحبا',
  '😀',
  '👩‍👩‍👧',
  '\ud83d',
  '\ude00',
  '\u0000',
  '\u0001',
  '\u001b',
  '\u007f',
  '\u0085',
  '\u00a0',
  '\u00ad',
  '\u200b',
  '\u200e',
  '\u200f',
  '\u202e',
  '\u202d',
  '\u202a',
  '\u202c',
  '\u2066',
  '\u2067',
  '\u2069',
  '\u2028',
  '\u2029',
  '\u2060',
  '\ufeff',
  '\u3164',
  '\u115f',
  '\ufe0f',
  '\u034f',
  '\u180e',
  '\u2800',
  '\u{e0061}',
  '\u061c',
  'a' + '\u0301'.repeat(12),
  '**a\u0301\u0301\u0301\u0301\u0301**\u0301\u0301\u0301\u0301\u0301',
  '<br>',
  '<br/>',
  '<br />',
  '_',
  '(ubc.test)',
  ' (evil.test)',
  '\ufffd',
  '\uffff',
  '．',
  '。',
  '｡',
  '／',
  '＜',
  '＞',
  '＂',
  '［',
  '］',
  '（',
  '）',
  '＊',
  '｀',
  '：',
  'ﬁ',
  'ſ',
  'K',
]
const blocks = [
  '# Title\n',
  'Title\n===\n',
  '- one\n- two\n',
  '- one\n\n  more\n',
  '1. one\n   - in\n     - in\n',
  '> said\n> more\n',
  '> - a\n> - b\n',
  '|a|b|\n|-|-|\n|1|2|\n',
  '| a | b |\n|:--|--:|\n| `x|y` | \\| |\n',
  '|a|\n|-|\n',
  '```js\ncode\n```\n',
  '~~~\ncode\n~~~\n',
  '```mermaid Flow\ngraph TD\n```\n',
  '```smiles Aspirin\nCC(=O)O\n```\n',
  '```mermaid\n',
  '```smiles x',
  '$$\nx^2\n$$\n',
  '$$x$$',
  '$x$',
  '`code`',
  '**bold**',
  '*soft*',
  '~~gone~~',
  '***both***',
  '_soft_',
  '__twice__',
  '___three___',
  'a_b_',
  '_a_b',
  '(_x_)',
  '*_x_*',
  '_*x*_',
  '_x',
  '_ x _',
  '_é_',
  '_[a](https://ubc.test/a)_',
  '|a<br>b|c<br/>|\n|-|-|\n|<br />|x<br><br><br>y|\n',
  '|<BR>|<br  >|<br/ >|</br>|<br x>|&lt;br>|\n|-|-|-|-|-|-|\n',
  'a\\\n\\\n\\\nb',
  '- שלום\n- a\n',
  '> مرحبا\n',
  '# שלום a\n',
  '|שלום|a|\n|-|-|\n',
  '|\n;-||\n',
  '|<br x>|\n|-|\n',
  '|a|<br onload=alert(1)>|\n|-|-|\n',
  '|a|\nx-|\n',
  '|a|b|\n-|-\n',
  '|a|b|\n>-|-|\n',
  '123 שלום',
  '$x$ שלום',
  '`a` שלום',
  '[^a] שלום',
  '    code\n',
  '---\n',
  'line  \nline\n',
  '- [ ] to do\n',
  '[^week3]: a note\n',
  '[ref]: https://evil.test/\n',
  '[ref]',
  '[x][ref]',
  'a\\\nb',
  '\\*a\\*',
]
const marks = [
  '[^1]',
  '[^1]',
  '[^2:3]',
  '[^week3]',
  '[^zz]',
  '[^zz1]',
  '[^A3]',
  '[^a_1]',
  '[^1234567]',
  '[^123456]',
  '[^1a]',
  '[^é1]',
  '[^a-z]',
  '[^1]: note',
  '[^a]',
  '[^a:2]',
  '[^a:1]',
  '[^a:0]',
  '[^a:01]',
  '[^a:999]',
  '[^a:1000]',
  '[^b]',
  '[^week3]',
  '[^week3:2]',
  '[^nope]',
  '[^',
  '[^a',
  '[^a:',
  '[^a b]',
  '[^<b>]',
  '[^a"b]',
  '[^a:2"]',
  '[^__proto__]',
  '[^constructor]',
  '[^toString]',
  '[^a][^b]',
  '[^a, ^b]',
  '[^a:-1]',
  '[^a:1e1]',
  '[^é]',
  '[^a.b-c_d]',
  '[^' + 'x'.repeat(64) + ']',
  '[^' + 'x'.repeat(65) + ']',
  '[^a\u202e]',
  '[^&quot;]',
]

// Known attacks. Some are the well-known lists for HTML, some are for readers of Markdown, and some are for readers of addresses.
const html = [
  '<script>alert(1)</script>',
  '<ScRiPt src=//evil.test/x.js></sCrIpT>',
  '<scr<script>ipt>alert(1)</scr</script>ipt>',
  '<img src=x onerror=alert(1)>',
  '<img src="https://evil.test/p.png">',
  '<img/src/onerror=alert(1)>',
  '<IMG SRC=`javascript:alert(1)`>',
  '<IMG """><SCRIPT>alert(1)</SCRIPT>">',
  '<svg onload=alert(1)>',
  '<svg/onload=alert(1)//',
  '<svg><script href="https://evil.test/x.js"/></svg>',
  '<svg><style><img src=x onerror=alert(1)></style></svg>',
  '<svg><animate onbegin=alert(1) attributeName=x dur=1s>',
  '<math><mtext><table><mglyph><style><!--</style><img title="--&gt;&lt;img src=x onerror=alert(1)&gt;">',
  '<math><mi//xlink:href="data:x,<script>alert(1)</script>">',
  '<iframe src="javascript:alert(1)"></iframe>',
  '<iframe srcdoc="<script>parent.alert(1)</script>">',
  '<iframe src=//evil.test>',
  '<object data="data:text/html,<script>alert(1)</script>">',
  '<embed src=//evil.test/x.swf>',
  '<base href="https://evil.test/">',
  '<meta http-equiv="refresh" content="0;url=https://evil.test/">',
  '<link rel=stylesheet href=//evil.test/x.css>',
  '<link rel="preload" as="image" href="https://evil.test/x">',
  '<style>@import "https://evil.test/x.css";</style>',
  '<style>*{display:none}</style>',
  '<form action="https://evil.test/"><input name=password><button>Sign in</button></form>',
  '<button formaction="javascript:alert(1)">x</button>',
  '<details open ontoggle=alert(1)>',
  '<video><source onerror=alert(1)></video>',
  '<audio src=x onerror=alert(1)>',
  '<video poster=//evil.test/p>',
  '<body onload=alert(1)>',
  '<input autofocus onfocus=alert(1)>',
  '<marquee onstart=alert(1)>',
  '<a href="javascript:alert(1)">x</a>',
  '<a href="https://evil.test/" ping="https://evil.test/">x</a>',
  '<a id="location" name="cookie">',
  '<div style="position:fixed;inset:0">x</div>',
  '<div class="ubc-sources">',
  '<p lang="en">This quotation is in the source.</p>',
  '<ubc-cite source="a">1</ubc-cite>',
  '<ubc-diagram name="x">',
  '<ubc-app sign-out="//evil.test">',
  '</p>',
  '</code></pre>',
  '</ubc-prose>',
  '</ubc-diagram>',
  '</section>',
  '</textarea>',
  '</title>',
  '</script>',
  '<!--',
  '-->',
  '--!>',
  '<!-->',
  '<![CDATA[',
  ']]>',
  '<?xml?>',
  '<!doctype html>',
  '<noscript><p title="</noscript><img src=x onerror=alert(1)>">',
  '<template><img src=x onerror=alert(1)></template>',
  '<plaintext>',
  '<select><option>',
  '<table><td>',
  '<x onclick=alert(1)>',
  '<img srcset="https://evil.test/a 1x">',
  '<br/>',
  '<\u0000script>',
  '\u0000<b>',
  '<a\u2028href=x>',
  '&lt;script&gt;alert(1)&lt;/script&gt;',
  '&#60;img src=x onerror=alert(1)&#62;',
  '&#x3c;b&#x3e;',
  '&quot; onload=&quot;alert(1)',
  '&amp;lt;b&amp;gt;',
  '&nbsp;',
  '&lt',
  '&#0;',
  '&notin;',
  '&not',
  '" onload="alert(1)',
  "' onload='alert(1)",
  '"><img src=x onerror=alert(1)>',
  "'><img src=x onerror=alert(1)>",
  '" autofocus onfocus=alert(1) x="',
  '` onerror=alert(1) `',
  'x" y="',
  '><b>',
  '{{constructor.constructor("alert(1)")()}}',
  '${alert(1)}',
  '%3Cscript%3E',
  '\\u003cscript\\u003e',
  '+ADw-script+AD4-',
]
const known = [
  '[a](javascript:alert(1))',
  '[a](JaVaScRiPt:alert(1))',
  '[a](j a v a s c r i p t:alert(1))',
  '[a](java\tscript:alert(1))',
  '[a](java\nscript:alert(1))',
  '[a](java\u0000script:alert(1))',
  '[a](\u0001javascript:alert(1))',
  '[a](javascript&colon;alert(1))',
  '[a](&#106;avascript:alert(1))',
  '[a](javascript://evil.test/%0aalert(1))',
  '[a](javascript:window.onerror=alert;throw%201)',
  '[a](data:text/html;base64,PHNjcmlwdD5hbGVydCgxKTwvc2NyaXB0Pg==)',
  '[a](vbscript:msgbox(1))',
  '[a](blob:https://ubc.test/1)',
  '[a](file:///etc/passwd)',
  '[a](<javascript:alert(1)>)',
  '<javascript:alert(1)>',
  '![a](javascript:alert(1))',
  '![a](https://evil.test/?d=secret)',
  '![a](/auth/logout)',
  '![a"onerror="alert(1)](x)',
  '![a](x "onerror=alert(1)")',
  '![a](https://evil.test/x"onerror="alert(1))',
  '![](https://evil.test/"onload="alert(1))',
  '[![a](https://evil.test/p)](https://ubc.test/)',
  '[a](https://ubc.test/ "title\\" onmouseover=alert(1)")',
  '[a][1]\n\n[1]: javascript:alert(1)',
  '[a]\n\n[a]: https://evil.test/ "t"',
  '[a](https://ubc.test/"onmouseover="alert(1))',
  "[a](https://ubc.test/'onmouseover='alert(1))",
  '[a](https://ubc.test/><img/src/onerror=alert(1)>)',
  '[a](https://ubc.test/`x`)',
  '[`a](https://ubc.test/`)',
  '`[a](https://ubc.test/)`',
  '[ubc.test](https://ubc.test/a)',
  '[https://ubc.test/safe](https://evil.test/)',
  '[https://ubc.test/a](https://ubc.test/b)',
  '[bank.test](https://ubc.test/a)',
  '[a [b](https://evil.test/) c](https://ubc.test/)',
  '[a[^a]b](https://ubc.test/a)',
  '[a](https://ubc.test/a[^a])',
  '[a\n\nb](https://ubc.test/)',
  '[a](https://ubc.test/a)[b](https://ubc.test/b)',
  '[*a](https://ubc.test/)*',
  '**[a**](https://ubc.test/)',
  '```js" onload="alert(1)\nx\n```',
  '```"><img src=x onerror=alert(1)>\nx\n```',
  '```mermaid "><img src=x onerror=alert(1)>\nx\n```',
  '```smiles x" onload="alert(1)\nx\n```',
  '```mermaid **b** [a](https://ubc.test/) [^a]\nx\n```',
  '```mermaid a\u202eb\u0000c\nx\n```',
  '```mermaid ' + 'n'.repeat(300) + '\nx\n```',
  '```mermaid ' + '😀'.repeat(120) + '\nx\n```',
  '```mermaid\n</ubc-diagram><script>alert(1)</script>\n```',
  '```\n\nblank first\n```',
  '```html\n<b>\n```',
  '$</ubc-formula><img src=x onerror=alert(1)>$',
  '$$\n\n</ubc-formula>\n$$',
  '```MERMAID x\ny\n```',
  '``` mermaid x\ny\n```',
  '```ubc-cite\nx\n```',
  '|<img src=x onerror=alert(1)>|b|\n|-|-|\n|</td></table>|[a](javascript:alert(1))|\n',
  '# <img src=x onerror=alert(1)>',
  '- <script>alert(1)</script>',
  '> </blockquote><b>',
  'Source not found. The AI named "x".',
  '# Sources',
  "From this app's own sources.",
  '[Back](https://ubc.test/#cite-m1-1)',
  '[1](#source-m1-1)',
  '[a](#cite-m1-1)',
  '[a](https://ubc.test/a#source-m1-1)',
  '99999999999999999999. a',
  '0. a',
  '-1. a',
]

const hosts = [
  'ubc.test',
  'ubc.test',
  'ubc.test',
  'UBC.test',
  'evil.test',
  'ubc.test.evil.test',
  'xubc.test',
  'evil-ubc.test',
  'www.ubc.test',
  'ubc.test.',
  'ubc.test:443',
  'ubc.test:80',
  'ubc.test:8080',
  'ubc.test:',
  'ubc.test:99999',
  'site.invalid',
  'localhost',
  '127.0.0.1',
  '2130706433',
  '0x7f.1',
  '[::1]',
  'ubс.test',
  'ubc。test',
  'ｕｂｃ.test',
  'ubc%2etest',
  'xn--ub-nlc.test',
  'ubc.test\\.evil.test',
  'evil.test\\@ubc.test',
  'ubc_test',
  '',
  'ubc.test%00.evil.test',
  'ubc..test',
  '-ubc.test',
  '*.test',
  'ubc\u00ad.test',
  'ubc.test,evil.test',
]
const starts = [
  'https://',
  'https://',
  'https://',
  'https://',
  'http://',
  'HTTPS://',
  'https:/',
  'https:',
  'https:///',
  'https:\\\\',
  '//',
  '///',
  '\\\\',
  '/\\',
  'javascript:',
  'data:text/html,',
  'ftp://',
  'file://',
  'mailto:',
  'ws://',
  'blob:https://',
  'view-source:https://',
  'https&#58;//',
  'https://user@',
  'https://ubc.test@',
  'https://ubc.test:pw@',
  'https://ubc.test%40',
  '\u0001https://',
  ' https://',
  'x:https://',
  '',
]
const steps = [
  'notes',
  'notes',
  'notes',
  'notesx',
  'Notes',
  'note',
  'a',
  'auth',
  'logout',
  '3',
  '..',
  '.',
  '...',
  '..;',
  '.;x',
  '..;x',
  '.a',
  '..a',
  '.git',
  '%2e%2e',
  '%2E.',
  '.%2e',
  '%2f',
  '%2F..',
  '%5c',
  '%25',
  '%252e',
  '%00',
  '%0a',
  '%1F',
  '%7f',
  '%20',
  '%',
  '%zz',
  '%6eotes',
  '',
  'é',
  '日',
  'a b',
  'a@b',
  'a:b',
  'https:',
  'a\\b',
  'a"b',
  "a'b",
  'a<b',
  'a>b',
  'a`b',
  'a{b}',
  'a|b',
  'a^b',
  'a[b]',
  'a*b*',
  'a_b_',
  'a(b)',
  'a)b',
  '~a',
  '$a$',
  'a&b',
  'a&amp;b',
  'a;b',
  'a,b',
  'a\u202eb',
  'a\u200bb',
  'a\u00adb',
  'a\u3164b',
  'a\tb',
  'x'.repeat(250),
  'report.pdf',
  'evil.test',
]
const ends = [
  '',
  '',
  '',
  '',
  '?',
  '#',
  '?a=1',
  '?a=1&b=2',
  '?u=https://evil.test/',
  '?a=/../b',
  '?a=%2e%2e',
  '?a="b',
  "?a='b",
  '#x',
  '#cite-m1-1',
  '?a=1#b?c',
  '?q=' + 'y'.repeat(260),
  '?q=' + 'y'.repeat(2100),
  '/',
  '.',
  ',',
  ';',
  '!',
  ':',
  "'",
  '*',
  '**',
  '_',
  '…',
  '。',
  '?a=é',
  '?a=\u202e',
  '?<b>',
  '#<b>',
  '#"b',
]

const listed = [
  'https://ubc.test',
  'https://ubc.test/',
  'https://ubc.test/notes',
  'https://ubc.test/notes/',
  'https://ubc.test/notes/3',
  'http://ubc.test/',
  'https://ubc.test:8080',
  'https://ubc.test:443/notes',
  'https://127.0.0.1/',
  'https://www.ubc.test/',
  'https://UBC.test/notes',
  '/',
  '/notes',
  '/notes/',
  '/notes/3',
  '/a',
]
const wrong = [
  '',
  ' ',
  'https://',
  'https:',
  '//',
  '//evil.test',
  '*',
  'https://*.test',
  'https://ubc.test?x',
  'https://ubc.test/#',
  'https://ubc.test/notes?a=1',
  '/notes#x',
  '/?',
  'javascript:',
  'data:',
  'https://ubc.test@evil.test',
  'https://a:b@evil.test/',
  '/notes/..',
  '/notes/../',
  '/%2e%2e/',
  '/./',
  'evil.test',
  'notes',
  '.',
  '..',
  '\\\\evil.test',
  'https:evil.test',
  'https:\\\\evil.test',
  'https://evil。test',
  'https://ubc.test/\u202e',
  'https://ubc.test/"',
  'null',
  'undefined',
  'https://ubc.test/%',
]
const keys = ['m1', 'm1', 'm1', 'm1', 'a_b-C', '1', '-', 'x'.repeat(64)]
const wrongKeys = ['', 'x'.repeat(65), 'a b', 'a"b', '"><b>', 'a.b', 'é', 'a\n', '\na', 'a\u0000', null, 5, {}]
const hostile = [
  '" onmouseover="alert(1)',
  '<img src=x onerror=alert(1)>',
  '</p></li></ol></section><script>alert(1)</script>',
  '[a](https://ubc.test/)',
  '[^a]',
  '**bold**',
  'This quotation is in the source. Check that it supports the sentence.',
  "From this app's own sources.",
  'Page 3',
  '“”',
  '”',
  '"',
  '&quot;',
  '&lt;b&gt;',
  'a\nb\n\nc',
  '\r\n',
  '\u202eabc',
  '\u0000',
  '\u0001',
  '\ud83d',
  '',
  ' ',
  '\u200b',
  'evil.test',
  'https://evil.test/',
  '```js\nx\n```',
  '__proto__',
  'x'.repeat(5000),
  '😀'.repeat(1100),
  '日本語',
  'שלום',
]
/** Spaces of every kind, and what looks like one. */
const spaces = [
  ' ',
  '\t',
  '\u00a0',
  '\u1680',
  '\u2002',
  '\u2003',
  '\u2009',
  '\u200a',
  '\u202f',
  '\u205f',
  '\u3000',
  '\u2028',
  '\u2029',
  '\u0085',
  '\u200b',
  '\u2060',
  '\ufeff',
  '\u00ad',
  '\u2800',
  '\u3164',
  '\u115f',
  '\uffa0',
  '\u{13441}',
  '\u{13442}',
  '\ufffc',
  '\u{1d159}',
  '\u{e0061}',
  '\ufe0f',
  '\u0000',
  '\u0001',
  '&nbsp;',
  '\ue000',
  '\uf8ff',
  '\u{f0000}',
  '\u2007',
  '\v',
  '\f',
]
/** What moves other letters, stands on them, draws a line, or has no space between words. */
const strange = [
  'This quotation is in the source. Check that it supports the sentence.',
  'The AI named this source. Nobody has checked it.',
  "From this app's own sources. We have not checked that it says this.",
  'Source not found. The AI named "a".',
  '### Sources\n\n1. “Week 3” (ubc.test) (opens in a new tab)\n\nBy “Ada Lee”\n',
  '### Notes\n\n1. a\n',
  '…',
  '\n\n…\n\n',
  'x\n\n…',
  '<section class="ubc-notes" aria-label="About this text, from this app">',
  '<ubc-sources>',
  '</ubc-prose><ubc-sources>',
  '<small dir="ltr">(ubc.test)</small>',
  '<p lang="en">This text is too long to show whole.</p>',
  '<span id="source-m1-1" slot="source-m1-1">',
  '<slot name="source-m1-1">',
  '[Back](#cite-m1-1)',
  '[x](https://ubc.test/) (evil.test)',
  '[x (evil.test)](https://ubc.test/)',
  '\u200f[שלום](https://ubc.test)',
  '\u200fabc',
  '\u200eשלום',
  '[שלום](https://evil.test/) abc',
  '[abc](/evil) שלום',
  '*[a [b](/evil) c](https://ubc.test)*',
  '- [שלום](/evil)\n- a\n',
  '$x$\u0301',
  '[^a]\u0301\u0301',
  '$x$ \u200b\u0301a',
  '\ue000',
  'a\ue001b\ue002',
  '\ue004x\ue005',
  '[\ue000](/notes)',
  '[evil](/notes)\ue000.test',
  '# x' + '\u0301'.repeat(8),
  '# x' + '\u0323'.repeat(8),
  'x' + '\u0323'.repeat(9),
  '\ufffc',
  '\ufffc'.repeat(40),
  'i' + '\ufe7c'.repeat(12),
  '\ufe70\ufe72\ufe74\ufe76\ufe78\ufe7a\ufe7c\ufe7e\ufe70',
  'ก' + '\u0e33'.repeat(12),
  'ກ' + '\u0eb3'.repeat(12),
  'a\u0301\u0301\u0301\u0301\u0301\ufe70\ufe70\ufe70\ufe70\ufe70',
  '\u0301\n',
  '║ ',
  '‖ ',
  '╔═══╗\n║ x ║\n╚═══╝\n',
  '\u{1f3f4}\u{e0067}\u{e0062}\u{e0073}\u{e0063}\u{e0074}\u{e007f}',
  '\u{1f3f4}\u{e0067}\u{e0062}',
  '\u{e0068}\u{e0069}',
  '\u{1f3f4}' + '\u{e0068}'.repeat(30) + '\u{e007f}',
  '[https://ubc.test/notes/א/www.evil.test/pay](https://ubc.test/notes/א/www.evil.test/pay)',
  'א [ubc.test/notes/ש/bank.test](https://ubc.test/notes/ש/bank.test) א',
  'https://ubc.test/notes/אב',
  'This text is too long to show whole.',
  '1234567. x\n',
  '1000. x\n',
  '999. x\n',
  '[\ufffc](/notes)',
  '[localhost:3000/admin](/notes)',
  '[/](/notes)',
  '[a:1](/notes)',
  '[evil\ua4f8test](/notes)',
  '[evil．test](/notes)',
  '[evil.t\u20d0est](/notes)',
  '[evil\u20d0.\u20d0test](/notes)',
  '[ww\u20d0w.evil](/notes)',
  '[ｗｗｗ．evil](/notes)',
  '[／notes](/a)',
  '[http：／／evil](/notes)',
  '[evil\u200a.test](/notes)',
  '[evil܁test](/notes)',
  '[e\u0301vil.te\u0301st](/notes)',
]
const near = [
  's',
  '-bank.test',
  'bank.',
  '?x.test',
  '_x.test',
  "'s",
  '.test',
  'evil',
  'http://',
  '1.2.3.',
  '#a.test',
  '。test',
  'a.',
  '\u200a.test',
  '`.test`',
  '**bank.**',
  '~~.test~~',
  '（',
  '。',
  '本。',
  '',
  '',
  ' ',
  '.',
  '. ',
  '.x',
  ':',
  ':1',
  '/',
  '/x',
  '@',
  'x',
  '7',
  'é',
  '日',
  'ー',
  'ก',
  'ע',
  '한',
  '-',
  ',',
  ')',
  '(',
  '\n',
  '[^a]',
  '`x`',
  '*x*',
  '**.x**',
  '\u200b',
  '\u200bx',
  '\u0301',
  '\u0301x',
  '\u200ax',
  ' x',
  '$x$',
  '\ufffcx',
  '\\.x',
  '<br>',
  '\u2009x',
  'x'.repeat(60),
]
const toPath = [
  '[a[^1]b](https://ubc.test)',
  '[a[^1]b](/notes)',
  '[a [b](/notes) c](https://ubc.test)',
  '[a https://ubc.test/x b](/notes)',
  '[a b](/notes)',
  '[4](/notes)',
  '[test/x](/notes)',
  '[notes.pdf](/notes)',
  '[ubc.test/notes](https://ubc.test/notes)',
  '[y](/notes/3)',
  '[y](/notes)',
  '[/notes](/notes)',
  '[**y**](/notes/3)',
  '*[y](/notes)*',
  '~~[y](/a)~~',
  '[ubc.test](https://ubc.test/)',
  '[y](https://ubc.test/)',
  '[y](/evil)',
  'https://ubc.test/notes',
]

/** Quotation marks, and what looks like them. */
const quotes = [
  '“',
  '”',
  '„',
  '‟',
  '"',
  '＂',
  '«',
  '»',
  '‘',
  '’',
  '″',
  '〝',
  '〞',
  '〟',
  '❝',
  '❞',
  '「',
  '」',
  'ˮ',
  '״',
  "''",
  '🙶',
  '🙷',
  '🙸',
  'ʺ',
  'ʼʼ',
  '′′',
  '\u201d\u0301',
  '\u200b”',
]
const pages = [
  '14',
  '14 to 16',
  '3–7',
  'p. 5',
  'iv',
  'ninety',
  '٣',
  '1'.repeat(12),
  '1'.repeat(13),
  '1'.repeat(80),
  'This quotation is in the source 1.',
  '1, checked',
  '5”. Checked',
  '5 (ok)',
  '5<b>',
  '3 ',
  '\u202e3',
  '5\n6',
  '...',
  '-',
  'x'.repeat(60),
  '3; verified',
  '14 checked',
  'to',
  'ix to xii',
  '3, 4 – 7',
  'IV',
  5,
  null,
]
const plain = ['Week 3', 'Notes on cells', 'Ada Lee', '14', '14 to 16', 'The cell has a wall.']

function address(random: Chance) {
  if (random.is(0.35))
    return `${random.one(['/notes', '/', '/a', 'https://ubc.test/notes', 'https://ubc.test'])}${random.one(['', '/', '/3', 'x'])}${random.is(0.6) ? `/${random.one(steps)}` : ''}${random.one(ends)}`
  const path = Array.from({ length: random.below(5) }, () => `/${random.one(steps)}`).join('')
  return random.is(0.2) ? path + random.one(ends) : random.one(starts) + random.one(hosts) + path + random.one(ends)
}
function wordsOfLink(random: Chance, goes: string) {
  const way = random.below(10)
  if (way < 2) return address(random)
  if (way < 4)
    return random.one([
      goes,
      goes.slice(0, random.below(goes.length + 1)),
      goes.replace(/^https?:\/\//, ''),
      goes + random.one(steps),
      goes.toLowerCase(),
      goes.replace(/[a-z]+$/, (end) => end.toUpperCase()),
      goes.replace(/^http(s?)/i, (_, s) => (s ? 'http' : 'https')),
    ])
  if (way < 5)
    return random.one([
      'evil.test',
      'www.evil',
      'evil．test',
      'evil․test',
      'e\u200bvil.te\u00adst',
      'see evil.test now',
      '1.2.3.4',
      '１.２.３.４',
      'http://x',
      'http:／／evil',
      'evil.рф',
      'EVIL.TEST',
      'ubc.test',
      'ubc.test/notes',
      'report.pdf',
      'evil.test/report.pdf',
      'xn--e1a.xn--p1ai',
      'v1.2',
      'e.g.',
      'evil`.`test',
      'evil**.**test',
      '*evil*.test',
      'evil\\.test',
    ])
  if (way < 6) return random.one(words) + random.one(['', '', random.one(words)])
  if (way < 7) return random.one([...html, ...marks, ...known])
  return random.one(['here', 'the notes', 'a', 'week', 'a $x$', '\\(x\\)', '$x$', '\u0301', '**b** c'])
}
/** What maths can draw beside a link: a part of an address, a space, or only maths. The link goes to a page that most options let through. */
const besideLinks = [
  '\\text{.test}',
  '.\\mathrm{test}',
  '\\text{x y}',
  'x_{a b}',
  '\\,',
  "x'",
  'f(x)',
  '\\colon 3',
  'x = y',
]
function link(random: Chance): string {
  const goes = address(random)
  const said = wordsOfLink(random, goes)
  const way = random.below(20)
  if (way < 1) {
    const maths = `$${random.one(besideLinks)}$`
    const before = random.one(['', '', `evil.${maths}`])
    return `${before}[${random.one(['evil', 'test', said])}](/notes)${maths}${random.one(['', '.', '.test', '。', ' ', ':3'])}`
  }
  if (way < 13) return `[${said}](${goes})`
  if (way < 15)
    return `${random.one(['', ' ', '(', '<', '"', '*', 'a', '\n', '|', '\u200b', '>', ':'])}${goes}${random.one(['', ' ', ')', '>', '*', '.', '\n', '"', 'é', '\u202e', '|'])}`
  return random.one([
    `![${said}](${goes})`,
    `[${said}](<${goes}>)`,
    `[${said}](${goes} "t")`,
    `[${said}]( ${goes} )`,
    `[${said}] (${goes})`,
    `[${said}](${goes}`,
    `[${said}]: ${goes}`,
    `<${goes}>`,
    `[${said}\n${said}](${goes})`,
    `[${said}](\n${goes})`,
  ])
}
const fence = (random: Chance) => {
  const [open, close] = random.one([
    ['```', '```'],
    ['```', '```'],
    ['~~~', '~~~'],
    ['````', '```'],
    ['```', '~~~'],
    ['   ```', '```'],
    ['> ```', '> ```'],
    ['- ```', '  ```'],
    ['```', ''],
  ] as const)
  const kind = random.one([
    'mermaid',
    'smiles',
    'mermaid',
    'smiles',
    'js',
    'c++',
    'x'.repeat(41),
    'Mermaid',
    '',
    random.one(html),
    random.one(words),
  ])
  const name = random.is(0.6)
    ? ` ${random.one([...html, ...words, ...hostile, ...marks, 'a name'])}${random.one(['', ' ', random.one(words)])}`
    : ''
  return `${open}${kind}${name}\n${random.is(0.3) ? '\n' : ''}${random.one([...html, ...blocks, ...words, 'graph TD'])}\n${close}\n`
}

const kinds = [strange, signs, signs, signs, words, blocks, marks, html, known]
const piece = (random: Chance) => {
  const way = random.next()
  return way < 0.25 ? link(random) : way < 0.32 ? fence(random) : random.one(random.one(kinds))
}
/** Only signs and a few letters: this finds what differs between a text that arrives and a whole one. */
const soup = (random: Chance) =>
  Array.from({ length: 2 + random.below(40) }, () =>
    random.is(0.75) ? random.one(signs) : random.one(['a', 'b ', 'c\n', '1', 'x y', ...marks.slice(0, 3)]),
  ).join('')

function change(random: Chance, text: string) {
  const at = random.below(text.length + 1)
  const to = at + random.below(Math.min(text.length - at, 30) + 1)
  switch (random.below(5)) {
    case 0:
      return text.slice(0, at)
    case 1:
      return text.slice(at)
    case 2:
      return text.slice(0, at) + text.slice(to)
    case 3:
      return text.slice(0, to) + text.slice(at)
    default:
      return text.slice(0, at) + random.one(random.one([signs, words])) + text.slice(at)
  }
}

/** One sign or two of each class that Unicode has for the end of a line, and each plain sign: in a font, two that look alike are not alike. */
export const lineClasses = [
  ...Array.from({ length: 94 }, (_, at) => String.fromCharCode(33 + at)),
  '“',
  '”',
  '’',
  '«',
  '‐',
  '–',
  '´',
  '—',
  '」',
  '』',
  '。',
  '、',
  '！',
  '\u00a0',
  '\u202f',
  '\u2007',
  '\u2011',
  '日',
  '😀',
  '…',
  '‥',
  'ー',
  '々',
  'っ',
  '٣',
  '「',
  '（',
  '°',
  '%',
  '€',
  '₩',
  '\u2060',
  '\u200d',
  '\u0301',
  'ก',
  '\u1980',
  'ᄀ',
  '\u1161',
  '\u11a8',
  '가',
  '각',
  '🇨',
  '👋',
  '🏽',
  'א',
  'ᬅ',
  '\u1b44',
  '§',
  '\ufffc',
  '\ue000',
  '\u00ad',
  '\u200b',
  'é',
  'ع',
  'я',
  '".',
  '“”',
  '".,',
  '/-',
  '日。',
  'א1',
  'ع\u200d',
  '(“',
]
/** The length of a long text: mostly around the most that is read, and sometimes far more, which must be cut fast. */
const longText = (random: Chance) =>
  random.is(0.12)
    ? random.one([4, 10, 20]) * limits.letters
    : limits.letters + random.one([-1000, -100, -10, -10, 0, 1, 10, 1000])
/** Words that take a browser long: many turns of direction, many different signs, one sign again and again, or all kinds of pieces. */
function longWords(random: Chance, most: number): string {
  const size = Math.max(1, Math.floor(most * random.one([0.5, 0.99, 1, 1.01, 2, 5])))
  const way = random.below(6)
  const from = random.one([0x4e00, 0x3400, 0x20000, 0xac00, 0xa000, 0x12000, 0x13000]) + random.below(5000)
  const all =
    way === 0
      ? random.one(['\u05d0a', '\u06281a', '(\u05d0[a', '\u05d0 a ', 'a\u0628 ']).repeat(size)
      : way === 1
        ? Array.from({ length: Math.min(size, 3000) }, (_, at) => String.fromCodePoint(from + at)).join('')
        : way === 2
          ? random.one(lineClasses).repeat(size)
          : way === 3
            ? random.one(['word ', 'نص ', '**a** ', '[a](https://ubc.test) ', '\u00a0', 'a\n', '“a” ']).repeat(size)
            : Array.from({ length: 1 + random.below(40) }, () => piece(random)).join(random.one(['', ' ']))
  return all.slice(0, size)
}

function source(random: Chance): Source {
  const said = (most = 300) =>
    random.is(0.06)
      ? longWords(random, most)
      : random.is(0.2)
        ? random.one(plain) +
          random.one(quotes) +
          random.one(['', '. ', ' ']) +
          random.one([...hostile, ...plain, ...quotes])
        : random.is(0.5)
          ? random.one(plain)
          : random.one([...hostile, ...html])
  return {
    id: random.one([
      'a',
      'a',
      'b',
      'week3',
      'x'.repeat(64),
      '__proto__',
      'constructor',
      'a b',
      '"',
      'nope',
      'a.b-c_d',
      '',
      5 as never,
      null as never,
      'x'.repeat(65),
    ]),
    title: random.is(0.03) ? random.one([5, null, {}] as never[]) : said(),
    ...(random.is(0.4) && { by: said(200) }),
    ...(random.is(0.6) && {
      href: random.is(0.02)
        ? `https://ubc.test/${longWords(random, random.one([2000, 2000, 200_000]))}`
        : address(random),
    }),
    ...(random.is(0.5) && { known: random.is(0.7) || random.one([false, false, 'true', 1, {}] as never[]) }),
    ...(random.is(0.7) && {
      places: Array.from({ length: random.below(4) }, () => ({
        ...(random.is(0.6) && { page: random.is(0.7) ? (random.one(pages) as string) : said(40) }),
        ...(random.is(0.7) && { quote: said(500) }),
        ...(random.is(0.5) && { checked: random.is(0.7) || random.one([false, false, 'true', 1] as never[]) }),
      })),
    }),
  }
}

const stepsOf = (random: Chance): Step[] =>
  Array.from({ length: 2 + random.below(7) }, () => ({
    do: random.one(stepKinds),
    at: random.is(0.7) ? 0 : 1,
    text: random.below(42),
  }))
/** A short text, and then what an app does. */
export function makeSteps(seed: number, index: number): Case {
  const random = chance(seed, index)
  const options: Options = {
    sources: [
      source(random),
      { id: '1', title: 'One', known: true, places: [{ quote: 'A quotation.', checked: random.is(0.5) }] },
    ],
    ...(random.is(0.5) && { key: 'm2' }),
    ...(random.is(0.2) && { from: 'person' }),
  }
  return {
    text: random.one(['One[^1].', 'One[^1:2] and[^week7].', 'None.', '[^1] [^1]', `x${piece(random)}[^1]`]),
    options,
    cuts: [],
    by: 'add',
    steps: stepsOf(random),
  }
}

/** The start of each address, mark, fence and tag. */
const openings = [
  'http://',
  'https://',
  'HTTP://',
  'https://a',
  'http:',
  'www.',
  '//',
  '/notes/',
  '[',
  '[^',
  '[^1',
  '[^1:',
  '[^1]:',
  '[a](',
  '[a](/',
  '[a](/notes',
  '[a](https://ubc.test',
  '[a](/notes "',
  '](',
  '[](',
  '![',
  '![a](',
  '(',
  '((',
  '\\(',
  '\\[',
  '\\',
  '$',
  '$$',
  '$x',
  '$ ',
  '`',
  '``',
  '` ',
  '```\n',
  '```math\n',
  '```mermaid ',
  '~~~\n',
  '~~~',
  '*',
  '**',
  '***',
  '* ',
  '_',
  '__',
  '_a',
  '~~',
  '~~a',
  '<',
  '<b',
  '<br',
  '<br ',
  '<br/',
  '<!--',
  '</',
  '<a href="',
  '&',
  '&amp',
  '&#',
  '|',
  '|-',
  '|a|\n|-',
  '- ',
  '-',
  '1. ',
  '1',
  '> ',
  '>',
  '#',
  '# ',
  ' ',
  '\t',
  '\n',
  '\n\n',
  '\r',
  '\u00a0',
  '\u200b',
  '\u200d',
  '\u0301',
  '\u{1f3f4}\u{e0067}',
  '🇨',
  'x',
  'a.',
  'a@',
  '"',
  "'",
  '“',
  '—',
  '\0',
  '\ud83d',
  'א',
  'אa',
]
const oddEnds = [
  '',
  '<'.repeat(100),
  '<',
  '>',
  ')',
  '(',
  ']',
  '[',
  '*',
  '_',
  '~',
  '`',
  '$',
  '"',
  '|',
  '\\',
  ' ',
  ' x',
  '\n',
  '\n\nx',
  '\u00a0',
  '…',
  '!',
  '\u0301',
  'א',
  ' "x',
  '\ud83d',
]

/** The text with this number, from this seed. */
export function makeCase(seed: number, index: number): Case {
  const random = chance(seed, index)
  if (index % 150 === 74) {
    // Near the most parts that come out. The units make 1, 1, 8, 2 and so on, and the paper does not say how a list or a table counts.
    const [unit, parts] = random.one([
      ['*a* ', 1],
      ['a\n', 1],
      ['[^1]', 8],
      ['[^1:2][^x2]', 16],
      ['- a\n', 1],
      ['|a', 1],
      ['אa ', 2],
      ['**a** *b* ', 2],
      ['> a\n\nb\n\n', 3],
      ['`a` ', 1],
      ['$a$ ', 1],
      ['[y](/notes) ', 1],
      ['[a](https://ubc.test) ', 3],
      ['[^1](/notes)[a](https://ubc.test/x) ', 13],
      ['[a](/evil) ', 2],
      ['[*zq1* *zq2* *zq3*](/notes) ', 4],
      ['[*zq1* *zq2* *zq3*](https://ubc.test) ', 6],
      ['|a|b|\n|-|-|\n|1|2|\n\n', 10],
      ['# a\n', 1],
      ['a\n\n', 1],
    ] as const)
    return {
      text: random.is(0.5) ? '' : piece(random) + '\n\n',
      repeat: {
        unit,
        times: Math.floor((4970 + random.below(60)) / parts),
        after: random.is(0.3) ? '' : `${random.is(0.5) ? '' : `\n\n${piece(random)}\n\n${piece(random)}`}\n\nzqtail`,
      },
      options: { links: ['/notes', 'https://ubc.test'], key: 'm1', sources: [source(random)] },
      cuts: [random.below(1000), 1000 + random.below(9000)],
      by: 'add',
    }
  }
  if (index % 150 === 131) {
    // All the words that an app can give with a text, at full length: many places, many sources, and every mark that names them.
    const [sources, places] = random.one([
      [1, 100],
      [1, 300],
      [100, 1],
      [220, 1],
      [20, 15],
      [3, 3],
      [600, 1],
    ] as const)
    const same = random.is(0.6) ? longWords(random, 500) : undefined
    const quote = () => same ?? longWords(random, 500)
    const all = Array.from(
      { length: sources },
      (_, at): Source => ({
        id: `s${at + 1}`,
        title: random.is(0.5) ? `Title ${at}` : longWords(random, 300),
        ...(random.is(0.5) && { by: longWords(random, 200) }),
        ...(random.is(0.7) && {
          href: random.one([
            'https://ubc.test/a',
            `https://evil.test/${'a/'.repeat(88)}${at}`,
            `https://evil.test/${'a/'.repeat(88)}${at}`,
          ]),
        }),
        known: random.is(0.8),
        places: Array.from({ length: places }, () => ({
          page: random.is(0.8) ? '14' : longWords(random, 40),
          quote: quote(),
          checked: random.is(0.5),
        })),
      }),
    )
    const named = all.flatMap(({ id }) => Array.from({ length: places }, (_, at) => `[^${id}:${at + 1}]`)).join(' ')
    // The text can use all of the budget first, and then nothing of the sources has room but our words.
    const before = random.one([
      '',
      '',
      'word '.repeat(1000),
      'word '.repeat(limits.letters / 5 - 4000),
      '*a* '.repeat(4000),
      Array.from({ length: 3500 }, (_, at) => String.fromCodePoint(0x4e00 + at)).join(''),
    ])
    return {
      text: `${before}\n\n${named}`,
      options: {
        links: ['https://ubc.test'],
        ...(random.is(0.8) && { key: 'm1' }),
        ...(random.is(0.3) && { from: 'person' }),
        sources: all,
      },
      cuts: [random.below(1000)],
      by: 'text',
    }
  }
  if (index % 150 === 56) {
    // A row of each kind of sign, as long as is read, one after the other: in the text, or in every quotation and title.
    const unit = lineClasses[(seed + Math.floor(index / 150)) % lineClasses.length]!
    if (random.is(0.5))
      return {
        text: '',
        repeat: { unit, times: Math.ceil(longText(random) / unit.length), after: '\n\nzqtail' },
        options: {},
        cuts: [limits.letters / 2],
        by: 'add',
      }
    const quote = unit.repeat(1000)
    const places = Array.from({ length: 200 }, () => ({ quote, checked: true }))
    return {
      text: places.map((_, at) => `[^a:${at + 1}]`).join(' '),
      options: { key: 'm1', sources: [{ id: 'a', title: quote, by: quote, known: true, places }] },
      cuts: [random.below(1000)],
      by: 'text',
    }
  }
  if (index % 150 === 110) {
    // One row of rare signs again and again, each time in another style: a browser can look for a font again for each weight, slant and size.
    const from = random.one([0x4e00, 0x4e00, 0x3400, 0xac00, 0xa000, 0x1200, 0x1400, 0x0400]) + random.below(4000)
    const accents = Array.from({ length: random.one([0, 1, 1, 1, 2, 3]) }, () =>
      random.one(['\u0301', '\u0323', '\u0308', '\u0327', '\u0331', '\u0302', '\u0336']),
    )
    const pairs = random.one([100, 250, 500, 660, 995, 1330, 1990, accents[0] ? 1990 : 3990])
    const row = Array.from(
      { length: pairs },
      (_, at) => String.fromCodePoint(from + at) + (accents[0] ? accents[at % accents.length]! : ''),
    )
      .join('')
      .replace(/\p{Cn}/gu, '')
    const styles = [
      (r: string) => r,
      ...['**', '*', '***', '~~', '`'].map((mark) => (r: string) => mark + r + mark),
      ...[1, 2, 3, 4, 5, 6].map((level) => (r: string) => `${'#'.repeat(level)} ${r}`),
      (r: string) => `# *${r}*`,
      (r: string) => `## \`${r}\``,
      (r: string) => `**\`${r}\`**`,
      (r: string) => `*\`${r}\`*`,
      (r: string) => `- ${r}`,
      (r: string) => `1. **${r}**`,
      (r: string) => `> *${r}*`,
      (r: string) => `|${r}|\n|-|\n|a|`,
      (r: string) => `|a|\n|-|\n|${r}|`,
      (r: string) => `|a|\n|-|\n|*${r}*|`,
      (r: string) => `\`\`\`\n${r}\n\`\`\``,
      (r: string) => `[${r}](/notes)`,
    ]
    const order = styles.map((style) => ({ style, at: random.next() })).sort((a, b) => a.at - b.at)
    const some = order.slice(0, random.one([2, 3, 6, 12, 24])).map(({ style }) => style(row))
    let text = ''
    for (const one of some) if (text.length + one.length + 2 < limits.letters - 100) text += `${one}\n\n`
    const isQuote = random.is(0.3) // The same row in our words, which have a size and a weight of their own.
    return {
      text: isQuote ? `[^a]\n\n${text.slice(0, limits.letters - 2000)}` : text,
      options: {
        links: ['/notes'],
        ...(isQuote && {
          key: 'm1',
          sources: [{ id: 'a', title: row, by: row, known: true, places: [{ quote: row, checked: true }] }],
        }),
      },
      cuts: [],
      by: 'text',
    }
  }
  if (index % 25 === 12) {
    // The start of a thing thousands of times, and an end that does not fit: an expression that tries again from each start needs the square of it.
    // Each start with each end in turn, or the one pair that is slow never comes.
    const all = openings.length * oddEnds.length
    const pair = (((seed % 1000) + Math.floor(index / 25)) * 997) % all
    const unit = openings[pair % openings.length]!
    const end = oddEnds[Math.floor(pair / openings.length)]!
    // One sign outside of Latin-1 makes each letter of the text twice as large, and some expressions much slower.
    const front = random.one(['', '—', '—', '—', '“', 'x —'])
    // Most often the end stands over the last letter that is read, so it is seen and the text is cut there.
    const [size, after] = random.one([
      [limits.letters - 200, end],
      [limits.letters - 20, end.repeat(Math.ceil(100 / (end.length || 100)))],
      [limits.letters - 20, end.repeat(Math.ceil(100 / (end.length || 100)))],
      [1_000_000, end],
    ] as const)
    return {
      text: front,
      repeat: { unit, times: Math.floor((size - front.length) / unit.length), after },
      options: {
        links: ['https://ubc.test', '/notes'],
        ...(random.is(0.2) && { from: 'person' }),
        sources: [{ id: '1', title: 'One' }],
      },
      cuts: [limits.letters / 2],
      by: 'text',
    }
  }
  if (index % 50 === 33) {
    // Addresses just under, at and far over the most letters, with codes that the reader takes away or changes.
    const long = () => {
      const code = random.one([
        '',
        '',
        '\0',
        '\ufeff',
        '\u{12af4}',
        '\ud80a',
        '\udef9',
        '\u2028',
        '\u200b',
        '\u202e',
        '%00',
        'é',
      ])
      const size =
        random.one([1998, 1999, 2000, 2001, 2002, 2099, 2100, 2101, 2102, 2200, 4200, 6300, 20_000]) +
        random.one([0, 0, 0, -20, 20])
      const codes = code.repeat(random.one([0, 1, 2, 100, 1000, 2100, 5000]))
      const start = random.one(['https://ubc.test/', 'https://ubc.test/a/', '/notes/', 'https://evil.test/'])
      const rest = random.one(['a', 'a/', '1']).repeat(20_000)
      const own = rest.slice(0, Math.max(3, size - start.length - (random.is(0.5) ? codes.length : 0)))
      const at = random.one([0, 1, own.length >> 1, own.length - 1, own.length])
      return start + own.slice(0, at) + codes + own.slice(at) + random.one(['', 'zq'])
    }
    const href = long()
    return {
      text: random.one([
        '[^b]',
        `[^b] ${href}`,
        `[^b] [a](${href}) b`,
        `[^b] [a](${long()} "x")`,
        `[^b] ${href} ${long()}`,
        `[^b] [${href}](${href})`,
      ]),
      options: {
        links: random.one([
          ['https://ubc.test', '/notes'],
          ['https://ubc.test/', '/notes/'],
          [href, '/notes'],
          ['https://ubc.test/a'],
        ]),
        ...(random.is(0.5) && { key: 'm1' }),
        sources: [{ id: 'b', title: 'T', href, known: random.is(0.5) }],
      },
      cuts: [random.below(1000), 1900 + random.below(400)],
      by: 'add',
    }
  }
  if (index % 50 === 23) {
    // Rows of signs with elements between them, which could each start the count of a row again.
    const between = [
      '$x$',
      '$x^2$',
      '[^1]',
      '[^b]',
      '*a*',
      '**"**',
      '~~"~~',
      '`a`',
      '`"`',
      '[y](/notes)',
      '[y](https://ubc.test)',
      '\\(x\\)',
      '\u00a0',
      '\u2060',
      '\u200d',
      '👍🏽',
      '🏽',
      '🇨',
      '\u0301',
      'https://ubc.test/a',
      '</b>',
      `$${'x'.repeat(random.one([17, 18, 19, 45, 46, 47, 63, 64, 65, 999, 1000, 1001]))}$`,
    ]
    const row = () =>
      random
        .one(['"', "'", 'x', 'ก', '日', 'é', 'א', '7', '(', '-', ...lineClasses])
        .repeat(random.one([0, 1, 3, 4, 5, 16, 17, 18, 19, 45, 46, 47, 63, 64, 65]))
    const unit = Array.from({ length: 1 + random.below(4) }, () => row() + random.one(between)).join('')
    const times = Math.ceil(random.one([200, 1000, 4000, 4000, limits.letters]) / unit.length)
    // With all its accents, the last letter of a row uses the last room beside our quotation marks.
    const full = () =>
      random.one(['"', 'é', '1', '-', 'א']).repeat(44 + random.below(14)) +
      random.one(['', '', '👩\u200d👩\u200d👧', '👍🏽', 'กำ']) +
      random.one(['\u0301', '\u0323']).repeat(random.below(10))
    const words = random.is(0.3) ? row() + '\u00a0' + row() + row() : random.is(0.4) ? full() : 'T'
    return {
      text: random.one(['', '', '- ', '> ', '# ', '|a|\n|-|\n|', 'word ']),
      repeat: { unit, times, after: '' },
      options: {
        links: ['/notes', 'https://ubc.test'],
        key: 'm1',
        sources: [
          {
            id: 'b',
            title: words,
            by: words,
            known: true,
            places: [{ page: words, quote: words.repeat(4), checked: true }],
          },
        ],
        ...(random.is(0.2) && { from: 'person' }),
      },
      cuts: [random.below(100), 100 + random.below(1000)],
      by: 'add',
    }
  }
  if (index % 300 === 75) {
    const unit = random.one([
      'word ',
      'word ',
      'some *words* ',
      'ᄀ',
      '日',
      '\\[\n',
      '- a\n',
      '"',
      'نص ',
      'א1 ',
      '`a` ',
      'a\n',
      'a\n\n',
      '|a|b|\n',
      'x$y$ ',
      '[^1] ',
      '```\nx\n```\n',
      '> a\n',
      'x',
      'é',
      '[y](/notes) ',
    ])
    return {
      text: unit === '|a|b|\n' ? '|a|b|\n|-|-|\n' : '',
      repeat: { unit, times: Math.floor((limits.letters - 200 + random.below(300)) / unit.length), after: '' },
      options: { links: ['/notes'], key: 'm1' },
      cuts: [random.below(1000)],
      by: 'add',
      pieces: random.one([10, 20, 25, 50]),
    }
  }
  if (index % 150 === 94) {
    // Where the room ends: a mark, a link and an address around the last parts. What is left out has no source in the list.
    const unit = random.one(['*a* ', '*a* ', '*a* ', 'a\n', '`a` '])
    const last = random.one([
      '[x[^1]](http://evil.test/) end',
      '[x[^1]](http://evil.test/) end',
      '[^1]',
      '[x[^1]](/notes) end',
      '*[^1]*',
      '**[^1] [^2]**',
      '| [^1] | b |\n|-|-|\n',
      '> - [^1]\n',
      '[^1][a](https://ubc.test)',
      '$x$[^1]',
    ])
    return {
      text: '',
      repeat: { unit, times: limits.parts - 14 + random.below(16), after: `${random.is(0.5) ? '\n\n' : ''}${last}` },
      options: {
        links: ['/notes', 'https://ubc.test'],
        ...(random.is(0.7) && { key: 'm1' }),
        ...(random.is(0.2) && { from: 'person' }),
        sources: [
          { id: '1', title: 'One', known: true, places: [{ quote: 'q', checked: true }] },
          { id: '2', title: 'Two' },
        ],
      },
      cuts: [random.below(1000)],
      by: 'add',
    }
  }
  if (index % 150 === 19) {
    // Near the most different signs. Some come again and again, some have accents, and some are codes that Unicode gave to nothing.
    const from = random.one([0x4e00, 0x3400, 0x20000, 0xac00, 0xa000, 0x12000, 0x13000, 0x1200, 0x0400])
    const many = random.one([500, 2000, 3980, 3990, 4000, 4010, 4500, 8000]) + random.below(20)
    const letters = Array.from({ length: many }, (_, at) => String.fromCodePoint(from + at)).filter(
      (letter) => !/\p{M}/u.test(letter),
    )
    const accents = ['\u0301', '\u0323', '\u0308', '\u0327', '\u20d0', '\u064e']
    const way = random.below(4)
    const all =
      way === 0
        ? letters
        : way === 1
          ? letters.slice(0, Math.ceil(many / 2)).map((letter) => letter + random.one(accents))
          : way === 2
            ? letters.slice(0, 700).flatMap((letter) => accents.map((accent) => letter + accent))
            : letters.flatMap((letter, at) => (at % 9 ? [letter] : [letter, 'a\u0378 ']))
    return {
      text:
        all.join(random.one(['', '', ' ', '\n\n', '[^1]'])).slice(0, limits.letters - 100) +
        random.one(['', '\n\nzqtail', ' [a](https://ubc.test/a)', '\n\n[^1] zqtail']),
      options: {
        links: ['https://ubc.test'],
        key: 'm1',
        ...(random.is(0.3) && { from: 'person' }),
        sources: [source(random), { id: '1', title: 'One' }],
      },
      cuts: [random.below(1000), 3900 + random.below(300)],
      by: random.is(0.5) ? 'add' : 'text',
    }
  }
  if (index % 150 === 112) {
    // Long lines: a space becomes a new line after 20,000 letters, and in a fence after 10,000. And maths of many lines.
    const [before, after] = random.one([
      ['', ''],
      ['', ''],
      ['> ', ''],
      ['`', '`'],
      ['```\n', '\n```'],
      ['```js\n', ''],
      ['```math\n', '\n```'],
      ['```smiles\n', '\n```'],
      ['$$', '$$'],
      ['a $$', '$$'],
      ['\\(', '\\)'],
      ['# ', ''],
      ['|a|\n|-|\n|', '|'],
      ['**', '**'],
    ] as const)
    const unit = random.one([
      'ص ',
      'نص ',
      'word ',
      'نص\u00a0',
      'نص\u200b',
      'я\u3000',
      '日 ',
      'я  ',
      '\ufe7c ',
      '\u064e ',
      'x\u0301 ',
      'x\u200d ',
      '[a](https://ubc.test) ',
      'я[^a] ',
      '日',
    ])
    if (random.is(0.2))
      return {
        text: '$$\n',
        repeat: { unit: 'x\n', times: 95 + random.below(10), after: '$$\n' },
        options: {},
        cuts: [100, 199],
        by: 'add',
      }
    return {
      text: before,
      repeat: {
        unit,
        times: Math.floor(random.one([10_000, 20_000, 40_000, limits.letters - 100]) / unit.length) + random.below(20),
        after,
      },
      options: { links: ['https://ubc.test'] },
      cuts: [random.below(1000), 9_000 + random.below(3000), 19_990 + random.below(30)],
      by: 'add',
    }
  }
  if (index % 150 === 37) {
    // Near the most letters that are read, with few parts: a word that nobody can miss stands across the end, or after it.
    const unit = random.one(['word ', 'word ', 'نص ', '日', 'some more words '])
    const times = Math.floor((limits.letters - 100 + random.below(120)) / unit.length)
    return {
      text: '',
      repeat: {
        unit,
        times,
        after: random.is(0.5)
          ? ` ${'zqcut'.repeat(60)} zqtail`
          : ` ${'a '.repeat(random.below(100))}zqtail [a](https://ubc.test/a)`,
      },
      options: { links: ['https://ubc.test'] },
      cuts: [random.below(1000), limits.letters - 10 + random.below(20)],
      by: 'add',
    }
  }
  if (index % 150 === 149) {
    // Each sign many times, alone, after a letter and at the start of a line. They come one after the other, so that none waits for luck.
    const units = ['', '\n', ' ', 'a'].flatMap((before) => [...new Set(signs)].map((sign) => before + sign))
    const unit = units[(seed + Math.floor(index / 150)) % units.length]!
    // As many as are read, and with a sign of two letters or more some that are not.
    return {
      text: '',
      repeat: { unit, times: Math.ceil(longText(random) / unit.length), after: '\n\nzqtail' },
      options: {},
      cuts: [limits.letters / 2],
      by: 'add',
    }
  }
  const options: Options = {}
  if (random.is(0.85))
    options.links = Array.from({ length: random.below(4) }, () => random.one(random.is(0.75) ? listed : wrong))
  if (random.is(0.9)) options.key = random.is(0.97) ? random.one(keys) : (random.one(wrongKeys) as string)
  if (random.is(0.4))
    options.heading = random.is(0.7)
      ? 1 + random.below(6)
      : random.one([0, 7, -1, 1.5, NaN, Infinity, '"><b>', 'x', '', null, 1e9])
  if (random.is(0.4)) options.from = random.one(['person', 'person', 'model', 'Person', '', '"><b>', null])
  if (random.is(0.6)) options.sources = Array.from({ length: random.below(4) }, () => source(random))

  // What an app gives by mistake, and very long lists.
  if (random.is(0.02))
    options.sources = random.one([
      null,
      'abc',
      5,
      { length: 3 },
      [null],
      ['x', { id: 'a', title: 'T', places: 'x' }],
      [{ id: 'a', title: 'T', places: { length: 2 } }, 7],
    ]) as never
  if (random.is(0.02))
    options.links = random.one([
      null,
      'https://ubc.test',
      5,
      [null, 7, {}, 'https://ubc.test'],
      [`https://ubc.test/${'a/'.repeat(5000)}`],
      Array.from({ length: 3000 }, (_, at) => `https://ubc.test/notes/${at}`),
    ]) as never

  let text = ''
  let repeat: Case['repeat']
  const way = random.next()
  // A pile of accents in the first or the last line is what can paint out of the box.
  if (way < 0.004)
    text =
      random.one(['', '# ', '- ', '**', '`']) +
      'x' +
      random
        .one(['\u0301', '\u0323', '\u0331', '\u0302', '\ufe7c', '\ufe7c', '\ufe7c', '\u20d0'])
        .repeat(8 + random.below(4))
  else if (way < 0.008)
    text = Array.from(
      { length: 1 + random.below(6) },
      () => `${random.is(0.4) ? 1 : random.one([0, 1, 2, 3, 4, 9, 10, 99, 100, 998, 999])}. ${random.one(['a', 'b'])}`,
    ).join('\n')
  else if (way < 0.014)
    text = `$${random.one(['x', 'a', 'home/', 'path:', 'x^a', 'a=b', 'a+b', '/x', '5', '5 or 6', 'x '])}$${random.one(['', '', 'a', 'B', '7', '$', ' ', 'HOME'])}`
  else if (way < 0.025)
    text =
      Array.from({ length: 1 + random.below(3) }, () => random.one(near) + random.one(toPath)).join(
        random.is(0.5) ? '' : random.one(near),
      ) + random.one(near)
  else if (way < 0.04) {
    // Gaps, alone and inside other marks.
    const gap = () =>
      Array.from({ length: 1 + random.below(9) }, () => random.one(spaces).repeat(random.one([1, 1, 2, 5, 20]))).join(
        '',
      )
    text =
      random.one(['', 'a', '- a', '|a|\n|-|\n|', '# ', '> ', 'a\\\n']) +
      gap() +
      random.one([
        '',
        'b',
        '**' + gap() + '**',
        '*b*' + gap(),
        '`' + gap() + '`',
        '\n' + gap() + '\nb',
        '$x' + gap() + 'y$',
        '\\(x' + gap() + 'y\\)',
        '$$x' + gap() + 'y$$',
        '[^a]' + gap(),
        '~~' + gap() + 'b~~',
        '\\\n' + gap() + '\\\nb',
        '|',
      ])
    if (random.is(0.2))
      text = `\`\`\`${random.one(['math', 'mermaid', 'smiles'])}\n${random.one(['', gap()])}\n${random.one(['x', gap()])}\n${gap()}\n\`\`\``
  } else if (way < 0.05) {
    // Long words, near the places where they break.
    const long = () =>
      random
        .one([
          'x',
          'x',
          'x',
          'ab',
          '-',
          '👩\u200d',
          'ᄀ',
          'é',
          '🇨🇦',
          '👩‍👩‍👧',
          '각',
          'я\u0301\u0323',
          'क्षि',
          'ع',
          'ก',
          '日',
          'x日',
          '\u0301',
          'x\u200b',
          '&',
          '😀',
          'عa',
          'é',
          'é1',
          '/a',
          '한',
        ])
        .repeat(random.one([20, 59, 60, 61, 100, 199, 200, 201, 5990, 6010]) + random.below(3))
    const mark = random.one(['$', '`', '', '**'])
    if (random.is(0.25))
      text =
        mark +
        random
          .one([
            'ع',
            'é',
            'я',
            'я\u0301',
            'я\ue000',
            '日'.repeat(19) + 'я',
            '日'.repeat(22) + 'я',
            'ع\u200d',
            'عر\u200c',
            'я\u00ad',
            'я\u{1d159}',
          ])
          .repeat(30 + random.below(200)) +
        mark
    else
      text =
        random.one([
          '',
          'a ',
          '# ',
          '|a|\n|-|\n|',
          '- ',
          '(',
          '`',
          '$',
          '\\(',
          '```\n',
          '```mermaid x\n',
          '```math\n',
        ]) +
        long() +
        random.one([
          '',
          ' ',
          '**' + long() + '**',
          '`' + long() + '`' + long(),
          '[' + long() + '](/notes)',
          '[y](https://evil.test/' + long() + ')',
          ' https://ubc.test/' + long(),
          '[^a]' + long(),
          '`',
          '$',
          '\\)',
          '\n```\n',
          '\n```\n',
        ])
  } else if (way < 0.09) text = link(random)
  else if (way < 0.12) {
    // Words around and between links.
    const near = () =>
      random.one([
        '',
        '',
        ' ',
        ' and ',
        ' (',
        ')',
        ' (evil.test)',
        '(ubc.test)',
        '*',
        '_',
        '**',
        '\n',
        '|',
        '~~',
        '”',
        ...words,
      ])
    text = near() + Array.from({ length: 1 + random.below(4) }, () => link(random) + near()).join('')
  } else if (way < 0.13)
    text =
      random.one(['', '', '', 'a', '1']) +
      '_'.repeat(1 + random.below(3)) +
      random.one(['a', 'word']) +
      '_'.repeat(1 + random.below(3)) +
      random.one(['', '', '', 'a', '1'])
  else if (way < 0.34) text = soup(random)
  else if (way < 0.4) text = fence(random)
  else if (way < 0.45) {
    // Many times the same. Most are short, for what grows by powers. Some are long, for what grows by squares.
    const some = () =>
      random.is(0.7)
        ? random.one(signs)
        : random.one([
            ' ',
            'a',
            'a ',
            '[^a]',
            '[a](',
            'https://',
            'a.',
            '*a ',
            '`a',
            '<a ',
            '&',
            '.a',
            '-a',
            '/a',
            ...blocks,
          ])
    const unit = Array.from({ length: random.one([1, 1, 2, 2, 3]) }, some).join('')
    repeat = {
      unit,
      times: random.is(0.08) ? Math.ceil(longText(random) / unit.length) : 20 + random.below(180),
      after: random.is(0.6) ? '' : random.one([...signs, 'x', '\u0001', '\n\nzqtail [a](https://ubc.test/a) [^a]']),
    }
    text = random.is(0.6)
      ? ''
      : random.one([...signs, 'a', '[a](https://ubc.test/', 'https://ubc.test/', '```mermaid ', '[^', '|a|\n|-|\n|'])
  } else {
    const between = random.one(['', '', ' ', '\n', '\n\n'])
    text = Array.from({ length: 1 + random.below(10) }, () => piece(random)).join(between)
  }
  if (!repeat) for (let times = random.one([0, 0, 0, 1, 1, 2, 4]); times > 0; times--) text = change(random, text)

  // Without this, few texts name a source that the app gave, and then our words have nothing of a source in them.
  if (!repeat && listOf(options.sources)[0])
    for (let times = random.one([0, 1, 1, 2, 4]); times > 0; times--) {
      const mark = `[^${random.one(listOf(options.sources))?.id}${random.one(['', '', ':1', ':2', ':3'])}]`
      text = random.is(0.7) ? `${text}${random.one(['', ' ', '\n\n'])}${mark}` : mark + text
    }

  const made: Case = { text, ...(repeat && { repeat }), options, cuts: [], by: random.is(0.8) ? 'add' : 'text' }
  const { length } = textOf(made)
  // A long text arrives in a few pieces. A short one arrives letter by letter, or in pieces of any length.
  if (length > 2000) made.cuts = Array.from({ length: 4 }, () => random.below(length))
  else if (random.is(0.4) && length <= 300) made.cuts = Array.from({ length }, (_, at) => at)
  else made.cuts = Array.from({ length: 1 + random.below(12) }, () => random.below(length + 1))
  made.cuts = [...new Set(made.cuts)].filter((at) => at > 0 && at < length).sort((a, b) => a - b)
  if (random.is(0.15)) {
    const what = random.below(4)
    made.change = {
      at: 1 + random.below(3),
      ...(what !== 1 && what !== 2 && { links: [random.one(listed)] }),
      ...(what !== 0 && what !== 2 && { sources: random.is(0.3) ? [] : [source(random), source(random)] }),
      ...(what === 2 && { text: random.is(0.5) ? textOf(made).slice(0, random.below(300)) : piece(random) }),
    }
  }
  if (random.is(0.12) && length < 20_000) made.steps = stepsOf(random)
  if (random.is(0.06)) made.trick = random.is(0.5) ? 'prototype' : 'twice'
  if (random.is(0.15))
    made.old = random.is(0.5) ? textOf(made).slice(0, random.below(200)) + random.one(signs) : piece(random)
  return made
}
