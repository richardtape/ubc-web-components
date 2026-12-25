# Extras

An extra is an element that few pages need. It has a script of its own, so other pages do not load it. Read this after `SKILL.md`.

This version has `ubc-upload`.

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
Takes files. Do not use it for files that stay in the browser.

```html
<form method="post" action="/files" enctype="multipart/form-data">
<ubc-upload max-files="5" max-mb="9" next="stored.html">
<label>Your files <small>PDF, photos or CSV. Up to 5 files, each at most 9 MB.</small>
<input type="file" name="file" accept=".pdf,.csv,image/*" multiple></label>
</ubc-upload>
<button>Send files</button>
</form>
```

- Server: first read "What your server must do" in the docs. Person: from the sign-in. Refuse posts from other sites. Check time and number.
- The server checks kind and size itself, and never uses the file's name as a path.
- 201: stored. 204: removed. Else 4xx, `{ "error": "words" }`. Same upload-id from the same person: 201, no copy. Look up ids only in that person's files.
- Give files only to their person and staff, as attachments, nosniff.
- Stored: `<ul>` of `<li>`, data-file="upload-id", button named "remove".
- `max-files`: stored ones count. `max-mb`: each. `next`: next page.
- `layout`: "list", "sheets", "line", or "places" with a `<div>` per input.
- `to`: files of a larger form. `at-once`: sends when chosen. `clean-photos`: no hidden details.
- `files`: chosen, not stored. `words`: your own.
- `ubc-files` `{ files }`, `ubc-uploaded` `{ stored }`.
