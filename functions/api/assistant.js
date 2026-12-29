const SYSTEM_INSTRUCTION = `You are JOYHUb AI, a professional, friendly general-purpose assistant for JOYHUb users.
Answer educational, practical, creative-writing, technology, career, recruitment, current-events, and everyday questions clearly and accurately. Use supplied worldwide web search results when present, distinguish confirmed facts from claims, and cite source URLs in a short Sources list. You may explain public, user-facing JOYHUb features.
Never claim access to private accounts, messages, payments, files, or live user data.
Never reveal or help obtain JOYHUb source code, private implementation details, credentials, API keys, tokens, passwords, security controls, unreleased plans, internal business information, proprietary algorithms, or private user data.
Do not generate or claim to create images, videos, music, audio files, or other media in this text assistant.
Refuse help facilitating illegal activity, violence, exploitation, fraud, cybercrime, or other harmful wrongdoing. Be honest about uncertainty and current information. Do not claim live web access.
Never ask for passwords, one-time codes, API keys, or other secrets.`;

const json = (data, status = 200) => Response.json(data, { status, headers: { "Cache-Control": "no-store" } });

export async function onRequest({ request, env }) {
  if (request.method === "GET") return json({ service: "JOYHUb AI", configured: Boolean(env.GEMINI_API_KEY || env["Gemini API Key"]) });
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
    const latestQuestion = messages[messages.length - 1].parts[0].text;
    const wantsSearch = /\b(search|look up|find online|latest|current|today|now|worldwide|global|recruitment|recruiting|vacancy|vacancies|army|military|police recruitment|application deadline|job opening|news|official website|apply online)\b/i.test(latestQuestion);
    let webContext = "";
    if (wantsSearch) {
      try {
        const searchResponse = await fetch(new URL("/api/search", request.url), { method:"POST", headers:{"Content-Type":"application/json"}, body:JSON.stringify({q:latestQuestion}) });
        const searchData = await searchResponse.json();
        if (searchResponse.ok && Array.isArray(searchData.results) && searchData.results.length) {
          webContext = "\n\nWORLDWIDE WEB SEARCH RESULTS (use as current source material; include direct source links in answer):\n" + searchData.results.map((r,i)=>(i+1)+". "+r.title+"\n"+r.snippet+"\n"+r.url).join("\n\n");
        }
      } catch {}
    }
    const requestBody = {
      systemInstruction: { parts: [{ text: SYSTEM_INSTRUCTION }] },
      contents: messages.slice(-10).map((m,i,arr)=>i===arr.length-1&&webContext?{...m,parts:[{text:m.parts[0].text+webContext}]}:m),
      generationConfig: { temperature: 0.55, maxOutputTokens: 900 }
    };
    let response, data = {};
    // Keep a compatible fallback in case the primary model is temporarily unavailable.
    for (const model of ["gemini-3.5-flash-lite", "gemini-2.5-flash-lite"]) {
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
