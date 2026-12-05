# Meridian 提出用デモ

Meridian は、共同開発した AI の利用料を、各社がその機能の性能向上にどれだけ寄与したかに応じて配分する試作。製造サプライチェーンの 3 社で、設備故障と配送リスクの予測を実演する。

## 90 秒の実演

1. **評価を比較する** — [Meridian](http://127.0.0.1:4173/#evaluation) の Equipment Failure で Model V1 と V2 を比較する。同じ 240 件の合成ベンチマークで正解率が 80.8% から 85.8% に変わり、Forge Industries の貢献者プール配分が 27.48% から 50.58% になる。**All coalition scores** で根拠を表示できる。
2. **利用を記録する** — V1 が有効な状態で **Usage** を開き、Arc Motors、Bearing wear、1 unit を選んで実行する。$100.00 が計算基盤 $20.00、プラットフォーム $15.00、貢献者プール $65.00 に分かれる。Demo Visitor を選ぶと利用許諾によって拒否される。
3. **モデル版を切り替える** — **Evaluation** で V2 を選び、**Activate selected version** を押す。同じ許諾済みの操作を実行し、V2 の配分を確認する。
4. **監査する** — **Audit** の履歴で V1 のレシートを選ぶと、当時の評価と配分を再確認できる。**Verify integrity** で Ed25519 署名、ハッシュチェーン、レシートの精算を照合し、**Export audit JSON** で証跡を取得する。

## Submission summary

> Meridian is a prototype for programmable intellectual-property economics in collaborative AI. It measures each organization's contribution to a specific capability and model version, then uses the agreed royalty schedule when a licensed customer pays for intelligence. Its synthetic supply-chain demo links benchmark results, usage rights, simulated settlement, and verifiable historical receipts.

## 起動と監査

Node.js 22.12 以上と pnpm 10.33.0 で `pnpm install --frozen-lockfile`、`npm start` を実行する。新しいデモ状態には `DEMO_LEDGER_PATH=.factory-local/meridian-judge.json npm start` を使う。ローカル台帳は単一ワークスペース用。プロセス異常終了で `.lock` が残った場合は、該当台帳を使うプロセスをすべて停止したことを確認してからロックを取り除く。

ダウンロードした JSON をオフラインで検証する場合は `npm run audit:verify -- <JSONファイル> <別途保持したチェックポイント>` を使う。過去の署名済み貢献は合成の鍵にひも付き、信頼済みチェックポイントはエクスポートと別に保持する。

今回の実演範囲は、合成データで学習・評価したモデル、模擬の利用者と許諾、模擬精算、ローカル監査。組織間の機密計算、実組織の認証、送金、オンチェーン決済は今後の統合範囲。

[検証の記録](evidence/programmable-ip.md)
