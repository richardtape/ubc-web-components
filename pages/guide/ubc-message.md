# ubc-message
What the page says to a person. Do not use it for an answer that is missing: the form says that. Write the words inside.

<!-- part whole/stay.html | <ubc-message | </ubc-message> -->

- `kind="failed"`: say what happened and what to do.
- `kind="saved"`: say what is saved. After 6 seconds, it goes at the next key or press, unless it has a link or button.
- `kind="empty"`: a heading, one sentence, and the button that starts.
- `kind="info"`: the default.

Write it in the page from the start, with `hidden`. Then its script is there when the network is not. When a person tries something, set `message.hidden = true` before each try, and `false` to show and announce it. When the page gets data by itself, set `false` at each failure, and `true` when data comes. A message that still shows is not announced again. For other words, change its text first.
