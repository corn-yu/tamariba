# たまり場

友達とチャット・通話・ミニゲームができる、無料のウェブアプリです。

## フォルダーの中身

| 場所 | 役割 |
|---|---|
| `src/js/` | アプリ本体。番号の順につながり、同じ場所で動きます |
| `src/style.css` | 見た目 |
| `src/index.html` | ページの骨組み |
| `src/vendor/trystero.js` | 友達どうしを直接つなぐ部品（Trystero） |
| `sw.js` | アプリを閉じている間の通知 |
| `voice.js`、`picture.js` と `voice-relay/` | 通話の声と映像を近くで受け渡すしくみ（アプリ側と Cloudflare 側） |
| `push-relay/worker.js` | 通知の橋渡しと、暗号化した預かり場所（Cloudflare Worker） |
| `index.html` | `src/` から作られる公開用ファイル。**直接は書き換えません** |

## 直し方

1. `src/` の中を直す
2. `src/js/36-version.js` の `APP_VER` と、`version.json` の `v` を同じ新しい番号にする
3. `node tools/build.mjs` で `index.html` を作る
