# 安全について

弱いところを見つけたら、公開の Issue には書かず、[Security → Report a vulnerability](https://github.com/corn-yu/tamariba/security/advisories/new) から教えてください。

- 守るのは最新の版だけです。
- `security` の自動検査（CodeQL、部品の検査）と、OpenSSF Scorecard を、直すたびと毎週動かしています。
- Windows アプリは、配る前に Microsoft Defender で調べ、このコードから作ったという証明（build provenance）を付けています。確かめ方：`gh attestation verify tamariba-setup.exe --repo corn-yu/tamariba`
- 専門家による検査は受けていません。

## しくみ

- メッセージと通話は WebRTC（DTLS）で暗号化し、友達の機種とやりとりします。つなぐ相手を探す合図は、公開の Nostr 中継を通り、招待リンクの中の鍵で暗号化しています。
- 預ける控えと手紙は、機種の中で AES-GCM で暗号化してから送ります。
- ページは Content-Security-Policy で、組み込んだプログラム以外を動かしません。
