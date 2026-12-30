# Long list `ubc-pick`

A person chooses one or several from a long list, such as people, courses or learning objectives.

Accessibility checks:

- [↻ **Automated** changed since 0.5.3](accessibility.md#check-ubc-pick)
- [– **Expert, keyboard** not yet](accessibility.md#check-ubc-pick)
- [– **Expert, screen reader** not yet](accessibility.md#check-ubc-pick)
- [↻ **Phone** changed since 0.5.0](accessibility.md#check-ubc-pick)

[Example: Learning objectives, in groups by week](examples/pick/smallest.html)

smallest.html:

```html
<ubc-pick name="objective" max="5" required unit="objectives">
  <fieldset>
    <legend>Learning objectives of this activity</legend>
    <fieldset>
      <legend>Week 1. Energy</legend>
      <label><input type="checkbox" name="objective" value="w1-1"> Balance the energy that Earth takes in and gives out</label>
      <label><input type="checkbox" name="objective" value="w1-2" checked> Explain the greenhouse effect</label>
      <label><input type="checkbox" name="objective" value="w1-3"> Read a diagram of energy flows</label>
      <label><input type="checkbox" name="objective" value="w1-4"> Define radiative forcing</label>
      <label><input type="checkbox" name="objective" value="w1-5"> Calculate the temperature of a planet without air</label>
    </fieldset>
```

It shows what is chosen, and a search finds the other choices. The choices stay ordinary boxes in your form.

## Use it when {#when}

- A person chooses one or several from a long list, up to about 300 choices.
- The list has groups, such as learning objectives by week.
- The list has more than about 300 choices, such as all the students of a faculty. Then [let your server search](ubc-pick-build.md#server).
- The form must post the choices with the script and without it.

## Use something else when {#not}

- There are up to about 10 choices. Use [ubc-choice](ubc-choice.md). A person sees them all at once there.

## What your app must provide {#need}

- A fieldset with the name of the list in its legend, and a checkbox or a radio button in a label for each choice.
- The `<form>` and its button. They are ordinary HTML.
- A server that checks the limit again, because a person can send a form without the script.
- A server that adds each [locked choice](ubc-pick-build.md#locked) at each save.
- For a list that is too long for a page: a search on your server, which looks first at who is signed in.

[What your server must do](ubc-pick-build.md#rules) has a server to copy.

## The other pages {#pages}

[Build with it](ubc-pick-build.md) has these parts:

- [The smallest example](ubc-pick-build.md#smallest)
- [Layouts](ubc-pick-build.md#layouts)
- [Data and events](ubc-pick-build.md#data)
- [What your server does](ubc-pick-build.md#server)
- [When things go wrong](ubc-pick-build.md#wrong)
- [Keyboard and screen reader](ubc-pick-build.md#keyboard)
- [Without the script](ubc-pick-build.md#no-script)
- [Limits](ubc-pick-build.md#limits)

[Reference](ubc-pick-reference.md) lists each setting, event, slot, part and named value.
