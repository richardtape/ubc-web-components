# Choice: build with it `ubc-choice`

## The smallest example {#smallest}

### One answer

[Example: One answer](examples/choice/smallest.html)

smallest.html:

```html
<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>Question, Live poll</title>
  <link rel="stylesheet" href="/ui/theme.css">
  <script type="module" src="/ui/ubc.js"></script>
</head>
<body>
  <ubc-app name="Live poll">
    <form method="post" action="sent.html">
      <ubc-choice name="gas" required>
        <fieldset>
          <legend><h1>Which gas has the largest effect?</h1></legend>
          <label><input type="radio" name="gas" value="water"> Water vapour</label>
          <label><input type="radio" name="gas" value="methane"> Methane</label>
        </fieldset>
      </ubc-choice>
      <button>Send answer</button>
    </form>
  </ubc-app>
</body>
</html>
```

You write the inputs, the `<form>` and the button. They are ordinary HTML:

- The form posts the answer, and `FormData` reads it. The element has no `value`.
- Write `required` on `ubc-choice` only. The inputs do not need it.
- A script can change the words and `disabled` of a choice at any time.
- Put the question in the `<legend>` of a `<fieldset>`. A screen reader then says the question once, for the group.

### Say what is required {#required}

Before the first question, say which questions need an answer. Say it in words, such as “Answer all four questions.” The element does not add such words.

### A quiz with four questions

[Example: A quiz with four questions](examples/choice/quiz.html)

quiz.html:

```html
<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>Week 3, Weekly quiz</title>
  <link rel="stylesheet" href="/ui/theme.css">
  <script type="module" src="/ui/ubc.js"></script>
</head>
<body>
  <ubc-app name="Weekly quiz">
    <h1>Week 3: Climate feedbacks</h1>
    <p>Answer all four questions. This takes about five minutes. Answer from memory first.</p>
    <form method="post" action="sent.html">
      <ubc-choice name="gas" kind="one" required>
        <fieldset>
          <legend>Which gas contributes most to Earth’s natural greenhouse effect?</legend>
          <label><input type="radio" name="gas" value="water"> Water vapour</label>
          <label><input type="radio" name="gas" value="carbon-dioxide"> Carbon dioxide</label>
          <label><input type="radio" name="gas" value="methane"> Methane</label>
          <label><input type="radio" name="gas" value="ozone"> Ozone</label>
        </fieldset>
      </ubc-choice>
      <ubc-choice name="slow" kind="many" required>
        <fieldset>
          <legend>Which feedbacks take centuries? <small>Choose at least one.</small></legend>
          <label><input type="checkbox" name="slow" value="vapour"> Water vapour</label>
          <label><input type="checkbox" name="slow" value="ice-sheets"> Ice sheets</label>
          <label><input type="checkbox" name="slow" value="clouds"> Clouds</label>
          <label><input type="checkbox" name="slow" value="ocean"> Carbon in the deep ocean</label>
        </fieldset>
      </ubc-choice>
      <ubc-writing name="example" max="300" keep="week-3-quiz">
        <label>
          Describe one feedback that you can see in British Columbia.
          <small>One or two sentences are enough.</small>
          <textarea name="example" autocomplete="off" required></textarea>
        </label>
      </ubc-writing>
      <ubc-choice name="sure" kind="rating" required>
        <fieldset>
          <legend>How sure are you of these answers?</legend>
          <label><input type="radio" name="sure" value="1"> 1 <small>Not sure</small></label>
          <label><input type="radio" name="sure" value="2"> 2</label>
          <label><input type="radio" name="sure" value="3"> 3</label>
          <label><input type="radio" name="sure" value="4"> 4</label>
          <label><input type="radio" name="sure" value="5"> 5 <small>Very sure</small></label>
        </fieldset>
      </ubc-choice>
      <button>Send answers</button>
    </form>
  </ubc-app>
</body>
</html>
```

## Layouts {#layouts}

`kind` says what a person can choose. Without it, a person chooses one answer. `layout` shows choices in groups, such as times by day.

### More than one answer, or a rating {#kinds}

