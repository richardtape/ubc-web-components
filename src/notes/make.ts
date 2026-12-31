// Makes the parts of ubc-notes in the page.
import { ours } from './find.ts'

/** Makes a part with these things in it. */
export function make<K extends keyof HTMLElementTagNameMap>(
  tag: K,
  ...inside: (Node | string)[]
): HTMLElementTagNameMap[K] {
  const part = document.createElement(tag)
  part.append(...inside)
  return part
}

/** Makes a part that stands beside the text of the app, so it says that it is ours. */
export const makeOurs = <K extends keyof HTMLElementTagNameMap>(
  tag: K,
  className: string,
): HTMLElementTagNameMap[K] => {
  const part = document.createElement(tag)
  part.className = className
  part.setAttribute(ours, '')
  return part
}

/** Makes a button. It does nothing while `allow` has turned it off. */
export const makeButton = (press: () => void, className = 'quiet'): HTMLButtonElement => {
  const part = Object.assign(document.createElement('button'), { type: 'button' as const, className })
  part.addEventListener('click', () => {
    if (part.ariaDisabled !== 'true') press()
  })
  return part
}

/** Turns a button on or off. Not with `disabled`, which loses the focus. */
export const allow = (part: HTMLElement, isOn: boolean): void => {
  part.ariaDisabled = isOn ? null : 'true'
}
