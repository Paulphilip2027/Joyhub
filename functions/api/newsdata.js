// NewsData.io server-side news proxy. The API key remains in Cloudflare Pages Secrets.
export async function onRequestGet({ request, env }) {
  const key = env.NEWSDATA_API_KEY;
  if (!key) return Response.json({ error: "NewsData.io is not configured." }, { status: 503 });
  const incoming = new URL(request.url);
  const q = (incoming.searchParams.get("q") || "").slice(0, 120);
  const country = (incoming.searchParams.get("country") || "").slice(0, 2);
  const category = (incoming.searchParams.get("category") || "").slice(0, 40);
  const endpoint = new URL("https://newsdata.io/api/2/news");
  if (q) endpoint.searchParams.set("q", q);
  endpoint.searchParams.set("language", "en");
  endpoint.searchParams.set("size", "10");
  endpoint.searchParams.set("removeduplicate", "1");
  if (country) endpoint.searchParams.set("country", country);
  if (category) endpoint.searchParams.set("category", category);
  try {
    const upstream = await fetch(endpoint, {
      headers: { "Accept": "application/json", "X-ACCESS-KEY": key }
    });
    const payload = await upstream.json();
    if (!upstream.ok || payload.status === "error") {
      return Response.json({ error: "NewsData.io request failed.", providerStatus: upstream.status }, {
        status: upstream.status === 429 ? 429 : upstream.status === 401 ? 502 : 502
      });
    }
    const articles = (payload.results || []).map(a => ({
      title: a.title || "", description: a.description || a.meta_description || "",
      content: a.content || "", url: a.link || a.url || "",
      image: a.image_url || a.media?.image_url || "",
      publishedAt: a.pubDate || a.published_at || "",
      source: { name: a.source_name || a.source?.name || a.source_id || "NewsData source" },
      provider: "NewsData.io"
    })).filter(a => a.title && a.url);
    return Response.json({ articles, total: payload.totalResults || payload.total_results || articles.length, nextPage: payload.nextPage || payload.next_page || null }, {
      headers: { "Cache-Control": "public, max-age=120, s-maxage=120" }
    });
  } catch (error) {
    return Response.json({ error: "Unable to reach NewsData.io." }, { status: 502 });
  }
}