// Checks the words that an app gives in place of ours.

/** The words of the app that have the name of one of `defaults` and are text. `warn` tells the developer about each other one. */
export function ownWords<Name extends string>(
  defaults: Readonly<Record<Name, string>>,
  words: Partial<Record<Name, string>> | null | undefined,
  warn: (text: string) => void,
): Partial<Record<Name, string>> {
  const own: Partial<Record<Name, string>> = {}
  for (const [name, text] of Object.entries<unknown>(words ?? {})) {
    if (!Object.hasOwn(defaults, name))
      warn(`has no words with the name "${name}". It has: ${Object.keys(defaults).join(', ')}.`)
    else if (typeof text !== 'string') warn(`has words.${name}, and it is not text.`)
    else own[name as Name] = text
  }
  return own
}
