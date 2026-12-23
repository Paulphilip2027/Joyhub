// JoyHub SHORT discovery: embeddable Creative Commons YouTube videos under four minutes.
// Videos remain hosted and played by YouTube; JoyHub does not download or rehost them.
export async function onRequestGet({ request, env }) {
  const key = env.YOUTUBE_API_KEY;
  if (!key) return Response.json({ error: "YouTube API key is not configured." }, { status: 503 });
  const url = new URL(request.url);
  const pageToken = url.searchParams.get("pageToken") || "";
  const q = (url.searchParams.get("q") || "short films comedy dance music").slice(0, 100);
  const params = new URLSearchParams({
    part: "snippet", type: "video", maxResults: "50", q,
    videoLicense: "creativeCommon", videoEmbeddable: "true",
    videoDuration: "short", key
  });
  if (pageToken) params.set("pageToken", pageToken);
  const searchUrl = new URL("https://www.googleapis.com/youtube/v3/search");
  searchUrl.search = params.toString();
  try {
    const response = await fetch(searchUrl);
    if (!response.ok) return Response.json({ error: "YouTube SHORT search is temporarily unavailable." }, { status: response.status === 403 ? 503 : response.status });
    const data = await response.json();
    const items = [...new Map((data.items || []).filter(x => x.id?.videoId).map(x => [x.id.videoId, x])).values()]
      .map(x => ({
        id: x.id.videoId,
        title: x.snippet?.title || "Untitled video",
        channel: x.snippet?.channelTitle || "YouTube creator",
        description: x.snippet?.description || "",
        thumbnail: x.snippet?.thumbnails?.high?.url || x.snippet?.thumbnails?.medium?.url || "",
        publishedAt: x.snippet?.publishedAt || ""
      }));
    return Response.json({ items, nextPageToken: data.nextPageToken || null }, {
      headers: { "Cache-Control": "public, max-age=1800, s-maxage=1800" }
    });
  } catch (error) {
    return Response.json({ error: "Could not load SHORT videos." }, { status: 502 });
  }
}
