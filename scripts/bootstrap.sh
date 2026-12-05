#!/usr/bin/env bash
set -euo pipefail

cd "$(dirname "${BASH_SOURCE[0]}")/.."
for tool in npm pnpm git codegraph serena; do
  command -v "$tool" >/dev/null || { echo "Install $tool first. See docs/setup.md." >&2; exit 1; }
done
pnpm install --frozen-lockfile
if [[ -n "$(git config --get core.hooksPath || true)" && "$(git config --get core.hooksPath)" != '.githooks' ]]; then
  echo 'Existing core.hooksPath detected. See docs/setup.md to integrate the checks.' >&2
else
  git config --local core.hooksPath .githooks
fi
if ! codegraph status . >/dev/null 2>&1; then
  codegraph init .
else
  codegraph index .
fi
npm run check
