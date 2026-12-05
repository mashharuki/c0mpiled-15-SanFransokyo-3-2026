#!/usr/bin/env bash
set -euo pipefail

root="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd -P)"
install="$root/.agents/skills/gstack"
revision=41750a2f55bce2636aad7a718440f50dfeab18e1
upstream=https://github.com/garrytan/gstack.git

command -v bun >/dev/null || { echo 'Install Bun before setting up gstack.' >&2; exit 1; }
export GSTACK_HOME="$root/.factory-local/gstack"
mkdir -p "$GSTACK_HOME"
if [[ -L "$install" ]]; then
  echo "Expected a local checkout at $install." >&2
  exit 1
fi
if [[ ! -e "$install" ]]; then
  staging="$(mktemp -d "$GSTACK_HOME/install.XXXXXX")"
  trap 'rm -rf "$staging"' EXIT
  git -C "$staging" init -q
  git -C "$staging" remote add origin "$upstream"
  git -C "$staging" fetch --depth 1 origin "$revision"
  git -C "$staging" checkout --detach FETCH_HEAD
  mkdir -p "$(dirname "$install")"
  mv "$staging" "$install"
  trap - EXIT
fi
if [[ ! -d "$install/.git" ]] || [[ "$(git -C "$install" rev-parse HEAD)" != "$revision" ]]; then
  echo "Review the existing gstack checkout at $install before changing revisions." >&2
  exit 1
fi
cd "$install"
bin/gstack-config set telemetry off
bin/gstack-config set update_check false
bin/gstack-config set codex_reviews disabled
./setup --host codex --no-team --no-harness-auto --no-skill-routing --no-destructive-guard \
  --add-include autoplan,browse,document-release,canary,retro
