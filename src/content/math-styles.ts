// The rules for the MathML of src/content/formula.ts. The library writes some layout as inline styles, and the policy of an app refuses
// those. So each inline style that common maths needs has a class here, and the renderer writes the class.

/** The four colours that an author can use, and what each is on the page. The reference finds the names here, so they are whole. */
export const colours = {
  red: 'var(--ubc-color-bad, currentColor)',
  green: 'var(--ubc-color-good, currentColor)',
  blue: 'var(--ubc-color-action, currentColor)',
  orange: 'var(--ubc-color-warn, currentColor)',
}

/** What `\arraystretch` can be, and the space above and below a row that the library makes from it. */
const stretches = [1.1, 1.2, 1.25, 1.3, 1.4, 1.5, 1.6, 1.75, 1.8, 2].map((each) => `${1.4 * each - 0.8}ex`)
const sides = ['top', 'right', 'bottom', 'left']
const each = (name: string, values: string) => values.split(', ').map((value) => `${name}:${value}`)

/** Every inline style that becomes a class. All others are removed, with a warning. */
const declarations = [
  ...each('padding', '0, 3pt, 0.3em, 0.5ex 0.1em 0 0'),
  // The room above or below a part that is raised, in steps of a tenth: `\raisebox`, the colon of `:=`, the broken bonds of chemistry.
  ...Array.from({ length: 10 }, (_, i) => `${(i + 1) / 10}em`).flatMap((room) => [
    `padding:${room} 0 0 0`,
    `padding:0 0 ${room} 0`,
  ]),
  ...['left', 'right'].flatMap((side) =>
    each(`padding-${side}`, '0em, 0pt, 0.1389em, 0.2em, 0.25em, 0.4em, 1em, 5.9776pt'),
  ),
  ...['top', 'bottom'].flatMap((side) => each(`padding-${side}`, ['0', ...stretches].join(', '))),
  // The small negative spaces: `\!` and its two larger sisters.
  ...each('margin-left', '-0.1667em, -0.2222em, -0.2778em'),
  ...sides.flatMap((side) => each(`border-${side}`, '0.06em solid, 0.06em dashed, 0.15em double')),
  ...each('border', '1px solid, 0.0667em solid'),
  ...each('position', 'relative, absolute'),
  'right:0',
  'bottom:0',
  'left:0.1em',
  ...each('width', '100%, 90%, 50%'),
  'display:flex',
  'justify-content:center',
  ...each('math-depth', '0, 2'),
  'text-align:left',
  'transform:scaleX(-1)',
  ...each('font-weight', 'bold, normal'),
  'font-style:italic',
  "font-family:Cambria, 'Times New Roman', serif",
]

/** 1.2999999999999998 is 1.3 in a name. */
const short = (all: string) => all.replace(/\d+\.\d{6,}/, (value) => String(Number(Number(value).toFixed(2))))
/** The class of each inline style. */
export const classes: ReadonlyMap<string, string> = new Map(
  declarations.map((all) => [
    all,
    `ubc-m-${short(all)
      .replace(/[^a-z\d]+/gi, '-')
      .toLowerCase()}`,
  ]),
)

/** A double line needs 3 pixels, or a browser draws one thick line. */
const ruleOf = (all: string) => all.replace(':', ': ').replace('0.15em', 'max(0.15em, 3px)')

// An inline style is stronger than each rule below, so its class must be too. That is the reason for `math [class]`.
const own = [
  ...[...classes].map(([all, name]) => `math [class].${name} { ${ruleOf(all)} }`),
  ...Object.entries(colours).map(([name, value]) => `math [class].ubc-m-${name} { color: ${value} }`),
  'math [class].ubc-m-ink { background: currentColor }',
].join('\n')

