# A quiz and its server

A whole server for a quiz or an exam with [ubc-question](ubc-question.md). It shuffles the lines, checks each post, marks the answers, and ends an exam on time.

It needs Node and this package, and nothing more. Copy [both files](#code) into one folder of your app, and start it with `node server.js`. It prints the address of the quiz.

The right answers are only in `server.js`. A page has a mark or a right answer only after the person sent the quiz.

## Change these before you use it {#own}

- **The sign-in.** The example believes any name in a cookie, and proves nothing. Put your own in place of `anyone`, and check that the person is in this class.
- **The memory.** All answers are gone when the server stops. Keep the order, the answers and the time of sending in your database.
- **Two posts at once.** In a database, lock the row of the person first. Else both posts can be the first one.
- **The questions.** Write your own in `week3`. The comment above it says how. A question that nobody can answer stops the server at its start, with the reason.

## 1. Shuffle {#shuffle}

- The server makes an order for each person, and keeps it. After a reload the order is the same.
- Each order is as likely as the others, also the right one. If the right one never came, the page would tell something.
- Each line gets a name that comes from chance. A name such as `line-1` can tell the place.
- The choices of a blank and the units keep the order that you wrote. So do not always write the right one first.

## 2. Check {#check}

Anyone can send a post without the page. So the server checks everything again:

- The person comes from the sign-in, and never from a field.
- The post comes from a page of this app, and it is not too long.
- Each field belongs to this person and comes once. Its value is one that the page offered.
- No part is missing, no two lines have one place, and `readNumber` can read each number.
- The person did not send the quiz before.

When a part is missing, the page comes back with status 422. It has the answers of the person and says what to do. It never says that an answer is wrong, because the person can still change it.

## 3. Mark {#mark}

`mark.js` compares the answers, one part at a time. Change its rules when your course has others.

- **Typed words:** capitals and more spaces do not count, and an accent counts. Write each other right spelling in the list `right`.
- **A number:** it must be equal. `near: 0.01` also takes what is up to 1% away.
- **A number with its unit:** write each true pair, such as 3.2 km and 3200 m. Then a right number with a wrong unit has one right mark and one wrong mark.
- **A typed unit:** `m2` and `m²` are the same, and capitals count. Write each other spelling, such as J and joules.

After a good post, the server answers 303 and the browser opens the page again. So a reload sends nothing twice.

## 4. An exam with an end {#exam}

Start the server with the end, and with the zone of that time: `EXAM_ENDS=2027-04-12T15:00:00-07:00 node server.js`. In your app, give `endsAt` to `makeQuiz`.

- Before the end, a person who sent the exam sees their answers and no marks. Else they could tell the result to a person who still writes.
- After the end, nobody can send. Each person who sent the exam sees the marks.
- The clock of the server decides, at the moment when the whole post is there. A clock on the page only informs.
- Without an end, each person sees the marks at once. Use that for practice.

Decide two more things for your exam. This server is strict in both:

- **A late post.** The server refuses it, and shows the person what they wrote. If your page sends the answers when the time is up, that post comes after the end. Then take posts for some seconds more.
- **Half an exam.** The server keeps the answers, but it does not count them as sent. If you want to mark them at the end, change `take`.

Some students have the right to more time. This server has one end for all, so give each person their own end in your app. [ubc-timer](ubc-timer.md) shows the time that is left.

## The whole code {#code}

[server.js](code/question/server.js.txt): the whole file, 21,897 characters.

[mark.js](code/question/mark.js.txt): the whole file, 4,372 characters.
