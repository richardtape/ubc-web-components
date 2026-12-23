# A test with a screen reader, about 30 minutes

For a person who uses a screen reader every day. Nobody has done this yet. Write down exactly what you hear.

Do all of it once with NVDA, in Firefox or Chrome. Then do steps 2, 3 and 5 with JAWS and Chrome, with VoiceOver and Safari on a Mac, with VoiceOver on an iPhone, and with TalkBack and Chrome. On a phone, swipe instead of Tab, and double-tap instead of Enter. Serve the examples of the version that you test.

1. **`app/course.html`, 4 minutes.** Press Tab, then Enter. Expect "Skip to the content, link". Reading then starts at "Week 3: Climate feedbacks". List the landmarks: banner, main navigation, main, content information. Make the window narrow. Go to Menu and press Enter: "Menu, button, expanded". Press Escape: "collapsed", still on Menu.
2. **`choice/quiz.html`, 7 minutes.** Go to the first radio button. Expect the question, "Water vapour", radio button, 1 of 4. Do you hear "invalid" before you answer? Go to Send and press Enter with nothing chosen. Expect the first question, its first choice and the error. In Safari and on an iPhone, also look: is that question on the screen? Choose an answer: the error goes. Type about 275 characters in the box and stop. Expect the count one time, after a pause.
3. **`choice/marked-quiz.html`, 4 minutes.** Read down with the arrow keys. Expect "Not right.", then each choice as unavailable, with "Right, and you did not choose it" or "You chose this. It is not right." Can you reach every explanation?
4. **`table/grades.html`, 6 minutes.** Move between cells with the table keys. Expect the names of the column and the student. On Grade, press Enter two times: "Sorted by Grade, ascending", then "descending". Type "bio" in the search box and wait one second: "… of 20 rows", one time. Do it again at the width of a phone. Does each cell say its column? Is it still a table?
5. **`cards/presenter.html`, 5 minutes.** Press Hide on the first card. Expect "Show “The ice melts…”, button" and "Hidden: “The ice melts…”". Do you hear both, or does one stop the other? Wait a second and press again: "Shown: …". Read the Arabic card. Which voice reads it?
6. **`message/saved.html`, 2 minutes.** Press Save. Expect "We saved your question.", one time, without losing your place. Open `message/failed.html`: "Problem: We could not send your answer…".
7. **`chart/live.html`, 2 minutes.** Read the bars: label, then number. Leave it for 20 seconds. Expect a short summary at most every 5 seconds. Can you still read other things? Press Pause: it stops.

Also needed: one look at steps 2 and 4 in a real Windows contrast theme, and step 2 on a real iPhone without VoiceOver.
