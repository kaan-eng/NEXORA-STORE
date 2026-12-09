import http from "node:http";

const PORT = Number(process.env.PORT || 3000);
const API_KEY = process.env.GOOGLE_API_KEY;
const MODEL = process.env.GOOGLE_MODEL || "gemini-2.5-flash";

const IMAGE_MODELS = (process.env.IMAGE_MODELS ||
  "gemini-3.1-flash-image-preview,gemini-3.1-flash-image,gemini-2.5-flash-image")
  .split(",").map(x => x.trim()).filter(Boolean);
const MAX_OUTPUT_TOKENS = Math.max(128, Math.min(4000, Number(process.env.MAX_OUTPUT_TOKENS || 1200)));
const MAX_INPUT_CHARS = Math.max(1000, Math.min(30000, Number(process.env.MAX_INPUT_CHARS || 14000)));
const RATE_LIMIT_MAX = Math.max(5, Math.min(300, Number(process.env.RATE_LIMIT_MAX || 40)));
const RATE_LIMIT_WINDOW_MS = Math.max(60000, Number(process.env.RATE_LIMIT_WINDOW_MS || 600000));
const buckets = new Map();

const SYSTEM_INSTRUCTIONS = `
You are NEXORA AI, a helpful and capable general-purpose assistant.

Answer in the user's language. Be clear, detailed, practical and respectful.

Provide useful programming assistance in C++, Python, JavaScript, HTML, CSS and other common languages.

When generating code:
- Prefer complete, organized and readable examples.
- Include required headers, structures, classes and functions.
- Explain dependencies and compilation steps.
- Never pretend placeholder functions are implemented.
- Clearly distinguish demonstrations from production-ready code.

For game development requests:
- Explain ESP concepts such as Box ESP, Line ESP, Skeleton ESP and Health Bars.
- Provide complete standalone demonstrations using simulated player data or a user's own game engine.
- Do not provide code that accesses or manipulates protected third-party game memory or enables unauthorized cheating.

Follow applicable safety requirements. When a request cannot be fulfilled, explain briefly and offer a useful safe alternative.
`;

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
  bucket.count++;
  if (buckets.size > 5000) {
    for (const [key, value] of buckets) {
      if (now - value.start >= RATE_LIMIT_WINDOW_MS) buckets.delete(key);
    }
  }
  return bucket.count <= RATE_LIMIT_MAX;
}

async function readJson(req) {
  const chunks = [];
  let size = 0;
  for await (const chunk of req) {
    size += chunk.length;
    if (size > 30000) throw new Error("REQUEST_TOO_LARGE");
    chunks.push(chunk);
  }
  return JSON.parse(Buffer.concat(chunks).toString("utf8"));
}


async function generateImage(prompt) {
  for (const model of IMAGE_MODELS) {
    try {
      const response = await fetch(
        `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent`,
        {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            "x-goog-api-key": API_KEY
          },
          body: JSON.stringify({
            contents: [{
              role: "user",
              parts: [{ text: "Create an image: " + prompt }]
            }],
            generationConfig: {
              responseModalities: ["TEXT", "IMAGE"]
            }
          }),
          signal: AbortSignal.timeout(50000)
        }
      );

      if (!response.ok) continue;

      const data = await response.json();
      const parts = data.candidates?.[0]?.content?.parts || [];
      const part = parts.find(x => x.inlineData || x.inline_data);
      const image = part && (part.inlineData || part.inline_data);

      if (image?.data) {
        return {
          mime: image.mimeType || image.mime_type || "image/png",
          data: image.data
        };
      }
    } catch (_) {}
  }
  return null;
}

