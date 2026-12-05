# Development process

Define product requirements and acceptance criteria with Spec Kit. Use requirement IDs to connect each requirement to its tests and supporting evidence. [Engineering evidence](evidence/index.md)

## Automated checks

After a push to `main` passes verification, GitHub Actions publishes the VitePress site to GitHub Pages. The build takes its public base path from the Pages configuration. [Published site](https://mashharuki.github.io/c0mpiled-15-SanFransokyo-3-2026/)

Run `npm run verify` for static checks, product tests, and the documentation build. GitHub Actions runs the same checks on pushes and pull requests, adds end-to-end tests in desktop and mobile Chromium, and saves the site build upon success. Enable the Git hooks to run `npm run verify` before every push. [Environment setup](setup.md)

| Command                    | What it verifies                                                                                                                              |
| -------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------- |
| `npm run check:factory`    | Bash syntax for Factory scripts and Git hooks                                                                                                 |
| `npm run check:biome`      | Formatting, lint, and import organization. Warnings fail the check.                                                                           |
| `npm run check:knip`       | Unused files, exports, and dependencies. Configuration warnings fail the check.                                                               |
| `npm run check:duplicates` | Duplication in JavaScript, TypeScript, JSX, TSX, Vue, and Bash. Detects blocks of at least 5 lines and 50 tokens and requires 0% duplication. |
| `npm run docs:build`       | Documentation build and internal links                                                                                                        |
| `npm test`                 | Model evaluation, licensing, settlement, version changes, and audit                                                                           |
| `npm run test:e2e`         | Desktop and mobile Chromium journeys from model evaluation through audit JSON export                                                          |

`npm run check` runs the four `check:*` commands. Use `npm run format` to apply formatting. When adding product code, check that Knip recognizes the framework entry points and update jscpd's language coverage as needed.

Before releasing product code, run unit, integration, and core user-flow checks. A person makes the release decision.
