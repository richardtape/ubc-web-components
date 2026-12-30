// Molecules that a class meets, with what is known of them. A person's knowledge wrote the formulas and the letters, and not the library
// that draws: a test that asks the library what the library drew finds nothing. `letters` are the (R) and (S) in the order of the atoms
// in the source, then the (E) and (Z). `rings` is the number of rings.
export type Known = { name: string; smiles: string; formula: string; letters?: string; rings?: number }

const table = String.raw`
methane | C | CH4 | | 0
ethane | CC | C2H6 | | 0
ethene | C=C | C2H4 | | 0
ethyne | C#C | C2H2 | | 0
water | O | H2O | | 0
ammonia | N | NH3 | | 0
hydrogen chloride | Cl | HCl | | 0
hydrogen sulfide | S | H2S | | 0
hydrogen | [H][H] | H2 | | 0
nitrogen | N#N | N2 | | 0
carbon dioxide | O=C=O | CO2 | | 0
carbon monoxide | [C-]#[O+] | CO | | 0
hydrogen peroxide | OO | H2O2 | | 0
hydrogen cyanide | C#N | CHN | | 0
nitric acid | O[N+](=O)[O-] | HNO3 | | 0
sulfuric acid | OS(=O)(=O)O | H2SO4 | | 0
phosphoric acid | OP(=O)(O)O | H3PO4 | | 0
perchloric acid | OCl(=O)(=O)=O | HClO4 | | 0
sulfur hexafluoride | FS(F)(F)(F)(F)F | SF6 | | 0
boron trifluoride | FB(F)F | BF3 | | 0
silane | [SiH4] | SiH4 | | 0
ethanol | CCO | C2H6O | | 0
propan-2-ol | CC(C)O | C3H8O | | 0
glycerol | OCC(O)CO | C3H8O3 | | 0
acetone | CC(=O)C | C3H6O | | 0
acetic acid | CC(=O)O | C2H4O2 | | 0
ethyl acetate | CCOC(C)=O | C4H8O2 | | 0
acetonitrile | CC#N | C2H3N | | 0
dimethyl sulfoxide | CS(C)=O | C2H6OS | | 0
urea | NC(N)=O | CH4N2O | | 0
chloroform | ClC(Cl)Cl | CHCl3 | | 0
deuterated chloroform | [2H]C(Cl)(Cl)Cl | C2HCl3 | | 0
nitromethane | C[N+](=O)[O-] | CH3NO2 | | 0
methyl azide | CN=[N+]=[N-] | CH3N3 | | 0
diazomethane | C=[N+]=[N-] | CH2N2 | | 0
allene | C=C=C | C3H4 | | 0
2,2-dimethylpropane | CC(C)(C)C | C5H12 | | 0
cyclopropane | C1CC1 | C3H6 | | 1
cyclohexane | C1CCCCC1 | C6H12 | | 1
cyclohexene | C1CCC=CC1 | C6H10 | | 1
benzene | c1ccccc1 | C6H6 | | 1
benzene with double bonds | C1=CC=CC=C1 | C6H6 | | 1
toluene | Cc1ccccc1 | C7H8 | | 1
phenol | Oc1ccccc1 | C6H6O | | 1
aniline | Nc1ccccc1 | C6H7N | | 1
benzoic acid | O=C(O)c1ccccc1 | C7H6O2 | | 1
2,4,6-trinitrotoluene | Cc1c(cc(cc1[N+](=O)[O-])[N+](=O)[O-])[N+](=O)[O-] | C7H5N3O6 | | 1
styrene | C=Cc1ccccc1 | C8H8 | | 1
biphenyl | c1ccccc1-c1ccccc1 | C12H10 | | 2
naphthalene | c1ccc2ccccc2c1 | C10H8 | | 2
anthracene | c1ccc2cc3ccccc3cc2c1 | C14H10 | | 3
azulene | c1ccc2cccc2cc1 | C10H8 | | 2
pyrene | c1cc2ccc3cccc4ccc(c1)c2c34 | C16H10 | | 4
pyridine | c1ccncc1 | C5H5N | | 1
pyrrole | c1cc[nH]c1 | C4H5N | | 1
furan | c1ccoc1 | C4H4O | | 1
thiophene | c1ccsc1 | C4H4S | | 1
imidazole | c1c[nH]cn1 | C3H4N2 | | 1
indole | c1ccc2[nH]ccc2c1 | C8H7N | | 2
quinoline | c1ccc2ncccc2c1 | C9H7N | | 2
2-pyridone | O=c1cccc[nH]1 | C5H5NO | | 1
norbornane | C1CC2CCC1C2 | C7H12 | | 2
adamantane | C1C2CC3CC1CC(C2)C3 | C10H16 | | 3
cubane | C12C3C4C1C5C2C3C45 | C8H8 | | 5
spiro[4.5]decane | C1CCC2(CC1)CCCC2 | C10H18 | | 2
18-crown-6 | C1COCCOCCOCCOCCOCCO1 | C12H24O6 | | 1
cyclododecane | C1CCCCCCCCCCC1 | C12H24 | | 1
triphenylphosphine | c1ccc(cc1)P(c1ccccc1)c1ccccc1 | C18H15P | | 3
phenylboronic acid | OB(O)c1ccccc1 | C6H7BO2 | | 1
ferrocene, as ions | [Fe+2].c1cc[cH-]c1.c1cc[cH-]c1 | Fe2+ · 2 C5H5− | | 2
methylmagnesium bromide | C[Mg]Br | CH3BrMg | | 0
aspirin | CC(=O)Oc1ccccc1C(=O)O | C9H8O4 | | 1
paracetamol | CC(=O)Nc1ccc(O)cc1 | C8H9NO2 | | 1
caffeine | Cn1cnc2c1c(=O)n(C)c(=O)n2C | C8H10N4O2 | | 2
nicotine | CN1CCC[C@H]1c1cccnc1 | C10H14N2 | S | 2
adenine | Nc1ncnc2[nH]cnc12 | C5H5N5 | | 2
guanine | Nc1nc2[nH]cnc2c(=O)[nH]1 | C5H5N5O | | 2
cytosine | Nc1cc[nH]c(=O)n1 | C4H5N3O | | 1
thymine | Cc1c[nH]c(=O)[nH]c1=O | C5H6N2O2 | | 1
uracil | O=c1cc[nH]c(=O)[nH]1 | C4H4N2O2 | | 1
glycine | NCC(=O)O | C2H5NO2 | | 0
glycine, with charges | [NH3+]CC(=O)[O-] | C2H5NO2 | | 0
L-alanine | C[C@H](N)C(=O)O | C3H7NO2 | S | 0
D-alanine | C[C@@H](N)C(=O)O | C3H7NO2 | R | 0
L-alanine, hydrogen written | [H][C@@](C)(N)C(=O)O | C3H7NO2 | S | 0
L-cysteine | N[C@@H](CS)C(=O)O | C3H7NO2S | R | 0
L-serine | N[C@@H](CO)C(=O)O | C3H7NO3 | S | 0
L-threonine | C[C@@H](O)[C@H](N)C(=O)O | C4H9NO3 | RS | 0
L-phenylalanine | N[C@@H](Cc1ccccc1)C(=O)O | C9H11NO2 | S | 1
L-tryptophan | N[C@@H](Cc1c[nH]c2ccccc12)C(=O)O | C11H12N2O2 | S | 2
L-proline | OC(=O)[C@@H]1CCCN1 | C5H9NO2 | S | 1
(R)-glyceraldehyde | C([C@H](C=O)O)O | C3H6O3 | R | 0
L-lactic acid | C[C@H](O)C(=O)O | C3H6O3 | S | 0
(R)-butan-2-ol | CC[C@@H](C)O | C4H10O | R | 0
(2R,3R)-tartaric acid | [C@@H]([C@H](C(=O)O)O)(C(=O)O)O | C4H6O6 | RR | 0
(S)-ibuprofen | CC(C)Cc1ccc(cc1)[C@H](C)C(=O)O | C13H18O2 | S | 1
(R)-limonene | CC1=CC[C@@H](CC1)C(=C)C | C10H16 | R | 1
beta-D-glucose | C([C@@H]1[C@H]([C@@H]([C@H]([C@@H](O1)O)O)O)O)O | C6H12O6 | RSSRR | 1
cholesterol | C[C@H](CCCC(C)C)[C@H]1CC[C@@H]2[C@@]1(CC[C@H]3[C@H]2CC=C4[C@@]3(CC[C@@H](C4)O)C)C | C27H46O | RRSRSSRS | 4
(E)-but-2-ene | C/C=C/C | C4H8 | E | 0
(Z)-but-2-ene | C/C=C\C | C4H8 | Z | 0
but-2-ene, sides not given | CC=CC | C4H8 | | 0
fumaric acid | OC(=O)/C=C/C(=O)O | C4H4O4 | E | 0
maleic acid | OC(=O)/C=C\C(=O)O | C4H4O4 | Z | 0
oleic acid | CCCCCCCC/C=C\CCCCCCCC(=O)O | C18H34O2 | Z | 0
(E)-stilbene | C(=C/c1ccccc1)\c1ccccc1 | C14H12 | E | 2
tamoxifen | CC/C(=C(\C1=CC=CC=C1)/C2=CC=C(C=C2)OCCN(C)C)/C3=CC=CC=C3 | C26H29NO | Z | 3
(E)-cyclooctene | C1CCC/C=C/CC1 | C8H14 | E | 1
acetaldehyde oxime | C/C=N/O | C2H5NO | E | 0
morphine | CN1CC[C@]23[C@@H]4[C@H]1CC5=C2C(=C(C=C5)O)O[C@H]3[C@H](C=C4)O | C17H19NO3 | SRRRS | 5
benzylpenicillin | CC1([C@@H](N2[C@H](S1)[C@@H](C2=O)NC(=O)Cc3ccccc3)C(=O)O)C | C16H18N2O4S | SRR | 3
ATP | c1nc(c2c(n1)n(cn2)[C@H]3[C@@H]([C@@H]([C@H](O3)COP(=O)(O)OP(=O)(O)OP(=O)(O)O)O)O)N | C10H16N5O13P3 | RRSR | 3
esomeprazole | CC1=CN=C(C(=C1OC)C)C[S@](=O)C2=NC3=C(N2)C=C(C=C3)OC | C17H19N3O3S | S | 3
vitamin C | C([C@@H]([C@@H]1C(=C(C(=O)O1)O)O)O)O | C6H8O6 | SR | 1
sodium chloride | [Na+].[Cl-] | Na+ · Cl− | | 0
iron(III) chloride | [Fe+3].[Cl-].[Cl-].[Cl-] | Fe3+ · 3 Cl− | | 0
copper(II) sulfate | [Cu+2].[O-]S(=O)(=O)[O-] | Cu2+ · SO42− | | 0
ammonium nitrate | [NH4+].[O-][N+](=O)[O-] | NH4+ · NO3− | | 0
sodium acetate | CC(=O)[O-].[Na+] | C2H3O2− · Na+ | | 0
calcium ion | [Ca+2] | Ca2+ | | 0
hydronium | [OH3+] | H3O+ | | 0
tetramethylammonium | C[N+](C)(C)C | C4H12N+ | | 0
isopropyl cation | C[CH+]C | C3H7+ | | 0
benzyl anion | [CH2-]c1ccccc1 | C7H7− | | 1
methyl radical | [CH3] | CH3 | | 0
trimethylamine N-oxide | C[N+](C)(C)[O-] | C3H9NO | | 0
pyridine N-oxide | [O-][n+]1ccccc1 | C5H5NO | | 1
nitrate | [O-][N+](=O)[O-] | NO3− | | 0
sulfite | [O-]S(=O)[O-] | SO32− | | 0
phosphate | [O-]P(=O)([O-])[O-] | PO43− | | 0
carbonate | [O-]C(=O)[O-] | CO32− | | 0
dimethyl sulfoxide, with charges | C[S+](C)[O-] | C2H6OS | | 0
ammonia borane | [NH3+][BH3-] | BNH6 | | 0
hydrogen deuteride | [1H][2H] | 1H2H | | 0
TEMPO | CC1(C)CCCC(C)(C)N1[O] | C9H18NO | | 1
carbon-13 methane | [13CH4] | 13CH4 | | 0
uranium-235 | [235U] | 235U | | 0
`
/** Each formula is in plain text, as "Read as text" would copy it: C2HCl3 for CDCl3 is ²H, so "C2HCl3" is "C", "2H", "Cl3". */
export const molecules: Known[] = table
  .trim()
  .split('\n')
  .map((line) => {
    const [name = '', smiles = '', formula = '', letters = '', rings = '0'] = line.split('|').map((each) => each.trim())
    return { name, smiles, formula, letters, rings: Number(rings) }
  })

