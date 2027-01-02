# Molecules `ubc-molecule`

Draws a molecule from SMILES, a line of text that says which atoms join. The page shows the drawing, its name and formula, and a list of the same facts in words.

Accessibility checks:

- [– **Automated** not yet](accessibility.md#check-ubc-molecule)
- [– **Expert, keyboard** not yet](accessibility.md#check-ubc-molecule)
- [– **Expert, screen reader** not yet](accessibility.md#check-ubc-molecule)
- [– **Phone** not yet](accessibility.md#check-ubc-molecule)

[Example: One molecule](examples/molecule/smallest.html)

smallest.html:

```html
<ubc-molecule name="Caffeine">Cn1cnc2c1c(=O)n(C)c(=O)n2C</ubc-molecule>
```

## Use something else when {#not}

- You have a reaction. Write it with `\ce{…}` in [ubc-formula](ubc-formula-build.md#chemistry).
- A formula is in a sentence, such as H2O. Write it in HTML with `<sub>`.
- A student draws a molecule, or presses an atom. This element only shows molecules.
- You have a protein or a shape in three dimensions.

## The other pages {#pages}

[Build with it](ubc-molecule-build.md) has these parts:

- [The smallest example](ubc-molecule-build.md#smallest)
- [Layouts](ubc-molecule-build.md#layouts)
- [Data and events](ubc-molecule-build.md#data)
- [What your server does](ubc-molecule-build.md#server)
- [When things go wrong](ubc-molecule-build.md#wrong)
- [Keyboard and screen reader](ubc-molecule-build.md#keyboard)
- [Without the script](ubc-molecule-build.md#no-script)
- [Limits](ubc-molecule-build.md#limits)

[Reference](ubc-molecule-reference.md) lists each setting, event, slot, part and named value.
