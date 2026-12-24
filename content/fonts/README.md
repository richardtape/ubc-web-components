# The maths font

`stix-two-math.woff2` is STIX Two Math 2.12 b168a, with only the signs that maths needs. The whole font is 394 KB. This one is about 240 KB.
It comes from `@fontsource/stix-two-math` 5.3.1. Its licence is `OFL.txt`, the SIL Open Font License 1.1. It reserves no name, so the cut font keeps the name "STIX Two Math".
The build copies the font and the licence to `dist/content/`. The font gets a hash in its name.

## How to cut it again

You need Python, and a folder outside the repository. Run this from the root of the repository:

```sh
python3 -m venv /tmp/fonts && /tmp/fonts/bin/pip install fonttools==4.60.2 brotli==1.2.1
/tmp/fonts/bin/pyftsubset node_modules/@fontsource/stix-two-math/files/stix-two-math-latin-400-normal.woff2 \
  --output-file=content/fonts/stix-two-math.woff2 --flavor=woff2 --layout-features='*' --name-IDs='*' \
  --unicodes=U+20-7E,U+A0-17F,U+237,U+2C6,U+2C7,U+2C9-2CB,U+2D8-2DD,U+300-338,U+370-3FF,U+2000-209F,U+20AC,U+20D0-20F0,U+2100-214F,U+2190-23FF,U+2423,U+24C8,U+2571,U+2572,U+25A0-25FF,U+2605,U+2606,U+2609,U+263D,U+263E,U+2640,U+2642,U+2660-2667,U+266D-266F,U+2713,U+2720,U+27C2,U+27C7,U+27D1,U+27D5-27D7,U+27E0-27FF,U+297C,U+297D,U+2982-2984,U+2987-298A,U+29B5-29B7,U+29B9,U+29C0,U+29C1,U+29C4,U+29C6-29C8,U+29D6,U+29D7,U+29E2,U+29EB,U+2A00-2AFF,U+1D400-1D7FF
```

- `pyftsubset` keeps the `MATH` table, and the tall forms of each bracket and root that it names.
- The list has the Latin letters of English and French, Greek, the maths blocks, and each other maths sign that Temml 0.14.1 can write and the font has. It leaves out small capitals and rare letters with accents, such as ṍ. A sign that is not here shows in the browser's own maths font.
- The font of `@fontsource` has no `ss01`, `ss04` or `ssty`: the other shapes for script letters and primes that `Temml-STIX2.css` asks for. So this one has none, too.
- The font must stay under 260 KB. A test in `tests/font.spec.ts` looks at that.
