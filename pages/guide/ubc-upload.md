# ubc-upload
Takes files. Do not use it for files that stay in the browser.

Your server must check each file. Read `guide/upload-server.md` too.

Only files. They go to the `action` of the form, one post for each:

<!-- part upload/smallest.html | <form | </form> -->

Files with an answer in words. `to` is the address for the files, on your site:

<!-- part upload/in-a-form.html | <form | </form> -->

- `at-once` sends each file to `to` when chosen. Without it, the press of the button does.
- Then the form goes once to its `action`, with the words and an `upload-id` for each stored file. No file is in it.
- If a file is not stored, the form does not go, and the page says which file.
- Without the script, the form takes the files itself. So write the `enctype`.
- Stored: `<ul>` of `<li>`, data-file="upload-id", button named "remove".
- `max-files`: stored ones count. `max-mb`: each. `next`: the page after the files are stored, when there is no `to`.
- `layout`: "list", "sheets", "line", or "places". Use "places" for named files, such as a report and its data. Each input has its own `name`, and the file goes to the server in a field with that name. For two files that must come, write two places with `required`. One place, inside the element:

<!-- part upload/places.html | <div> | </div> -->

- `required` on an input: one file must be there. A stored one counts. `data-max-files`: for one place.
- `clean-photos`: no hidden details.
- `files`: chosen, not stored. `words`: your own.
- `ubc-files` `{ files }`, `ubc-uploaded` `{ stored }`.