/** All rules for maths. They work in a page and in a shadow root. Most come from Temml-STIX2.css of temml 0.14.1 (MIT), for the class names that it writes, each with `tml-` before it. */
export const mathStyles: string =
  `
math {
  font-family: var(--ubc-formula-font, "STIX Two Math", math);
  color: inherit; font-size: 1.08em; font-style: normal; font-weight: normal; line-height: normal; font-size-adjust: none; text-indent: 0; text-transform: none;
  letter-spacing: normal; word-spacing: normal; overflow-wrap: normal; direction: ltr;
` +
  // Firefox leaves out the dot of an i with an accent.
  `  font-feature-settings: "dtls" off;
}
` +
  // Chromium needs the second display, and the others do not know it.
  // A sign can stand a little outside the box of its maths, and a box that scrolls would cut it.
  `math.tml-display { display: block; display: block math; box-sizing: border-box; inline-size: 100%; padding: 0.5ex 0.1em }
.tml-mathscr { font-feature-settings: "ss01" }
mo.tml-prime { font-feature-settings: "ss04" }
mfrac > :nth-child(2), msqrt, mover > :first-child { math-shift: compact }
.tml-right { text-align: right }
.tml-left { text-align: left }
mtable.tml-jot > mtr > mtd { padding-top: 0.7ex; padding-bottom: 0.7ex }
mtable.tml-small mtd { padding-top: 0.35ex; padding-bottom: 0.35ex }

` +
  // \cancelto: a line with the head of an arrow.
  `.tml-menclose { display: inline-block; position: relative; padding: 0.5ex 0 }
.tml-cancelto {
  display: inline-block; position: absolute; top: 0; left: 0; padding: 0.5ex 0; background: currentColor;
  clip-path: polygon(0 calc(100% - 0.05em), calc(100% - 0.05em) 0, 100% 0, calc(100% - 0.1em) 0.4em, calc(100% - 0.4em) 0.1em, 100% 0, 100% 0.05em, 0.05em 100%);
}
menclose, .tml-cancelto, .ubc-m-bar, .ubc-m-ink { -webkit-print-color-adjust: exact; print-color-adjust: exact }

` +
  // Firefox
  `@supports (-moz-appearance: none) {
  .tml-vec { transform: scale(0.75) }
  .tml-ff-narrow { width: 0 }
  .tml-ff-nudge-left { margin-left: -0.2em }
  .tml-ff-squash mtd { display: block; height: 0 }
  mtd, mtable.tml-small mtd { padding-top: 0; padding-bottom: 0 }
  mtable.tml-jot > mtr > mtd { padding-top: 0.2ex; padding-bottom: 0.2ex }
}
` +
  // Chromium and WebKit do not stretch the sign of a line over or under maths, so a border is the line.
  `@supports (not (-moz-appearance: none)) {
  .tml-overline { padding: 0.1em 0 0; border-top: 0.065em solid }
  .tml-underline { padding: 0 0 0.1em; border-bottom: 0.065em solid }
  .tml-overline > mo:last-child, .tml-underline > mo:last-child, .ubc-m-bar > mo:last-child { display: none }
` +
  // WebKit puts the sign of `\bar` too high, and a power beside it goes up too. So a ground is the bar. It is a little shorter than its letter:
  // the mean of x times the mean of y must not look like the mean of xy.
  `  .ubc-m-bar { padding: 0.17em 0 0; background: linear-gradient(currentColor 0 0) 50% 0 / calc(100% - 0.12em) max(0.065em, 1px) no-repeat }
` +
  // \phase: an angle. WebKit does not know it, and gives the empty part inside it no size. So the slope is a ground.
  `  .tml-phasor-bottom {
    border-bottom: 0.067em solid; padding: 0.2em 0.2em 0.1em 0.6em;
    background: linear-gradient(to bottom right, transparent calc(50% - 0.035em), currentColor 0 calc(50% + 0.035em), transparent 0) 0 0 / 0.5em 100% no-repeat;
  }
  .tml-sml-pad { padding-left: 0.05em }
  .tml-med-pad { padding-left: 0.1em }
  .tml-lrg-pad { padding-left: 0.15em }
}
` +
  // WebKit puts an accent too high, and too far to the left. It begins `\mathclap` in the middle.
  `@supports (-webkit-backdrop-filter: blur(1px)) {
  .ubc-m-justify-content-center > * { transform: translateX(-50%) }
` +
  // Its line of a small fraction is thinner than a pixel of an ordinary screen, and then it draws none: a over b, and no line.
  `  @media (resolution < 1.5dppx) { mfrac { font-size: max(1em, 15px) } }
  .tml-wbk-acc { transform: translate(0, 0.431em) }
  .tml-wbk-sml { transform: translate(0.07em, 0) }
  .tml-wbk-sml-acc { transform: translate(0.07em, 0.431em) }
  .tml-wbk-sml-vec { transform: scale(0.75) translate(0.07em, 0) }
  .tml-wbk-med { transform: translate(0.14em, 0) }
  .tml-wbk-med-acc { transform: translate(0.14em, 0.431em) }
  .tml-wbk-med-vec { transform: scale(0.75) translate(0.14em, 0) }
  .tml-wbk-lrg { transform: translate(0.21em, 0) }
  .tml-wbk-lrg-acc { transform: translate(0.21em, 0.431em) }
  .tml-wbk-lrg-vec { transform: scale(0.75) translate(0.21em, 0) }
}
` +
  // Chromium draws no menclose, and does not stretch a wide accent.
  `@supports (not (-webkit-backdrop-filter: blur(1px))) and (not (-moz-appearance: none)) {
` +
  // It draws a long sign, and its box stays as short as the sign. It paints a page in tiles, and leaves out each one that no box touches: a brace over ten letters lost its end.
  `  :is(munder, mover, munderover) > mo[stretchy="true"] { inline-size: 100% }
  .tml-chr-sml { transform: translate(0.07em, 0) }
  .tml-chr-med { transform: translate(0.14em, 0) }
  .tml-chr-lrg { transform: translate(0.21em, 0) }
  menclose { position: relative; padding: 0.5ex 0 }
  .tml-cancel { display: inline-block; position: absolute; left: 0.5px; bottom: 0; width: 100%; height: 100%; background: currentColor }
  .tml-upstrike { clip-path: polygon(0.05em 100%, 0 calc(100% - 0.05em), calc(100% - 0.05em) 0, 100% 0.05em) }
  .tml-downstrike { clip-path: polygon(0 0.05em, 0.05em 0, 100% calc(100% - 0.05em), calc(100% - 0.05em) 100%) }
  .tml-sout { clip-path: polygon(0 calc(55% + 0.0333em), 0 calc(55% - 0.0333em), 100% calc(55% - 0.0333em), 100% calc(55% + 0.0333em)) }
  .tml-xcancel {
    clip-path: polygon(0.05em 0, 0 0.05em, calc(50% - 0.05em) 50%, 0 calc(100% - 0.05em), 0.05em 100%, 50% calc(50% + 0.05em), calc(100% - 0.05em) 100%,
      100% calc(100% - 0.05em), calc(50% + 0.05em) 50%, 100% 0.05em, calc(100% - 0.05em) 0, 50% calc(50% - 0.05em));
  }
  .tml-longdiv-top { border-top: 0.067em solid; padding: 0.1em 0.2em 0.2em 0.433em }
  .tml-longdiv-arc {
    position: absolute; top: 0; bottom: 0.1em; left: -0.4em; width: 0.7em; border: 0.067em solid; border-radius: 70%;
    transform: translateY(-0.067em); clip-path: inset(0 0 0 0.4em); box-sizing: border-box;
  }
  .tml-fbox { padding: 3pt; border: 1px solid }
  .tml-circle-pad { padding: 0.267em }
  .tml-textcircle { position: absolute; inset: 0; border: 0.067em solid; border-radius: 50% }
  .tml-actuarial { padding: 0.03889em 0.03889em 0; border-width: 0.08em 0.08em 0 0; border-style: solid; margin-right: 0.03889em }
  .tml-tilde-2 { transform: scale(2, 1.1) }
  .tml-tilde-3 { transform: scale(3, 1.1) }
  .tml-tilde-4 { transform: scale(4, 1.1) }
  .tml-hat-1 { transform: scale(1.9, 1) }
  .tml-hat-2 { transform: scale(3.9, 1) }
  .tml-hat-3 { transform: scale(5.8, 1.1) }
  .tml-hat-4 { transform: scale(7.8, 1.1) }
  .tml-right { text-align: -webkit-right }
  .tml-left { text-align: -webkit-left }
}
${own}
`
