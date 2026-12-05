# c0mpiled-15 Software Factory

目標は、自治体職員が土地利用申請の不足項目を根拠付きで確認できる **Verifiable, Sovereign Enterprise AI** の試作。初回デモは架空の申請と規則に範囲を絞る。製品要件は Spec Kit の仕様で確定する。

## 開発の入口

- 要求と受け入れ条件は `specs/<feature>/spec.md`。製品変更は `$speckit-specify` → 必要に応じて `$speckit-clarify` → `$speckit-plan` → `$speckit-tasks` → `$speckit-analyze` → `$speckit-implement`。
- gstack の `$office-hours` または `$autoplan` で前提や設計を検討し、決定を Spec Kit に反映する。変更後は `$review` と `$qa`、公開準備は `$gstack-ship`。実行可能な検証と公開判断の詳細は [開発工程](docs/factory.md) を参照。
- Serena はシンボル単位の調査と編集、CodeGraph は呼び出し経路と変更影響、Context7 は公開ライブラリの仕様確認に使う。外部サービスに入力するのは公開情報と合成データに限る。
- 変更を終える前に、受け入れ条件・実行結果・残課題を記録する。動かなかった試行とその後の修正は [工程証跡](docs/evidence/index.md) からたどれるようにする。

## 作業時に読むルール

- [Software Factory と検証](.agents/rules/factory.md)
- [機密データと外部通信](.agents/rules/security.md)
- スキルを新規作成・編集する場合は [スキル作成規約](.agents/rules/skill-authoring.md)。

`npm run check` で Factory のスクリプトと静的品質を検証し、`npm run verify` で工程サイトのビルドまで実行する。製品側のテストコマンドは実装時に plan と CI へ追加する。
