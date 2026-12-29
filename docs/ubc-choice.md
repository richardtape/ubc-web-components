# Choice `ubc-choice`

A question that a person answers with a choice: one answer, more than one, or a rating. The choices are large, for a thumb on a phone.

## When not to use it

- For more than about ten choices, use a `<select>` in a `<label>`. [Times to book](times.md) are different.
- For an answer in words, use [ubc-writing](ubc-writing.md).
- Do not use it to change a page immediately. It is an answer in a form.

## The smallest example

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

## Say what is required

Before the first question, say which questions need an answer. Say it in words, such as “Answer all four questions.” The element does not add such words.

When an answer is missing, the form does not send. The page then shows the first question that needs an answer, with an error in words.

## Never put the right answer in a page that still asks

A student can read the HTML and the scripts of a page. So keep the right answer on the server, and mark the answer there.

## More than one answer, or a rating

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

## Choices in groups, and choices that are not available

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

## At most so many choices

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

## After the answer is marked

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

## More examples

### Your results, week 3, Weekly quiz

[Example: Your results, week 3, Weekly quiz](examples/choice/marked-quiz.html)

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

### Your answer, Live poll

[Example: Your answer, Live poll](examples/choice/marked-rating.html)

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

### Your answer, Live poll

[Example: Your answer, Live poll](examples/choice/one.html)

one.html:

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
      <ubc-choice name="gas" kind="one" required>
        <fieldset>
          <legend><h1>Which gas contributes most to Earth’s natural greenhouse effect?</h1></legend>
          <label><input type="radio" name="gas" value="water"> Water vapour</label>
          <label><input type="radio" name="gas" value="carbon-dioxide"> Carbon dioxide</label>
          <label><input type="radio" name="gas" value="methane"> Methane</label>
          <label><input type="radio" name="gas" value="ozone"> Ozone</label>
          <label><input type="radio" name="gas" value="nitrogen"> Nitrogen</label>
        </fieldset>
      </ubc-choice>
      <p>You can change your answer until voting closes.</p>
      <button>Send answer</button>
    </form>
  </ubc-app>
