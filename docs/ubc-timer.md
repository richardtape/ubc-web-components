# Timer `ubc-timer`

A clock for a class activity or a quiz, with the same rules for everyone. It shows the time that the server gives it.

Accessibility checks:

- [↻ **Automated** changed since 0.5.3](accessibility.md#check-ubc-timer)
- [– **Expert, keyboard** not yet](accessibility.md#check-ubc-timer)
- [– **Expert, screen reader** not yet](accessibility.md#check-ubc-timer)
- [↻ **Phone** changed since 0.3.0](accessibility.md#check-ubc-timer)

[Example: A quiz with a limit of 30 minutes](examples/timer/quiz.html)

quiz.html:

```html
<ubc-timer data-time="/quiz/3/time" now="2027-01-14T17:35:00Z" ends="2027-01-14T18:05:00Z" total="1800">
  <p data-words>Your time ends at 11:05 am.</p>
  <!-- The button is in the form of the answers, so the words that the person wrote go with it. -->
  <button class="quiet" formaction="quiz.html" formnovalidate data-ubc-more>Get 10 more minutes</button>
  <p slot="up" hidden>Send your answers now. Everything you wrote is still here.</p>
</ubc-timer>
```

The server gives the end and its own time, so a wrong clock on a laptop changes nothing. At the end, the timer only says that the time is up.

## Use it when {#when}

- A class has some minutes to talk or to work, and a projector shows the time.
- A quiz has a time limit, and a person can get more time.
- Each person must see the time of the server, also on a computer with a wrong clock.

## Use something else when {#not}

- The activity does not need a limit. Then set none. A limit is hard for many people.
- The closing date is some days away. Write the date in words.
- You need a stopwatch. The timer only counts down.
- You want to close work. The server does that, and the timer only says that the time is up.

## What your app must provide {#need}

- The end of the time, and the time of the server at the moment when it makes the page.
- For a limit that closes something, one of the six cases in [First ask: does anything close?](ubc-timer-build.md#closes)
- A server that checks the end at each post. The timer closes nothing.
- The buttons that pause the time or add a minute. The timer cannot pause itself.
- Each change of the time, for the pages that are open.
- Extra time for one person, on a page that is never on the projector.

[What your server does](ubc-timer-build.md#server) has routes to copy.

## The other pages {#pages}

[Build with it](ubc-timer-build.md) has these parts:

- [The smallest example](ubc-timer-build.md#smallest)
- [Layouts](ubc-timer-build.md#layouts)
- [Data and events](ubc-timer-build.md#data)
- [What your server does](ubc-timer-build.md#server)
- [When things go wrong](ubc-timer-build.md#wrong)
- [Keyboard and screen reader](ubc-timer-build.md#keyboard)
- [Without the script](ubc-timer-build.md#no-script)
- [Limits](ubc-timer-build.md#limits)

[Reference](ubc-timer-reference.md) lists each setting, event, slot, part and named value.
