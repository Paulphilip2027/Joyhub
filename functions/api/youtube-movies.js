// JoyHub YouTube Creative Commons movie catalogue endpoint.
// Keep this Pages Function included in deployments so the /api route is published.
export async function onRequestGet({ request, env }) {
  const key = env.YOUTUBE_API_KEY;
  if (!key) {
    const url = new URL(request.url);
    const genre = (url.searchParams.get("genre") || "ALL").toUpperCase();
    const terms = {
      ALL: ["full movie feature film", "complete feature film full length", "classic full movie", "public domain feature film", "Nollywood full movie", "Bollywood full movie", "African feature film full movie", "English full length movie", "world cinema full film", "independent feature film full movie", "Hollywood classic full movie", "British classic full film", "French full length feature film", "Japanese feature film full movie", "Korean full length movie", "Chinese feature film full movie", "Indian regional full movie", "documented full feature film", "silent feature film full movie", "vintage feature film full length", "action feature film full movie", "comedy feature film full movie", "drama feature film full movie", "thriller feature film full movie", "romance feature film full movie", "horror feature film full movie", "adventure feature film full movie", "science fiction feature film full movie", "western feature film full movie", "animated feature film full movie"],
      NOLLYWOOD: ["Nollywood full movie", "Nigerian full length feature film", "Nollywood complete feature film", "Nigerian cinema full movie", "African Nollywood feature film", "Nollywood classic full movie", "Nigerian drama feature film full length", "Nigerian comedy feature film full movie", "Nigerian action feature film full movie", "Nigerian romance feature film full movie"],
      BOLLYWOOD: ["Bollywood full movie", "Hindi full length feature film", "Indian cinema full movie", "Bollywood complete feature film", "Hindi classic feature film full movie", "Indian action feature film full movie", "Indian drama feature film full movie", "Indian comedy feature film full movie"],
      ACTION: ["action full movie feature film", "martial arts feature film full movie", "adventure action feature film full length", "classic action feature film"],
      COMEDY: ["comedy full movie feature film", "classic comedy feature film full length", "romantic comedy full feature film"],
      DRAMA: ["drama full movie feature film", "classic drama feature film full length", "independent drama feature film"],
      THRILLER: ["thriller full movie feature film", "suspense full length feature film"],
      ROMANCE: ["romance full movie feature film", "romantic feature film full length"],
      HORROR: ["horror full movie feature film", "classic horror feature film full length"],
      ADVENTURE: ["adventure full movie feature film", "adventure feature film full length"],
      FANTASY: ["fantasy full movie feature film", "fantasy feature film full length"],
      "SCI-FI": ["science fiction full movie feature film", "sci fi feature film full length"],
      CRIME: ["crime full movie feature film", "detective feature film full length"],
      ANIMATION: ["animated full movie feature film", "animation feature film full length"],
      FAMILY: ["family full movie feature film", "family feature film full length"],
      WAR: ["war full movie feature film", "war feature film full length"],
      WESTERN: ["western full movie feature film", "western feature film full length"],
      DOCUMENTARY: ["full length documentary feature film", "feature length documentary film"],
      SPORTS: ["sports documentary feature film full length", "sports feature film full length"]
    };
    const list = terms[genre] || terms.ALL;
    const offset = Math.max(0, Math.min(list.length, Number.parseInt(url.searchParams.get("pageToken") || "0",10) || 0));
    const batch = list.slice(offset, offset + 3);
    if (!batch.length) return Response.json({items:[],nextPageToken:""});
    const decode = value => String(value || "").replace(/&amp;/g,"&").replace(/&lt;/g,"<").replace(/&gt;/g,">").replace(/&quot;/g,'"').replace(/&#39;|&apos;/g,"'").replace(/&#(\\d+);/g,(_,n)=>String.fromCodePoint(Number(n))).replace(/&#x([\\da-f]+);/gi,(_,n)=>String.fromCodePoint(parseInt(n,16)));
    const extract = (xml,name) => decode((xml.match(new RegExp("<"+name+"(?:\\s[^>]*)?>([\\s\\S]*?)</"+name+">","i"))||[])[1]||"").replace(/<[^>]+>/g,"").trim();
    const feeds = await Promise.all(batch.map(async term => {
      const response = await fetch("https://www.youtube.com/feeds/videos.xml?search_query="+encodeURIComponent(term),{headers:{"Accept":"application/atom+xml,application/xml,text/xml","User-Agent":"Mozilla/5.0 JoyHubMovieCatalog/1.0"}});
      if (!response.ok) throw new Error("YouTube search feed returned "+response.status);
      const xml = await response.text();
      return [...xml.matchAll(/<entry>([\s\S]*?)<\/entry>/gi)].map(match => {
        const entry=match[1],id=extract(entry,"yt:videoId"),title=extract(entry,"title"),channel=extract(entry,"name");
        const thumbTag=(entry.match(/<media:thumbnail\b[^>]*>/i)||[])[0]||"";
        const contentTag=(entry.match(/<media:content\b[^>]*>/i)||[])[0]||"";
        const durationTag=(entry.match(/<yt:duration\b[^>]*>/i)||[])[0]||"";
        const durationText=(contentTag.match(/duration="(\d+)"/i)||durationTag.match(/seconds="(\d+)"/i)||[])[1]||"0";
        const seconds=Number(durationText);
        const thumbnail=decode((thumbTag.match(/url="([^"]+)"/i)||[])[1]||"")||(id?"https://i.ytimg.com/vi/"+id+"/hqdefault.jpg":"");
        // Do not mislabel ordinary short clips as movies. RSS results without a verified
        // feature-length duration are deliberately excluded from the catalogue.
        return id&&title&&seconds>=3600?{id,title,channel,thumbnail,minutes:Math.round(seconds/60)}:null;
      }).filter(Boolean);
    }));
    const seen=new Set();
    const items=feeds.flat().filter(item=>{if(seen.has(item.id))return false;seen.add(item.id);return true;});
    const next=offset+batch.length;
    return Response.json({items,nextPageToken:next<list.length?String(next):""},{headers:{"Cache-Control":"public, max-age=300, s-maxage=600"}});
  }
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
  // Fetch one page per request. The browser asks for the next page only when the visitor requests more.
  const requestedPageToken = url.searchParams.get("pageToken") || "";
  const params = new URLSearchParams({
    part: "snippet", type: "video", maxResults: "50", q,
    videoLicense: "creativeCommon", videoEmbeddable: "true",
    videoDuration: "long", key
  });
  if (requestedPageToken) params.set("pageToken", requestedPageToken);
  const search = await fetch(new URL(base.toString() + "?" + params.toString()));
  if (!search.ok) return Response.json({ error: "YouTube search request failed." }, { status: search.status === 403 ? 503 : search.status });
  const result = await search.json();
  const unique = [...new Map((result.items || []).filter(x => x.id && x.id.videoId).map(x => [x.id.videoId, x])).values()];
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
  const response = Response.json({ items, nextPageToken: result.nextPageToken || null }, { headers: { "Cache-Control": "public, max-age=3600, s-maxage=3600" } });
  try { await caches.default.put(cacheKey, response.clone()); } catch (e) {}
  return response;
}
