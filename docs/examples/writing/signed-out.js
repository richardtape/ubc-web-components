// Removes every draft of ubc-writing from this browser, for the next person who uses it.
customElements.whenDefined('ubc-writing').then((writing) => writing.clearAll())
