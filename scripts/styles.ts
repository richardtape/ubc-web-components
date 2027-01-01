// Makes the styles of the elements small. esbuild leaves them as they are, because it sees only a string.

const string = String.raw`"(?:\\[\s\S]|[^"\\])*"|'(?:\\[\s\S]|[^'\\])*'`
const comment = String.raw`\/\*[\s\S]*?\*\/`
/** What stays: a string, a url() and the code in ${}. What becomes one space: comments and line ends, with the space around them. */
const parts = new RegExp(
  String.raw`(${string}|url\((?:${string}|\\[\s\S]|[^)"'\\])*\)|\$\{[^}]*\})|\s*(?:${comment}\s*)+|\s*\n\s*`,
  'g',
)

/** One file of TypeScript, with small styles. It changes only the text after `styles = ` and `quietButton = `, on the same line or the next one. A space stays where a line ended, because a space can have a meaning in CSS. */
export function smallStyles(source: string, path: string): string {
  const stop = (what: string, near: string): never => {
    throw new Error(`${path}: ${what} Near: ${near.trim().slice(0, 80)}`)
  }
  return source.replace(/(?<=(?:[sS]tyles|quietButton) =\s+`)[^`]*(?=`)/g, (css) => {
    if (/\\$|\$\{[^}]*$/.test(css))
      stop(
        'the styles have a backtick in them, so the build cannot find their end. Put that part in a constant.',
        css.slice(-80),
      )
    return css.replace(parts, (found: string, keep: string | undefined, at: number) => {
      if (keep !== undefined) return keep
      const [before = '', after = ''] = [css[at - 1], css[at + found.length]]
      // Without the comment, a space would be new here, and `a/**/.b` is not `a .b`.
      if (/^\/\*[\s\S]*\*\/$/.test(found) && /[^{};,]/.test(before) && /[^{};,]/.test(after))
        stop(
          'a comment in the styles touches the words on both sides. Put a space beside it, or move it.',
          css.slice(Math.max(0, at - 20), at + 60),
        )
      return ' '
    })
  })
}

/** The first two lines of `dist/theme.css`. The build makes `theme-values.txt` from src/theme/values.txt. */
export const themeHead = `/* The look of UBC Web Components. theme-values.txt, in this folder, lists each named value that you can set.
   Every rule is in the layer "ubc", so an ordinary rule in your stylesheet always wins. */
`

/**
 * The rules of theme.css without the comments that explain them: they are for who changes a rule, and stay in src/theme/.
 * The words beside each base value stay, because an app reads them. The lines stay too.
 */
export function smallTheme(css: string): string {
  const found = new RegExp(
    String.raw`(${string}|url\((?:${string}|\\[\s\S]|[^)"'\\])*\)|(?<=^ *--ubc-[\w-]+: [^\n]*; )${comment})|${comment}`,
    'gm',
  )
  // A space, and not nothing, so that words on both sides of a comment never become one word.
  const rules = css.replace(found, (_, keep: string | undefined) => keep ?? ' ')
  return rules
    .replace(/[ \t]+$/gm, '')
    .replace(/\n{2,}/g, '\n')
    .replace(/^\n/, '')
}
