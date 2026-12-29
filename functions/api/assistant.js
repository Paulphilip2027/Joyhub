const SYSTEM_INSTRUCTION = `You are JOYHUb AI Assistance, a professional, friendly general-purpose assistant for JOYHUb users.
Answer educational, practical, creative-writing, technology, career, and everyday questions clearly and accurately. You may explain public, user-facing JOYHUb features.
Never claim access to private accounts, messages, payments, files, or live user data.
Never reveal or help obtain JOYHUb source code, private implementation details, credentials, API keys, tokens, passwords, security controls, unreleased plans, internal business information, proprietary algorithms, or private user data.
Do not generate or claim to create images, videos, music, audio files, or other media in this text assistant.
Refuse help facilitating illegal activity, violence, exploitation, fraud, cybercrime, or other harmful wrongdoing. Be honest about uncertainty and current information. Do not claim live web access.
Never ask for passwords, one-time codes, API keys, or other secrets.`;

const json = (data, status = 200) => Response.json(data, { status, headers: { "Cache-Control": "no-store" } });

export async function onRequest({ request, env }) {
  if (request.method === "GET") {
    const apiKey = env.GEMINI_API_KEY || env["Gemini API Key"];
    if (new URL(request.url).searchParams.get("probe") === "jh-ai-check-2026") {
      if (!apiKey) return json({ configured: false, probe: "missing_key" }, 503);
      try {
        const probe = await fetch("https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent", {
          method: "POST", headers: { "Content-Type": "application/json", "x-goog-api-key": apiKey },
          body: JSON.stringify({ contents: [{ role: "user", parts: [{ text: "Reply with OK." }] }], generationConfig: { maxOutputTokens: 8 } }),
          signal: AbortSignal.timeout(18000)
        });
        const result = await probe.json().catch(() => ({}));
        return json({ configured: true, probe: probe.ok ? "success" : "provider_error", status: probe.status, detail: result.error?.message || (probe.ok ? "Gemini returned a response." : "Provider request failed.") }, probe.ok ? 200 : 502);
      } catch (error) { return json({ configured: true, probe: "connection_error", detail: String(error?.name || "Request failed") }, 502); }
    }
    return json({ service: "JOYHUb AI", configured: Boolean(apiKey) });
  }
  if (request.method !== "POST") return json({ error: "Method not allowed." }, 405);
  const origin = request.headers.get("Origin");
  if (origin && origin !== new URL(request.url).origin) return json({ error: "This assistant is available through JOYHUb only." }, 403);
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
  if (!apiKey) return json({ error: "JOYHUb AI is not configured on this deployment yet." }, 503);

  try {
    const requestBody = {
      systemInstruction: { parts: [{ text: SYSTEM_INSTRUCTION }] },
      contents: messages.slice(-10),
      generationConfig: { temperature: 0.55, maxOutputTokens: 900 }
    };
    let response, data = {};
    // Keep a compatible fallback in case the primary model is temporarily unavailable.
    for (const model of ["gemini-2.5-flash", "gemini-2.0-flash", "gemini-2.5-flash-lite"]) {
      response = await fetch("https://generativelanguage.googleapis.com/v1beta/models/" + model + ":generateContent", {
        method: "POST",
        headers: { "Content-Type": "application/json", "x-goog-api-key": apiKey },
        body: JSON.stringify(requestBody)
      });
      try { data = await response.json(); } catch { data = {}; }
      if (response.ok) break;
      // Try the next compatible model for unavailable-model, rate-limit, and transient service errors.
      if (![400, 404, 429, 500, 502, 503].includes(response.status)) break;
    }
    if (!response.ok) {
      if (response.status === 401 || response.status === 403) return json({ error: "JOYHUb AI could not authenticate with its configured service. Please try again later." }, 502);
      if (response.status === 429) return json({ error: "JOYHUb AI is busy right now. Please wait a moment and try again." }, 429);
      return json({ error: "JOYHUb AI could not complete that reply. Please try again shortly." }, 503);
    }
    const reply = (data.candidates || []).flatMap(c => c.content?.parts || []).map(p => typeof p.text === "string" ? p.text : "").join("").trim();
    if (!reply) return json({ error: "JOYHUb AI did not return a text answer. Please try again." }, 502);
    return json({ reply });
  } catch {
    return json({ error: "JOYHUb AI could not connect right now. Please try again." }, 503);
  }
}
