// JoyHub YouTube Creative Commons movie catalogue endpoint.
// Keep this Pages Function included in deployments so the /api route is published.
export async function onRequestGet({ request, env }) {
  const key = env.YOUTUBE_API_KEY;
  if (!key) return Response.json({ error: "YouTube API key is not configured." }, { status: 503 });
  const url = new URL(request.url);
  const genre = (url.searchParams.get("genre") || "ALL").toUpperCase().slice(0, 40);
  const cacheKey = new Request(url.toString(), { method: "GET" });
  try { const cached = await caches.default.match(cacheKey); if (cached) return cached; } catch (e) {}
  const terms = {
    ALL: "full length feature film movie",
    NOLLYWOOD: "Nollywood full length feature film",
    BOLLYWOOD: "Bollywood full length feature film",
    ACTION: "action full length feature film",
    COMEDY: "comedy full length feature film",
    DRAMA: "drama full length feature film",
    THRILLER: "thriller full length feature film",
    ROMANCE: "romance full length feature film",
    HORROR: "horror full length feature film",
    ADVENTURE: "adventure full length feature film",
    FANTASY: "fantasy full length feature film",
    "SCI-FI": "science fiction full length feature film",
    CRIME: "crime full length feature film",
    ANIMATION: "animated full length feature film",
    FAMILY: "family full length feature film",
    WAR: "war full length feature film",
    WESTERN: "western full length feature film",
    SPORTS: "sports feature film full length",
    DOCUMENTARY: "full length feature documentary film"
  };
  const q = terms[genre] || terms.ALL;
  const base = new URL("https://www.googleapis.com/youtube/v3/search");
  const candidates = [];
  let pageToken = "";
  // One search page per category keeps the free API quota sustainable; cache each category at the edge.
  for (let page = 0; page < 1; page++) {
    const params = new URLSearchParams({
      part: "snippet", type: "video", maxResults: "50", q,
      videoLicense: "creativeCommon", videoEmbeddable: "true",
      videoDuration: "long", key
    });
    if (pageToken) params.set("pageToken", pageToken);
    const search = await fetch(new URL(base.toString() + "?" + params.toString()));
    if (!search.ok) return Response.json({ error: "YouTube search request failed." }, { status: search.status === 403 ? 503 : search.status });
    const result = await search.json();
    candidates.push(...(result.items || []));
    pageToken = result.nextPageToken || "";
    if (!pageToken) break;
  }
  const unique = [...new Map(candidates.filter(x => x.id && x.id.videoId).map(x => [x.id.videoId, x])).values()];
  const items = [];
  for (let offset = 0; offset < unique.length; offset += 50) {
    const batch = unique.slice(offset, offset + 50);
    const ids = batch.map(x => x.id.videoId);
    const detailsUrl = new URL("https://www.googleapis.com/youtube/v3/videos");
    detailsUrl.search = new URLSearchParams({ part: "contentDetails,status", id: ids.join(","), key }).toString();
    const detailsResponse = await fetch(detailsUrl);
    if (!detailsResponse.ok) return Response.json({ error: "YouTube video details request failed." }, { status: 502 });
    const details = await detailsResponse.json();
    const byId = new Map((details.items || []).map(x => [x.id, x]));
    for (const x of batch) {
      const id = x.id.videoId, d = byId.get(id);
      if (!d || d.status.embeddable !== true || d.status.license !== "creativeCommon") continue;
      const match = d.contentDetails.duration.match(/^PT(?:(\d+)H)?(?:(\d+)M)?(?:(\d+)S)?$/);
      const seconds = match ? (Number(match[1] || 0) * 3600 + Number(match[2] || 0) * 60 + Number(match[3] || 0)) : 0;
      if (seconds < 3600) continue;
      const sn = x.snippet || {};
      const thumbnail = (sn.thumbnails && (sn.thumbnails.maxres || sn.thumbnails.high || sn.thumbnails.medium || sn.thumbnails.default) || {}).url || "";
      if (thumbnail) items.push({ id, title: sn.title || "Untitled movie", channel: sn.channelTitle || "", thumbnail, minutes: Math.round(seconds / 60) });
    }
  }
  const response = Response.json({ items }, { headers: { "Cache-Control": "public, max-age=3600, s-maxage=3600" } });
  try { await caches.default.put(cacheKey, response.clone()); } catch (e) {}
  return response;
}
