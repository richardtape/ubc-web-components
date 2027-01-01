# ubc-timer
Shows the time that is left. Do not use it to close work: your server does.

<!-- part timer/smallest.html | <ubc-timer | </ubc-timer> -->

- `now`: server time. `ends`: the end. `total`: all of it, in seconds. Paused: `left`, no `ends`.
- `look`: "clock", "line" or "sentence". `finish="quiet"`: a small end.
- Often, at `ubc-time-ask` and at `ubc-time-up`, set `time` = `{ now, ends, total, round }` from your server, and the words inside. Another `round`: a new time, not more time.
- Something closes? Add a button with `data-ubc-more`. Nothing closes: `exception="open"`.
- `slot="up" hidden`: words after the end. Never write `slot="words"`.
- Show extra time to that student only.