Write `kind="many"` with checkboxes. Write `kind="rating"` with radio buttons, for at most ten numbers.

In a rating, put the words of each end in the label of its number: `1 <small>Not sure</small>`. Do not put them in the question.

### More than one answer

[Example: More than one answer](examples/choice/many.html)

many.html:

```html
<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>Your answer, Live poll</title>
  <link rel="stylesheet" href="/ui/theme.css">
  <script type="module" src="/ui/ubc.js"></script>
</head>
<body>
  <ubc-app name="Live poll">
    <form method="post" action="sent.html">
      <ubc-choice name="feedback" kind="many" required>
        <fieldset>
          <legend>
            <h1>Which of these make warming stronger?</h1>
            <small>Choose at least one.</small>
          </legend>
          <label><input type="checkbox" name="feedback" value="ice"> Sea ice melts, and dark water takes in more heat</label>
          <label><input type="checkbox" name="feedback" value="vapour"> Warmer air holds more water vapour</label>
          <label><input type="checkbox" name="feedback" value="permafrost"> Permafrost thaws and releases methane</label>
          <label><input type="checkbox" name="feedback" value="radiation"> A warmer Earth sends more heat to space</label>
          <label><input type="checkbox" name="feedback" value="forest"> Dry forests burn more often</label>
        </fieldset>
      </ubc-choice>
      <button>Send answers</button>
    </form>
  </ubc-app>
</body>
</html>
```

### Two ratings

[Example: Two ratings](examples/choice/rating.html)

rating.html:

```html
<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>How the class went, Live poll</title>
  <link rel="stylesheet" href="/ui/theme.css">
  <script type="module" src="/ui/ubc.js"></script>
</head>
<body>
  <ubc-app name="Live poll">
    <h1>How did today’s class go?</h1>
    <form method="post" action="sent.html">
      <ubc-choice name="sure" kind="rating" required>
        <fieldset>
          <legend>How sure are you that you can explain a climate feedback?</legend>
          <label><input type="radio" name="sure" value="1"> 1 <small>Not sure</small></label>
          <label><input type="radio" name="sure" value="2"> 2</label>
          <label><input type="radio" name="sure" value="3"> 3</label>
          <label><input type="radio" name="sure" value="4"> 4</label>
          <label><input type="radio" name="sure" value="5"> 5 <small>Very sure</small></label>
        </fieldset>
      </ubc-choice>
      <ubc-choice name="pace" kind="rating">
        <fieldset>
          <legend>How was the pace? <small>You can leave this one out.</small></legend>
          <label><input type="radio" name="pace" value="1"> 1 <small>Much too slow</small></label>
          <label><input type="radio" name="pace" value="2"> 2</label>
          <label><input type="radio" name="pace" value="3"> 3</label>
          <label><input type="radio" name="pace" value="4"> 4</label>
          <label><input type="radio" name="pace" value="5"> 5</label>
          <label><input type="radio" name="pace" value="6"> 6</label>
          <label><input type="radio" name="pace" value="7"> 7</label>
          <label><input type="radio" name="pace" value="8"> 8</label>
          <label><input type="radio" name="pace" value="9"> 9</label>
          <label><input type="radio" name="pace" value="10"> 10 <small>Much too fast</small></label>
        </fieldset>
      </ubc-choice>
      <button>Send</button>
    </form>
  </ubc-app>
</body>
</html>
```

### Choices in groups, and choices that are not available {#times}

