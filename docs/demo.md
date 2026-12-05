# Meridian 提出用デモ

Meridian は、共同開発した AI の利用料を、各社がその機能の性能向上にどれだけ寄与したかに応じて配分する試作。製造サプライチェーンの 3 社で、設備故障と配送リスクの予測を実演する。

## 90 秒の実演

1. **評価を比較する** — [Meridian](http://127.0.0.1:4173/#evaluation) の Equipment Failure で Model V1 と V2 を比較する。同じ 240 件の合成ベンチマークで正解率が 80.8% から 85.8% に変わり、Forge Industries の貢献者プール配分が 27.48% から 50.58% になる。**All coalition scores** で根拠を表示できる。
2. **利用を記録する** — V1 が有効な状態で **Usage** を開き、Arc Motors、Bearing wear、1 unit を選んで実行する。$100.00 が計算基盤 $20.00、プラットフォーム $15.00、貢献者プール $65.00 に分かれる。VOPRF による照合と UltraHonk 推論証明の検証結果がレシートに表示される。Arc Motors のまま Unmatched record を選ぶと照合不一致で、Demo Visitor を選ぶと利用許諾で拒否される。いずれも精算件数は増えない。
3. **モデル版を切り替える** — **Evaluation** で V2 を選び、**Activate selected version** を押す。同じ許諾済みの操作を実行し、V2 の配分を確認する。
4. **監査する** — **Audit** の履歴で V1 のレシートを選ぶと、当時の評価と配分を再確認できる。**Verify integrity** で PSI 受信側の署名、ZK 推論証明、ハッシュチェーン、レシートの精算を照合し、**Export audit JSON** で証跡を取得する。

## Submission summary

> Meridian is a prototype for programmable intellectual-property economics in collaborative AI. It measures each organization's contribution to a specific capability and model version, then uses the agreed royalty schedule when a licensed customer pays for intelligence. Its synthetic supply-chain demo links benchmark results, usage rights, simulated settlement, and verifiable historical receipts.

## 起動と監査

Node.js 22.12 以上と pnpm 10.33.0 で `pnpm install --frozen-lockfile`、`npm start` を実行する。新しいデモ状態には `DEMO_LEDGER_PATH=.factory-local/meridian-private-judge.json npm start` を使う。ローカル台帳は単一ワークスペース用。プロセス異常終了で `.lock` が残った場合は、該当台帳を使うプロセスをすべて停止したことを確認してからロックを取り除く。

### オフライン監査の準備

ネットワークに接続できる端末で、リポジトリの依存関係を `pnpm install --frozen-lockfile` で準備する。証明付きの取引を 1 件以上含む `meridian-audit.json` を用意し、`CHECKPOINT` にエクスポートと別に保管した信頼済みのハッシュを設定する。次のコマンドで Barretenberg の公開 CRS を専用ディレクトリに取得し、証明の検証に成功することを確認する。

```sh
CRS_PATH="$PWD/.factory-local/audit-crs" npm run audit:verify -- meridian-audit.json "$CHECKPOINT"
```

オフライン監査端末に、依存関係を準備済みの同じリビジョン、公開 CRS のディレクトリ一式、監査 JSON を移す。信頼済みハッシュを別経路から取得し、`CHECKPOINT` に設定する。移した公開 CRS のディレクトリを `CRS_PATH` に指定して同じコマンドを実行する。結果の `valid` が `true` で、`privateProofs.verified` が監査対象の証明件数と一致することを確認する。

送信側と受信側は同一ホスト上の別プロセスで動作し、既定の入力は合成データ。PSI 受信側と証明ワーカーは一致した特徴量を扱う。第三者は固定された受信側の署名鍵と推論回路を信頼点とする。入力データの来歴、学習過程の証明、別組織への分散配置、実組織の認証と送金は今後の統合範囲。

[検証の記録](evidence/private-inference.md)