</body>
</html>
```

### Week 3, Weekly quiz

[Example: Week 3, Weekly quiz](examples/choice/quiz.html)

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

### Sent, Live poll

[Example: Sent, Live poll](examples/choice/sent.html)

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

## How it works

**The right answer must never be in a page that is still asking.** A student can read the source of a page. The server marks the answer after the person sends it, and only then sends a page with marks. This element cannot mark an answer itself. It closes a question that has marks, and then the form does not post the answer to that question.

A question that a person answers by choosing. It makes large choices from the inputs inside it, which stay ordinary inputs: the form posts them, with the script and without it.

Put a fieldset inside, with the question in its legend. A screen reader then says the question once, for the group. With no fieldset, the element is the group: name it with `aria-labelledby` or `aria-label`.

To group the choices, such as times by day, put a fieldset with its own legend around each group, inside the first one. For a choice that is not available, put `disabled` on its input, and say why in `<small>` in its label. For a group, put `disabled` on its fieldset, and say why in its legend.

**Times to book, and other choices in groups.** `layout` shows the groups in one of three ways. It needs the groups: a fieldset with a legend around each day, inside the first fieldset. With no groups it warns. The HTML is the same for each layout, and with no script the form works in each one.

- `tiles`: each day is open, in small tiles. Try this one first, because people can compare the days.
- `days`: one line for each day. A press opens its times and closes the other day. Use it for very many times. At first the day with the chosen time is open, or the first day with a free time. The line says what is chosen in its day. A day opens by itself when the person must see something in it. A day with nothing to choose has no button, and is open.
- `sheet`: one line for each time. Use it when each time has its own place, person or number of places.

**At most so many.** `max="2"` with `kind="many"` lets a person choose two. Nothing is disabled, because a person can change their mind. One more shows the error "Choose at most 2." at once, and the form waits. The person must know the limit before the first choice, so write it in the legend: `<small>Choose one or two.</small>`. The server checks it too.

**A choice that is gone while a person looks.** Set the property `unavailable`, a list of `{ value, why }`: `choice.unavailable = [{ value: '14-1045', why: 'Just taken.' }]`. The choice shows `why`. If the person did not choose it, it is disabled. If they did, it stays chosen, and a screen reader says it once. The form can still post it, so the server must refuse it. Give the whole list each time: a choice that is not in it is free again. A copy of the HTML, as `cloneNode` or a history snapshot makes, keeps `disabled`, so write the HTML of the choices again.

In a rating, put the words of an end in `<small>` in its label: `<label><input …> 1 <small>Not sure</small></label>`.

**After the answer is marked**, the server sends the question again, with the result in the HTML:

- `<fieldset disabled>`. Nobody can change the answer, and a form does not post it again. To let a person try again, the app links to a page that asks.
- The result of the question, after the legend: `<p data-mark="partly">Partly right.</p>`.
- In the label of each choice that needs one, a mark: `<small data-mark="right">You chose this. It is right.</small>`. The mark says what the choice is: `right`, `partly` or `wrong`. Mark a right choice that the person did not choose too. The words are the app's own, in its language and tone.
- An explanation with any HTML: `<div data-explains="choice">` after a label, or `<div data-explains="question">` last.

A rating asks for an opinion, so no number is right. It closes with `<fieldset disabled>`, shows the number that the person chose, and can have an explanation, but no marks.

To show the result without a new page, change what is inside the element, and keep the element. A screen reader then says the result once. If the focus was on a choice, it goes to the result.

A script that changes an answer must send a `change` event from the input, or the message can be late.

## Reference

### Settings

Write these in the HTML, as attributes. In a script, each one is also a property: `element.required = true`. The value `null` removes it. For a `boolean`, write the name alone in the HTML. To turn it off, remove it. The texts `"false"` and `"0"` are off too, and the console says so.

| Name | Value | What it does |
|---|---|---|
| `name` | `string` | The name that the form posts. Give each input the same name. If one is different, the element changes it and warns. |
| `kind` | `"one" \| "many" \| "rating"` | `one` and `rating` need radio buttons, and `many` needs checkboxes. A rating has at most ten numbers, on one line. The default is `one`. |
| `required` | `boolean` | The form needs an answer. For `many`, that is at least one. |
| `layout` | `"tiles" \| "days" \| "sheet"` | How to show choices in groups, such as times by day. It needs a fieldset with a legend around each group. It is not for a rating. |
| `max` | `number` | The most choices that a person can make, for `many`. Write the limit in words in the legend too. |

### Data

Set these in a script. They are not attributes.

| Name | Type | What it does |
|---|---|---|
| `unavailable` | `{ value: string; why: string }[]` | The choices that are gone while the page is open. A choice that nobody chose is disabled and says why. A choice that the person chose stays, says why, and is announced once. Write `why` as a whole sentence that ends with a full stop, because other words can come after it. Give the whole list each time. An empty list makes all of them free again. |

### Slots

| Slot | What goes in it |
|---|---|
| No name | A fieldset with a legend, and one `<label><input> words</label>` for each choice. |

## Change its look

Set a named value in your own stylesheet. [The look](look.md) shows how, with an example.

### Values of ubc-choice

Each one changes only this element.

| Name | What it sets | Without a change |
|---|---|---|
| `--ubc-choice-background` | The background of a choice. In layout="sheet" the fallback is transparent. | `var(--ubc-color-surface)` |
| `--ubc-choice-edge` | The edge of a choice. | `var(--ubc-control-edge, var(--ubc-color-control))` |
| `--ubc-choice-edge-width` | Its thickness. Four values set each side: 0 0 1px 0 is a line below. In layout="sheet" the fallback is 0px. | `var(--ubc-control-edge-width, 2px)` |
| `--ubc-choice-radius` | The corners of a choice. In layout="sheet" the fallback is 0px. | `var(--ubc-control-radius, var(--ubc-radius))` |
| `--ubc-choice-chosen-background` | The background of the chosen choice. | `var(--ubc-color-action)` |
| `--ubc-choice-chosen-text` | The words of the chosen choice. | `var(--ubc-color-on-action)` |
| `--ubc-choice-chosen-edge` | The edge of the chosen choice. | `var(--ubc-color-action)` |
| `--ubc-choice-chosen-edge-width` | The thickness of that edge. In layout="sheet" the fallback is var(--ubc-choice-edge-width, 0px). | `var(--ubc-choice-edge-width, var(--ubc-control-edge-width, 2px))` |
| `--ubc-choice-padding` | The space between the edge of a choice and its words, at both ends of the line. A tile is small, so layout="tiles" uses a quarter of it, and layout="sheet" three quarters. Write the unit: 0px, not 0. | `1rem` |
| `--ubc-choice-gap` | The space between two choices. In layout="tiles" the space is 0.8 of it. In layout="sheet" the fallback is 0px. | `0.625rem` |
| `--ubc-choice-weight` | The weight of the words of a choice. | `600` |
| `--ubc-choice-chosen-weight` | The weight of the words of the chosen choice. | `var(--ubc-choice-weight, 600)` |

### Shared values that it uses

Each one also changes other parts of the page.

| Name | What it sets | Without a change |
|---|---|---|
| `--ubc-heading-weight` | The weight of h1. | `800` |
| `--ubc-subheading-weight` | The weight of h2 to h6. | `var(--ubc-heading-weight, 800)` |
| `--ubc-subheading-letter-spacing` | The letter spacing of h2 to h6. | `-0.01em` |
| `--ubc-control-edge` | The edge of an input and of a quiet button. | `var(--ubc-color-control)` |
| `--ubc-control-edge-width` | The thickness of that edge. | `2px` |
| `--ubc-control-height` | The least height of a button and of an input. Keep it at 44 px or more. | `3rem` |
| `--ubc-control-radius` | The corners of a button and of an input. | `var(--ubc-radius)` |

### Base values that it uses

Each one changes the whole page. [The look](look.md#base) tells what they set.

`--ubc-color-good`, `--ubc-color-warn`, `--ubc-color-bad`, `--ubc-text-m`, `--ubc-text-l`, `--ubc-space-1`, `--ubc-space-2`, `--ubc-space-3`, `--ubc-space-4`, `--ubc-space-5`, `--ubc-radius`, `--ubc-color-page`, `--ubc-color-surface`, `--ubc-color-text`, `--ubc-color-muted`, `--ubc-color-line`, `--ubc-color-control`, `--ubc-color-action`, `--ubc-color-on-action`, `--ubc-color-focus`
