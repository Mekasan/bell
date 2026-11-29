---
name: mui-v9
description: Rules for writing Material UI v9 + React 19 UI code in this repo — removed APIs, styling approach, accessibility and reusable-component checklist. Use whenever creating or editing frontend components, the theme or styles.
---

# Material UI v9 rules

Most training data covers MUI v5–v7. v9 removed many of those APIs. Follow the rules below and verify anything uncertain through the `mui-mcp` server (`useMuiDocs` → fetch the page). Do not guess an API.

## Removed or renamed APIs — never use

| Don't                                                                                   | Do                                                                           |
| --------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------- |
| System props: `<Box mt={2} color="primary.main">` (Box, Stack, Typography, Grid, Link)  | `sx={{ mt: 2, color: 'primary.main' }}`                                      |
| `<Grid item xs={12} sm={6}>`, `GridLegacy`                                              | `<Grid size={{ xs: 12, sm: 6 }}>` from `@mui/material/Grid`                  |
| Grid `direction="column"`                                                               | `Stack`                                                                      |
| `InputProps`, `inputProps`, `InputLabelProps`, `SelectProps`, `FormHelperTextProps`     | `slotProps.input`, `.htmlInput`, `.inputLabel`, `.select`, `.formHelperText` |
| `components`, `componentsProps`, `TransitionComponent`, `TransitionProps`, `PaperProps` | `slots`, `slotProps` (`slots.transition`, `slotProps.paper`, …)              |
| Snackbar `ContentProps`                                                                 | `slotProps.content`                                                          |
| Typography `paragraph`                                                                  | `sx={{ mb: 2 }}`                                                             |

Button-like components (`Button`, `IconButton`, `ToggleButton`) rendered via `component` as a non-button element need `nativeButton={false}`.

## Styling

- Order of preference:
  1. theme `components.Mui*` (`defaultProps`, `styleOverrides`, `variants`) for app-wide rules;
  2. `styled()` from `@mui/material/styles` for reusable styled elements;
  3. `sx` for one-off layout.
- Never import from `@emotion/*` directly. MUI plans to drop Emotion; keep the code on MUI's public styling API.
- Theme is created with `createTheme({ cssVariables: true, ... })`. Use theme tokens (`spacing`, `palette`, `typography`, `shape`). No hardcoded px colors or magic numbers.
- Path imports, consistent with the scaffold: `import Button from '@mui/material/Button'`, `import FavoriteIcon from '@mui/icons-material/Favorite'`.

## Accessibility (required for every component)

- Semantic element or landmark first; use `component` for semantics (`Card component="article"`, `Grid component="ul"` with items as `li`).
- Every interactive element has an accessible name. Icon-only buttons get an `aria-label` that names the target: "Add Clean Code to wishlist".
- Toggle state is exposed with `aria-pressed`.
- Keep the visible focus indicator. Everything is operable by keyboard.
- Images: meaningful `alt`, fixed aspect ratio, `loading="lazy"`, a fallback on load error.
- Custom transitions respect `prefers-reduced-motion`.
- Dynamic summaries (for example the result count) use `aria-live="polite"`.
- One `h1` per page; headings do not skip levels.

## Reusable component checklist

- Folder `ComponentName/` with `ComponentName.tsx`, `ComponentName.test.tsx`, `index.ts`.
- Exported, typed `ComponentNameProps`. Presentational components in `shared/ui` never fetch data.
- Test ids only from `src/shared/test-ids.ts`, and only on elements without a usable role or name.
