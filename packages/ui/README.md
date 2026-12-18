# `@sledge/ui` (U1 · Letter kit)

Standalone presentation kit and keyboard/contrast gallery for Sledge (§7, §24 U1).
Contains zero router, API, authentication, or secret state.

## Local commands

Run inside `packages/ui/`:

```sh
npm ci --workspaces=false --ignore-scripts
npm run ui:gallery
npm run typecheck
npm run test
npm run test:e2e
npm run build
```

## Exports

- `@sledge/ui` (`src/index.ts`): `LetterShell`, `Typography` (`Display`, `Heading`, `Body`, `Secondary`, `Greeting`, `Amount`, `DateLine`), `Button`, `Fields` (`TextField`, `TextArea`, `CheckboxField`, `AudienceHint`), `ConfirmDialog`, `Notice`, `Stamp`, and `tokens`.
- `@sledge/ui/tokens.css`: Tailwind CSS v4 `@theme` design tokens, reduced-motion rules, and focus-visible defaults.
- `@sledge/ui/tokens`: Typed palette, spacing, layout, motion constants, and WCAG contrast helpers.

## Root workspace hookup

The root now exposes `npm run ui:gallery` and `npm run test:e2e`. The gallery build is local-only. C8 should wire the app entry point to `@sledge/ui` components and import `@sledge/ui/tokens.css` once. The guarded release build includes the component exports but excludes the gallery and test inputs.
