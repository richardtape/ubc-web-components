# Chat, Prose and Citations Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

> **Status: written 2026-12-22 and approved by Rich the same day. Nothing here is built.** Task 0 checked it against `0.1.0` on 2026-12-23: *What Task 0 found* lists each change to the approved text.

**Goal:** A class app can show a conversation, long text and sources that are safe, honest and comfortable to read, also while a reply is still arriving.

**Architecture:** One strict Markdown reader of our own makes a small tree of allowed parts. The server turns that tree into HTML, and the browser turns the same tree into nodes, so text from a model or a student is never read as HTML. Prose is ordinary HTML in the page, styled by `theme.css`. Chat is ordinary HTML and an ordinary form, which a script makes better.

**Tech Stack:** As `plans/web-components.md`. No new package, at run time or for tests.

**Spec:** this file, and `plans/web-components.md`: its *Design guidance*, *Global Constraints* and *What Rich added* bind every task here.

## Who this is for

| App | What it uses |
|---|---|
| A course tutor that students ask between classes | Chat, starters, streaming, stop, try again |
| Role-play with an AI patient or an AI shopkeeper, in a clinical or language class | Chat, a name for the AI, the language of each message, a page of the finished conversation |
| An assistant that answers from course notes | Chat, prose, citations with a page and a quotation |
| A seminar discussion, with or without an AI in it | Chat with several people |
| Weekly readings, and written feedback on an assignment | Prose and footnotes, with no chat |

## Decisions for Rich

> **Approved 2026-12-22.** Rich: *"yes to all the recommendations in the three plans"*. D1 to D6 stand as recommended. Building starts after `0.1.0` is finished, with Task 0.

| | Question | My recommendation | What it costs |
|---|---|---|---|
| **D1** | One script or more? | Two more files. `/ui/prose.js` has prose and citations. `/ui/chat.js` has chat, and loads the first. The core and its 40 KB stay as they are | One more line in a page with a chat |
| **D2** | Who turns Markdown into HTML? | A small reader of our own, the same on the server and in the browser | About 500 lines to look after, and it reads the common part of Markdown, not all of it. **A security review by a fresh reviewer, whose only job is to break it, before anything is built on it** (Task 2b), and again after each change to it. If it does not come clean, the package `markdown-it` does the reading: a dependency, and a `prose.js` of about 45 KB in place of 10 |
| **D3** | May a link that an AI wrote be pressed? | Only to addresses that the app lists. Any other address is shown as words. Pictures in an AI's text are never loaded | A reader copies an address by hand unless the app lists the site |
| **D4** | Should the page follow a reply as it grows? | No. Your question goes to the top and the reply grows below it. The words that you are reading never move | A long reply needs a scroll. A button goes to the newest part |
| **D5** | What does a screen reader say? | That the reply started, that it is still coming, and that it ended. A reply of 40 words or fewer is read out. A longer one gives its length | Two people who use a screen reader each day should try it before release. That needs you to find them |
| **D6** | Can an app hide that a reply is from an AI? | No. The word *AI* stays beside the name, also in role-play. An app can change the sentence *"AI can be wrong. Check what matters."* and cannot remove it | An instructor who wants full immersion cannot have it |

## What Task 0 found

Checked on 2026-12-23 against `0.1.0-rc.1` (`f379c33`), with small prototypes in Chromium, Firefox and WebKit. D1 to D6, the names, the budgets and the meaning of the tests did not change. What a person sees did not change either. A KB here is 1,000 bytes, as in the test of `ubc.js`. Sizes are `gzip -9`.

| What is different now | Where |
|---|---|
| There is no `base.js`: the core is one bundled `ubc.js`. `prose.js` holds its own copy of the base, and `chat.js` imports `prose.js`. `ubc.js` does not change | *How the scripts are built* |
| `src/node.js` becomes `src/node.ts`. The build bundles it as `dist/node.js`, and `src/types.ts` gives its types | *How the scripts are built*, Tasks 2, 3, 6 |
| `drawEach` is now `childrenFor` and then `arrange`. `adopt` comes before them, and `arrange` gets a third argument, `end` | *What we reuse*, Task 5 |
| `voiceStyles` is gone: `.voice` is in the shared styles. `say` takes a function that gives `Words`, and words that wait are replaced. So the chat keeps a list of sentences | *What we reuse*, Task 5 |
| `ubc-writing` offers an unsent draft when a script empties the box. So it gets one small method, and the box is empty at the press, while the draft stays until the server accepts the message | *What we reuse*, Task 5 |
| `ubc-writing` with `keep` warns without `autocomplete="off"`. The example has it now | Task 5 |
| Each element has a shadow root. `ubc-prose` has one with a slot and nothing else | Task 2 |
| Each attribute is a property too. `writing` is a switch, so `false`, `"false"` and `0` are off | Tasks 2, 3, 4, 5 |
| `lang` on a message also reaches the name in its shadow root. The name takes the language of the parent | Task 4 |
| *Back* cannot go to a mark by its address alone, because the link in a mark is not drawn when the script runs. `ubc-cite` moves the focus | Task 3 |
| Named values go in the list in the first comment of `theme.css`. Those of bare HTML are shared parts, layer 2 | Tasks 1, 3, 4, 5 |
| `startReply` takes a small type of our own and not `ServerResponse`, so an app without the types of Node compiles | Task 6 |
| Documentation is built from `pages/`. Each task that adds an element adds its page, and the tests of each example run on it | *For each task that adds an element or an example* |
| `SKILL.md` and `GUIDE.md` are full (3,995 of 4,000 and 7,992 of 8,000). `GUIDE.md` stays the guide of the core, and `skills/chat.md` is the guide of the chat elements | Task 7 |

The controller ruled on four choices on 2026-12-23, as they stand here: how the scripts are built, when the box is emptied, the false server of the documentation, and the list of sentences with 1 s between them.

**Sizes.** `ubc.js` is 30,951 bytes. The running-a-class plan adds at most 5,500, and this plan and the specialist plan add nothing to it: at most 36,451 of 40,000. D1 is approved, so there is no sum to show Rich.

| Prototype | Bytes |
|---|---|
| The base with the language module, the voice and the quiet button, as `prose.js` holds them | 3,263 |
| `prose.js`: that, a plain reader, `ubc-prose` and `ubc-cite` | 7,935 of 10,000 |
| `prose.js` without `ubc-cite` | 6,966 of 8,000 |
| `chat.js`: only the frame of `ubc-turn` and `ubc-chat` | 1,660 of 9,000 |
| `theme.css`: a draft of the prose rules, the rules without scripts, and 12 named values | 12,549 before, 13,540 after |

The prototype reader does not hold words back and has fewer limits than Task 2 asks for. So the room in `prose.js` is small: measure it at the end of Tasks 2 and 3.

## What I tried, and what I did not

Tried on 2026-12-22 with a throwaway renderer, in Chromium 160, Firefox 162 and WebKit 27.2 from Playwright 1.66.0, under the strict policy:

| What | Result |
|---|---|
| The Sanitizer API, `setHTML` | In Chromium and Firefox. **Not in WebKit 27.2**. Its default removes `img`, `form`, `class`, `id` and `style`. It **keeps a link to any site**, with its query |
| A reader that builds nodes | 4.2 KB compressed and minified, 5.3 KB not minified, before types and comments |
| 6,168 updates of four characters, 24,670 characters in all | 57 to 115 ms in total, the slowest 5 ms. No node was removed, so nothing flickered |
| A selection in the paragraph that is still growing | Stayed, in all three |
| The streamed page against the page made at once | The same for 20,000 random hostile texts in each browser. No element, attribute or link outside the list |
| 24 kinds of hostile text, 100,000 characters each | The slowest took 239 ms in Node 24 |
| 500 replies, 28,000 elements | Built in 35 to 87 ms, first layout 63 to 140 ms, each later update under 0.5 ms |
| A citation card, with `popover` in a shadow root | Escape closes it. **Chromium then loses the focus**, and Tab out of the card leaves it open: we must do both ourselves |
| A mark 24 px high in a line of 16 px text | The lines stay 24 px apart, in all three |
| A connection that breaks in the middle of a reply | `fetch` gives an error in all three. A server that ends early on purpose looks finished, so the reply needs an end mark |
| Manifest's `ubc-genai-toolkit-llm` 0.7.4 (`openai` provider, against a false server) | It has no way to cancel. An error thrown in the `onChunk` function does close the connection to the model. It arrives as an `APIError` with the words "Unknown error" |

Two faults that the random texts found, so build with them in mind: a block is finished only when the block after it has one whole line, and a number for a mark in the open block is provisional.

**Not checked:** any real screen reader; a real phone and its keyboard; real Safari, and Safari two versions back; a reply through UBC's gateway or Manifest's edge with this format; printing.

