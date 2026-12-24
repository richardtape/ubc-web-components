# Time slots: the design

**Status: approved by Rich, 2026-12-23** (*"yes, please build with sub agents"*). The build plan is `plans/build-times.md`. **Built, and seen by Rich the same day:** *"these are great, please hand it over"*. What he saw: https://claude.ai/artifact/H2fafvDhuw7vtmT3CfmRVz Pictures: https://claude.ai/artifact/K4JzQVKv3RuS8z8sYVZFsm

## What Rich chose

Rich saw three designs and said: *"I think these are good. Ideally the component would be able to handle ALL of these, and the developer can choose which one makes sense in their situation."* Before that: *"Remember that this is a component being used by application developers (and coding agents)."*

So `ubc-choice` gets a setting, `layout`. The app keeps the same HTML and changes one word.

| `layout` | What a person sees | Use it when |
|---|---|---|
| `tiles` | Every day open, in small tiles. On a laptop the days are side by side | People compare days. The first one to try |
| `days` | One line for each day. A press opens its times. On a laptop the times are beside their day, and push the next days down | There are very many times, or people know the day |
| `sheet` | One line for each time, in the order of the day | Each time has its own place, person or number of places |

With no `layout`, `ubc-choice` looks as it does in 0.1.0.

## What an app writes

```html
<ubc-choice name="slot" layout="tiles" required>
  <fieldset>
    <legend><h1>Book a time with Dr. Lee</h1> <small>All times are Vancouver time.</small></legend>
    <fieldset>
      <legend>Thursday 14 January <small>3 free, 10:30 to 11:15 am</small></legend>
      <label><input type="radio" name="slot" value="s71"> 10:30 am</label>
      <label><input type="radio" name="slot" value="s72"> 10:45 am <small>Room 214</small></label>
      <details><summary>5 taken</summary> <p>10:00, 10:15, 11:00, 11:30, 11:45 am</p></details>
    </fieldset>
  </fieldset>
</ubc-choice>
```

- **The app writes every word**: days, times, zone, "3 free", "5 taken". The element never formats a time.
- **Taken times are folded words, not choices.** In `tiles` and `days` they are one line at the end of the day. In `sheet` the app can put a line where each taken stretch falls. A disabled choice still works, as in 0.1.0.
- With no script, the form works in every layout. In `days`, every day is then open.

## What the element does

- **`layout`**, as above.
- **`max="2"`**, with `kind="many"`: how many a person may hold. One more shows *"Choose at most 2."* and the form does not send. Nothing is disabled, because a person must be able to change their mind. It is for any question, such as *choose two topics*. The app says the limit in words before the first choice.
- **`unavailable = [{ value, why }]`**, for a page that is open while places fill. The time shows the reason. A time that the person already chose stays chosen, says why beside it, and is announced once. A choice with a short reason keeps its size, and the focus stays.
- **`layout` is for choices in groups.** With no groups, or with `kind="rating"`, it warns and shows the choices as before.
- In `days`, a closed day says what is chosen in it. A day opens by itself when the person must see something in it.

## What is the app's, not ours

Who may book, how late a person may change or cancel, how an instructor offers times, the instructor's page, and storage. The documentation shows one safe way for a server to give the last place to one person. It is an example, not a part of the element.

## Other ways that we did not take

- **An element for each layout.** An agent must then choose before it knows, and a change means new HTML.
- **Classes in the page, no setting.** `days` needs a script to open and close, and a wrong class says nothing. A wrong `layout` can warn.

## What is different from the plan

- Three layouts, not one list in columns. `layout` and `max` are new. The class `times` is gone.
- Taken times are folded by default. The plan kept each one in the list.
- No examples `offer` and `who`: those are instructor pages. The examples are one for each layout, a booking that changes, a time just taken, two at once, and a week with none.
- **Size:** the budget was 0.5 KB. My guess is 1 to 1.5 KB, because of `days`, `max` and `unavailable`. The coordinator agreed to 1,500 bytes at most.

## Hard parts to test

A required question whose first choice is in a closed day. Forty times at 320 px. Large text. A long place name in a tile. Marks with a `layout`. A theme from 0.1.0 in each layout. The page in Tokyo.

## Left out

A calendar grid, a waiting list, a "we hold this for you" clock, reminders, and calendar files.
