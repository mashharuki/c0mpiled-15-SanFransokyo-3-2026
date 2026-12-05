# Quality checks

## Acceptance criteria

| ID          | Expected result                                                                                                  |
| ----------- | ---------------------------------------------------------------------------------------------------------------- |
| FACTORY-Q01 | The lockfile reproduces dependencies, and the same quality checks run locally and in GitHub Actions.             |
| FACTORY-Q02 | Formatting violations, unused code, and duplication above the configured limit cause the relevant check to fail. |
| FACTORY-Q03 | The checks validate the Factory Bash scripts and build the documentation site.                                   |

## Initial failures and fixes

- The test file referenced by `npm run check` was missing. Added tests that check Bash syntax for Factory scripts and Git hooks.
- CI and setup used `npm ci`. Both now install from the repository's pnpm lockfile with a frozen install.
- Biome's first run found differences in the site configuration and Markdown formatting. Applied `npm run format` and reran verification.

## Results

- **FACTORY-Q01.** Ran `pnpm install --frozen-lockfile` in a temporary copy using Node.js 22 and pnpm 10.33.0, then verified the quality checks and documentation build.
- **FACTORY-Q02.** Added a formatting violation, an unused module, and duplicated TypeScript files individually to a temporary copy. The relevant commands each exited with code 1. jscpd also exited with code 1 when it had no files to scan.
- **FACTORY-Q03.** All six Bash syntax tests passed. A synthetic syntax error caused the check to fail as expected. The pre-push hook successfully ran `npm run verify`.

## Follow-up

The plan at the time of this run was to verify the GitHub Actions Ubuntu job after pushing.
