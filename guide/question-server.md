# Question server
What `ubc-question` needs from your server.

The form sends one field for each part:

- "order": the name of each `<select>`, with the place. "match": the value of the partner.
- "blank": each `<select>` or `<input>`. "number": the `<input>`, and the `<select>` of the unit.

Before you mark:

- Never put the right answer in the page, a name or an id before the person sent the form. In an exam, show no marks and no answers before it ended for everyone. Shuffle once for each person, and keep the order.
- The person comes from your sign-in, and never from a field. They did not send before. The header `Sec-Fetch-Site` must be `same-origin`, else 403. Refuse a post that is too long.
- Each field comes once, and has a value that the page offered. No part is missing, and no place comes twice. If not, show the page again, with their answers and what to do. But when the time is up, take what there is, and mark a missing part as not answered.
- `readNumber(typed ?? '')` from the package gives `{ number }` or `{ problem }`. It needs a text, and a field can be missing.

Send the same HTML back, with `<fieldset disabled>`, the answers and the marks:

```html
<p><input name="speed" aria-label="Speed, in m/s" inputmode="decimal" value="9.8"> m/s
<small data-mark="wrong">Not right.</small>
<small data-answer="19.6">The answer is 19.6 m/s.</small></p>
```

- After the legend, one for all: `<p data-mark="partly">`. It is "right", "partly" or "wrong".
- `data-answer` has the value of the right answer. Each `<select>` and `<input>` has its mark after it, so a number and its unit each have a mark of its own.

A whole example, which you do not need: `docs/question-server.md`.