const server = http.createServer(async (req, res) => {
  if (req.method === "OPTIONS") return send(res, 204, {});

  const url = new URL(req.url || "/", `http://${req.headers.host || "localhost"}`);

  if (req.method === "GET" && url.pathname === "/health") {
    return send(res, 200, { ok: true, service: "NEXORA AI", provider: "Google Gemini" });
  }

  if (req.method !== "POST" || !["/api/chat", "/api/image"].includes(url.pathname)) {
    return send(res, 404, { error: "Endpoint bulunamadı." });
  }

  if (!API_KEY) {
    return send(res, 503, { error: "Gemini API anahtarı henüz sunucuya eklenmedi." });
  }

  if (!rateLimit(clientIp(req))) {
    return send(res, 429, { error: "Kısa sürede çok fazla istek geldi. Biraz sonra tekrar dene." });
  }

  let body;
  try {
    body = await readJson(req);
  } catch (error) {
    return send(res, error.message === "REQUEST_TOO_LARGE" ? 413 : 400, {
      error: error.message === "REQUEST_TOO_LARGE"
        ? "İstek boyutu çok büyük."
        : "Geçerli JSON gönderilmedi."
    });
  }


  if (url.pathname === "/api/image") {
    const prompt = typeof body.prompt === "string" ? body.prompt.trim().slice(0, 500) : "";
    if (!prompt) return send(res, 400, { error: "Resim tarifi boş." });

    const image = await generateImage(prompt);
    if (!image) return send(res, 502, { error: "Görsel oluşturulamadı. Model ayarlarını kontrol et." });

    return send(res, 200, { image, source: "gemini" });
  }

  if (!Array.isArray(body.messages) || body.messages.length === 0) {
    return send(res, 400, { error: "messages dizisi boş olamaz." });
  }

  const messages = body.messages.slice(-20)
    .filter(item =>
      item &&
      ["user", "assistant"].includes(item.role) &&
      typeof item.content === "string" &&
      item.content.trim().length > 0
    )
    .map(item => ({
      role: item.role === "assistant" ? "model" : "user",
      parts: [{ text: item.content.trim().slice(0, 4000) }]
    }));

  const last = messages[messages.length - 1];

  if (!last || last.role !== "user") {
    return send(res, 400, { error: "Son mesaj kullanıcı mesajı olmalı." });
  }

  const totalChars = messages.reduce((sum, item) =>
    sum + item.parts[0].text.length, 0
  );

  if (totalChars > MAX_INPUT_CHARS) {
    return send(res, 413, { error: "Sohbet çok uzun. Yeni sohbet başlatıp tekrar dene." });
  }

  try {
    const endpoint =
      `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(MODEL)}:generateContent?key=${encodeURIComponent(API_KEY)}`;

    const upstream = await fetch(endpoint, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        systemInstruction: {
          parts: [{ text: SYSTEM_INSTRUCTIONS }]
        },
        contents: messages,
        generationConfig: {
          maxOutputTokens: MAX_OUTPUT_TOKENS
        }
      }),
      signal: AbortSignal.timeout(60000)
    });

    const data = await upstream.json().catch(() => ({}));

    if (!upstream.ok) {
      console.error("Gemini provider error:", upstream.status);
      return send(res, upstream.status === 429 ? 503 : 502, {
        error: upstream.status === 429
          ? "Gemini kullanım sınırına ulaşıldı. Daha sonra tekrar dene."
          : "Gemini servisi yanıt veremedi. Sunucu ayarları kontrol edilmeli."
      });
    }

    const reply = (data.candidates?.[0]?.content?.parts || [])
      .filter(part => typeof part.text === "string")
      .map(part => part.text)
      .join("\n")
      .trim();

    if (!reply) {
      return send(res, 502, { error: "Gemini yanıtı okunamadı." });
    }

    return send(res, 200, { reply, model: MODEL });
  } catch (error) {
    console.error("Gemini request failed:", error?.name || "Error");
    return send(res, 502, {
      error: "AI sunucusuna bağlanılamadı. Bağlantıyı kontrol et."
    });
  }
});

server.listen(PORT, "0.0.0.0", () => {
  console.log(`NEXORA AI listening on port ${PORT}; provider=Gemini; model=${MODEL}`);
});
