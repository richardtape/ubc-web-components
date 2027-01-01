# Upload server
What your server does for `ubc-upload`. The page protects nothing: anyone can send a post without it.

For each post, in this order:

1. The person comes from your sign-in, and never from a field. Nobody: 401.
2. The header `Sec-Fetch-Site` must be `same-origin`. Else 403.
3. The time when the post started decides if the work is still open. Closed: 403.
4. Read the field `upload-id`, then its file. The file is in the field with the `name` of its input. Count the bytes while they arrive, and stop at the limit: 413. To read the post, use a parser of your framework, or copy `docs/code/upload/multipart.js.txt`.
5. The first bytes say the kind. The name and the type are only words. Wrong kind: 415. A CSV has no such bytes, so check that it is text.
6. Look for this person and this `upload-id` together. It is there: 201, and store no copy. In a database, lock the row of the person, then count, then store.
7. Make your own name for the stored file. Never use the name from the person as a path.

Answers:

- 201: stored. 204: removed. Else 4xx with `{ "error": "words for the person" }`. 200 is a failure.
- A post with no `accept: application/json` has no script: redirect to the page (303), so a reload sends nothing twice. It can have all files and no id.
- Field `remove`, with an id: remove it only for its person, and answer 204 also when it is not there.
- The larger form sends `upload-id` for each file. Check that each is a file of this person: anyone can write an id.

Write the stored files in the page again. Escape the name:

<!-- part upload/stored.html | <ul> | </li> | </ul> | </ul> -->

Give a file only to its person and to staff. For all others: 404. These headers stop a file from running as a page of your app:

<!-- part upload/files.js | const name = encodeURIComponent | send(200, file.bytes -->
