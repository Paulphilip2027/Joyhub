// Same-origin Books catalogue proxy. External providers are contacted server-side to avoid mobile-browser CORS failures.
export async function onRequestGet({ request }) {
  const url = new URL(request.url);
  const q = (url.searchParams.get("q") || "").trim().slice(0, 120);
  const source = (url.searchParams.get("source") || "all").toLowerCase();
  const page = Math.max(1, Math.min(100, Number(url.searchParams.get("page") || 1)));
  if (!["all", "gutenberg", "archive"].includes(source)) {
    return Response.json({ error: "Invalid book source." }, { status: 400 });
  }
  const jobs = [];
  if (source !== "archive") {
    const u = new URL("https://gutendex.com/books/");
    if (q) u.searchParams.set("search", q);
    u.searchParams.set("page", String(page));
    jobs.push(fetch(u, { headers: { "Accept": "application/json" } }).then(async r => {
      if (!r.ok) throw new Error("Classic reading unavailable");
      const d = await r.json();
      return (d.results || []).map(b => ({
        source: "gutenberg", id: b.id, title: b.title || "Untitled book",
        author: (b.authors || []).map(a => a.name).join(", "),
        cover: b.formats?.["image/jpeg"] || "", year: "",
        description: (b.summaries || [])[0] || "A classic title from JOYHUb reading.",
        languages: (b.languages || []).join(", "), downloads: b.download_count || 0,
        formats: b.formats || {}, raw: b
      }));
    }));
  }
  if (source !== "gutenberg") {
    const clean = q.replace(/[^\w\s-]/g, " ").trim();
    const query = "mediatype:texts AND (collection:opensource OR collection:inlibrary OR collection:internetarchivebooks)" +
      (clean ? " AND (title:(" + clean + ") OR creator:(" + clean + "))" : "");
    const u = new URL("https://archive.org/advancedsearch.php");
    u.searchParams.set("q", query);
    u.searchParams.set("fl", "identifier,title,creator,year,description,language,downloads");
    u.searchParams.set("rows", "60");
    u.searchParams.set("page", String(page));
    u.searchParams.set("output", "json");
    u.searchParams.append("sort[]", "downloads desc");
    jobs.push(fetch(u, { headers: { "Accept": "application/json" } }).then(async r => {
      if (!r.ok) throw new Error("Curated collection unavailable");
      const d = await r.json();
      return (d.response?.docs || []).map(b => ({
        source: "archive", id: b.identifier, title: b.title || "Untitled book",
        author: Array.isArray(b.creator) ? b.creator.join(", ") : (b.creator || "Author not listed"),
        cover: "https://archive.org/services/img/" + encodeURIComponent(b.identifier),
        year: b.year || "", description: Array.isArray(b.description) ? b.description[0] : (b.description || ""),
        languages: Array.isArray(b.language) ? b.language.join(", ") : (b.language || ""),
        downloads: b.downloads || 0, raw: b
      }));
    }));
  }
  const settled = await Promise.allSettled(jobs);
  const books = settled.filter(x => x.status === "fulfilled").flatMap(x => x.value);
  const failedSources = settled.filter(x => x.status === "rejected").length;
  books.sort((a, b) => (Number(b.downloads) || 0) - (Number(a.downloads) || 0));
  if (!books.length) return Response.json({ books: [], failedSources, error: "No books could be loaded right now." }, { status: 502 });
  return Response.json({ books, failedSources, page, hasMore: books.length >= 50 }, {
    headers: { "Cache-Control": "public, max-age=120, s-maxage=120" }
  });
}