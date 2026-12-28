# たまり場の声の中継

通話の声を、近くの Cloudflare で受け渡しします。無料プランだけで動きます。

[![Deploy to Cloudflare](https://deploy.workers.cloudflare.com/button)](https://deploy.workers.cloudflare.com/?url=https://github.com/corn-yu/tamariba/tree/main/voice-relay)

- 名前は `tamariba-voice` のまま変えません。
- 声は送る人の機種で暗号化します。鍵は中継に届きません。何も保存しません。
- 無料の枠を使い切ると、その日は止まり、アプリは今までの中継に自動で戻ります。お金はかかりません。
