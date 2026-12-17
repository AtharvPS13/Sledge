# `@sledge/ui` (U1 · Letter kit)

Standalone presentation kit and keyboard/contrast gallery for Sledge (§7, §24 U1).
Contains zero router, API, authentication, or secret state.

## Local commands

Run inside `packages/ui/`:

```sh
npm ci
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

## Note for D2 root workspace hookup

Once root `package.json` workspaces land:

1. Include `"packages/*"` in the root `"workspaces"` array.
2. Add `"@sledge/ui": "*"` to `apps/web/package.json` and import `@sledge/ui/tokens.css` once in the web entry point alongside `@sledge/ui` components.
3. Wire root scripts (`ui:gallery`, `check`, `test:e2e`) to delegate to `--workspace=@sledge/ui`, then consolidate lockfiles if moving from per-package `packages/ui/package-lock.json` to a single root lockfile.