/** What a person can write wrong, and the sentence for it. */
export const wrong: [string, string | RegExp][] = [
  ['CC(=O', 'a branch is not closed'],
  ['CC)C', 'a branch ends that did not start'],
  ['CC()C', 'a branch is empty'],
  ['(C)C', 'a branch has no atom before it'],
  ['C1CC', 'a ring is not closed: 1'],
  ['C1CC%12', 'a ring is not closed: 1'],
  ['C%1CC', 'a % needs two digits after it, as in %10'],
  ['C11', 'a ring joins an atom to itself: 1'],
  ['C12CC12', 'a ring joins two atoms that are already joined: 2'],
  ['C=1CCCCC-1', 'the two ends of a ring have different bonds: 1'],
  ['1CC1', 'a ring number has no atom before it'],
  ['[Na', 'a bracket is not closed'],
  ['Na]', /./],
  ['C]', 'a bracket ends that did not start'],
  ['C[]', 'a bracket is empty'],
  ['CC=', 'a bond has nothing after it'],
  ['CC(=)C', 'a bond has nothing after it'],
  ['C==C', 'a bond has nothing after it'],
  ['=CC', 'a bond has nothing before it'],
  ['C.', 'a dot has nothing after it'],
  ['.C', 'a dot has nothing before it'],
  ['C..C', 'a dot has nothing before it'],
  ['aspirin', 'it has a letter that is not an element: a'],
  ['caffeine', 'it has a letter that is not an element: a'],
  ['water', 'it has a letter that is not an element: w'],
  ['CqC', 'it has a letter that is not an element: q'],
  ['NaCl', 'this element needs square brackets, as in [Na]'],
  ['HCl', 'this element needs square brackets, as in [H]'],
  ['[Xx]', 'it has a bracket that we cannot read: [Xx]'],
  ['[C@SP1](F)(Cl)(Br)I', 'it has a bracket that we cannot read: [C@SP1]'],
  ['[D]O', 'it has a bracket that we cannot read: [D]'],
  ['CC>>CO', 'it is a reaction, and we draw only molecules'],
  ['C~C', 'it is a pattern for a search, and not a molecule: ~'],
  ['C*', 'it is a pattern for a search, and not a molecule: *'],
  ['[!C]', 'it is a pattern for a search, and not a molecule: !'],
  ['[*]C', 'it is a pattern for a search, and not a molecule: *'],
  ['[#6]', 'it is a pattern for a search, and not a molecule: #6'],
  ['CCO ethanol', 'it has a space, and SMILES has none'],
  ['CCO\nCCC', 'it has a space, and SMILES has none'],
  ['<img src=x>', /./],
  ['C1CC(((', /./],
  ['cc', 'a small letter is only for an atom in an aromatic ring: c'],
  ['cC', 'a small letter is only for an atom in an aromatic ring: c'],
  ['c1cccc1', 'the small letters do not make an aromatic ring'],
  ['n1cccc1', 'the small letters do not make an aromatic ring. A nitrogen with a hydrogen is [nH]'],
  ['C[C@](N)O', 'carbon 2 has @, but it does not have four neighbours. A hydrogen counts, as in [C@H]'],
  ['CC=[C@]=CC', 'carbon 3 has @, but it does not have four neighbours. A hydrogen counts, as in [C@H]'],
  ['C/C=C=C=C\\C', 'we cannot draw the sides of the double bonds from carbon 2 to carbon 5'],
  ['C1CC/C=C/CC1', 'the double bond of carbon 4 and carbon 5 is trans in a ring of 7 atoms, and we cannot draw that'],
  ['C1C/C=C/CC1', 'the double bond of carbon 3 and carbon 4 is trans in a ring of 6 atoms, and we cannot draw that'],
  ['F[C@@]12CC(\\CC\\C=C/SCC1)=C\\OCC[C@]2(Br)OS', 'the drawing does not agree with the source, so we do not show it'],
  [
    'C1247%11%16%22C358%12%17%23C169%13%18%24C23%10%14%19%25C456%15%20%26C789%10%21%27C%11%12%13%14%15%28C%16%17%18%19%20%21C%22%23%24%25%26%27%28',
    'it has too many rings that share their atoms',
  ],
  ['O=n1ccccc1', 'nitrogen 2 has a double bond out of its ring. Write charges, as in [O-][n+]1ccccc1'],
  ['[H]/C(C)=C/C', 'a / or \\ stands beside [H]. Write it beside another atom of the double bond'],
  ['C/C(\\C)=C/C', 'the / and \\ around a double bond do not agree'],
]
