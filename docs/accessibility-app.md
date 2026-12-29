# Accessibility in your app

What your app must do itself for accessibility, because no element can do it. [Accessibility](accessibility.md) says what we checked in the elements.

## What your app must do {#you}

The elements cannot do these things for you:

- Say the language of the page: `<html lang="en">`. Write `lang` on words in another language too. [Cards](ubc-cards-build.md#smallest) and [charts](ubc-chart-build.md#rows) take it in their data.
- Give each page its own `<title>`, and one `<h1>` that says what the page is for.
- Say in words what is required, before the first question. [ubc-choice](ubc-choice-build.md#required) shows how.
- Add a Pause button when the data of a page changes by itself. [The live chart](ubc-chart-build.md#rows) has one to copy.
- Let a person check and correct the answers before they send a quiz or a grade.
- Give each picture a text that says what it shows.
- Do not set a time limit, or let the person make it longer.
- Choose the two colours of a band, or of your thing in the bar, so that people can read them in light and in dark.
- Check your own colours with [check-theme](themes.md).
- Try each page with a keyboard only, with a zoom of 400%, and with a screen reader.
