# The maths font

`stix-two-math.woff2` is STIX Two Math, version 2.13 b171, with only the signs that maths needs. The whole font is 559 KB. This one is about 240 KB.

| | |
|---|---|
| Source | `fonts/static_ttf_woff2/STIXTwoMath-Regular.woff2` of https://github.com/stipub/stixfonts, release `v2.13b171` of 2021-05-26 |
| Address | https://raw.githubusercontent.com/stipub/stixfonts/v2.13b171/fonts/static_ttf_woff2/STIXTwoMath-Regular.woff2 |
| SHA-256 of the source | `5f8bdddc067dd82689d7247cc96e0be46fe4cec39974c649866aa391d8d5badd` |
| SHA-256 of the cut font | `290bfa1d1a967bb2baa9d92130c753213c074ccd903b30f9e90fb682ca126925` |
| Licence | `OFL.txt`, from the same release. The SIL Open Font License 1.1 |

`OFL.txt` reserves one name. Its words are: `with Reserved Font Name "TM Math"`. Inside the font, the copyright line names none. The name of the cut font is "STIX Two Math", which is not the reserved one, so it stays. The licence also says that STIX Fonts is a trademark of the IEEE.
The build copies the font and the licence to `dist/content/`. The font gets a hash in its name.

Do not use the font of `@fontsource/stix-two-math`. It lacks `ssty`, `ss01` and `ss04`, so a prime is tiny and stands above its letter, and a reader can miss a derivative.

## How to cut it again

You need Python, and a folder outside the repository. Run this from the root of the repository:

```sh
python3 -m venv /tmp/fonts && /tmp/fonts/bin/pip install fonttools==4.60.2 brotli==1.2.1
curl -fsSL -o /tmp/fonts/stix.woff2 https://raw.githubusercontent.com/stipub/stixfonts/v2.13b171/fonts/static_ttf_woff2/STIXTwoMath-Regular.woff2
shasum -a 256 /tmp/fonts/stix.woff2
/tmp/fonts/bin/pyftsubset /tmp/fonts/stix.woff2 \
  --output-file=content/fonts/stix-two-math.woff2 --flavor=woff2 --name-IDs='*' --no-hinting \
  --layout-features=ccmp,locl,kern,ssty,ss01,ss04,dtls,flac \
  --unicodes=U+20-17F,U+237,U+2C6-2C7,U+2C9-2CB,U+2D8-2DA,U+2DD,U+300-304,U+306-308,U+30A-30C,U+327,U+332,U+338,U+38E-3CE,U+3D1,U+3D5-3DB,U+3DD-3F1,U+3F5,U+2000-208E,U+20AC,U+2102-2103,U+210A-2113,U+2115,U+2118-211D,U+2124,U+2127-2128,U+212B-212D,U+212F-2134,U+2135-2138,U+2141,U+214B,U+2190-219B,U+219E,U+21A0,U+21A2-21A4,U+21A6,U+21A9-21B1,U+21B6-21B7,U+21BA-21C4,U+21C6-21D5,U+21DA-21DB,U+21DD,U+21E0,U+21E2,U+2200-2209,U+220B-2214,U+2216-221A,U+221D-221E,U+2220-2232,U+2234-2235,U+2237-2239,U+223C-223E,U+2240-2243,U+2245-2246,U+2248,U+224A,U+224C-2261,U+2264-226C,U+226E-2273,U+2276-2277,U+227A-228B,U+228E-22A5,U+22A8-22AF,U+22B2-22B8,U+22BA-22BD,U+22C0-22D4,U+22D6-22DB,U+22DE-22E1,U+22E6-22F1,U+2300,U+2308-230B,U+231C-231F,U+2322-2323,U+233D,U+23B0-23B1,U+23B4-23B5,U+23DC-23E1,U+2423,U+24C8,U+2571-2572,U+25A0-25A1,U+25B2-25B3,U+25B6,U+25B9,U+25BC-25BD,U+25C0,U+25C3,U+25CA-25CB,U+25CF,U+25E6,U+25EF,U+2605,U+2609,U+263A,U+263C-263E,U+2640,U+2642,U+2660-2667,U+266D-266F,U+2713-2720,U+27C2,U+27C7,U+27D1,U+27D5-27D7,U+27E0-27EB,U+27EE-27EF,U+27F5-27FA,U+27FC,U+297C-297D,U+2982-2984,U+2987-298A,U+29B5-29B9,U+29C0-29C1,U+29C4,U+29C6-29C8,U+29D6-29D7,U+29DF,U+29E2,U+29EB,U+2A00-2A09,U+2A0C-2A0F,U+2A12-2A13,U+2A15-2A1A,U+2A2A-2A2C,U+2A33,U+2A36-2A3B,U+2A3F-2A40,U+2A42-2A43,U+2A46-2A48,U+2A4A-2A4F,U+2A53-2A56,U+2A5E-2A60,U+2A62-2A63,U+2A74-2A76,U+2A7D-2A7E,U+2A85-2A8C,U+2A95-2A96,U+2AAF-2AB0,U+2AB5-2ABA,U+2AC5-2AC6,U+2ACB-2ACC,U+2AEB,U+2AF4,U+2AF6,U+2AFD,U+1D400-1D7FF
```

Then mend one fault of the font. The head of `→`, `↔` and `↦` has its two connectors the wrong way round: it says 0 at the side where the line joins it, and the font asks for 100. Chromium then makes no long arrow. Run this too:

```sh
/tmp/fonts/bin/python - content/fonts/stix-two-math.woff2 <<'END'
import sys
from fontTools.ttLib import TTFont
font = TTFont(sys.argv[1])
order = font.getBestCmap()
variants = font['MATH'].table.MathVariants
for sign, made in zip(variants.HorizGlyphCoverage.glyphs, variants.HorizGlyphConstruction):
    if sign in [order[0x2192], order[0x2194], order[0x21A6]]:
        head = made.GlyphAssembly.PartRecords[-1]
        assert (head.StartConnectorLength, head.EndConnectorLength) == (0, 200)
        head.StartConnectorLength, head.EndConnectorLength = 200, 0
font.save(sys.argv[1])
END
```

- `pyftsubset` keeps the `MATH` table, and the tall forms of each bracket and root that it names.
- `ssty` has the forms for small letters and primes, `ss04` the primes, `ss01` the letters of `\mathscr`, `dtls` the i and j with no dot, `flac` the flat accents.
- The list has the Latin letters of English and French, Greek, all maths letters (U+1D400 to U+1D7FF), the other maths signs in the source of Temml 0.14.1, and signs that people type or paste in place of a command, such as ∆, ℃ and ●. A test names those that are easy to forget. It leaves out small capitals and rare letters with accents, such as ṍ. A sign that is not here shows in the browser's own maths font.
- These signs are in the font, but we found no command for them, so they are not here: most of U+2300 to U+23FF (technical signs), U+25A0 to U+25FF (shapes) and U+2A00 to U+2AFF (more operators), some arrows and relations, the accents that join a letter and that LaTeX has no command for, and private characters.
- `--no-hinting` takes out the instructions for old screens. With them it is 321 KB.
- The font must stay under 260 KB. A test in `tests/font.spec.ts` looks at that, and at the prime.
