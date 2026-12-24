// After a wrong code, the box has the focus, so that a screen reader says what was wrong. The letters are selected: the
// next letter replaces them, and they stay until then. The attribute autofocus puts the cursor before them instead.
// Without this script the box has no focus, and the title of the page says that the code was wrong.
const box = document.querySelector('input[aria-invalid="true"]')
box?.focus()
box?.select()
