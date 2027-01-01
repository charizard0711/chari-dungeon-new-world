# 3〜100層と零層の入口、道中、ボス

零層は内部番号101。1・2層の地形と6層に鉄道がない設定は維持している。

## プレビュー

プロジェクトのルートで `node node_modules/vite/bin/vite.js --host 127.0.0.1 --port 55673 --strictPort` を起動する。各リンクは20層から始まる。ゲームは無音のローカルプレビューで、アカウントや本番の冒険部屋は使用しない。

- [入口の風景帳](http://127.0.0.1:55673/tmp/waystations/gallery.html#20) は下記の撮影と生成を行った端末で閲覧できる。生成した HTML と同じフォルダーの entry-*.png があれば、サーバーを停止しても静止画を閲覧できる。
- [ゲーム画面](http://127.0.0.1:55673/design/arc50/game.html?mute=1&noAudio=1&mode=start&f=20) は入口、駅、出発、寄り道、道中、ボス登場、戦闘、撃破を切り替えられる。「技を試す」でボスの攻撃を確認する。
- [遠征録](http://127.0.0.1:55673/design/arc50/guide.html?mute=1&noAudio=1#20) は全体図と技の見本を表示する。
- [特産装備図鑑](http://127.0.0.1:55673/design/waystations/drops.html?mute=1&noAudio=1#20) で敵名・装備・階層を検索できる。装備を押すと同じ品を狙える敵の一覧に切り替わる。
- [モーション図鑑](http://127.0.0.1:55673/design/acting/index.html?mute=1&noAudio=1&f=20) は向きと動作を選び、コマ送りできる。

## 原画と書き出し

原画は組み込みの画像生成で作成。各フォルダーに指示文と生成画像を保存した。ゲームは public/assets/online 以下の各階に必要な画像を読み込む。

| 原画と指示文 | 用途 | 出力先 |
| --- | --- | --- |
| [waystations](./) | 駅舎・記念建造物・門・調度・列車。20層には justice の専用セットを使用 | waystations |
| [route-art](../route-art/README.md) | 道中の建築、床や壁の素材、遠景 | route-art-v1 |
| [sovereigns](../sovereigns/) | ボスの構え、溜め、攻撃。3・20・100・零層には歩行も追加 | sovereigns-v1 |
| [curtain](../curtain/) | 着地、被弾、撃破。6・51層は sovereigns/closing.png で差し替え | sovereigns-v1 |

ボスは正面・側面・背面の全身原画を使用し、左右の一方は反転して表示する。動作の途中には既存のコマを併用している。再出力はプロジェクトルートの PowerShell から行う。

```powershell
node design/waystations/pack.mjs
node design/sovereigns/bake.mjs (3..101)
node design/sovereigns/bake.mjs --stride 3 20 100 101
node design/waystations/pack.mjs (0..32 | ForEach-Object { "c$_" })
node design/sovereigns/bake.mjs --closing
```

## マップ変更と確認

入口の座標と占有マスは src/online/adventure/entryCourt.ts で共通管理する。寄り道の名称は scripts/expedition-stops.mjs に4言語で定義する。既存の階層・宝物庫データを先に適用し、その上に追加の地形を重ねる。

```powershell
node scripts/build-expeditions.mjs
node design/arc50/catalog.mjs
node --import tsx scripts/test-expeditions.ts
node --import tsx scripts/test-wall-visibility.ts
node --import tsx scripts/test-route-art.ts
node --import tsx scripts/test-sovereigns.ts
node scripts/test-deep-rail-art.mjs
node scripts/test-arc-db.mjs
node scripts/test-waystations.mjs
node design/waystations/gallery.mjs
```

公開時は既存の server/arc-zero.sql 適用後のDBに対し、バックアップを取って server/expeditions.sql を適用し、対応するクライアントと画像を一緒に公開する。既存部屋の戦闘状態や現在地は書き換えない。追加の守衛は新しく階層に入ったときに出現する。ベンチの着席表示は2層と同じく本人の画面内のみ。

## 階層別の特産装備

4〜100層と零層の割り当ては `scripts/expedition-specialties.mjs` に記載した。装備候補、セットと出現率は `scripts/build-expedition-specialties.mjs` で管理する。同じ階で特産の種類が重複したり、隣の層のボスが同じ武器種だったりすると生成時にエラーになる。1〜3層は既存の抽選を使い、図鑑と敵詳細の表示にのみデータを利用する。1・2層のボスは従来どおり特産対象外。

- 通常の敵は従来の装備ドロップ判定後、中ボスは装備確定時に、特産95%・従来枠5%を抽選する。護衛と召喚された部下は除外する。
- ボス宝箱の確定武器にも95%・5%を適用する。4層以降の特産武器だけに `trophyFloor` を記録する。刻印は外見上の区別で、能力値に影響しない。追加枠の防具は元の部位を保ってボスのランク配分を使う。
- 図鑑の各装備に表示される確率は、特産枠に当選した場合の割合。4〜6層はC〜A、7〜10層はB〜S、11〜15層はA〜SS、16〜25層はS〜SSS、26層以降はSS〜SSS。26〜50、51〜75、76〜99、100・零層の順に、SSSは通常敵で0.5%、1%、1.5%、2%、ボスで3%、4%、5%、6%になる。

```powershell
node scripts/build-expedition-specialties.mjs
node scripts/test-expedition-specialties.mjs
node scripts/test-dossier-drops.mjs
node scripts/test-trophy-badges.mjs
```

マップと装備を一緒に反映するときは `server/expeditions.sql` に続いて `server/expedition-specialties.sql` を適用する。後者と `src/online/adventure/expeditionDrops.json` は同じ生成処理から出力される。既に確定した宝箱の中身や所持品は再抽選しない。
