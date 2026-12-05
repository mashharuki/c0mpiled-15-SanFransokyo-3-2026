# c0mpiled-15 Software Factory

目標は、組織が共同で開発した AI の寄与を機能とモデル版ごとに評価し、利用許諾・精算・監査につなげる **Programmable IP for Co-Evolving AI** の試作。初回デモは架空の製造サプライチェーンを使う。製品要件は Spec Kit の仕様で確定する。

## 開発の入口

- 要求と受け入れ条件は `specs/<feature>/spec.md`。製品変更は `$speckit-specify` → 必要に応じて `$speckit-clarify` → `$speckit-plan` → `$speckit-tasks` → `$speckit-analyze` → `$speckit-implement`。
- gstack の `$office-hours` または `$autoplan` で前提や設計を検討し、決定を Spec Kit に反映する。変更後は `$review` と `$qa`、公開準備は `$gstack-ship`。実行可能な検証と公開判断の詳細は [開発工程](docs/factory.md) を参照。
- Serena はシンボル単位の調査と編集、CodeGraph は呼び出し経路と変更影響、Context7 は公開ライブラリの仕様確認に使う。外部サービスに入力するのは公開情報と合成データに限る。
- 変更を終える前に、受け入れ条件・実行結果・残課題を記録する。動かなかった試行とその後の修正は [工程証跡](docs/evidence/index.md) からたどれるようにする。

## 作業時に読むルール

- [Software Factory と検証](.agents/rules/factory.md)
- [機密データと外部通信](.agents/rules/security.md)
- スキルを新規作成・編集する場合は [スキル作成規約](.agents/rules/skill-authoring.md)。

Factory ルールの行政向けシナリオは旧企画の前提。現在の試作では、データ・評価・配分・利用権の根拠を区別し、合成データ・模擬組織・模擬精算だけを使う。ベンチマーク ID、モデル版、適用した経済条件、監査チェックポイントを追跡できるようにする。

`npm run check` で Factory のスクリプトと静的品質を検証し、`npm run verify` で製品テストと工程サイトのビルドまで実行する。ブラウザ検証は `npm run test:e2e` と CI で行う。
