// Makes one element of the shadow root of ubc-plot.

/** Makes one element with a class. */
export const makePart = (name: string, tag = 'p') => Object.assign(document.createElement(tag), { className: name })
