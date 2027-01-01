# ubc-notes
Notes on exact words of a text. Do not use it for a comment on a whole piece of work.

<!-- part notes/smallest.html | <li data-note | </li> -->

- `<ubc-notes>` has an `<article>` with the text, then an `<ol>`.
- `layout`: "margin", "between" (many notes) or "one".
- `data-before`, `data-after`: 32 characters beside the words. `data-at`: their place.
- To add: `<form slot="write">` with a field `quote`. It also posts `before`, `after`, `at`. Store all.
- Server: send only what this person may see. `quote` must be in the text. Writer: from the sign-in.
- Script: `notes` = `[{ id, quote, before, after, at, by, kind, text, lang }]`: all. Do not draw the `<li>` with a framework: a layout moves it.
- When a script sends: say that it saves, and take no second press. On the answer, call `form.reset()` only if the form still holds what you sent. Else words that a person wrote meanwhile are gone.
- `ubc-note-open` `{ id }`. `words`: your own.
- Save your own text, not its HTML.
