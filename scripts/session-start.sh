#!/usr/bin/env bash
set -euo pipefail

cd "$(dirname "${BASH_SOURCE[0]}")/.."
branch="$(git branch --show-current)"
printf '現在のブランチは %s。\n' "${branch:-detached HEAD}"
printf '%s\n' '製品変更は Spec Kit の要求 ID と検証結果を結び、公開できる工程証跡を docs/evidence/ に残す。'
if [[ ! -f .agents/skills/gstack/.agents/skills/gstack/SKILL.md ]]; then
  printf '%s\n' 'gstack の初期化は npm run setup:gstack。'
fi
