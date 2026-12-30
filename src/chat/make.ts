// Makes one part of the page for ubc-chat.

/** Makes a part, with its class and its properties. */
export const make = <K extends keyof HTMLElementTagNameMap>(
  tag: K,
  className = '',
  properties = {},
): HTMLElementTagNameMap[K] => Object.assign(document.createElement(tag), { className }, properties)
