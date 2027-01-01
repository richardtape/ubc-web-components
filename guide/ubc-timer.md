# ubc-timer
Shows the time that is left. Do not use it to close work: your server does.

```html
<ubc-timer slot="timer" now="2027-01-14T18:00:00Z" ends="2027-01-14T18:05:00Z" total="300"><p>Talk until 11:05 am.</p></ubc-timer>
```

- `now`: server time. `ends`: the end. `total`: all of it, in seconds. Paused: `left`, no `ends`.
- `look`: "clock", "line" or "sentence". `finish="quiet"`: a small end.
- Often, at `ubc-time-ask` and at `ubc-time-up`, set `time` = `{ now, ends, total, round }` from your server, and the words inside. Another `round`: a new time, not more time.
- Something closes? Inside the timer, add a submit button for more time, with `data-ubc-more` and a `formaction`. The server sends a later `ends`. A longer limit would make an exam invalid: `exception="essential"`. A real-time event: "live". Nothing closes: "open".
- Time is up, and the page sends what there is: `form.noValidate = true`, then `form.requestSubmit()`. Files and recordings go too. Your server takes posts that are some seconds late.
- `slot="up" hidden`: words after the end. Never write `slot="words"`.
- Show extra time to that student only.

## More
- Its script is `/ui/timer.js`, and `ubc.js` loads it. `SKILL.md` says how scripts come.
- Its look: `guide/look/ubc-timer.md`.
- Long examples and details: `docs/ubc-timer-build.md`. Read one part of it: `#smallest`, `#layouts`, `#data`, `#server`, `#wrong`, `#keyboard`, `#no-script`, `#limits`.
