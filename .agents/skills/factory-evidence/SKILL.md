---
name: factory-evidence
description: Record and verify Software Factory evidence for a feature, failure, evaluation, review, or release.
model: sonnet
---

1. `docs/evidence/entry-template.md` から、要求 ID、実行条件、期待値と観測値、コミットまたは CI 実行を記録する。
2. 失敗時は原因、修正、再検証結果を書く。未実行や保留は状態に明記する。
3. ログは必要な部分だけ要約し、生の申請、認証情報、会話全文を公開ファイルから除く。
4. `docs/evidence/index.md` に関連する公開記録へのリンクを追加し、`npm run check` と `npm run docs:build` を実行する。
