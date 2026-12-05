# 開発工程

製品の要求と受け入れ条件を Spec Kit で確定し、要求 ID をテストと[工程証跡](evidence/index.md)に対応させる。

## 自動チェック

`main` への push で検証が通ると、VitePress で生成した工程サイトが GitHub Pages に公開される。公開先のサブパスは Pages の設定から取得する。 [公開サイト](https://mashharuki.github.io/c0mpiled-15-SanFransokyo-3-2026/)

`npm run verify` で静的チェック、製品テスト、工程サイトのビルドを実行する。GitHub Actions は push と pull request で同じチェックに加えて Chromium のデスクトップとモバイルの E2E を実行し、成功時に工程サイトのビルド成果物を保存する。[セットアップ](setup.md)で Git フックを有効にすると、push 前にも `npm run verify` が実行される。

| コマンド                   | 検証内容                                                                                               |
| -------------------------- | ------------------------------------------------------------------------------------------------------ |
| `npm run check:factory`    | Factory スクリプトと Git フックの Bash 構文                                                            |
| `npm run check:biome`      | 対応ファイルの整形、lint、インポート整理。警告でも失敗                                                 |
| `npm run check:knip`       | 未使用のファイル、エクスポート、依存関係。設定の警告でも失敗                                           |
| `npm run check:duplicates` | JavaScript、TypeScript、JSX、TSX、Vue、Bash の重複。5 行かつ 50 トークン以上を検出し、重複率 0% を要求 |
| `npm run docs:build`       | 工程サイトのビルドとドキュメント内リンク                                                               |
| `npm test`                 | モデル評価、利用許諾、精算、版の切替、監査の自動テスト                                                 |
| `npm run test:e2e`         | Chromium のデスクトップとモバイルで評価から監査 JSON のダウンロードまで                                |

`npm run check` は `check:*` の 4 項目をまとめて実行する。整形は `npm run format` で適用できる。製品コードを追加するときは、フレームワークの入口が Knip に認識されているか確認し、追加した言語を必要に応じて jscpd の設定に反映する。

製品コードの公開前には、単体、統合、主要操作を検証し、人間がリリースを判断する。
