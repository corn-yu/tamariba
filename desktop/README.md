# パソコン用アプリ（Windows）

公開中のページを、ブラウザなしの専用の窓で開くアプリです（Electron）。ページの更新はそのまま届くので、組み立て直すのは `desktop/` の中を変えたときだけです。

| ファイル | 役割 |
|---|---|
| `main.js` | 窓、右下のアイコン、キー、お知らせ、小窓、画面共有の選択、自動更新 |
| `preload.js` | ページに渡す窓口（`window.tbPC`） |
| `timer.js` / `front.js` | ゲーム時間の記録／いちばん前の窓のソフト名を調べる |
| `smoke.js` | GitHub の Windows の上で行う自動テスト。結果は `ci-report` ブランチ |

## 配り方

1. `package.json` の `version` を上げる（`package-lock.json` も `npm version` でそろう）
2. コミットの文に `[release]` と書いて `main` に push する
3. GitHub が組み立て・テスト・リリースまで行う。入れてある人には自動で届く

「更新する」ボタン：`main.js` の `updNow` が目印 `%LOCALAPPDATA%\Tamariba\reopen` を置き、`installer.nsh` がそれを見て、入れ替えたあとにアプリを開きます。組み立てのたびに、仮の 9.9.9 版へ入れ替わるか試しています。

