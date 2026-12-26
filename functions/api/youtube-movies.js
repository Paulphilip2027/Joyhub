// JoyHub YouTube Creative Commons movie catalogue endpoint.
// Keep this Pages Function included in deployments so the /api route is published.
export async function onRequestGet({ request, env }) {
  const key = env.YOUTUBE_API_KEY;
  if (!key) {
    const url = new URL(request.url);
    const genre = (url.searchParams.get("genre") || "ALL").toUpperCase();
    const terms = {
      ALL: ["full movie feature film", "complete feature film full length", "classic full movie", "public domain feature film", "Nollywood full movie", "Bollywood full movie", "African feature film full movie", "English full length movie", "world cinema full film", "independent feature film full movie", "Hollywood classic full movie", "British classic full film", "French full length feature film", "Japanese feature film full movie", "Korean full length movie", "Chinese feature film full movie", "Indian regional full movie", "documented full feature film", "silent feature film full movie", "vintage feature film full length", "action feature film full movie", "comedy feature film full movie", "drama feature film full movie", "thriller feature film full movie", "romance feature film full movie", "horror feature film full movie", "adventure feature film full movie", "science fiction feature film full movie", "western feature film full movie", "animated feature film full movie", "Ghanaian full length feature film", "Kenyan full length feature film", "South African full length movie", "Ugandan full movie feature film", "Tanzanian full length movie", "Nigerian Yoruba full movie", "Nigerian Igbo full movie", "Nigerian Hausa full movie", "Nigerian English full movie", "African historical feature film full length", "African comedy feature film full movie", "African drama feature film full movie", "African romance full length movie", "African action feature film full movie", "American independent feature film full length", "US classic western full movie", "American public domain full movie", "American crime feature film full movie", "American romance feature film full movie", "American horror feature film full length", "British independent feature film full length", "Irish feature film full movie", "German feature film full length", "Italian cinema full movie", "Spanish feature film full length", "French classic feature film full movie", "Turkish feature film full length", "Russian feature film full movie", "Japanese anime feature film full length", "Japanese classic cinema full movie", "Korean feature film full length", "Chinese martial arts feature film full movie", "Hong Kong action feature film full length", "Indian Tamil full movie", "Indian Telugu full movie", "Indian Malayalam full movie", "Indian Bengali full movie", "Indian Marathi full movie", "Punjabi full length feature film", "Indonesian feature film full movie", "Filipino full length movie", "Thai feature film full length", "Vietnamese feature film full movie", "Arabic feature film full length", "Iranian feature film full movie", "Brazilian feature film full length", "Mexican feature film full movie", "Argentinian feature film full length", "Colombian feature film full movie", "Chilean feature film full length", "Cuban feature film full movie", "Caribbean feature film full length", "Australian feature film full movie", "New Zealand feature film full length", "Canadian independent feature film full movie", "classic science fiction feature film full length", "classic adventure feature film full movie", "full length family feature film", "full length faith based feature film", "full length biblical feature film", "full length sports feature film", "full length music documentary feature film", "full length nature documentary feature film", "full length biography feature film", "full length historical documentary film"],
      NOLLYWOOD: ["Nollywood full movie", "Nigerian full length feature film", "Nollywood complete feature film", "Nigerian cinema full movie", "African Nollywood feature film", "Nollywood classic full movie", "Nigerian drama feature film full length", "Nigerian comedy feature film full movie", "Nigerian action feature film full movie", "Nigerian romance feature film full movie", "Ghanaian full length movie", "Kenyan full length feature film", "Ugandan full movie", "Tanzanian full movie", "Yoruba Nigerian full movie", "Igbo Nigerian full movie", "Hausa Nigerian full movie", "Nollywood classic feature film"],
      BOLLYWOOD: ["Bollywood full movie", "Hindi full length feature film", "Indian cinema full movie", "Bollywood complete feature film", "Hindi classic feature film full movie", "Indian action feature film full movie", "Indian drama feature film full movie", "Indian comedy feature film full movie", "Tamil full movie feature film", "Telugu full movie feature film", "Malayalam full movie", "Bengali full movie", "Punjabi full movie", "Marathi full movie"],
      ACTION: ["action full movie feature film", "martial arts feature film full movie", "adventure action feature film full length", "classic action feature film", "African action full movie", "Asian martial arts full length movie", "Hong Kong action classic full film", "American action feature film full length"],
      COMEDY: ["comedy full movie feature film", "classic comedy feature film full length", "romantic comedy full feature film", "Nollywood comedy full movie", "Indian comedy full length film", "British comedy feature film full length", "African comedy full movie"],
      DRAMA: ["drama full movie feature film", "classic drama feature film full length", "independent drama feature film", "African drama full length movie", "Indian drama feature film full length", "European drama full movie", "American independent drama full film"],
      THRILLER: ["thriller full movie feature film", "suspense full length feature film", "African thriller full movie", "Indian thriller full length feature film", "Korean thriller full movie", "European suspense feature film"],
      ROMANCE: ["romance full movie feature film", "romantic feature film full length", "Nollywood romance full movie", "Bollywood romance full length film", "African romantic feature film", "Korean romance feature film full length"],
      HORROR: ["horror full movie feature film", "classic horror feature film full length", "African horror feature film full length", "Asian horror full movie", "Japanese horror feature film full length", "classic American horror full movie"],
      ADVENTURE: ["adventure full movie feature film", "adventure feature film full length", "African adventure feature film full length", "Indian adventure full movie", "Asian adventure full length film"],
      FANTASY: ["fantasy full movie feature film", "fantasy feature film full length", "Asian fantasy feature film full movie", "Indian fantasy full length movie", "European fantasy feature film full length"],
      "SCI-FI": ["science fiction full movie feature film", "sci fi feature film full length", "Japanese science fiction full movie", "Korean sci fi feature film full length", "African science fiction full movie", "classic American sci fi full length"],
      CRIME: ["crime full movie feature film", "detective feature film full length", "Nollywood crime feature film full length", "Korean crime full movie", "American detective feature film full length"],
      ANIMATION: ["animated full movie feature film", "animation feature film full length", "Japanese animated feature film full length", "Korean animation full movie", "European animated feature film full length", "African animation feature film"],
      FAMILY: ["family full movie feature film", "family feature film full length", "African family feature film full length", "Indian family full movie", "European family feature film full length"],
      WAR: ["war full movie feature film", "war feature film full length", "African war feature film full length", "Asian war full movie", "European historical war feature film full length"],
      WESTERN: ["western full movie feature film", "western feature film full length", "classic public domain western feature film full length", "American cowboy western full movie", "European western feature film"],
      DOCUMENTARY: ["full length documentary feature film", "feature length documentary film", "African history documentary feature film full length", "American biography documentary full movie", "world history documentary feature film full length", "nature documentary full length movie"],
      SPORTS: ["sports documentary feature film full length", "sports feature film full length", "African sports documentary full length", "American sports feature documentary full movie", "football soccer documentary feature film full length"]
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
