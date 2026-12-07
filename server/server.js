import http from "node:http";

const PORT = Number(process.env.PORT || 3000);
const API_KEY = process.env.OPENAI_API_KEY;
const MODEL = process.env.OPENAI_MODEL || "gpt-6.2-sol";
const MAX_OUTPUT_TOKENS = Math.max(128, Math.min(4000, Number(process.env.MAX_OUTPUT_TOKENS || 1200)));
const MAX_INPUT_CHARS = Math.max(1000, Math.min(30000, Number(process.env.MAX_INPUT_CHARS || 14000)));
const RATE_LIMIT_MAX = Math.max(5, Math.min(300, Number(process.env.RATE_LIMIT_MAX || 40)));
const RATE_LIMIT_WINDOW_MS = Math.max(60000, Number(process.env.RATE_LIMIT_WINDOW_MS || 10 * 60 * 1000));
const buckets = new Map();

const SYSTEM_INSTRUCTIONS = `You are NEXORA AI, a helpful general-purpose assistant inside an educational and everyday-tools app.
Answer in the user's language. Be clear, practical, respectful, and honest about uncertainty. Help with learning by explaining steps and concepts. Help with writing, coding, mathematics, science, translation, and everyday questions. Do not claim to have performed actions or accessed data that you have not. Follow the AI provider's safety requirements and do not provide instructions that facilitate serious harm, illegal activity, or exploitation. When a request is unsafe, briefly explain and offer a safer direction. Avoid collecting passwords, payment details, or sensitive personal information.`;

function send(res, status, body) {
  res.writeHead(status, {
    "Content-Type": "application/json; charset=utf-8",
    "Access-Control-Allow-Origin": "*",
    "Access-Control-Allow-Methods": "POST, GET, OPTIONS",
    "Access-Control-Allow-Headers": "Content-Type",
    "Cache-Control": "no-store",
    "X-Content-Type-Options": "nosniff"
  });
  res.end(JSON.stringify(body));
}

function clientIp(req) {
  const forwarded = req.headers["x-forwarded-for"];
  if (typeof forwarded === "string" && forwarded.trim()) return forwarded.split(",")[0].trim().slice(0, 80);
  return req.socket.remoteAddress || "unknown";
}

function rateLimit(ip) {
  const now = Date.now();
  let bucket = buckets.get(ip);
  if (!bucket || now - bucket.start >= RATE_LIMIT_WINDOW_MS) {
    bucket = { start: now, count: 0 };
    buckets.set(ip, bucket);
  }
  bucket.count += 1;
  if (buckets.size > 5000) {
    for (const [key, value] of buckets) if (now - value.start >= RATE_LIMIT_WINDOW_MS) buckets.delete(key);
  }
  return bucket.count <= RATE_LIMIT_MAX;
}

async function readJson(req) {
  const chunks = [];
  let size = 0;
  for await (const chunk of req) {
    size += chunk.length;
    if (size > 30_000) throw new Error("REQUEST_TOO_LARGE");
    chunks.push(chunk);
  }
  return JSON.parse(Buffer.concat(chunks).toString("utf8"));
}

function extractText(data) {
  if (typeof data.output_text === "string" && data.output_text.trim()) return data.output_text.trim();
  const parts = [];
  for (const item of data.output || []) {
    if (item.type !== "message") continue;
    for (const content of item.content || []) {
      if (content.type === "output_text" && typeof content.text === "string") parts.push(content.text);
    }
  }
  return parts.join("\n").trim();
}

const server = http.createServer(async (req, res) => {
  if (req.method === "OPTIONS") return send(res, 204, {});
  const url = new URL(req.url || "/", `http://${req.headers.host || "localhost"}`);
  if (req.method === "GET" && url.pathname === "/health") return send(res, 200, { ok: true, service: "NEXORA AI" });
  if (req.method !== "POST" || url.pathname !== "/api/chat") return send(res, 404, { error: "Endpoint bulunamadı." });

  if (!API_KEY) return send(res, 503, { error: "AI sunucusu henüz yapılandırılmadı. Sunucu yöneticisi OPENAI_API_KEY eklemeli." });
  if (!rateLimit(clientIp(req))) return send(res, 429, { error: "Kısa sürede çok fazla istek geldi. Biraz sonra tekrar dene." });

  let body;
  try { body = await readJson(req); }
  catch (error) {
    return send(res, error.message === "REQUEST_TOO_LARGE" ? 413 : 400,
      { error: error.message === "REQUEST_TOO_LARGE" ? "İstek boyutu çok büyük." : "Geçerli JSON gönderilmedi." });
  }

  if (!Array.isArray(body.messages) || body.messages.length === 0) {
    return send(res, 400, { error: "messages dizisi boş olamaz." });
  }

  const messages = body.messages.slice(-20).filter((item) =>
    item && ["user", "assistant"].includes(item.role) &&
    typeof item.content === "string" && item.content.trim().length > 0
  ).map((item) => ({ role: item.role, content: item.content.trim().slice(0, 4000) }));

  const last = messages[messages.length - 1];
  if (!last || last.role !== "user") return send(res, 400, { error: "Son mesaj kullanıcı mesajı olmalı." });
  const totalChars = messages.reduce((sum, item) => sum + item.content.length, 0);
  if (totalChars > MAX_INPUT_CHARS) return send(res, 413, { error: "Sohbet bağlamı çok uzun. Yeni sohbet başlatıp tekrar dene." });

  try {
    const upstream = await fetch("https://api.openai.com/v1/responses", {
      method: "POST",
      headers: {
        "Authorization": `Bearer ${API_KEY}`,
        "Content-Type": "application/json"
      },
      body: JSON.stringify({
        model: MODEL,
        instructions: SYSTEM_INSTRUCTIONS,
        input: messages,
        max_output_tokens: MAX_OUTPUT_TOKENS,
        store: false
      }),
      signal: AbortSignal.timeout(60_000)
    });

    const data = await upstream.json().catch(() => ({}));
    if (!upstream.ok) {
      const providerMessage = data?.error?.message || "AI sağlayıcısından yanıt alınamadı.";
      console.error("AI provider error:", upstream.status, providerMessage);
      return send(res, upstream.status === 429 ? 503 : 502, {
        error: upstream.status === 429
          ? "AI servisinin kullanım sınırına ulaşıldı veya geçici yoğunluk var. Daha sonra tekrar dene."
          : "AI servisi şu anda yanıt veremiyor. Sunucu ayarları kontrol edilmeli."
      });
    }

    const reply = extractText(data);
    if (!reply) return send(res, 502, { error: "AI yanıtı okunamadı. Tekrar deneyebilirsin." });
    return send(res, 200, { reply, model: MODEL });
  } catch (error) {
    console.error("AI request failed:", error?.name || "Error", error?.message || "unknown");
    return send(res, 502, { error: "AI sunucusuna bağlanılamadı. İnternet bağlantısını veya sunucu durumunu kontrol et." });
  }
});

server.listen(PORT, "0.0.0.0", () => {
  console.log(`NEXORA AI server listening on port ${PORT}; model=${MODEL}`);
});
