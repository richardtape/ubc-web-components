# ubc-upload
Takes files. Do not use it for files that stay in the browser.

Your server must check each file. Read `guide/upload-server.md` too.

Only files. They go to the `action` of the form, one post for each:

```html
<form method="post" action="/files" enctype="multipart/form-data">
<ubc-upload max-files="5" max-mb="9" next="stored.html">
<label>Your files <small>PDF, photos or CSV. Up to 5 files, each at most 9 MB.</small>
<input type="file" name="file" accept=".pdf,.csv,image/*" multiple></label>
</ubc-upload>
<button>Send files</button>
</form>
```

Files with an answer in words. `to` is the address for the files, on your site:

```html
<form method="post" action="/answer" enctype="multipart/form-data">
<ubc-writing name="answer" max="800">
<label for="answer">What did your measurement show?</label>
<textarea id="answer" name="answer"></textarea>
</ubc-writing>
<ubc-upload to="/files" at-once layout="line" max-files="5" max-mb="9">
<label>Photos of your work <small>Up to 5, each at most 9 MB. Each photo is sent when you choose it.</small>
<input type="file" name="photo" accept="image/*" multiple></label>
<ul>
<li data-file="b27c">IMG_4127.jpg <small>4.3 MB</small> <button name="remove" value="b27c" formaction="/files" formnovalidate>Remove</button></li>
</ul>
</ubc-upload>
<button>Send answer</button>
</form>
```

- `at-once` sends each file to `to` when chosen. Without it, the press of the button does.
- Then the form goes once to its `action`, with the words and an `upload-id` for each stored file. No file is in it.
- If a file is not stored, the form does not go, and the page says which file.
- Without the script, the form takes the files itself. So write the `enctype`.
- Stored: `<ul>` of `<li>`, data-file="upload-id", button named "remove".
- `max-files`: stored ones count. `max-mb`: each. `next`: the page after the files are stored, when there is no `to`.
- `layout`: "list", "sheets", "line", or "places". Use "places" for named files, such as a report and its data. Each input has its own `name`, and the file goes to the server in a field with that name. For two files that must come, write two places with `required`. One place, inside the element:

```html
<div>
<label>Your report <small>One PDF.</small>
<input type="file" name="report" accept=".pdf"></label>
<ul>
<li data-file="a81f">Sea-ice-report.pdf <small>2.1 MB</small> <button name="remove" value="a81f" formnovalidate>Remove</button></li>
</ul>
</div>
```

- `required` on an input: one file must be there. A stored one counts. `data-max-files`: for one place.
- `clean-photos`: no hidden details.
- `files`: chosen, not stored. `words`: your own.
- `ubc-files` `{ files }`, `ubc-uploaded` `{ stored }`.

## Its script
- `ubc.js` loads it when the page has the tag, also when a script adds the tag later. Serve the whole folder that `assetsDir` gives.
- Until then, and when it does not load, the page shows what is inside the element. Write words there that people can use.
- Set settings and data, and add listeners, at any time. The element keeps them.
- In the shadow root of an element of your own, load `/ui/upload.js` yourself.
