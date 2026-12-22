// JoyHub YouTube Creative Commons movie catalogue endpoint.
export async function onRequestGet({ request, env }) {
  const key = env.YOUTUBE_API_KEY;
  if (!key) return Response.json({ error: "YouTube API key is not configured." }, { status: 503 });
  const url = new URL(request.url);
  const genre = (url.searchParams.get("genre") || "ALL").toUpperCase().slice(0, 40);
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
    WESTERN: "western full length feature film"
  };
  const q = terms[genre] || terms.ALL;
  const endpoint = new URL("https://www.googleapis.com/youtube/v3/search");
  endpoint.search = new URLSearchParams({
    part: "snippet", type: "video", maxResults: "25", q,
    videoLicense: "creativeCommon", videoEmbeddable: "true",
    videoDuration: "long", key
  }).toString();
  const search = await fetch(endpoint);
  if (!search.ok) return Response.json({ error: "YouTube search request failed." }, { status: search.status === 403 ? 503 : search.status });
  const result = await search.json();
  const ids = (result.items || []).map(x => x.id && x.id.videoId).filter(Boolean);
  if (!ids.length) return Response.json({ items: [] });
  const detailsUrl = new URL("https://www.googleapis.com/youtube/v3/videos");
  detailsUrl.search = new URLSearchParams({ part: "contentDetails,status", id: ids.join(","), key }).toString();
  const detailsResponse = await fetch(detailsUrl);
  if (!detailsResponse.ok) return Response.json({ error: "YouTube video details request failed." }, { status: 502 });
  const details = await detailsResponse.json();
  const byId = new Map((details.items || []).map(x => [x.id, x]));
  const items = (result.items || []).flatMap(x => {
    const id = x.id && x.id.videoId, d = byId.get(id);
    if (!id || !d || d.status.embeddable !== true || d.status.license !== "creativeCommon") return [];
    const match = d.contentDetails.duration.match(/^PT(?:(\d+)H)?(?:(\d+)M)?(?:(\d+)S)?$/);
    const seconds = match ? (Number(match[1] || 0) * 3600 + Number(match[2] || 0) * 60 + Number(match[3] || 0)) : 0;
    if (seconds < 3600) return [];
    const sn = x.snippet || {};
    return [{ id, title: sn.title || "Untitled movie", channel: sn.channelTitle || "", thumbnail: (sn.thumbnails && (sn.thumbnails.maxres || sn.thumbnails.high || sn.thumbnails.medium || sn.thumbnails.default) || {}).url || "", minutes: Math.round(seconds / 60) }];
  }).filter(x => x.thumbnail);
  return Response.json({ items }, { headers: { "Cache-Control": "public, max-age=1800" } });
}
