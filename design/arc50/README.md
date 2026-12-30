# ZERO 深層遠征録 3〜50F

## 確認方法

- [図鑑](guide.html) はファイル単体で開ける。階層選択と左右キーで切り替え。絵の確認用の演出を再生する。4〜6Fの図鑑用ボス画像と実ゲームのアニメーション素材は別。
- [ゲーム画面の試演](http://127.0.0.1:55673/design/arc50/game.html?mute=1&noAudio=1&f=50) は開発サーバーが必要。各層の実描画にローカルで作成した戦闘状態を渡す。ボスの初手範囲はテスト用DBから取得。ダメージや実プレイヤーの操作は再現しない。
- [3F専用の試演](http://127.0.0.1:55673/magma-floor-check.html?mute=1&noAudio=1) で、冷却弁・番兵・竜の登場・通常3技・熔冠崩落・撃破を切り替えられる。

```sh
node node_modules/vite/bin/vite.js --host 127.0.0.1 --port 55673 --strictPort
```

## 内容

- 3F は 152×116。西の弁、番兵、東の弁、竜の門の順。番兵が蒸気口に突っ込むと防御力が6秒下がる。竜のHPが30％以下になると一度だけ大技を予告。左右の盾の内側が安全。装備抽選は既存カタログを使い、対象装備の95％を種類別の特産に寄せる。
- 4〜30F は元の経路を温存。主経路から入口が一つの宝物庫に寄り道できる。元のマップと追加箇所の差は arcAnnex.json に保存。
- 7〜50F のボスは前・横・後ろの各4ポーズ、右向きは左右反転。3F は別途360pxの竜専用素材を使う。4〜6F の本編は既存モーションに着弾演出を追加。
- 31〜50F は routes.txt と themes.txt に経路とテーマを記載。駅・入口・ボス部屋の枠と10系統の仕掛けを共有。各層の道中、ボス、通常敵2種、装置、固有技と判定を変更。50F撃破後は町へ帰還。

## 再生成と確認

プロジェクトのルートで実行。pack は制作原画からゲーム用の WebP を生成する。DBテストはローカルの PGlite 上で初手の範囲データも更新する。

```sh
node scripts/build-forge3.mjs
node scripts/build-arc50.mjs
node scripts/build-arc-annex.mjs
node scripts/build-arc-server.mjs
node design/arc50/pack.mjs
node design/arc50/catalog.mjs
node scripts/test-arc-paths.mjs
node scripts/test-arc-db.mjs
node --import tsx scripts/test-elemental-motion.ts
node --import tsx scripts/test-deep-motion.ts
node --import tsx scripts/test-summit-motion.ts
node design/arc50/gallery-test.mjs
node scripts/test-arc-browser.mjs
node scripts/test-magma-floor-browser.mjs 55673 tmp/arc-magma
node node_modules/typescript/bin/tsc --noEmit
```

## 公開前の注意

- server/whitepeak.sql まで適用済みの環境が前提。server/arc50.sql は一度だけ適用する更新。旧データのバックアップと3Fの無人確認が必要。3Fに未退出の参加者がいる場合は更新を中止する。待機中の3Fは敵・仕掛けを再構築し、開封状況とクリア状況を維持する。
- クライアントとSQLを同じバージョンで切り替える。作業用の design フォルダーは配信不要。
- 自動テストは位置、時刻、残りHPを調整。通常プレイでの難度、複数人の同期、実機の長時間負荷と音声は別途確認する。
