import fs from 'node:fs'
import { draw } from './draw.mjs'
const out = new URL('./site/', import.meta.url).pathname
const looks = {
  figure: { width: 1.25, em: 1.7 },
  board: { width: 2, weight: 700, text: 1.12, em: 2.5 },
  beside: { width: 1.6, weight: 600, em: 1.9 },
}
const aspirin = 'CC(=O)Oc1ccccc1C(=O)O', chol = 'C[C@H](CCCC(C)C)[C@H]1CC[C@@H]2[C@@]1(CC[C@H]3[C@H]2CC=C4[C@@]3(CC[C@@H](C4)O)C)C'
for (const [look, o] of Object.entries(looks)) {
  const mol = (name, smiles, { brief, describe, open, ...x } = {}) => {
    const d = draw(smiles, { ...o, ...x })
    if (brief) return `<span class="mol brief ${look}"><span class="draw" role="img" aria-label="${name}">${d.svg}</span></span>`
    return `<figure class="mol ${look}"><div class="draw" role="img" aria-label="${name}">${d.svg}</div><div class="say"><figcaption>${name} <span class="f">${d.formula}</span></figcaption>${describe ? `<p>${describe}</p>` : ''}<details${open || (look === 'beside' && d.count < 12) ? ' open' : ''}><summary>Read as text: ${name}</summary><p class="made">This text was made from the drawing's source. No person has checked it.</p>${d.list}</details></div></figure>`
  }
  const choice = (id, legend, items, chosen, intro = '') => `<ubc-choice name="${id}" kind="one" class="${id === 'ketone' ? 'pics ' + look : ''}"><fieldset><legend>${legend}</legend>${intro}${items.map((t, i) => `<label><input type="radio" name="${id}" value="${i}"${i === chosen ? ' checked' : ''}> ${t}</label>`).join('')}</fieldset></ubc-choice>`
  const four = [['Molecule A', 'CCC=O'], ['Molecule B', 'CC(C)=O'], ['Molecule C', 'CC(C)O'], ['Molecule D', 'COC(C)=O']]
  const page = (title, body, cls = '') => `<!doctype html><html lang="en" class="${cls}"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>${title}</title><link rel="stylesheet" href="ui/theme.css"><link rel="stylesheet" href="mol.css"><script src="frame.js"></script><script type="module" src="ui/ubc.js"></script></head><body>${body}</body></html>`
  const app = (body) => `<ubc-app name="Chemistry">${body}</ubc-app>`
  fs.writeFileSync(`${out}${look}-quiz.html`, page('Quiz', app(`<h1>Week 6: Functional groups</h1>
    ${choice('ester', 'Water slowly breaks aspirin apart at the marked group. What is the group called?', ['Ester', 'Carboxylic acid', 'Ketone', 'Ether'], -1, mol('Aspirin', aspirin, { mark: [1, 2, 3] }))}
    ${choice('ketone', 'Which of these is a ketone?', four.map(([n, s]) => `<b class="n">${n.slice(-1)}</b>${mol(n, s, { brief: true })}`), 1)}`)))
  fs.writeFileSync(`${out}${look}-reading.html`, page('Reading', app(`<h1>Small molecules in the body</h1>
    <p>Caffeine keeps you awake because its two joined rings look like those of adenosine, a molecule that builds up while you are awake.</p>
    ${mol('Caffeine', 'Cn1cnc2c1c(=O)n(C)c(=O)n2C', { describe: 'It fits the receptors for adenosine, and blocks them.' })}
    <p>Shape matters too. Ibuprofen has two mirror forms, and mostly the (S) form eases pain.</p>
    ${mol('(S)-Ibuprofen', 'CC(C)Cc1ccc(cc1)[C@H](C)C(=O)O', { stereo: true, describe: 'The dashed bond points away from you.' })}
    <p>Cholesterol is much larger: four rings, a tail and one OH group.</p>
    ${mol('Cholesterol', chol)}`)))
  fs.writeFileSync(`${out}${look}-more.html`, page('Other states', app(`<h1>Other states</h1>
    <h2>A salt, with its list open</h2>${mol('Sodium acetate', 'CC(=O)[O-].[Na+]', { open: true })}
    <h2>Every hydrogen drawn</h2>${mol('Ethanol', 'CCO', { hydrogens: true })}
    <h2>Colours for elements</h2>${mol('Glycine', 'NCC(=O)O', { colour: true })}
    <h2>Wrong SMILES</h2><div class="wrong"><p><strong>We could not draw this molecule.</strong> A ring is not closed. Here is what was written:</p><pre>CC(=O)Oc1ccccC(=O)O</pre></div>`)))
  const big = draw(aspirin, { ...o, mark: [10, 11, 12] })
  fs.writeFileSync(`${out}${look}-stage.html`, page('Projector', `<ubc-stage><h1 slot="title">Which group makes aspirin an acid?</h1><div class="on-stage mol ${look}"><span class="draw" role="img" aria-label="Aspirin">${big.svg}</span>${look === 'figure' ? '' : `<div class="say"><p class="nm">Aspirin</p>${look === 'beside' ? '<p>The marked group gives away its H<sup>+</sup>.</p>' : ''}</div>`}</div></ubc-stage>`))
}
