const json=(data,status=200)=>Response.json(data,{status,headers:{"Cache-Control":"no-store"}});
function clean(s){return String(s||"").replace(/<[^>]*>/g," ").replace(/&amp;/g,"&").replace(/&quot;/g,'"').replace(/&#39;|&apos;/g,"'").replace(/&lt;/g,"<").replace(/&gt;/g,">").replace(/&#x([0-9a-f]+);/gi,(_,h)=>String.fromCodePoint(parseInt(h,16))).replace(/&#(\d+);/g,(_,n)=>String.fromCodePoint(Number(n))).replace(/\s+/g," ").trim();}
export async function onRequestPost({request}){
 let body;try{body=await request.json()}catch{return json({error:"Invalid search request."},400)}
 const q=String(body?.q||"").trim().slice(0,220);if(q.length<2)return json({results:[]},400);
 try{
  const url="https://html.duckduckgo.com/html/?q="+encodeURIComponent(q);
  const res=await fetch(url,{headers:{"Accept":"text/html","User-Agent":"Mozilla/5.0 (compatible; JOYHUbSearch/1.0)"}});
  if(!res.ok)throw new Error("Search provider unavailable");
  const html=await res.text(),results=[],re=/<a[^>]*class=["'][^"']*result__a[^"']*["'][^>]*href=["']([^"']+)["'][^>]*>([\s\S]*?)<\/a>/gi;let m;
  while((m=re.exec(html))&&results.length<7){
   let href=m[1];try{const u=new URL(href,"https://duckduckgo.com");href=u.searchParams.get("uddg")||href;if(href.startsWith("//"))href="https:"+href;}catch{}
   if(!/^https?:\/\//i.test(href)||/duckduckgo\.com\//i.test(href))continue;
   const from=html.slice(m.index,m.index+1800),sm=from.match(/class=["'][^"']*result__snippet[^"']*["'][^>]*>([\s\S]*?)<\//i);
   results.push({title:clean(m[2]),url:href,snippet:clean(sm?.[1]||"")});
  }
  return json({query:q,results,provider:"web"});
 }catch{return json({query:q,results:[],error:"Worldwide search is temporarily unavailable."},502);}
}