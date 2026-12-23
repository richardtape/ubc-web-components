/** A quiet button inside an element. It looks as `class="quiet"` in theme.css, which does not reach inside an element. */
export const quietButton = `
    button {
      max-inline-size: 100%;
      min-block-size: var(--ubc-control-height, 3rem);
      padding: var(--ubc-space-2) 1.375rem;
      border: var(--ubc-control-edge-width, 2px) solid var(--ubc-control-edge, var(--ubc-color-control));
      border-radius: var(--ubc-control-radius, var(--ubc-radius));
      background: transparent;
      color: var(--ubc-button-quiet-text, var(--ubc-color-text));
      font: inherit;
      font-weight: var(--ubc-button-weight, 700);
      line-height: 1.25;
      cursor: pointer;
    }
`
