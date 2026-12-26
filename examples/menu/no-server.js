// Only for the documentation, where there is no server. It says that each file is deleted, so the row goes. Nothing is deleted.
// Your app does not need this file.
const real = window.fetch
window.fetch = async (address, options) => (String(address).startsWith('/files/') ? new Response(null, { status: 204 }) : real(address, options))
