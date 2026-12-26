// The tool puts three short lines after the caret, or after the words that are selected. It takes no words away. The `input` event tells the element that the words are new.
const box = document.querySelector('#explain')
document.querySelector('#outline').addEventListener('click', () => {
  const at = box.selectionEnd
  const isInLine = at > 0 && box.value[at - 1] !== '\n'
  box.setRangeText(`${isInLine ? '\n' : ''}What happens:\nWhy it happens:\nAn example:\n`, at, at, 'end')
  box.dispatchEvent(new Event('input', { bubbles: true }))
  box.focus()
})
