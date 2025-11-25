export default {
  async fetch(request, env) {

    // ============================================================
    // ① ブラウザが WebSocket 接続を要求してきたか確認
    //    → Worker は通常の HTTP リクエストは受け付けず、
    //      WebSocket の Upgrade リクエストのみ処理する。
    // ============================================================
    console.log("📩 リクエスト受信：WebSocket 接続か確認します。");
    const upgradeHeader = request.headers.get("Upgrade");
    if (!upgradeHeader || upgradeHeader.toLowerCase() !== "websocket") {
      console.error("❌ WebSocket ではないリクエストでした。");
      return new Response("Expected WebSocket", { status: 400 });
    }
    console.log("🔵 WebSocket 接続要求を確認しました。");

    // ============================================================
    // ② WebSocketPair を作成
    //    → Cloudflare が内部で「つながった2つの WebSocket」を生成。
    //      pair[0] をブラウザに返し、pair[1] を Worker 側で使用する。
    //
    //      ＜糸電話のイメージ＞
    //          ブラウザ ←── pair[0] ──糸── pair[1] ─→ Worker
    // ============================================================
    console.log("🔧 WebSocketPair を作成します。");
    const pair = new WebSocketPair();
    const client = pair[0]; // ブラウザに返す側（コップA）
    const server = pair[1]; // Worker が持つ側（コップB）

    server.accept();
    console.log("🟢 Worker 側 WebSocket（pair[1]）を accept しました。");

    // ============================================================
    // ③ Worker → OpenAI へ WebSocket 接続を開始
    //    → Worker は WebSocket サーバーにはなれないが、
    //      「外部の WebSocket サーバーに接続する側」にはなれる。
    //
    //      ここでは fetch() + Upgrade: websocket で
    //      OpenAI Realtime API に接続している。
    // ============================================================
    console.log("🌐 OpenAI Realtime API への WebSocket 接続開始…");
    let upstreamResponse;

    try {
      upstreamResponse = await fetch(
        "https://api.openai.com/v1/realtime?model=gpt-4o-realtime-preview",
        {
          method: "GET",
          headers: {
            Upgrade: "websocket",
            Connection: "Upgrade",
            Authorization: `Bearer ${env.OPENAI_API_KEY}`,
            "OpenAI-Beta": "realtime=v1",
          },
        }
      );
      console.log("📨 OpenAI へ WebSocket 接続要求を送信しました。");
    } catch (err) {
      console.error("❌ OpenAI への fetch が失敗:", err);
      server.send("❌ OpenAI への接続リクエスト(fetch)に失敗しました。");
      server.close();
      return new Response("Upstream fetch error", { status: 500 });
    }

    const openai = upstreamResponse.webSocket;
    if (!openai) {
      console.error("❌ OpenAI 側が WebSocket を返しませんでした。");
      server.send("❌ OpenAI が WebSocket を受け付けませんでした。");
      server.close();
      return new Response("Upstream WS not available", { status: 500 });
    }

    openai.accept();
    console.log("🟢 OpenAI 側 WebSocket を accept しました。");

    // ============================================================
    // ④ ブラウザ ⇔ OpenAI の中継（relay）処理
    //    → Worker は “プロキシ（中継役）” として、
    //      片方で受け取ったメッセージをもう片方に送る。
    //
    //      relay() 関数で双方向通信を同じロジックで扱えるようにする。
    // ============================================================
    console.log("🔁 WebSocket リレー関数を準備します。");
    function relay(from, to, label) {
      from.addEventListener("message", (event) => {
        console.log(`📤 メッセージ中継 [${label}] 内容:`, event.data);
        to.send(event.data);
      });

      from.addEventListener("error", (err) => {
        console.error(`⚠️ エラー発生 [${label}]`, err);
      });

      from.addEventListener("close", () => {
        console.log(`🔚 接続クローズ検知 [${label}]`);
        try {
          to.close();
          console.log(`🔒 相手側接続もクローズ [${label}]`);
        } catch (e) {
          console.error(`❌ クローズ処理エラー [${label}]`, e);
        }
      });
    }

    // ============================================================
    // ⑤ 双方向の中継を設定
    //
    //   OpenAI → Worker(pair[1]) → Browser(pair[0])
    //   Browser → Worker(pair[1]) → OpenAI
    // ============================================================
    console.log("🔁 OpenAI → Browser の中継を設定します。");
    relay(openai, server, "OpenAI → Browser");

    console.log("🔁 Browser → OpenAI の中継を設定します。");
    relay(server, openai, "Browser → OpenAI");

    console.log("🔧 WebSocket 中継の設定完了。");

    // ============================================================
    // ⑥ ブラウザに WebSocket を返す
    //    → ここで初めてブラウザ側の WebSocket が「正式に接続完了」になる。
    // ============================================================
    console.log("📤 ブラウザへ WebSocket（pair[0]）を返します。");
    return new Response(null, {
      status: 101,
      webSocket: client,
    });
  },
};
