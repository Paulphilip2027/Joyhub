// GNews server-side proxy. Keep the API key in Cloudflare Pages environment variables only.
export async function onRequestGet({ request, env }) {
  const key = env.GNEWS_API_KEY;
  if (!key) return Response.json({ error: "News API is not configured." }, { status: 503 });
  const incoming = new URL(request.url);
  const q = (incoming.searchParams.get("q") || "world").slice(0, 180);
  const endpoint = new URL("https://gnews.io/api/v4/search");
  endpoint.search = new URLSearchParams({
    q, lang: "en", max: "10", sortby: "publishedAt", apikey: key
  }).toString();
  try {
    const upstream = await fetch(endpoint, { headers: { "Accept": "application/json" } });
    const payload = await upstream.json();
    if (!upstream.ok) return Response.json({ error: "News provider request failed." }, { status: upstream.status === 429 ? 429 : 502 });
    return Response.json({ articles: (payload.articles || []).map(a => ({
      title: a.title || "", description: a.description || "", content: a.content || "",
      url: a.url || "", image: a.image || "", publishedAt: a.publishedAt || "",
      source: { name: a.source?.name || "" }
    })) }, { headers: { "Cache-Control": "public, max-age=120, s-maxage=120" } });
  } catch (error) {
    return Response.json({ error: "Unable to reach news provider." }, { status: 502 });
  }
}