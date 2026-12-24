// A real app hears this from its server, while the page is open.
const times = document.querySelector('ubc-choice')
setTimeout(() => {
  times.unavailable = [{ value: '14-1045', why: 'Just taken. Choose another.' }]
}, 3000)