Write `disabled` on the input, and the reason in `<small>` in its label. Do not remove the choice. For times to book, fold the taken times: [Taken times](times.md#taken) shows how.

### A time to meet

[Example: A time to meet](examples/choice/times.html)

times.html:

```html
<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>Choose a time, Office hours</title>
  <link rel="stylesheet" href="/ui/theme.css">
  <script type="module" src="/ui/ubc.js"></script>
</head>
<body>
  <ubc-app name="Office hours">
    <form method="post" action="sent.html">
      <ubc-choice name="time" kind="one" required>
        <fieldset>
          <legend><h1>Choose a time to meet</h1> <small>Each meeting is 15 minutes, in room 214.</small></legend>
          <fieldset>
            <legend>Tuesday 13 January</legend>
            <label><input type="radio" name="time" value="13-1000"> 10:00</label>
            <label><input type="radio" name="time" value="13-1015" disabled> 10:15 <small>Taken</small></label>
            <label><input type="radio" name="time" value="13-1030"> 10:30</label>
          </fieldset>
          <fieldset>
            <legend>Thursday 15 January</legend>
            <label><input type="radio" name="time" value="15-1400" disabled> 14:00 <small>Taken</small></label>
            <label><input type="radio" name="time" value="15-1415"> 14:15</label>
            <label><input type="radio" name="time" value="15-1430" disabled> 14:30 <small>Only for graduate students</small></label>
          </fieldset>
        </fieldset>
      </ubc-choice>
      <button>Book this time</button>
    </form>
  </ubc-app>
</body>
</html>
```

For many times on several days, write `layout="tiles"`, `"days"` or `"sheet"`. [Times to book](times.md) shows each one.

This `layout` is for choices in groups. It is not the `layout` of [ubc-app](ubc-app.md).

To mark choices that go while the page is open, set `unavailable`. [A time that goes](times.md#gone) shows how.

## Data and events {#data}

The answer is in the inputs, and the form posts it. The element has no event of its own.

- Give each input the `name` of the element. If one is different, the element changes it and warns.
- A script that changes an answer must send a `change` event from the input. Else the error message can be late.
- `unavailable` is a list that you set in a script. [The reference](ubc-choice-reference.md#properties) says what it takes.

In the examples, the form opens this page:

### The page after the answer

[Example: The page after the answer](examples/choice/sent.html)

sent.html:

```html
<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>Sent, Live poll</title>
  <link rel="stylesheet" href="/ui/theme.css">
  <script type="module" src="/ui/ubc.js"></script>
</head>
<body>
  <ubc-app name="Live poll">
    <h1>We have your answer</h1>
    <p>You can close this page, or <a href="one.html">change your answer</a>.</p>
  </ubc-app>
</body>
</html>
```

### At most so many choices {#max}

With `kind="many"`, write `max` to limit how many a person can choose. It is for any question, not only for times.

- Say the limit in words before the first choice, such as “Choose one or two.” The element does not add these words.
- One choice too many shows an error, such as “Choose at most 2.” The form then does not send.
- No choice is disabled, so a person can change their mind.
- Check the number on your server too.

### At most two topics

[Example: At most two topics](examples/times/topics.html)

topics.html:

```html
<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>Choose two topics</title>
  <link rel="stylesheet" href="/ui/theme.css">
  <script type="module" src="/ui/ubc.js"></script>
</head>
<body>
  <ubc-app name="BIOL 112 review">
    <form method="post" action="topics-sent.html">
      <ubc-choice name="topic" kind="many" max="2" required>
        <fieldset>
          <legend><h1>Which topics should we review?</h1> <small>Choose one or two.</small></legend>
          <label><input type="checkbox" name="topic" value="enzymes"> Enzymes</label>
          <label><input type="checkbox" name="topic" value="respiration"> Cellular respiration</label>
          <label><input type="checkbox" name="topic" value="photosynthesis"> Photosynthesis</label>
          <label><input type="checkbox" name="topic" value="division"> Cell division</label>
        </fieldset>
      </ubc-choice>
      <button>Send my topics</button>
    </form>
  </ubc-app>
</body>
</html>
```

### The page after the topics

[Example: The page after the topics](examples/times/topics-sent.html)

topics-sent.html:

```html
<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>Topics sent</title>
  <link rel="stylesheet" href="/ui/theme.css">
  <script type="module" src="/ui/ubc.js"></script>
</head>
<body>
  <ubc-app name="BIOL 112 review">
    <h1>We have your topics</h1>
    <p>You can close this page, or <a href="topics.html">change your answer</a>.</p>
  </ubc-app>
</body>
</html>
```

## What your server does {#server}

The server takes the post of the form, checks the answer, and marks it.

- With `max`, check the number of choices again.
- Refuse a choice that is gone. The form can still post a choice that is in `unavailable`, when the person chose it before.

### Never put the right answer in a page that still asks {#secret}

A student can read the HTML and the scripts of a page. So keep the right answer on the server, and mark the answer there.

### After the answer is marked {#marked}

The server sends the question again, with `<fieldset disabled>` and with the result in the HTML.

```html
<fieldset disabled>
<legend><h1>Which gas contributes most to Earth’s natural greenhouse effect?</h1></legend>
<p data-mark="wrong">Not right.</p>
<label><input type="radio" name="gas" value="water"> Water vapour <small data-mark="right">Right, and you did not choose it.</small></label>
<label><input type="radio" name="gas" value="carbon-dioxide" checked> Carbon dioxide <small data-mark="wrong">You chose this. It is not right.</small></label>
```

- Write `data-mark` on the result, and on the mark of each choice. Its value is `right`, `partly` or `wrong`.
- Mark the choice of the person, and each right choice.
- Write the words of the result yourself. The element does not mark the answer.
- For an explanation, write `<div data-explains="choice">` after a label, or `<div data-explains="question">` last.
- Nobody can change a closed question, and a form does not post it again. To let a person try again, link to a page that asks.
- A rating has no marks, because no number is right. It shows the number that the person chose.

### One answer, not right

[Example: One answer, not right](examples/choice/marked-one.html)

marked-one.html:

```html
<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>Your result, Live poll</title>
  <link rel="stylesheet" href="/ui/theme.css">
  <script type="module" src="/ui/ubc.js"></script>
</head>
<body>
  <ubc-app name="Live poll">
    <ubc-choice name="gas" kind="one">
      <fieldset disabled>
        <legend><h1>Which gas contributes most to Earth’s natural greenhouse effect?</h1></legend>
        <p data-mark="wrong">Not right.</p>
        <label><input type="radio" name="gas" value="water"> Water vapour <small data-mark="right">Right, and you did not choose it.</small></label>
        <label><input type="radio" name="gas" value="carbon-dioxide" checked> Carbon dioxide <small data-mark="wrong">You chose this. It is not right.</small></label>
        <div data-explains="choice"><p>It is the main gas that people <em>add</em>, but there is much less of it in the air.</p></div>
        <label><input type="radio" name="gas" value="methane"> Methane</label>
        <label><input type="radio" name="gas" value="ozone"> Ozone</label>
        <div data-explains="question">
          <p>Water vapour causes about half of the natural greenhouse effect. Read <a href="https://www.ipcc.ch/report/ar6/wg1/">chapter 7 of the IPCC report</a>.</p>
        </div>
      </fieldset>
    </ubc-choice>
    <p><a href="one.html">Try this question again</a></p>
  </ubc-app>
</body>
</html>
```

### Many answers, partly right

[Example: Many answers, partly right](examples/choice/marked-many.html)

marked-many.html:

```html
<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>Your result, Live poll</title>
  <link rel="stylesheet" href="/ui/theme.css">
  <script type="module" src="/ui/ubc.js"></script>
</head>
<body>
  <ubc-app name="Live poll">
    <ubc-choice name="feedback" kind="many">
      <fieldset disabled>
        <legend><h1>Which of these make warming stronger?</h1></legend>
        <p data-mark="partly">Partly right. You found two of the three.</p>
        <label><input type="checkbox" name="feedback" value="ice" checked> Sea ice melts, and dark water takes in more heat <small data-mark="right">You chose this. It is right.</small></label>
        <label><input type="checkbox" name="feedback" value="vapour" checked> Warmer air holds more water vapour <small data-mark="right">You chose this. It is right.</small></label>
        <label><input type="checkbox" name="feedback" value="permafrost"> Permafrost thaws and releases methane <small data-mark="right">Right, and you did not choose it.</small></label>
        <label><input type="checkbox" name="feedback" value="radiation" checked> A warmer Earth sends more heat to space <small data-mark="wrong">You chose this. It is not right.</small></label>
        <div data-explains="choice"><p>This one makes warming <strong>weaker</strong>.</p></div>
        <div data-explains="question">
          <p>A feedback makes warming stronger when its result causes more warming:</p>
          <ul>
            <li>less ice, so more heat stays</li>
            <li>more water vapour, so more heat stays</li>
            <li>more methane, so more heat stays</li>
          </ul>
        </div>
      </fieldset>
    </ubc-choice>
    <p><a href="many.html">Try this question again</a></p>
  </ubc-app>
</body>
</html>
```

### A rating that was sent

[Example: A rating that was sent](examples/choice/marked-rating.html)

marked-rating.html:

```html
<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>Your answer, Live poll</title>
  <link rel="stylesheet" href="/ui/theme.css">
  <script type="module" src="/ui/ubc.js"></script>
</head>
<body>
  <ubc-app name="Live poll">
    <ubc-choice name="sure" kind="rating">
      <fieldset disabled>
        <legend><h1>How sure are you that you can explain a climate feedback?</h1></legend>
        <label><input type="radio" name="sure" value="1"> 1 <small>Not sure</small></label>
        <label><input type="radio" name="sure" value="2"> 2</label>
        <label><input type="radio" name="sure" value="3"> 3</label>
        <label><input type="radio" name="sure" value="4" checked> 4</label>
        <label><input type="radio" name="sure" value="5"> 5 <small>Very sure</small></label>
        <div data-explains="question">
          <p>You chose 4. Most of the class chose 2 or 3.</p>
        </div>
      </fieldset>
    </ubc-choice>
  </ubc-app>
</body>
</html>
```

### A quiz with its results

[Example: A quiz with its results](examples/choice/marked-quiz.html)

marked-quiz.html:

```html
<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>Your results, week 3, Weekly quiz</title>
  <link rel="stylesheet" href="/ui/theme.css">
  <script type="module" src="/ui/ubc.js"></script>
</head>
<body>
  <ubc-app name="Weekly quiz">
    <h1>You have 1.5 of 3</h1>
    <p>Week 3: Climate feedbacks. One answer is right, one is partly right, and one is not right.</p>
    <ubc-choice name="gas" kind="one">
      <fieldset disabled>
        <legend><h2>Which gas contributes most to Earth’s natural greenhouse effect?</h2></legend>
        <p data-mark="wrong">Not right.</p>
        <label><input type="radio" name="gas" value="water"> Water vapour <small data-mark="right">Right, and you did not choose it.</small></label>
        <label><input type="radio" name="gas" value="carbon-dioxide" checked> Carbon dioxide <small data-mark="wrong">You chose this. It is not right.</small></label>
        <div data-explains="choice"><p>It is the main gas that people <em>add</em>, but there is much less of it in the air.</p></div>
        <label><input type="radio" name="gas" value="methane"> Methane</label>
        <label><input type="radio" name="gas" value="ozone"> Ozone</label>
        <div data-explains="question">
          <p>Water vapour causes about half of the natural greenhouse effect. Read <a href="https://www.ipcc.ch/report/ar6/wg1/">chapter 7 of the IPCC report</a>.</p>
        </div>
      </fieldset>
    </ubc-choice>
    <ubc-choice name="feedback" kind="many">
      <fieldset disabled>
        <legend><h2>Which of these make warming stronger?</h2></legend>
        <p data-mark="partly">Partly right. You found two of the three.</p>
        <label><input type="checkbox" name="feedback" value="ice" checked> Sea ice melts, and dark water takes in more heat <small data-mark="right">You chose this. It is right.</small></label>
        <label><input type="checkbox" name="feedback" value="vapour" checked> Warmer air holds more water vapour <small data-mark="right">You chose this. It is right.</small></label>
        <label><input type="checkbox" name="feedback" value="permafrost"> Permafrost thaws and releases methane <small data-mark="right">Right, and you did not choose it.</small></label>
        <label><input type="checkbox" name="feedback" value="radiation" checked> A warmer Earth sends more heat to space <small data-mark="wrong">You chose this. It is not right.</small></label>
        <div data-explains="choice"><p>This one makes warming <strong>weaker</strong>.</p></div>
        <div data-explains="question">
          <p>A feedback makes warming stronger when its result causes more warming:</p>
          <ul>
            <li>less ice, so more heat stays</li>
            <li>more water vapour, so more heat stays</li>
            <li>more methane, so more heat stays</li>
          </ul>
        </div>
      </fieldset>
    </ubc-choice>
    <ubc-choice name="slow" kind="one">
      <fieldset disabled>
        <legend><h2>Which feedback takes centuries?</h2></legend>
        <p data-mark="right">Right.</p>
        <label><input type="radio" name="slow" value="vapour"> Water vapour</label>
        <label><input type="radio" name="slow" value="ice-sheets" checked> Ice sheets <small data-mark="right">You chose this. It is right.</small></label>
        <label><input type="radio" name="slow" value="clouds"> Clouds</label>
        <div data-explains="question">
          <p>An ice sheet is kilometres thick, so it melts slowly.</p>
        </div>
      </fieldset>
    </ubc-choice>
    <ubc-choice name="sure" kind="rating">
      <fieldset disabled>
        <legend><h2>How sure were you of these answers?</h2></legend>
        <label><input type="radio" name="sure" value="1"> 1 <small>Not sure</small></label>
        <label><input type="radio" name="sure" value="2"> 2</label>
        <label><input type="radio" name="sure" value="3"> 3</label>
        <label><input type="radio" name="sure" value="4" checked> 4</label>
        <label><input type="radio" name="sure" value="5"> 5 <small>Very sure</small></label>
        <div data-explains="question">
          <p>You chose 4. Most of the class chose 2 or 3.</p>
        </div>
      </fieldset>
    </ubc-choice>
    <p><a href="quiz.html">Do the quiz again</a></p>
  </ubc-app>
</body>
</html>
```

## When things go wrong {#wrong}

When an answer is missing, the form does not send. The page then shows the first question that needs an answer, with an error in words.

- **One choice too many.** The form does not send, and the page says the limit. [At most so many choices](#max) says more.
- **A choice goes while the page is open.** Set `unavailable`, and the choice says why. A choice that the person chose stays chosen, so the server must refuse it.
- **The HTML has a mistake.** The console warns about an input of the wrong kind, an input with no value, and a rating of more than ten numbers.
- **A `layout` has no groups.** The console warns.
- **A mark is in a question that still asks.** The console warns that a person can read the answer, and the element closes the question. That is no protection: the marks are still in the page.

## Keyboard and screen reader {#keyboard}

A program tests these things in Chromium, Firefox and WebKit. No person has tried this element with a real screen reader yet.

- The question names the group once, and each input has only its own words.
- The arrow keys move and choose, as for any radio button.
- Each choice is one large target, and a press anywhere on it chooses it.
- The focus shows around the choice, at 3 to 1 against the page.
- The chosen choice has a mark, and not only a colour, also in forced colours.
- A choice that is not available says why at full contrast, and has another shape.
- With no answer, the form stays, says why in words, and puts the focus on the first choice.
- Five numbers and ten are each on one line at 320 px, and large enough.
- Each result has its own shape, and not only a colour, also in forced colours and in print.
- A result that arrives in the page is announced once, and the focus is not lost. A page that opens with its results announces nothing.
- The words of a closed question are at 4.5 to 1, in light and in dark.

[Accessibility](accessibility.md) says what we tested, and what your app must do.

## Without the script {#no-script}

The inputs are ordinary HTML. So the form posts the answer when the script does not load.

- The choices already look right, with the same size and colour as with the script.
- The HTML is the same for each `layout`, and the form works in each one.
- A marked question reads in the same order: question, result, choices, explanation.

## Limits {#limits}

- It is not for more than about ten choices. A rating has at most ten numbers.
- It does not mark the answer. Your server does.
- It does not add the words that say what is required, or the words of a limit.
- `layout` needs choices in groups, and is not for a rating.
- It does not change a page immediately. It is an answer in a form.
- The words that the element adds are in English.
