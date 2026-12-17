# ZERO テスト移行

静的な画像と音声は既存の配信先を維持。Supabase は認証に使用し、ユーザー ID だけを接続時に新しい DB へ登録する。ゲームデータは新規開始。既存 DB の同期、履歴の移行、旧版の変更は行わない。

## 空の検証 VPS

- Ubuntu で Node 22 以降、npm、PostgreSQL 16 以降、Caddy を確認。専用の空クラスタでのみ実施。OS ユーザー zero_schema と zero_gateway はホームなしのシステムユーザーとし、DB はローカルソケット peer 認証。外部から 5432 と 8787 に接続させない。
- /opt/zero に server と supabase/migrations を格納。配布アーカイブにはテスト、秘密情報、node_modules を含めない。server で npm ci --omit=dev --ignore-scripts を実施。ファイルはサービスから変更不可にする。
- sudo -u postgres psql -X -f /opt/zero/server/cluster.sql で初期化。既存ロールに衝突した場合は止める。sudo -u zero_schema env PGHOST=/var/run/postgresql PGDATABASE=zero node /opt/zero/server/bootstrap.mjs で一度だけ SQL を適用。成功後は zero_schema を NOLOGIN にする。
- /etc/zero/game.env は root 専用で SUPABASE_URL と SUPABASE_PUBLISHABLE_KEY だけを設定。管理キー不要。zero-game.service を systemd に登録し、ローカルの http://127.0.0.1:8787/health で ZERO を確認。
- ゲーム用サブドメインのみ DNS と HTTPS を設定し、既存 Caddy 設定へ server/Caddyfile を統合。Caddy の設定検証後に反映。旧サイトの A/CNAME は維持。実際のログイン、権限、2端末での招待入場、ダンジョン、切断復帰、保存、バックアップと復元を試験する。
- VITE_ZERO_GAME_WS=wss://game.charidungeon.com/game でビルドしたテスト版のみを配信。環境変数を省くと従来版。障害時は新規入場を止めて直前の公開版に戻す。分離した DB には別々の進行が残る。切替後まで Supabase の契約は維持し、旧作への影響も確認する。

## ローカル試験

ルートから Node 24 で実行。PGHOST=127.0.0.1 PGPORT=55483 PGUSER=zero_owner と使い捨ての PGDATABASE、PGPASSWORD が必要。管理用接続でダミーキャラを配置し、ゲートウェイは zero_gateway ロールを使用する。server/test.mjs は入場・分離・売買・移動と攻撃、server/browser.mjs はローカル Chrome で入場ダイアログ、server/load.mjs は 1〜100 クライアントでの短時間移動を確認。外部の認証はテスト用に置換。Mbps はクライアントが受信した WebSocket データを計測し、TLS、初回素材、実回線の遅延は含まない。
