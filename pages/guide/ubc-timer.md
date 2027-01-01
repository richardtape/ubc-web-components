# ubc-timer
Shows the time that is left. Do not use it to close work: your server does.

<!-- part timer/smallest.html | <ubc-timer | </ubc-timer> -->

- `now`: server time. `ends`: the end. `total`: all of it, in seconds. Paused: `left`, no `ends`.
- `look`: "clock", "line" or "sentence". `finish="quiet"`: a small end.
- Often, at `ubc-time-ask` and at `ubc-time-up`, set `time` = `{ now, ends, total, round }` from your server, and the words inside. Another `round`: a new time, not more time.
- Something closes? Put the timer in the form of the answers, with a button in it for more time: `<button class="quiet" formaction="/more-time" formnovalidate data-ubc-more>`. First in the form, write `<button hidden></button>`, so that Enter sends the answers. The server keeps the answers of that post, writes them into the page again, and gives a later `ends`.
- No such button: `exception="essential"` only when more time makes the activity invalid. Then staff need a page to give a student extra time. "live": a real-time event, and not work at home. "open": nothing closes.
- Time is up, and the page sends what there is: `form.noValidate = true`, then `form.requestSubmit()`. Never `form.submit()`: chosen files and recordings stay behind. Your server takes posts that are some seconds late.
- `slot="up" hidden`: words after the end. Never write `slot="words"`.
- Show extra time to that student only.
