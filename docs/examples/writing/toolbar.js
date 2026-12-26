// The tool puts three short lines where the caret is. The `input` event tells the element that the words are new.
const box = document.querySelector('#explain')
document.querySelector('#outline').addEventListener('click', () => {
  box.setRangeText('What happens:\nWhy it happens:\nAn example:\n', box.selectionStart, box.selectionEnd, 'end')
  box.dispatchEvent(new Event('input', { bubbles: true }))
  box.focus()
})
