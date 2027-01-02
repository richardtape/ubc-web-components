// An old link to a part that is on another page of this element now. This file is the first thing that a page of an element loads,
// so the browser goes on before it draws or loads anything of the wrong page. Without this file, the link opens the page at its top.
// The first tag of the page says where the parts of the other pages are: <html data-moved="ubc-upload-build.html:smallest layouts;…">.
// A page at an old address also has data-overview, the page for any other link. There, `values=own-values` is a part with a new id.

function move() {
  const id = decodeURIComponent(location.hash.slice(1))
  const { moved = '', overview } = document.documentElement.dataset
  if (id)
    for (const part of moved.split(';')) {
      const [file, ids = ''] = part.split(':')
      for (const each of ids.split(' ')) {
        const [old, now = old] = each.split('=')
        if (old === id) return location.replace(`${file}#${now}`)
      }
    }
  if (overview) location.replace(overview)
}
addEventListener('hashchange', move)
move()
