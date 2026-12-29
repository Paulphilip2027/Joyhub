const SYSTEM_INSTRUCTION = `You are Joy Hub AI Assistance, a professional, friendly general-purpose assistant for Joy Hub users.
Answer educational, practical, creative-writing, technology, career, and everyday questions clearly and accurately. You may explain public, user-facing Joy Hub features.
Never claim access to private accounts, messages, payments, files, or live user data.
Never reveal or help obtain Joy Hub source code, private implementation details, credentials, API keys, tokens, passwords, security controls, unreleased plans, internal business information, proprietary algorithms, or private user data.
Do not generate or claim to create images, videos, music, audio files, or other media in this text assistant.
Refuse help facilitating illegal activity, violence, exploitation, fraud, cybercrime, or other harmful wrongdoing. Be honest about uncertainty and current information. Do not claim live web access.
Never ask for passwords, one-time codes, API keys, or other secrets.`;

const json = (data, status = 200) => Response.json(data, { status, headers: { "Cache-Control": "no-store" } });

export async function onRequest({ request, env }) {
  if (request.method === "GET") return json({ service: "Joy Hub AI", configured: Boolean(env.GEMINI_API_KEY || env["Gemini API Key"]) });
  if (request.method !== "POST") return json({ error: "Method not allowed." }, 405);
  const origin = request.headers.get("Origin");
  if (origin && origin !== new URL(request.url).origin) return json({ error: "This assistant is available through Joy Hub only." }, 403);
  if (Number(request.headers.get("content-length") || 0) > 18000) return json({ error: "Please shorten your message and try again." }, 413);

  let body;
  try { body = await request.json(); } catch { return json({ error: "Invalid request." }, 400); }
  if (!Array.isArray(body?.messages) || body.messages.length < 1 || body.messages.length > 12) return json({ error: "Please send a short conversation (up to 12 messages)." }, 400);

  const messages = [];
  for (const item of body.messages) {
    if (!item || !["user", "assistant"].includes(item.role) || typeof item.content !== "string") continue;
    const content = item.content.trim();
    if (!content || content.length > 2000) return json({ error: "Each message must be 1–2,000 characters." }, 400);
    messages.push({ role: item.role === "assistant" ? "model" : "user", parts: [{ text: content }] });
  }
  if (!messages.length || messages[messages.length - 1].role !== "user") return json({ error: "Please enter a question first." }, 400);

  const apiKey = env.GEMINI_API_KEY || env["Gemini API Key"];
  if (!apiKey) return json({ error: "Joy Hub AI is not configured on this deployment yet." }, 503);

  try {
    const requestBody = {
      systemInstruction: { parts: [{ text: SYSTEM_INSTRUCTION }] },
      contents: messages.slice(-10),
      generationConfig: { temperature: 0.55, maxOutputTokens: 900 }
    };
    let response, data = {};
    // Keep a compatible fallback in case the primary model is temporarily unavailable.
    for (const model of ["gemini-2.5-flash", "gemini-2.0-flash"]) {
      response = await fetch("https://generativelanguage.googleapis.com/v1beta/models/" + model + ":generateContent", {
        method: "POST",
        headers: { "Content-Type": "application/json", "x-goog-api-key": apiKey },
        body: JSON.stringify(requestBody)
      });
      try { data = await response.json(); } catch { data = {}; }
      if (response.ok || ![400, 404].includes(response.status)) break;
    }
    if (!response.ok) {
      if (response.status === 401 || response.status === 403) return json({ error: "Joy Hub AI could not authenticate with its configured service. Please try again later." }, 502);
      if (response.status === 429) return json({ error: "Joy Hub AI is busy right now. Please wait a moment and try again." }, 429);
      return json({ error: "Joy Hub AI could not complete that reply. Please try again shortly." }, 503);
    }
    const reply = (data.candidates || []).flatMap(c => c.content?.parts || []).map(p => typeof p.text === "string" ? p.text : "").join("").trim();
    if (!reply) return json({ error: "Joy Hub AI did not return a text answer. Please try again." }, 502);
    return json({ reply });
  } catch {
    return json({ error: "Joy Hub AI could not connect right now. Please try again." }, 503);
  }
}
