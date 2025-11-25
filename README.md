# openai-sts-demo
OpenAI の Realtime API を使用したリアルタイム翻訳デモです。

# Realtime Translation Demo (Cloudflare Worker + Realtime API)

このリポジトリは、ブラウザ + Cloudflare Worker を中継に使って OpenAI の Realtime（Speech-to-Speech）API を試すための簡易デモです。ローカル確認は VS Code の Live Server だけで完結します。

主要ファイル

- `public/index.html` — ブラウザ側のデモ UI（Push-to-Talk の例など）
- `public/index3.html` — 追加のフロントエンド（別バージョン）
- `worker/index.js` — Cloudflare Worker のリレー実装（ブラウザ ⇄ OpenAI Realtime API の中継）

このリポジトリは、以下の記事の実装に合わせたサンプルです。実装や動作確認の流れは記事に詳しく書かれていますので、必要に応じて参照してください。  
[Cloudflare Workers を使って簡易なリアルタイム翻訳デモを作る（OpenAI RealtimeAPI）](https://zenn.dev/thkm9500/articles/ba6f0f723748f3)

特徴

- ブラウザから直接 Realtime API に接続せず、Worker をリレーとして API キーを隠して動作確認ができる
- Push-to-Talk（押して話す）フローのサンプル実装を含む
- ローカル検証は VS Code の Live Server のみで OK（Node/Python サーバー不要）

Prerequisites

- VS Code（Live Server 拡張推奨）
- Cloudflare アカウント（Worker をデプロイするため）
- OpenAI API Key（Realtime API を利用する場合。課金と有効化が必要）

クイックスタート（ローカル）

1. VS Code でこのリポジトリを開く
2. `public/index.html` をエディタで開く
3. Live Server で開く（右下の「Go Live」または右クリック → 「Open with Live Server」）
4. ブラウザでデモを操作する（Worker の URL を設定している場合は翻訳を試せます）

Cloudflare Worker の準備（要約）

1. Cloudflare ダッシュボードで Worker を作成する
2. 作成した Worker の「Variables & Secrets」に `OPENAI_API_KEY` を Secret として登録する
3. `worker/index.js` を Worker にデプロイする（デプロイ後に `wss://...workers.dev` の WebSocket URL が得られます）
4. `public/index.html` の `WORKER_URL` をデプロイした Worker の URL に置き換えて動作確認する

重要な挙動（Push-to-Talk）

- 押している間に `input_audio_buffer.append` を送り続け、離したタイミングで `input_audio_buffer.commit` と `response.create` を送る必要があります（Realtime API の仕様に依存）。
- クライアント主導で応答を制御する場合は `turn_detection: null` のような設定を使い、クライアントから明示的に応答を生成してください。

よくあるトラブルと対処

- 録音した自分の声が二重で聞こえる（エコー）: 録音音声をスピーカーに流さない（silentGain 等）処理を入れてください。
- 翻訳音声が二重で聞こえる: 同じ Worker に複数回接続していないか確認してください（複数 WebSocket が開くと音声が重複再生されます）。
- CORS 関係の問題: 基本的にブラウザは Worker 経由で Realtime API を使うため API キーは露出しませんが、外部リソースを直接叩く場合は適切な CORS 設定が必要です。

補足（安全性・コスト）

- Realtime API は WebSocket ベースでリアルタイムな処理を提供しますが、課金が発生します。キー管理と利用には注意してください。
- ブラウザから直接 Realtime API に接続すると API キーが露出するため、必ず中継サーバ（Worker など）を挟む構成を推奨します。

参考

- Zenn 記事（主要参考）: `https://zenn.dev/thkm9500/articles/ba6f0f723748f3`

利用条件（重要）

- 本リポジトリは「動作確認／検証」目的のサンプルです。

