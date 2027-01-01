# ubc-record
A spoken answer. Do not use it for large files or bad networks: `ubc-upload`.

<!-- part record/smallest.html | <form | </form> -->

- Needs HTTPS. Allow microphone in Permissions-Policy. Frame: allow="microphone".
- `layout`: "line", "button" (one task) or "takes". `max-seconds`, `max-takes`, `required`.
- Server: gets the file, morning-seconds. Check first bytes (mp4, webm, ogg), size. Refuse posts from other sites. Only for person and staff. Answer Range.
- Say how long you keep it. Ask before others get it.
- Sent: `<audio>` with controls, no input. Words: `<div>` with data-heard, `<mark>` with data-unsure.
- On `ubc-recorded` `{ file, seconds }`, read the file from the form. Stored: form.reset().
- When sending fails, a plain form can lose the recording. Copy send.js of the example server in the page ubc-record.
- Time is up: `form.noValidate = true`, then `form.requestSubmit()`. Never `form.submit()`: it posts an old recording or none.
- `words`: your own. Slots `heard`, `error`, `wrong`: ours.
