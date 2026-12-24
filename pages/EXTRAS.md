# Extras

An extra is an element that few pages need. It has a script of its own, so other pages do not load it. Read this after `SKILL.md`.

<!-- extras -->

When nothing here is right for your need, use ordinary HTML. `theme.css` gives it the look.

To use an extra, write its tag in the page. Write nothing more:

- `ubc.js` finds the tag and loads the script. It also finds a tag that a script adds later.
- Serve the whole folder that `assetsDir` gives. The script of the extra is in it.
- Until the script is there, the page shows what is inside the element. Write words there that people can use.
- Set settings and data, and add listeners, at any time. The element keeps them until its script is there.
- Before you call a method, write `await customElements.whenDefined(tag)`. If the script does not load, that line waits for ever. So do nothing after it that the page needs without the element.
- `ubc.js` does not find a tag in the shadow root of an element that you made. Then your page loads that script itself.
- After an update of the package, a browser can still have the old `ubc.js`. Then only the words inside a new extra show, until the person loads the page again.

## ubc-upload
Takes files. Do not use it for files that stay in the browser. Put it in a multipart post form with a button.

<!-- part upload/smallest.html | <ubc-upload | </ubc-upload> -->

- Server: first read "What your server must do" in the docs. Person: from the sign-in. Refuse posts from other sites. Check time, number, size, kind.
- 201: stored. 204: removed. Else 4xx, `{ "error": "words" }`. Same upload-id from the same person: 201, no copy. Look up ids only in that person's files.
- Give a file only to its person and staff, as an attachment.
- Stored: `<ul>` of `<li>`, data-file="upload-id", button named "remove".
- `max-files`, `max-mb`, `next`. `to`: for a larger form. `at-once`, `clean-photos`.
- `layout`: "list", "sheets", "line", "places".
- `files`, `words`; events `ubc-files`, `ubc-uploaded`.
