# Calc

A clean, responsive standard and scientific calculator built with zero runtime or dev dependencies, a safe expression engine (no `eval()` / `new Function()`), and separate GitHub Actions CI and CD workflows.

## Features

- **Standard & Scientific modes**: Arithmetic, parentheses, `%`, `sin`/`cos`/`tan`, inverse trig, `log`/`ln`, `√`, powers (`xʸ`, `x²`), factorial (`n!`), `|x|`, `π`, and `e`
- **Safe expression engine**: Custom tokenizer + shunting-yard parser with implicit multiplication, proper precedence (`-2^2 = -4`, `2^3^2 = 512`), and floating-point noise cleanup
- **DEG / RAD toggle**: Switch angle units with live preview updates
- **Calculation history**: Collapsible side panel persisted in `localStorage`; click any entry to reuse its result
- **Light & dark themes**: Follows system preference by default with a manual toggle that persists overrides and syncs across tabs
- **Accessible & keyboard-friendly**: `0–9`, `+ − * /`, `^`, `%`, `!`, `( )`, `Enter`/`=`, `Backspace`, `Esc`, and `H` to toggle history, plus `aria-live` output and Forced Colors Mode support
- **One-click copy**: Copies the displayed result to the clipboard

## Local Commands

Requires Node.js 20 or newer (no `npm install` needed).

```bash
npm run dev            # Start local dev server at http://127.0.0.1:4173
npm run lint           # Syntax, security (no eval/innerHTML), JSON, and workflow checks
npm test               # Run unit tests with node:test
npm run test:coverage  # Run unit tests with coverage report
npm run build          # Build dist/ with SHA-256 build-manifest.json
npm run check          # Run lint, tests, and build in sequence
```

## CI/CD Pipelines

The CI and CD pipelines are kept separate and intentionally simple inside [`.github/workflows/`](.github/workflows):

| File | What it does | When it runs |
| --- | --- | --- |
| [`.github/workflows/ci.yml`](.github/workflows/ci.yml) | **CI (Check the code)**: gets the code, runs `lint`, runs `test`, and verifies `build` | Every push or pull request to `main` |
| [`.github/workflows/cd.yml`](.github/workflows/cd.yml) | **CD (Publish the app)**: builds the tested commit and deploys `dist/` to GitHub Pages | After `CI` passes on `main` (or manually via **Run workflow**) |

### Quick demo flow

1. Break a test or add a mistake on a branch and open a PR → show **CI** turning red and catching it.
2. Fix it and merge into `main` → show **CI** turning green, which automatically triggers **CD** to deploy the live site.
3. In GitHub repo settings, set **Settings → Pages → Source** to **GitHub Actions** once before the first deploy.
