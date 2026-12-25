document.documentElement.style.colorScheme = location.hash === '#dark' ? 'dark' : 'light'
const tell = () => parent.postMessage({ page: location.pathname.split('/').pop() + location.hash, height: document.body?.scrollHeight }, '*')
addEventListener('load', () => { new ResizeObserver(tell).observe(document.body); tell() })
