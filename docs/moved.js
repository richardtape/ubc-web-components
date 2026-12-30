// An old link to a part that is on another page of this element now. This file is the first thing that a page of an element loads,
// so the browser goes on before it draws or loads anything of the wrong page. Without this file, the link opens the page at its top.
// The first tag of the page says where the parts of the other pages are: <html data-moved="ubc-upload-build.html:smallest layouts;…">.

function move() {
  const id = decodeURIComponent(location.hash.slice(1))
  if (!id) return
  for (const part of (document.documentElement.dataset.moved ?? '').split(';')) {
    const [file, ids = ''] = part.split(':')
    if (ids.split(' ').includes(id)) return location.replace(`${file}#${id}`)
  }
}
addEventListener('hashchange', move)
move()