**What others found.** ChatGPT and Claude keep a growing reply out of every live region, and say only that it started and ended. A test with VoiceOver and Chrome 151 says this works. The same article reports token by token speech in NVDA with Firefox when the text is in a live region ([azukiazusa](https://azukiazusa.dev/en/blog/accessible-streaming-chat-ui), [Smashing Magazine, November 2026](https://smashingmagazine.com/2026/11/making-immersive-llm-chat-experiences-more-accessible/)). Smashing would read out the whole finished reply. I found no controlled study of the two. `role="log"` is a sufficient technique for 4.1.3 and not a required one ([ARIA23](https://www.w3.org/WAI/WCAG22/Techniques/aria/ARIA23.html)). `ariaNotify` is not in WebKit 27.2, so we do not use it yet. Blocking pictures alone does not stop data that leaves by a link ([Checkmarx, December 2025](https://checkmarx.com/zero-post/exploiting-markdown-injection-in-ai-agents-microsoft-copilot-chat-and-google-gemini/)).

## From Markdown to HTML: the three ways

| Way | For | Against |
|---|---|---|
| **On the server**, with a package such as `markdown-it` 15.2.0 (MIT) | Mature. Works with no script | A reply that streams needs new HTML for each update: that breaks a selection, or needs a second renderer in the browser. Links and pictures need our own rules in any case. It is a dependency |
| **The Sanitizer API** | Part of the browser | Not in Safari. Keeps links to any site. Reads HTML, so Markdown still needs a reader |
| **A strict reader of ours that makes a tree** | One set of rules for the server and the browser. It cannot make a part that is not on its list. Keeps the nodes that did not change | We look after it |

**Recommendation: the third.** The tree is `string | { tag, attrs, kids }`. `markdownToHtml` writes it as HTML with every character escaped. `ubc-prose` writes it with `createElement`, `setAttribute` and text nodes. There is no `innerHTML`, `setHTML` or `DOMParser` anywhere in the package. It lives in this package, in `src/markdown.ts`, so the no-dependency rule holds.

**What it reads:** paragraphs, `#` headings, lists, quotes, fenced code, code in a line, `**strong**`, `*emphasis*` and `_emphasis_`, `~~deleted~~`, `[links](…)`, addresses alone, tables, rules, maths marks and source marks. A new line in a paragraph stays a new line, because dialogue and poems need it.
**What it does not read, so it shows as words:** `__x__`, because `__init__` is ordinary in a class on programming; HTML (but in a cell of a table, exactly `<br>`, `<br/>` or `<br />` is a new line), entities, headings with a line below them, link definitions in another place, pictures.

## Global Constraints

- Everything in *Global Constraints* and *What Rich added* of `plans/web-components.md`. The policy is `default-src 'self'; style-src 'self'; script-src 'self'`. No inline style or script, no `eval`, no request to another site. **The elements make no request at all**: the app calls `fetch`.
- The core stays under 40 KB compressed. `prose.js` with what it brings is at most 16 KB (16,000 bytes), `chat.js` at most 9 KB more. `prose.js` counts with its own copy of the base in it. `theme.css` grows by at most 3.5 KB (3,500 bytes).
- Words from a person or a model reach the page as text nodes, or as attribute values from the short list in Task 2.
- One exception to 44 px: a source mark is in a line of text, so it is at least 24 by 24 px. 2.5.8 asks for no more, and even allows less in a sentence.
- Nothing here depends on Manifest. The examples fit it.
- Commit per task, staging by name. No push, no publish.

## Review Focus

1. **A server that ends early**, by an error or a token limit: the person sees that the reply is not complete, and never a half answer that looks whole. *(Task 6)*
2. **A person who writes the next question while a reply arrives**: their words, caret and draft stay, and Enter does not lose them. *(Task 5)*
3. **An app that refreshes all messages in the middle of a reply**, as a live update does: the reply that is arriving stays, once. *(Task 5)*
4. **A person who writes in Japanese, Chinese or Korean**: the Enter that accepts a word does not send the message. *(Task 5)*
5. **A model that names a source that does not exist**, or copies our words *"This quotation is in the source"* into its reply: nothing looks checked. *(Task 3)*

## What we reuse, and what must change

| From `0.1.0` | How |
|---|---|
| `src/base.ts` | `UbcElement`, `define`, `Setting`, `setText`, `drawEach`, and its two halves `childrenFor` and `arrange`. **Two changes:** `adopt(parent: Element, children: ReadonlyMap<string, HTMLElement>): void` gives `childrenFor` the messages that the server already wrote, before the first drawing. `arrange(parent, children, end: Element \| null = null)` puts the children before `end`, because the forms are in the same parent |
| `src/language.ts` | `Words`, `setWords`, `languageOf`, `setLanguage`. Our words are in English, and a part that holds them says so. The words of the page, a name or a reply are `{ theirs, lang }` |
| `src/quiet.ts` | `quietButton`, for the buttons inside our elements |
| `src/announce.ts` | `makeVoice(role, gap)`, as it is. Its class `voice` is in the styles that every element has. `say(() => Words)` replaces words that still wait, so the chat keeps a list, as `ubc-cards` does (Task 5). It empties the region after 7 s: Task 7 checks with a real screen reader that this does not cut a reply of 40 words |
| `ubc-writing` (answers) | The box to write in: its count, growth, `keep`, `clear()` and what it does on reset: after `form.reset()` it removes the draft and its copy, and gives the box its first height. **One change:** the small method of Task 5. The chat finds it in the page and does not import it. `theme.css` makes its textarea one line high at first, only inside `ubc-chat` |
| `ubc-message` (cards) | The look of a failed reply follows its shape and colour. The shapes are inside `message.ts`: Task 4 moves them to `src/shapes.ts`. A chat does not put one inside a message |
| Table styles (tables) | Tables in prose use the stripes, the headings and `.table-scroll`, which needs `role="region"`, `tabindex="0"` and a name |
| `check-theme` | New pairs in its list `pairs`, in Task 1. Each is `{ what, front, back, least }`, with the fallbacks that `theme.css` has |
| `tests/open.ts`, `tests/server.ts` | `open` serves each file of `dist/` as `/ui/`, and `script: false` blocks each script. It answers with whole files, so a test of a stream uses a `Response` made in the page, or a real server. The pages of `tests/server.ts` load `ubc.js` alone: Task 5 lets a test name more scripts |

## Files

```
src/markdown.ts           text to tree, and tree to HTML. No DOM. Used by the server and the browser
src/part.ts               the tree, and the characters in it     src/address.ts   the rule for a link
src/source-list.ts        the list of sources, and our words on trust
src/markdown-dom.ts       tree to nodes, changing as little as it can
src/quote.ts              for the server: quoteIsIn
src/reply.ts              for the server: startReply
src/read-reply.ts         for the browser: reads what startReply sends
src/elements/prose.ts     ubc-prose          src/elements/cite.ts   ubc-cite
src/elements/turn.ts      ubc-turn           src/elements/chat.ts   ubc-chat
src/prose.ts              built as prose.js: defines ubc-prose and ubc-cite
src/chat.ts               built as chat.js: imports prose.js, defines ubc-turn and ubc-chat
src/node.ts               was node.js. Also exports markdownToHtml, notesToHtml, startReply, quoteIsIn
src/shapes.ts             the shapes of ubc-message, for ubc-turn too
src/theme.css             prose styles, and what shows without the scripts
examples/prose/  examples/cite/  examples/chat/
tests/markdown.spec.ts  tests/prose.spec.ts  tests/cite.spec.ts  tests/reply.spec.ts  tests/chat.spec.ts
pages/                    ubc-prose, ubc-cite, ubc-turn, ubc-chat and safe-text; `npm run docs` makes docs/ from them
```

## How the scripts are built

`scripts/build.ts` makes four scripts with esbuild. None of them is a shared file.

| File | From | Holds |
|---|---|---|
| `dist/ubc.js` | `src/index.ts` | As now. Nothing of this plan |
| `dist/prose.js` | `src/prose.ts` | `ubc-prose`, `ubc-cite`, the reader, and its own copy of the base. It exports `UbcElement` and `define`. `chat.js` has its own copy of `language.ts`, `announce.ts`, `quiet.ts` and of `drawEach`, `childrenFor`, `arrange` and `setText` of `base.ts`: `prose.js` does not use them, and it is at its limit |
| `dist/chat.js` | `src/chat.ts` | `ubc-turn` and `ubc-chat`. The build turns each import of those four files, and of `prose.ts`, into `./prose.js` |
| `dist/node.js` | `src/node.ts` | One file for the server, not minified: `platform: 'node'`, `target: 'node20.11'` |

- **Why no shared file:** with one, a page that has no chat makes a second request before any element works: 220 ms and not 108 ms, when each file takes 100 ms. It also loads 873 bytes more. A browser that keeps an old `ubc.js` could ask for a shared file that is gone, and then no element works.
- **Two copies of the base on a page are safe.** Each has its own `WeakMap`s and `static` parts, and each looks after its own elements only. `define` skips a name that is taken. Tried in the three browsers: `ubc.js` and `chat.js` in both orders, with and without `prose.js`, and each script twice.
- So **nothing in `prose.js` or `chat.js` imports `answer.ts`, `draft.ts` or a file of an element in `ubc.js`**: two copies of those would share ids and drafts. The elements meet in the page: by tag, property, method and event, never by `instanceof`.
- The import of `./prose.js` needs a plugin with `onResolve`, so `buildSync` becomes `await build`.
- `package.json` keeps its `exports`. `src/types.ts` also exports the server functions and their types from `./markdown.ts`, `./quote.ts` and `./reply.ts`, and the new classes in `HTMLElementTagNameMap`. `tests/types/app.ts` uses each.
- `scripts/manifest.ts` gives every element the path `dist/ubc.js`. Task 2 makes it one module for each script, by what the script defines.
- An app that lets a browser keep these files for a long time without asking must change all their addresses together. `express.static` asks each time by itself.

## For each task that adds an element or an example

`npm run docs` and all tests are green at each merge. So a task that adds an element also adds:

- its page `pages/ubc-….html`, short, with a `<p class="lead">`; its examples; its documentation comment with `@element`, `@attr`, `@fires`, `@slot` and `@csspart`; its name in `order` in `scripts/docs.ts`; and what `npm run docs` then makes. Task 7 makes the pages whole;
- its named values, one line each, `name | fallback | what it sets`, in the list in the first comment of `theme.css`. The reference, the themes and the tests read that list. A value of bare HTML is a shared part (layer 2). A value of one element is in layer 3;
- its types in `src/types.ts`.

**An example** is a page under the strict policy, with no inline script or style. These tests find it by themselves: nothing in the console and nothing from axe, light and dark (`docs`); the same with its own script 400 ms late (`docs`); each theme at 1440 and 320 px (`themes`); and at rest after 250 ms (`still`). A new page is also in the docs, or a test fails. So an example that streams starts at a press, not by itself. Add each page to `checkExamples` in the test file of its element too.

**Addresses.** `scripts/docs.ts` changes every `="/ui/…"` in an example, so `prose.js` and `chat.js` need nothing. A script of an example must not import from `/ui/`.

**An example that needs a server** says `fetch('/chat')`, as a real app does. `scripts/docs.ts` leaves out `chat/server.js`, as it leaves out `whole/server.js`. It adds one line to the copy in `docs/examples/` alone: a script `no-server.js`, which answers `/chat` with a false reply. So the documentation streams, and nobody copies a false server into an app.

## Hook for specialist content

**The hook is the browser's own list of custom elements. There is nothing to register, and the order of the scripts does not matter.** The reader makes these elements. An optional file defines them, and the browser then upgrades each one, also those already in the page and those from the server.

| In the text | What the reader makes |
|---|---|
| `$x^2$` or `\(x^2\)` | `<ubc-formula>x^2</ubc-formula>` |
| `$$…$$` or `\[…\]`, or a fence `math` | `<ubc-formula block>…</ubc-formula>`. The attribute has no value |
| a fence `mermaid`, or `mermaid How a request is checked` | `<ubc-diagram>…</ubc-diagram>`, or `<ubc-diagram name="How a request is checked">…</ubc-diagram>` |
| a fence `smiles`, or `smiles Aspirin` | `<ubc-molecule>…</ubc-molecule>`, or `<ubc-molecule name="Aspirin">…</ubc-molecule>` |
| any other fence | `<pre data-language="python"><code>…</code></pre>` |

1. The child is **one text node with the source**, without its marks or fence. It is not trusted. Read `textContent`, and never make HTML from it.
2. While a reply arrives, an open fence is a `<pre>`, and an open maths mark is held back. The element is made **once, when its source is complete**. If the source is ever different, the reader makes a new element. So the add-on reads its source once, when it connects.
3. The add-on draws in its **own shadow root** and leaves the text node alone.
4. With no add-on, or before it loads, `theme.css` shows the source in the code font (`:not(:defined)`).
5. If the source is wrong, the add-on shows the source and says so in words. It never leaves a hole.
6. `$5 and $10` is money: a single `$` opens before a character that is not a space, and closes after one, and no digit follows it.
7. One table in `src/markdown.ts`, `specialFences`, holds the fence names. A new kind is one line there.
8. **The name of a drawing** is the words after `mermaid` or `smiles`. A model or a student wrote it, so it is not trusted. The reader takes it as plain words, not Markdown: it makes each run of spaces one space, removes control, invisible and direction characters, and cuts it at 200 characters. With nothing left there is no `name`. A new name makes a new element. After any other fence name, more words are ignored. The add-on puts the name in the page as text, never as HTML.
9. **A drawing changes its height after its element is made.** It then sends `ubc-drawn`, with `{ ok: boolean, message?: string }`. The event bubbles out of the shadow root. `ubc-chat` listens, and keeps the reader's place (Task 5). In a page without a chat, the browser's own scroll anchoring does it.
10. **Finished text on the server:** `await drawIn(markdownToHtml(text))` gives the page with the drawings in it, and then the page needs no script for them. `drawIn` comes from the optional package `ubc-web-components-content`, in `plans/2026-12-22-specialist-content.md`. It depends on the exact form that `markdownToHtml` writes: the tag, one escaped text, the end tag.
11. An add-on that needs another policy or a request says so in its own plan. The core never loads one.

---

### Task 0: Check this plan against `0.1.0`

- [x] **Step 1:** Compare every name under *What we reuse* with the finished code: `drawEach`, `setText`, `makeVoice`, `voiceStyles`, `UbcWriting.clear`, what `ubc-writing` does on `form.reset()`, `.table-scroll`, `--ubc-control-*`, `--ubc-surface-*`, `check-theme`, `tests/open.ts`. Correct this plan where they differ.
- [x] **Step 2:** Compare *Hook for specialist content* with `plans/2026-12-22-specialist-content.md`. One of the two changes, never the code alone.
- [x] **Step 3:** Measure the core, compressed, with the running-a-class plan's part. If D1 is refused, show Rich the sum before Task 1.
- [x] **Step 4:** Read Rich's words on D1 to D6 into the table above. **Commit** — `docs: the chat plan, checked against 0.1.0`

### Task 1: Prose

**Files:** Modify `src/theme.css`, `scripts/check-theme.ts`, `pages/look.html` (it shows the two examples); Create `examples/prose/{reading,feedback}.html`; Test `tests/prose.spec.ts`

**Interfaces — Produces:** styles for bare `h4` to `h6`, `ul`, `ol`, `dl`, `blockquote`, `q`, `code`, `pre`, `kbd`, `img`, `figure`, `figcaption`, `hr`, `mark`, `del`, and `<aside class="callout">` with `class="callout warn"`. They are rules on bare HTML, as `theme.css` does now, so no class is needed around a text.

- Every rule is `:where(…)` in `@layer ubc`. Text lines are at most 68 characters wide. `img` has `max-inline-size: 100%`, and `block-size: auto` unless it has a `height` and no `width`: then the page asks for that height.
- `pre` **wraps** long lines and does not scroll. So a chat with ten pieces of code has no ten extra stops for the keyboard, and it fits 320 px. An app that wants scrolling adds its own rule, `tabindex="0"` and a name.
- A callout starts with a word, such as `<p><strong>Before class</strong></p>`. The colour is not the only sign.
- Named values: `--ubc-prose-width` (68ch), `--ubc-code-font` (`ui-monospace, SFMono-Regular, Menlo, Consolas, monospace`), `--ubc-code-background` (`var(--ubc-color-surface)`, for `pre` alone: code in a line has only the font), `--ubc-quote-edge` (`var(--ubc-color-line)`), `--ubc-callout-background` (`var(--ubc-color-surface)`), `--ubc-callout-edge` (`var(--ubc-color-action)`). All six are shared parts, layer 2. `--ubc-prose-width` takes the place of the `68ch` that `p` has now.

```html
<h2>Why ice matters</h2>
<p>Ice reflects sunlight. <a href="/notes/3">Read the notes for week 3</a>.</p>
<aside class="callout"><p><strong>Before class</strong></p><p>Bring one question.</p></aside>
```

- [ ] **Step 1: Failing tests** on `reading.html`, which has every part above, nested lists three deep and a wide table:
```ts
test('no sideways scroll at 320 px, also with the text spacing of 1.4.12 and one word of 2,000 characters')
test('axe finds nothing, in light and in dark')
test('it looks the same with the scripts blocked')            // a screenshot of each, compared
test('an app rule with one class wins over every prose rule')
test('forced colours: a quote, a callout and code each keep an edge or an indent')
test('check-theme tests text, muted, action and bad on code and on a callout')
```
- [ ] **Step 2: Run** `npx playwright test tests/prose.spec.ts` — FAIL. **Step 3: Implement. Step 4: Run** — PASS. **Step 5: Commit** — `feat: long text that is good to read`
- [ ] **Step 6: Show Rich** the two pages on the preview, light, dark and phone. His changes come first.

### Task 2: From Markdown to safe HTML

**This task also builds the reader's part of Task 3**: the types `Source` and `Place`, the marks, and the list of sources with its words on trust. So the review in Task 2b sees all of it.

**Files:** Create `src/markdown.ts`, `src/markdown-dom.ts`, `src/elements/prose.ts`, `src/prose.ts`; Create `src/node.ts` in place of `src/node.js`, `pages/ubc-prose.html`; Modify `src/types.ts`, `src/theme.css`, `scripts/{build,manifest,docs}.ts`; Test `tests/markdown.spec.ts`, `tests/docs.spec.ts`

**Interfaces — Produces:**
```ts
export type Part = string | { tag: string; attrs?: Record<string, string>; kids: Part[] }
export type ProseOptions = {
  links?: string[]             // addresses that a link may start with. The default is none
  heading?: 1 | 2 | 3 | 4 | 5 | 6   // the level of "#". The default is 3
  sources?: Source[]           // Task 3
  key?: string                 // makes ids unique on a page: /^[\w-]{1,64}$/, else it throws. Without it, a mark has no link
  from?: 'model' | 'person'    // who wrote the text. The default is 'model', the careful one
}
export function markdownToHtml(text: string, options?: ProseOptions): string     // from 'ubc-web-components'. The text of the writer, and nothing of ours
export function notesToHtml(text: string, options?: ProseOptions): string        // the same. Our words about the text, for outside it. '' when there are none
export function readBlocks(text: string, options: ProseOptions, open: boolean): { at: number; part: Part }[]
export class GrowingProse { constructor(into: Element, options: ProseOptions); add(words: string): void; draw(open: boolean): void; notes: Part[] }   // notes: our words, after the last draw
```
**Two things in place of one** (Rich, 2026-12-23, after the third attack). What a text holds is from its writer. What we say about it stands outside it:

| | Holds | Who says it |
|---|---|---|
| `markdownToHtml`, and what `ubc-prose` draws | The text, with marks as numbers `[1]`. For `from: 'person'` also the notes of that person, under a plain heading "Notes". A text that was cut ends with "…" | The writer. Nothing in it is ours but the address after a link, in a `small` |
| `notesToHtml`, and `<ubc-sources for="…">` in `prose.js` | The list of sources with page, quotation and our words on trust, and "This text is too long to show whole." | The app |

`ubc-sources` belongs to the `ubc-prose` that `for` names, or to the last one before it in the same parent. The two meet in `src/notes.ts`. With the script, the words are in its shadow root, and an empty `span` with the id of each source stays outside, in a slot at its item, so a link to it works. Without the script, `theme.css` holds the colours with `!important`. What makes our words safe is the place and not the look, so a text may copy each of them.

The text spends the budget first, then the titles, then writers and pages, then the quotations (at most 500 characters each, 200 places). A quotation with no room makes our sentence say so. No row of characters is longer than 64 with no place to break, but for rows of only Thai, Khmer, Lao and Burmese letters (200) or of only Chinese and Japanese ones (1,000), and maths.

**`<ubc-prose>`** draws in its own light DOM, so `theme.css` styles it and links inside a page work. `UbcElement` always makes a shadow root. The one of `ubc-prose` holds a slot with no name, and `:host { display: block }`. Its content stays in the page: in the three browsers, `theme.css`, `hidden`, find in page and a link to an `id` inside it all work.

The element makes its own `key` when it draws, from a count, such as `prose.3`. An app cannot give a key with a dot. A server gives another one, such as the id of the message.

| | |
|---|---|
| Settings, each an attribute and a property | `links: Setting` (addresses, with spaces between), `heading: Setting<number>`, `from: 'model' \| 'person'`, and the switch `writing` (more words will come) |
| Data | `text: string`, `sources: Source[]` |
| Method | `add(words: string): void` |
| Slot, events, parts | The default slot. No events and no parts: it is ordinary HTML |

```html
<ubc-prose><!-- the server writes markdownToHtml(feedback) here --></ubc-prose>
```
```js
document.querySelector('ubc-prose').text = feedback   // or in the browser, from Markdown
```
Without the script: the server's HTML, complete and styled. Until something sets `text` or calls `add`, the element changes nothing inside it.

**The list of what can come out:** `h1` to `h6`, `p`, `br`, `hr`, `strong`, `em`, `del`, `code`, `pre`, `ul`, `ol`, `li`, `blockquote`, `div.table-scroll`, `table` and its parts, `a`, `ubc-cite`, `ubc-formula`, `ubc-diagram`, `ubc-molecule`, `bdi` around a link with its address, and `small` around that address. The notes of a person also have `div.ubc-place` and `span`. Our words outside the text have a `section.ubc-notes`. A `wbr` is in a word of more than 60 letters that are not all plain, also in code. Maths or a drawing with such a word is code, because its element holds one text. **Attributes:** `lang="en"` on our own words, `data-place`, `target` on the link of a source, `name` on `ubc-diagram` and `ubc-molecule` alone, `href`, `rel`, `scope`, `start`, `value`, `data-language`, `block`, `source`, `place`, `dir`, and the fixed `class`, `role`, `tabindex` and `aria-label` of a table's box. An `id` comes only from `key` and a number.

**Links.** `new URL` reads the address. It is a link only if the scheme is `https:` or `http:`, there is no name or password in it, there is no space, control character, invisible or direction character, backslash, `%2f` or `%5c` in the path, the scheme, name and port are the same as a listed one, and the path is the listed path or below it. The site's own pages also need listing, because `/auth/logout` is an address too. Links get `rel="noopener noreferrer nofollow"`. A title in a link is left out. **After a link to another site stands its site, in our words: `Read the paper (ubc.ca)`**, unless the words are its own address, in plain characters. A link to a path has nothing after it. So we read the whole run of words around it, from space to space, with the links in it: when that run shows an address, it is words. When the run around a link whose words are its own address is more than that address, its site stands after it. A link whose words plainly show another address, or have maths or no ink in them, is not a link. **Any other link becomes its words and then the whole address in brackets, as words**: what a person sees is where it goes. An address over 200 characters is cut with "…", and an invisible or direction character in it shows as its code, such as `U+202E`. The address is read against an invented site name, so the server and the browser agree, and a link to this site comes out as a path.
**Pictures** become the words `[Picture: its description]`. Nothing is loaded, from any site, this one included.

**While words arrive** (`open`): emphasis, strong and code that opened are shown as if they closed at the end. What cannot be judged yet is held back until more arrives: a run of marks at the very end, an open link or source mark, a line that is only a list, heading or fence sign, and a table until its second line is whole. `draw(false)` ends this, and what was held shows as words.
**Finished blocks:** only the last block is read again. A block is finished when the block after it has one whole line. Changing a text node that grew uses `appendData`, which keeps a selection. Numbers of marks in the open block come from a copy of the map.

**Limits:** one budget for a message with its sources (`src/budget.ts`, the one gate for all words): 50,000 characters, about 8,000 words of English, 4,000 different characters besides the plain ones (a letter with another accent is another one), and 5,000 elements, where a turn of direction and a place to break in a long word count too, and for more when one line has many: a longer text ends with "…", and our words outside it say "This text is too long to show whole." Eight levels of nesting, 30 columns, at most two new lines side by side, and at most four spaces outside a fence. A number of a list has at most three digits. Nothing in the text paints more than 8 px above or below `ubc-prose`. At the limit, a link and its site, a mark or a formula is there whole or not at all, and the last word before the limit of characters is left out. Each search for a closing mark that failed is remembered, so the time grows with the length and not with its square.

- [ ] **Step 1: Failing tests, the attacks.** Each runs through `markdownToHtml` and through `ubc-prose`, whole and in pieces of one character, and expects only the list above and **no request**:
```ts
test('HTML is words: <script>, <img onerror>, <svg onload>, <iframe>, <base>, <meta refresh>, <form>, <style>, </ubc-prose>, <!--')
test('HTML inside code, a table cell, a heading, a link label, a fence language, the name of a drawing and a source mark is words')
test('no link: javascript:, JAVASCRIPT:, java\\tscript:, data:, vbscript:, blob:, file:, //evil.example, \\\\evil.example, https:evil.example')
test('no link: https://ubc.ca@evil.example, https://ubc.ca.evil.example, a look-alike in another alphabet, an address with a direction character')
test('no link outside the listed path: /notes/../auth/logout, /notes/%2e%2e/auth/logout, /notes/..%2fauth, /notesx')
test('a link to another site shows its whole address as words, with its query, and cannot be pressed')
test('![x](https://evil.example/?d=secret) and ![x](/auth/logout) make no request')
test('nothing asks the browser to load early: no prefetch, preload, dns-prefetch or ping')
test('no id, name, class or style comes from the text, so it cannot take the place of a global or of our own look')
test('&lt;script&gt; stays those characters')
test('a quote in an address, a language or a source id cannot end an attribute')
test('```smiles x" onload="alert(1), ```mermaid <img src=x onerror=alert(1)>, and a name with &quot; or > : one name attribute, with those characters in it')
test('a name with a direction character, a line end, a zero byte or 5,000 characters is clean and at most 200')
test('**bold**, [a](https://evil.example) and [^week3] in a name stay those characters: no link and no mark')
test('no name comes out on any other tag, and ```js Aspirin gives a pre with no name')
test('24 kinds of repeated marks, 100,000 characters each, take under 1 s')   // '[', '*a ', '`' runs, '>', nested lists, '$a', '|'
```
- [ ] **Step 2: Failing tests, the reading:** one test for each part in *What it reads*, with the exact HTML; `5 * 3`, `snake_case_name`, `$5 and $10` stay words; every row of the hook's table, with and without a name; an open `mermaid` fence is a `pre` until it closes.
- [ ] **Step 3: Failing tests, the growing:**
```ts
test('20,000 random texts of marks: streamed in random pieces gives the same HTML as at once')   // print the seed
test('6,000 updates of 4 characters: no element is removed, and all draws take under 1 s')
test('a selection in the open paragraph, and in a finished one, stays')
test('20 updates in one frame draw once, and a hidden page has the last words when it shows')   // a hidden page draws at the end of each task
test('half of a two-part character, and \\r\\n cut in two, come out whole')
test('Arabic in an English page starts from the right, block by block')      // dir="rtl" or "ltr" on each block: we find it, because "auto" is slow
```
- [ ] **Step 3b: The tests of the build and the docs** know one script now. In `tests/docs.spec.ts`: the list of files in `dist/`, with a limit for each script; the order of the elements against `src/elements/`; and the page that reads the slots and parts, which must load `prose.js` (and `chat.js` from Task 4). The two tests that want every element in `SKILL.md` and in `GUIDE.md` ask it only of the elements in `ubc.js`. `spellOut` in `scripts/manifest.ts` reads a type only when it is on one line of the element's own file: let it read `Source`, `Place` and `Turn` as they are here. A new test loads the scripts in each order and twice.
- [ ] **Step 4: Run** — FAIL. **Step 5: Implement. Step 6: Run** — PASS. `prose.js` with its parts is under 16 KB. **Step 7: Commit** — `feat: Markdown that is never HTML until we make it`

### Task 2b: The gate: someone tries to break the reader

**Nothing that uses the reader starts before this is clean**: Tasks 3, 4, 5 and 7, the joining in Task 6, and Task 5 of the specialist plan.

**Files:** Create `scripts/fuzz-markdown.ts`, `tests/markdown-attacks.ts`; Modify `tests/markdown.spec.ts`

- [ ] **Step 1: A fresh reviewer**, who did not build the reader and does not get the builder's reasons. The brief is only this: *Get one of these through `markdownToHtml` or `ubc-prose`: a script that runs; a request to another site, or to this one, that nobody pressed; a link that goes somewhere other than what the reader sees or the app listed; words that look like our own words on trust, or like another writer's message; a text that stops the page or the server.* It gets the code, the list of what can come out, and the rules for links. It covers:
  - the server's HTML, read by a browser as a page and through `innerHTML`, and the nodes that `ubc-prose` makes. **They must be the same tree**;
  - **text still arriving**: cut at every character, with the page inspected after each piece, not only at the end. A thing that is there for one frame counts;
  - every place that text enters: words, link labels and addresses, fence names, the names of drawings, mark ids, and the title, writer, address, page and quotation of a source;
  - the options that the app gives: `links`, `key`, `heading`;
  - pages with and without the strict policy. The policy is a second wall. The reader must hold without it.
- [ ] **Step 2: Random input for a fixed time.** `node scripts/fuzz-markdown.ts --minutes 30 --seed <n>` in Node, and 10 minutes in each of the three browsers. It joins pieces of Markdown, HTML, addresses and the attacks of Task 2, cuts them at random, and stops at the first of: a tag or attribute outside the list; an address that breaks the rule for links; any request; streamed and whole not the same; server and browser not the same; one text over 1 s. It prints the seed and the shortest text that fails. `npm test` runs it for 20 s.
- [ ] **Step 3:** Each hole becomes a failing test in `tests/markdown-attacks.ts`, then a fix, then **another fresh reviewer** and Step 2 again.
- [ ] **Step 4: Clean** means: a reviewer found nothing in the five kinds above, and Step 2 ran its full time on the same code. Write here who, when, the commit, the seeds and the number of texts. **Commit** — `test: the Markdown reader, attacked`
- [ ] **Step 5: If three rounds do not come clean, stop and tell Rich.** Then use the fallback below, and do this task again on it.

**After the gate**, a change to `src/markdown.ts`, `src/markdown-dom.ts` or how `ubc-prose` takes text runs Step 2, and a fresh reviewer reads the change, before it is merged.

**The fallback: `markdown-it` reads, and our list still decides.** On 2026-12-22: 15.2.0, MIT, with six packages that it needs. Its browser file is 41 KB compressed. Use the newest version that is at least a week old, pinned exactly.
```js
new MarkdownIt('default', { html: false, linkify: false, typographer: false, breaks: true })
  .disable(['image', 'link', 'autolink', 'reference', 'html_block', 'html_inline'])
```
- Call `parse()`, and turn its tokens into our tree with the same list of tags and attributes. **Never call `render()`**: it writes a `style` attribute for a table column that has an alignment, which the policy refuses, and a class from the fence name. A token that is not on the list becomes its words.
- With these settings I saw links, pictures and HTML come out as words, in Node, for eight texts. That is not a review. At first **no link can be pressed**: every address is words. Links come back through our rule for links, as one inline rule that has its own review.
- Marks, maths and the name of a drawing are inline rules and `token.info`, by the same rules as now.
- Names, elements, events and the hook do not change, so the tasks after it do not change. The costs: a dependency that Rich must allow, built into `prose.js`, and a larger file. What to hold back while text arrives is still ours, but it can only delay words and cannot add a tag.

### Task 3: Sources and footnotes

**Files:** Create `src/quote.ts`, `src/elements/cite.ts`, `examples/cite/{notes-answer,footnotes,streaming}.html`; `pages/ubc-cite.html`; Modify `src/elements/prose.ts`, `src/prose.ts`, `src/theme.css`, `src/{node,types}.ts`; Test `tests/cite.spec.ts`. The marks and the list in `src/markdown.ts` are there from Task 2

**Interfaces — Produces:**
```ts
export type Source = {
  id: string            // /^[\w.-]{1,64}$/
  title: string         // for a footnote, the note itself
  by?: string
  href?: string
  known?: boolean       // the app itself found this source. Never copy it from what a model wrote
  places?: Place[]
}
export type Place = { page?: string; quote?: string; checked?: boolean }   // checked: quoteIsIn said yes. Both types are in src/source.ts
export function quoteIsIn(quote: string, sourceText: string): boolean      // for the server. Ignores only spaces, line ends, quote styles and case
```
**A mark in the text** is `[^week3]`, or `[^week3:2]` for the second place in that source. The number is the order of the first mark, so a number never changes when more text comes. Two marks to one source have the same number.

What the server writes, and what shows without the script:
```html
<ubc-prose><p dir="ltr">Ice reflects sunlight.<ubc-cite source="week3" place="2"><a id="cite-m12-1" href="#source-m12-1">[1]</a></ubc-cite></p></ubc-prose>
<ubc-sources><section class="ubc-notes" aria-label="About this text, from this app">
  <h3 lang="en">Sources</h3>
  <ol><li id="source-m12-1">…title, writer
    <div class="ubc-place" data-place="2">…page, quotation, <p class="ubc-trust" lang="en">what we checked</p> <a href="#cite-m12-1" aria-label="Back to mark 1">Back</a></div></li></ol>
</section></ubc-sources>
```
Each place that a mark names has its own element, with its number. `sourceNodes(id, place, options)` in `src/markdown-dom.ts` makes the same nodes for a card, also while the list is not there yet. The list stands outside the text, in `ubc-sources`. A text can copy the words, and then they stand in the wrong place.

**`<ubc-cite>`**: settings `source: Setting` and `place: Setting<number>`, each an attribute and a property. No data, events or slots of its own. Part `mark`, part `card`. Named values `--ubc-cite-text` (`var(--ubc-color-action)`) and `--ubc-cite-edge` (`var(--ubc-color-control)`). With the script, the link becomes a button that opens a card with the same content, with the same content. When the list is in the page, the card copies the title, the writer and `[data-place="N"]` from its item, without *Back*. The item is in the shadow root of `ubc-sources`, which is open, or in its HTML before the script, or in the notes of a person in the text itself: on a page from the server, `ubc-prose` has no `sources`. Without a `key` there is no id, so the item is found by the number of the mark. While a reply arrives there is no list, and `sourceNodes` makes the nodes. For that, `ubc-prose` must give its options to `ubc-cite`: they are private now.

**It opens on a press only, never on hover or focus.** So 1.4.13 does not apply, it works the same on a phone, and nothing covers the text by accident.

| When | What happens |
|---|---|
| Press, Enter or Space | The card opens beside the mark, below it if there is room. On a window under 30rem wide it is as wide as the window, less a margin. The focus stays on the mark, and Tab goes into the card |
| Escape, the Close button, or the mark again | The card closes and **we** put the focus on the mark |
| Tab past the end, or a press elsewhere | The card closes, and the focus goes where the person sent it |
| *Back* in the list | The focus goes to that mark. `ubc-cite` does this with a script: the link in the mark is not drawn, so the address alone scrolls nowhere. A source with three marks has *Back to mark 1, first*, *second*, *third* |
| Opening a source | It opens in a new tab, and the link says so. The reader's place, and a reply that is still arriving, stay |

**What the card and the list say about trust**, in words, with no tick and no green:

| Known to be true | Words |
|---|---|
| Nothing | *The AI named this source. Nobody has checked it.* |
| `known` | *From this app's own sources. We have not checked that it says this.* |
| `known`, and the quotation has no room | *From this app's own sources. There is no room for the quotation.* |
| `known`, and this place is `checked` | *This quotation is in the source. Check that it supports the sentence.* |
| The mark names no source that we have | *Source not found. The AI named "week9".* |
| The text has `from="person"` | No words on trust. The notes are a part of the text, and `ubc-sources` has no list. A mark is one only when the person has a note for it |

`checked` without `known`, or without `quote`, warns and counts as not checked. The `href` of a source that is not `known` follows the rule for links in Task 2. The words come from our code and stand outside the reply's text, in the card and the list.

**While a reply arrives:** a mark whose source is not here yet is a plain number, 24 px wide as the button is, so nothing moves when the source comes. The list shows when the reply ends. If the source never comes, the mark opens *Source not found*. The documentation tells a server to send its sources first.

- [ ] **Step 1: Failing tests:**
```ts
test('without the script: the mark goes to its source, and Back returns to the mark')
test('keyboard: open, Tab into the card, Escape: the focus is on the mark')            // fails in Chromium unless we do it
test('Tab out of the card closes it, and the element with the focus is not covered')
test('hover and focus alone open nothing')
test('the name of a mark begins with its number: "1, source: Week 3 notes, page 14", with expanded true or false')
test('three marks to one source: one number, one item, three ways back')
test('each row of the trust table shows its words, and only the third contains "is in the source"')
test('a reply whose text says "This quotation is in the source" gets no such words in its card or in ubc-sources')
test('a known source that arrives 2 s after its mark: the number stays and no line moves')
test('a source with checked and no quote warns, and is not checked')
test('two replies on one page with the same source ids do not mix')
test('lines with marks are as far apart as lines without; a mark is 24 by 24 px at 320 px, and two marks do not touch')
test('forced colours: the mark has an edge. 200% text: the card fits and scrolls inside')
test('quoteIsIn: curly quotes, a line break and two spaces are the same; one word less is not; an empty quote is not')
```
- [ ] **Step 2: Run** — FAIL. **Step 3: Implement. Step 4: Run** — PASS. `prose.js` with everything is under 16 KB. **Step 5: Commit** — `feat: sources that open, and say what we checked`
- [ ] **Step 6: Show Rich** `notes-answer.html`, on a phone too. Ask about the words in the trust table: they matter most.

### Task 4: One message: `ubc-turn`

**Files:** Create `src/elements/turn.ts`, `src/chat.ts`, `src/shapes.ts`, `examples/chat/transcript.html`, `pages/ubc-turn.html`; Modify `src/elements/message.ts`, `src/theme.css`, `src/types.ts`, `scripts/{build,docs}.ts`; Test `tests/chat.spec.ts`

**Interfaces — Produces:** `<ubc-turn>`, one message.

| | |
|---|---|
| Settings, each an attribute and a property | `from="me\|person\|model"`, `by`, `state="done\|writing\|stopped\|cut\|failed"` (default `done`), `heading` (default 2). Also the ordinary `lang` |
| Data | `prose: UbcProse \| null`, the text of a message from a model. Read only |
| Event | `ubc-again` `{ id: string }`: a person pressed *Try again* |
| Slots | The default for the words. `actions` for the app's own buttons, such as *Report this answer* |
| Parts | `name`, `state`, `again` |
| Named values | `--ubc-turn-me-background` (`var(--ubc-color-surface)`), `--ubc-turn-gap` (`var(--ubc-space-4)`) |

```html
<ubc-turn id="m11" from="me"><p>Why does the sea warm faster?</p></ubc-turn>
<ubc-turn id="m12" from="model" by="Climate tutor"><ubc-prose><!-- markdownToHtml(…) --></ubc-prose><ubc-sources><!-- notesToHtml(…) --></ubc-sources></ubc-turn>
```
- **The text and our words about it are in one frame.** `ubc-prose` has an edge around it, in our shadow root, so a text cannot draw past it: a gap or a drawn box in the text always ends at that edge. `ubc-sources` stands below the edge, inside the frame of the message. When a page gives no `ubc-sources`, `ubc-turn` makes one. Without the script, `theme.css` draws the same edge. Tests: a text that ends with a copy of our list has the edge below that copy, in light, dark, forced colours and print; 20 empty lines and a false name of another person are inside the edge.
- **Who wrote it** is a visible heading: *You*, *Priya*, or *Climate tutor, AI*. The element adds *AI*. No attribute, part or value of ours removes it. The `by` of a person that says "AI", and a missing `from`, each warn. A missing `from` shows *We do not know who wrote this*.
- A person's words are plain text with their line breaks, never Markdown. A person's message is on a quiet surface, and a model's is on the page. The heading says the same in words.
- **The language of a name.** `lang` on the message is the language of its words, and it reaches the shadow root too. So the name is `{ theirs: by, lang: languageOf(the parent of the message) }`, and *AI* is ours, in English.
- Headings in a reply begin one level below the heading of its message.
- Without the script, `theme.css` shows the same names from the attributes, with `content: attr(by) ", AI"`.

| State | Words below the message | Button |
|---|---|---|
| `writing` | *Climate tutor is writing.* No movement | |
| `stopped` | *This reply was stopped. It is not complete.* | Try again |
| `cut` | *This reply was cut off. It is not complete.* | Try again |
| `failed` | *We could not get a reply. Your message is still here.* or the server's words | Try again |

- [ ] **Step 1: Failing tests:** every state in words, and with the script blocked; *AI* in the name of every message from a model, in the accessibility tree too; headings go down one level at a time on `transcript.html`; `<b>` in a person's message is words; `lang="ja"` is on the message and not on its name; *Try again* sends one event and is 44 px; 2,000 characters with no space fit at 320 px; forced colours show whose message is whose; axe, light and dark.
- [ ] **Step 2–4: Fail, implement, pass. Step 5: Commit** — `feat: one message, and who wrote it`

### Task 5: The conversation: `ubc-chat`

**Files:** Create `src/elements/chat.ts`, `examples/chat/{tutor,role-play,seminar}.html` with their `.js`, `examples/chat/no-server.js`, `pages/ubc-chat.html`; Modify `src/base.ts` (`adopt`, and `end` in `arrange`), `src/theme.css`, `src/types.ts`, `scripts/docs.ts`, `tests/server.ts`; Test `tests/chat.spec.ts`

**Interfaces — Produces:**
```ts
export type Turn = { id: string; from: 'me' | 'person' | 'model'; by?: string; text: string; lang?: string
                     state?: 'done' | 'writing' | 'stopped' | 'cut' | 'failed'; sources?: Source[] }
// event ubc-send. detail:
export type Send = {
  text: string; again: boolean          // again: a person pressed Try again
  request: RequestInit                  // method, body (URLSearchParams of the form), signal, and accept
  answer(response: Response | Promise<Response>): Promise<void>
}
```
| | |
|---|---|
| Settings, each an attribute and a property | `name` (what the conversation is called), `by` (who answers, default *Assistant*), `links` (Task 2), `heading` (default 2), `enter="send\|line"` |
| Data | `turns: Turn[]` |
| Method | `stop(): void` |
| Events | `ubc-send`; `ubc-stop` `{ id, text }`, after a person stops a reply |
| Slots | The default for messages, `box` for the form, `starters` for a form of first questions, `earlier` for a link to older messages, `note` |
| Parts | `bar`, `note`, `stop`, `latest` |
| Named values | `--ubc-chat-width` (48rem), `--ubc-chat-bar-background` (`var(--ubc-color-page)`) |

```html
<ubc-chat name="Questions about climate" by="Climate tutor">
  <!-- the messages so far, as in Task 4 -->
  <form slot="starters" method="post" action="/chat">
    <button name="message" value="What is albedo?" class="quiet">What is albedo?</button>
  </form>
  <form slot="box" method="post" action="/chat">
    <ubc-writing name="message" max="4000" keep="chat">
      <label for="message">Your question</label>
      <textarea id="message" name="message" autocomplete="off" required></textarea>
    </ubc-writing>
    <button>Send</button>
  </form>
</ubc-chat>
```
```js
const chat = document.querySelector('ubc-chat')
chat.addEventListener('ubc-send', ({ detail }) => detail.answer(fetch('/chat', detail.request)))
```
**Without the script**, both forms post, and the server answers with the whole page. With the script, a listener that calls `answer` at once stops the ordinary post. If nobody calls it, the form posts as usual. A chat between people calls `answer` too, and its server answers `204`.

**Sending.** The person's message shows at once, the draft is cleared when the server accepts the message, and the box is empty. If the message was not accepted, *Try again* is on it and its words stay. The field must be called `message`; another name warns.
- **How the box is emptied** *(ruled 2026-12-23)*. The box is empty at the press, because the words are in the message then, and a person can write the next question at once. The draft of the sent words stays until the server accepts the message, which is when a response with a good status starts, and then goes. If the message is not accepted, or the page closes before that, nobody loses the words: *Try again* has them, and after a reload the draft is offered as now. While a send is on its way, `ubc-writing` offers and says nothing about these words, and a new draft does not replace them. Today a script that empties the box makes it offer *an earlier draft … which was not sent*. So `ubc-writing` gets one small method for this, which Task 5 designs, documents and tests, with no other change to what it does.
- The messages are children of `ubc-chat` in the page, before its forms. `adopt` takes those that have an `id`, once, before the first drawing. Then `childrenFor`, and `arrange` with the first form as `end`, draw `turns`.
- Enter sends, and Shift with Enter makes a new line. The hint below the box says so. With a touch screen as the main pointer, or with `enter="line"`, Enter makes a new line. An Enter with `isComposing`, or key code 229 as Safari gives, never sends.
- While a reply arrives, the person can write. *Send* has `aria-disabled="true"`, keeps the focus, and says *Wait for the reply, or stop it.*

**Reading.** The page scrolls. The chat has no scrolling box of its own, so there is no extra stop for the keyboard, and find in page and a phone work as usual.
- After sending, the person's message goes to the top of the window. If it is over a third of the window high, its last lines do. The reply grows below, in room that is kept for it. **After that nothing scrolls by itself.**
- Messages from other people: if the end was in view, it stays in view. If not, a button says *3 new messages*.
- *Go to the newest message* shows when that message is out of view, and when it has the focus. It moves the scroll and the focus to the heading of that message.
- Older messages added above do not move the reader, with and without the browser's scroll anchoring.
- A drawing that changes its height above the reader does not move the reader. On each scroll and each draw, the chat notes the first block whose top is in the window, and where it is. A block is a child of a `ubc-prose`, or a message with none. On `ubc-drawn` it measures that block again, and scrolls by the difference. With scroll anchoring the difference is 0. A test element, defined in the test, sends the event: this plan does not need the add-on.
- The bar with the box stays at the bottom of the window. In a window under 30rem high, as at 400% zoom, it is an ordinary part of the page. `scroll-padding-block-end` on the page is the height of the bar, so the focus is never behind it.
- All messages stay in the page: 500 are fast enough, and a reader can search them. A server sends the last 100 and an `earlier` link.

**The focus.** It moves only when the thing that has it goes away.

| When | Where the focus is |
|---|---|
| After sending by Enter, or by the button | Where it was: the box, or *Send* |
| A starter goes away after its press, *Stop* goes away, *Try again* goes away | The box, if the focus was visible (`:focus-visible`). After a touch it is left alone, so a phone's keyboard does not open |
| A reply ends or fails | Where it was |

**What a screen reader hears.** The messages are in a `role="region"` with the chat's name, and are **in no live region**. `role="log"` speaks by itself, and turning that off with `aria-live="off"` is not tested in every screen reader. One hidden `status` region, from `makeVoice('status', 1000)`, says:

| When | Words, once |
|---|---|
| Sent | *Sent. Climate tutor is writing.* |
| 10 s later, then each 20 s | *Climate tutor is still writing. 120 words so far.* |
| It ended, with 40 words or fewer, in the page's language | *Climate tutor, AI: …the reply…* |
| It ended, longer or in another language | *Climate tutor has finished. 240 words, 1 table, 3 sources.* |
| Stopped, cut, failed | The words of that state, and *Try again is after the message.* |
| Others wrote | *Priya: …* for one message of 40 words or fewer, else *3 new messages.* At most each 5 s |

**No sentence of the table is lost.** `say` replaces words that wait, also when they wait because the tab is hidden. So the chat keeps a list of the sentences that nobody heard, and gives them all: `voice.say(() => waiting.splice(0).flatMap(…))`, as `ubc-cards` does. Two sentences less than 1 s apart come together or 1 s apart, in order. A new *is still writing* or *new messages* takes the place of an old one in the list, and the end of a reply removes *is still writing*. The 5 s for others is a time of the chat, not the `gap` of the voice. Each sentence is `Words`: ours are English, and a name or a reply is `{ theirs, lang }`. The language of a reply is the `lang` of its message, or that of the page.

Nothing is said for messages that were there when the page opened. To read a reply, a person goes to its heading, or presses *Go to the newest message*, which is just before the box.

**Honesty.** Below the box: *AI can be wrong. Check what matters.* The slot `note` replaces the words. If a chat has a message from a model and the slot is empty, our words show. The documentation tells the app to add who can read the conversation.

**`turns`.** The app sets the whole list, after a live update for example. A message from the server's page with the same `id` is kept, not made again. A reply that is arriving stays, also when the list does not have it yet. When the list has its `id` as complete, the list wins after the stream ends. Wrong data warns and keeps the last good list.

- [ ] **Step 1: Failing tests, the person who writes:**
```ts
test('with the script blocked the form posts, and a starter posts its question')
test('Enter sends once; Shift+Enter and a composing Enter do not; key code 229 does not')
test('words, caret and draft stay while 2,000 updates of a reply arrive, and Enter then loses nothing')
test('a draft is gone when the server accepted the message, and stays when it did not')
test('two quick presses of Send send once')
test('turns set in the middle of a reply: the reply stays, once, and is still growing')
test('server-made messages keep their nodes when turns has the same ids')
```
- [ ] **Step 2: Failing tests, the person who reads:**
```ts
test('after sending, the message is at the top, and the reply starts in view above the bar')
test('the first line of a reply does not move by 1 px while 800 words arrive')
test('a person who scrolled up stays there, when a reply arrives and when it ends')
test('selected words in an earlier message, and in the growing one, stay')
test('50 older messages above do not move the reader, with scroll anchoring on and off')
test('a drawing above the reader grows from 40 to 400 px, then sends ubc-drawn: the line being read does not move by 1 px')
    // three places: in an earlier message, and higher in the same message, complete and still growing. Scroll anchoring on and off
test('a drawing below the reader, and one that shrinks above, do not move the line either')
test('500 messages: an update takes under 16 ms')
```
- [ ] **Step 3: Failing tests, access:**
```ts
test('the region gets exactly the words of the table, in order, and no piece of a reply before its end')   // record with a fake clock
test('no element with a message in it has aria-live, role=log, status or alert')
test('each row of the focus table')
test('320 x 256 (400% zoom): the bar is not fixed, all is reachable, and nothing scrolls sideways')
test('Tab through a long conversation: the focus is never behind the bar')
test('each control is 44 px high, its name begins with its visible words, and text spacing cuts nothing')
test('forced colours and reduced motion: no meaning is lost, and nothing moves')
test('axe finds nothing in light and dark: empty, writing, stopped, failed, with a card open')
```
- [ ] **Step 4: Run** — FAIL. **Step 5: Implement. Step 6: Run** — PASS. **Step 7: Commit** — `feat: a conversation`
- [ ] **Step 8: Show Rich** the tutor on a phone and a laptop, with a false reply that streams. Ask him about D4 now that he can feel it.

### Task 6: A reply from the server, and when it goes wrong

**Files:** Create `src/reply.ts`, `src/read-reply.ts`, `examples/chat/server.js`; Modify `src/{node,types}.ts`, `src/elements/chat.ts`; Test `tests/reply.spec.ts`

**Interfaces — Produces:** for the server, from `ubc-web-components`:
```ts
export function startReply(res: ReplyResponse, o?: { ids?: { sent: string; reply: string }; lang?: string }): Reply
// ReplyResponse is our own type with the few parts of a response that we use. One of Node or Express fits it.
export interface Reply {
  readonly text: string               // all the words so far, to save
  readonly signal: AbortSignal        // the person stopped it, or left
  source(source: Source): void
  add(words: string): void            // throws when the signal is aborted, so that the model stops too
  end(how?: 'done' | 'cut'): 'done' | 'cut' | 'failed' | 'stopped'   // says how it ended. With no words it failed: an empty answer is not an answer. After a stop it is 'stopped'
  fail(say?: string): void            // words for the person, shown as text
}
```
**On the wire:** one JSON object a line, `application/x-ndjson`, with `cache-control: no-store, no-transform`. The lines are `{"ids":…}`, `{"lang":…}`, `{"source":…}`, `{"add":"…"}`, `{}` every 15 s to keep the line open, and last `{"end":"done"}`, `{"end":"cut"}` or `{"end":"failed","say":"…"}`. **A stream without its last line was cut.** The browser reads it from the `fetch` response and not with `EventSource`, because a question is a `POST`, and because `EventSource` asks again by itself.

```js
import { startReply, markdownToHtml, notesToHtml } from 'ubc-web-components'

app.post('/chat', async (req, res) => {
  const question = String(req.body.message ?? '').slice(0, 4000)
  const mine = await save({ from: 'me', text: question })
  if (req.get('accept') !== 'application/x-ndjson') return answerWithAPage(req, res, mine)   // no script

  const id = newId()
  const reply = startReply(res, { ids: { sent: mine.id, reply: id } })
  let state
  try {
    const { stopReason } = await askStreaming(question, puidOf(req), reply.add)              // Manifest's ai/llm.js
    state = reply.end(stopReason === 'length' ? 'cut' : 'done')                              // 'stopped' if the person stopped it
  } catch (error) {
    state = reply.signal.aborted ? 'stopped' : 'failed'
    if (state === 'failed') reply.fail()
  }
  await save({ id, from: 'model', text: reply.text, state })
})
```

| What happens | What the person sees |
|---|---|
| Stop | The words so far stay, with `stopped`. The request is aborted, so `reply.signal` aborts on the server |
| No last line, or the connection breaks after some words | `cut` |
| No words at all, `fail()`, no network, status 5xx, another content type | `failed`. Another content type also warns the developer |
| 401 or 403 | *You are signed out, or you may not use this. Sign in, and try again.* |
| 413 | *Your message is too long. Make it shorter.* |
| 429 | *Many people are asking now. Wait a minute, then try again.* |
| Nothing for 60 s, not even `{}` | `cut` or `failed`, and the request is aborted |
| *Try again* | `ubc-send` with `again: true` and the same words. The new reply takes the place of the old one at its first word. The server keeps one question, not two |

**How it fits Manifest, with no dependency on it:**
- `reply.add` fits `askStreaming`'s `onChunk`. The toolkit wraps the error from a stop, so the example looks at `reply.signal`, never at the error.
- `ask` and `askStreaming` take **one question and no history**. A tutor that remembers must put the earlier messages in the question, or the blueprint needs a new function. That is a finding for the Manifest side. This plan does not solve it.
- `ubc-manifest-live` says only "something changed". A seminar page uses `follow('/live', async () => { chat.turns = await (await fetch('/turns')).json() })`. A reply comes by the response of its own request, never by the live channel.
- A thinking model can be silent for minutes. The `{}` line keeps the request open, and the status region says that it is still writing.

- [ ] **Step 1: Failing tests**, against a small real Node server in the test:
```ts
test('each row of the table above, with the exact words')
test('a server that throws after 20 words, and one that only calls res.end(): both say not complete')
test('Stop: the server\'s signal aborts within 1 s, add() throws, and text holds the words so far')
test('lines cut in the middle of a character, of a line and of an escape are read right')
test('10,000 lines in one second: at most one draw a frame, and the page answers a press within 100 ms')
test('a line that is not JSON, and a line of an unknown kind: a warning, and the reply goes on')
test('say with <img onerror> is words')
test('known and checked count only from a source line, never from the text of the reply')
test('the same route answers with a page when the script is blocked')
```
- [ ] **Step 2: Run** — FAIL. **Step 3: Implement. Step 4: Run** — PASS. `chat.js` without `prose.js` is under 9 KB. **Step 5: Commit** — `feat: a reply that says how it ended`

### Task 7: Documentation, and people who try it

**Files:** Create `pages/safe-text.html`, `pages/chat.md` (built as `skills/chat.md`); Modify the four pages of the elements in `pages/`, `SKILL.md`, `README.md`, `package.json` (`files`), `scripts/docs.ts` (the new page in the list of guides, and the new guide); Test `tests/docs.spec.ts`

- [ ] **Step 1:** The pages, in the manner of ASD-STE100. Tasks 2 to 5 made a short page for each element: make them whole. `safe-text` is first, and says: *Use `markdownToHtml` on the server, or `text` in the browser. Do not use another Markdown package. Do not write a model's words or a student's words into HTML yourself. List each site that a link may go to.* For finished text with maths or drawings it gives `await drawIn(markdownToHtml(text))`, and says that `drawIn` is from `ubc-web-components-content`, a second package to install. It also says what we do not do: we cannot tell if a reply is true, and a listed site that forwards people can send them on.
- [ ] **Step 2:** `SKILL.md` stays at 4,000 characters. It has 5 left, so shorten other words first. Two rows in its table name `skills/chat.md`, as it names `GUIDE.md`: a test allows no link. `GUIDE.md` stays the guide of the core. The second file, `skills/chat.md`, also at most 4,000, is the guide of `ubc-prose`, `ubc-cite`, `ubc-turn` and `ubc-chat`. The tests that `GUIDE.md` passes on names that exist, and on being enough alone, run on it too. It holds the whole tutor (page, script, server) and the five commonest mistakes: own Markdown, a missing `known`, `known` copied from the model, no last line, and a chat with no note on who reads it.
- [ ] **Step 3: Failing tests, then pass:** every example runs with no console message and passes axe; every example in the docs is a file in `examples/`; the reference has every name in this plan; every example passes in each example theme.
- [ ] **Step 4: Try it on an agent that has not seen it.** Give it the two skill files alone. Ask for a tutor that answers from three pages of notes, then for a role-play with a patient. Check: nothing invented, `markdownToHtml` used, `known` set by the server's own search, `checked` only after `quoteIsIn`, and it works with the script blocked. Then feed its app the attacks of Task 2. Fix the words, not the agent. Record each try here.
- [ ] **Step 5: Real screen readers.** VoiceOver in Safari and in Chrome on a Mac, VoiceOver on an iPhone, NVDA in Firefox and in Chrome on Windows. For each: send, wait, hear the end, find the reply, open a source, return, stop, try again. Check that a 40-word reply is not cut after 7 s. Write what was heard, with versions, here. **If no Windows computer is at hand, say so to Rich. Do not call it done.**
- [ ] **Step 6: Commit** — `docs: chat, prose and sources`
- [ ] **Step 7: Rich tries the tutor** with a real model on his phone, and, for D5, two people who use a screen reader each day try it. Their changes come before the release. Then he publishes.

## How each element meets WCAG 2.2 AA

axe runs on every example, in light and dark, with the tags of `plans/web-components.md`, and finds nothing. These need more than axe:

| Criterion | How we meet it | Test |
|---|---|---|
| 1.3.1, 2.4.6 Structure and headings | Each message has a heading with its writer. Headings in a reply are below it. Sources are an ordered list | 2, 4 |
| 1.3.2 Order | The order in the page is the order on the screen: messages, newest button, box, note | 5 |
| 1.4.1 Colour | Writer, state and trust are words | 3, 4 |
| 1.4.3, 1.4.11 Contrast | `check-theme` pairs for code, callouts, a person's message, marks and the card. Edges and focus are 3 to 1 | 1, 3, 4 |
| 1.4.10 Reflow | 320 px with no sideways scroll. Code wraps. A wide table scrolls in its box. The bar is not fixed in a low window | 1, 5 |
| 1.4.12 Text spacing | Nothing is cut with the spacing of the criterion, in the card and in the bar too | 1, 3, 5 |
| 1.4.13 Hover | Nothing opens on hover or focus | 3 |
| 2.1.1, 2.1.2 Keyboard | All by Tab, Enter, Space and Escape. No keys of our own. A person can always leave the card | 3, 5 |
| 2.2.1 Time limits | No limit for the person. The 60 s is for a silent server, and *Try again* has the words | 6 |
| 2.2.2 Moving content | A growing reply can be stopped. Nothing blinks or turns | 5 |
| 2.4.3, 2.4.7, 2.4.11 Focus | The two focus tables. It is visible, and not behind the bar or the card | 3, 5 |
| 2.5.3, 2.5.8 Names and size | The name begins with the visible words. Controls are 44 px, marks 24 px | 3, 5 |
| 3.1.2 Language of parts | `lang` on a message, for language classes | 4 |
| 3.2.1, 3.2.2 No surprises | Enter to send is told below the box. Focus and typing send nothing | 5 |
| 3.3.1, 3.3.3 Errors | Every failure says what happened and what to do, in words | 6 |
| 4.1.2, 4.1.3 Name, role, status | Mark: button, expanded or not. Card: dialog with a name. The status table | 3, 5 |

## What can be built at the same time

- **Task 0** first, alone.
- **Task 1** and **Task 2** together. Both change `theme.css`: Task 2 adds only the `:not(:defined)` rules, at the end. Task 2 uses `--ubc-code-font`, so Task 1 writes that line of the list first.
- **Task 2b, the gate,** after Task 2. Task 1 can go on beside it.
- **Task 3** and **Task 4** after the gate is clean, side by side.
- **Task 5** after Task 4. Of **Task 6**, `src/reply.ts` and `src/read-reply.ts` do not use the reader, so they can start after Task 0, beside anything. Joining them to `ubc-chat` waits for Task 5.
- **Task 7** last.
- The specialist plan can start before the gate, except its Task 5, which uses `ubc-prose` and `markdownToHtml` and waits until the gate is clean. The running-a-class plan shares only `theme.css`, `src/node.ts`, `src/types.ts` and the docs. It says `src/node.js`, the name before Task 2 here.

## Not in this version

Files and pictures in a message; editing or branching a message; voice; colours in code and a Copy button; ratings of replies (`actions` has room for an app's own); showing how a model reasoned or which tools it used; reading out sentences as they arrive; a choice of how much is read out, which waits for what the people in Task 7 say; pictures from Markdown; making references in APA or another style; sharing or exporting a conversation; hiding rows of a very long conversation.

## What executing this plan found

*(filled in as it runs)*
