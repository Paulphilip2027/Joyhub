// Multi-provider news aggregator. Both API credentials stay in Cloudflare Pages Secrets.
export async function onRequestGet({ request, env }) {
  const incoming = new URL(request.url);
  const q = (incoming.searchParams.get("q") || "world").slice(0, 180);
  const country = (incoming.searchParams.get("country") || "").slice(0, 2);
  const category = (incoming.searchParams.get("category") || "").slice(0, 40);
  const page = Math.max(1, Math.min(100, Number(incoming.searchParams.get("page") || 1)));
  const cursor = (incoming.searchParams.get("cursor") || "").slice(0, 500);
  const jobs = [];
  let nextCursor = "";
  if (env.GNEWS_API_KEY) {
    const u = new URL("https://gnews.io/api/v4/search");
    u.search = new URLSearchParams({ q, lang: "en", max: "10", page: String(page), sortby: "publishedAt", apikey: env.GNEWS_API_KEY }).toString();
    if (country) u.searchParams.set("country", country);
    jobs.push(fetch(u).then(async r => {
      if (!r.ok) throw new Error("GNews unavailable");
      const p = await r.json();
      return (p.articles || []).map(a => ({
        title:a.title||"", description:a.description||"", content:a.content||"", url:a.url||"",
        image:a.image||"", publishedAt:a.publishedAt||"", source:{name:a.source?.name||"Publisher"}
      })).filter(a=>a.title&&a.url);
    }));
  }
  if (env.NEWSDATA_API_KEY) {
    const u = new URL("https://newsdata.io/api/2/news");
    if (q && q !== "world") u.searchParams.set("q", q);
    u.searchParams.set("language", "en"); u.searchParams.set("size", "10"); u.searchParams.set("remove_duplicate", "1"); if (cursor) u.searchParams.set("page", cursor);
    if (country) u.searchParams.set("country", country);
    if (category) u.searchParams.set("category", category);
    jobs.push(fetch(u,{headers:{"X-ACCESS-KEY":env.NEWSDATA_API_KEY,"Accept":"application/json"}}).then(async r=>{
      if(!r.ok) throw new Error("NewsData.io unavailable");
      const p=await r.json(); if(p.status==="error") throw new Error("NewsData.io error");
      nextCursor = p.nextPage || "";
      return (p.results||[]).map(a=>({
        title:a.title||"", description:a.description||a.meta_description||"", content:a.content||"",
        url:a.link||a.url||"", image:a.image_url||a.media?.image_url||"",
        publishedAt:a.pubDate||a.published_at||"", source:{name:a.source_name||a.source?.name||a.source_id||"Publisher"}
      })).filter(a=>a.title&&a.url);
    }));
  }
  const settled = await Promise.allSettled(jobs);
  let articles = settled.filter(x=>x.status==="fulfilled").flatMap(x=>x.value);
  const seen = new Set();
  articles = articles.filter(a=>{
    const key=(a.title||"").toLowerCase().replace(/[^a-z0-9]+/g," ").trim();
    if(!key||seen.has(key)) return false; seen.add(key); return true;
  }).sort((a,b)=>Date.parse(b.publishedAt||0)-Date.parse(a.publishedAt||0));
  if (!articles.length) return Response.json({ articles: [], error: "No current headlines are available." }, { status: jobs.length ? 502 : 503 });
  return Response.json({ articles, page, nextCursor, hasMore: Boolean(nextCursor) || (articles.length >= 8 && page < 100) }, {
    headers: { "Cache-Control": "public, max-age=120, s-maxage=120" }
  });
}