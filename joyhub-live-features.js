import { Client, Account, ID, Permission, Role, Storage, TablesDB } from "https://esm.sh/appwrite@17.0.0";

const ENDPOINT = "https://cloud.appwrite.io/v1";
const PROJECT = "joyhub-social";
const DB = "joyhub_social_db";
const BUCKET = "joyhub_short_media";
const client = new Client().setEndpoint(ENDPOINT).setProject(PROJECT);
const account = new Account(client);
const storage = new Storage(client);
const tables = new TablesDB(client);
const view = document.querySelector("#view");
const nav = [...document.querySelectorAll(".bottom [data-page]")];
const state = { user: null, channel: null, uploads: [], busy: false };

const esc = value => String(value ?? "").replace(/[&<>"']/g, c => ({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
const toast = msg => { if (typeof window.shortToast === "function") window.shortToast(msg); else alert(msg); };
const perms = userId => [Permission.read(Role.any()), Permission.update(Role.user(userId)), Permission.delete(Role.user(userId))];
const fileUrl = id => storage.getFileView({bucketId: BUCKET, fileId: id}).toString();
async function signedIn() {
  try { state.user = await account.get(); return state.user; }
  catch { document.querySelector("#joyhub-auth-gate")?.classList.add("visible"); return null; }
}
function setPage(name) {
  document.body.dataset.jhPage = name;
  document.body.classList.toggle("short-mode", name === "Short");
  nav.forEach(b => b.classList.toggle("active", b.dataset.page === name));
}
function pageFrame(title, subtitle, body) {
  view.innerHTML = '<section class="jh-feature-page"><div class="eyebrow">JOYHUB</div><h1 class="page-title">'+esc(title)+'</h1><p class="jh-feature-sub">'+esc(subtitle)+'</p>'+body+'</section>';
}
function renderBooks() {
  pageFrame("E-books","Explore books and reading content.",'<div class="jh-empty">Your E-books page is separate from Home. Creator-published books will appear here when available.</div>');
}
function renderAccount() {
  if (!state.user) return signedIn().then(u => u ? renderAccount() : pageFrame("Account","Sign in to continue.",'<button class="locked" id="jh-signin">Sign in</button>'));
  const c = state.channel;
  pageFrame("Your account","Your JoyHub profile and creator studio.",'<div class="jh-profile"><div class="account-avatar">'+esc((state.user.name||"J").slice(0,1).toUpperCase())+'</div><div><h2>'+esc(state.user.name||"JoyHub User")+'</h2><p>'+esc(state.user.email||state.user.phone||"JoyHub member")+'</p></div></div><div class="jh-wallet"><div><small>J COIN WALLET</small><strong>Balance unavailable</strong><p>Wallet funding and secure coin transactions have not been connected yet. No coins are being shown as spendable.</p></div></div>'+(c?'<div class="channel-create-card"><h3>'+esc(c.name)+'</h3><p>'+esc(c.type)+' creator channel · @'+esc(c.handle)+'</p><button class="locked" id="jh-open-studio">Open creator studio</button></div>':'<div class="channel-create-card"><h3>Creator channel</h3><p>Create a separate Movie, Music or E-books channel.</p><button class="locked" id="jh-create-channel">Create a channel</button></div>')+'<button class="locked" id="jh-logout">Sign out</button>');
  view.querySelector("#jh-signin")?.addEventListener("click",()=>document.querySelector("#joyhub-auth-gate")?.classList.add("visible"));
  view.querySelector("#jh-create-channel")?.addEventListener("click",renderChannelForm);
  view.querySelector("#jh-open-studio")?.addEventListener("click",renderStudio);
  view.querySelector("#jh-logout")?.addEventListener("click",async()=>{try{await account.deleteSession({sessionId:"current"});}catch(e){}location.reload();});
}
function renderChannelForm() {
  pageFrame("Create your channel","Set up your separate creator identity.",'<div class="jh-form"><label>Channel type<select id="jh-channel-type"><option value="movie">Movie Channel</option><option value="music">Music Channel</option><option value="ebooks">E-books Channel</option></select></label><label>Channel name<input id="jh-channel-name" maxlength="100" placeholder="Your channel name"></label><label>Username<input id="jh-channel-handle" maxlength="50" placeholder="yourchannel"></label><label>Description<textarea id="jh-channel-description" maxlength="1000" placeholder="Tell viewers about your channel"></textarea></label><button class="channel-submit" id="jh-channel-save">Create channel</button><p class="jh-note" id="jh-channel-status"></p></div>');
  view.querySelector("#jh-channel-save").onclick = async () => {
    const btn=view.querySelector("#jh-channel-save"), status=view.querySelector("#jh-channel-status");
    const name=view.querySelector("#jh-channel-name").value.trim(), handle=view.querySelector("#jh-channel-handle").value.trim().replace(/^@/,"").replace(/[^a-z0-9_.]/gi,"").toLowerCase(), type=view.querySelector("#jh-channel-type").value;
    if(!name||!handle){status.textContent="Enter a channel name and username.";return;}
    btn.disabled=true;status.textContent="Creating your channel…";
    try {
      const row=await tables.createRow({databaseId:DB,tableId:"joyhub_channels",rowId:ID.unique(),data:{owner_id:state.user.$id,channel_type:type,name,handle,description:view.querySelector("#jh-channel-description").value.trim(),subscribers_count:0,created_at:new Date().toISOString()},permissions:perms(state.user.$id)});
      state.channel={...row,type,name,handle}; renderStudio();
    } catch(e){status.textContent=e.message||"Channel creation failed. Please try again.";btn.disabled=false;}
  };
}
async function loadMyChannel() {
  if(state.channel)return state.channel;
  const u=state.user;if(!u)return null;
  const r=await tables.listRows({databaseId:DB,tableId:"joyhub_channels",queries:[ 'equal("owner_id", ["'+u.$id+'"])', 'limit(1)' ]});
  state.channel=r.rows?.[0]||null;
  if(state.channel) state.channel.type=state.channel.channel_type;
  return state.channel;
}
async function renderStudio() {
  const c=await loadMyChannel();
  if(!c){renderChannelForm();return;}
  const r=await tables.listRows({databaseId:DB,tableId:"joyhub_channel_items",queries:['equal("channel_id", ["'+c.$id+'"])','orderDesc("created_at")','limit(50)']}).catch(()=>({rows:[]}));
  state.uploads=r.rows||[];
  pageFrame("Creator studio",c.name+" · "+c.type+" channel",'<div class="jh-wallet"><small>CREATOR BALANCE</small><strong>Not connected</strong><p>Creator payments and withdrawals are not configured. This dashboard will not invent earnings.</p></div><div class="jh-form"><h3>Publish content</h3><label>Title<input id="jh-item-title" maxlength="180" placeholder="Content title"></label><label>Description<textarea id="jh-item-desc" placeholder="Describe your content"></textarea></label><label>Media file<input id="jh-item-file" type="file" accept="'+(c.type==="movie"?'video/mp4,video/webm,video/quicktime':c.type==="music"?'audio/*':'application/pdf,.epub')+'"></label><label>Cover image (optional)<input id="jh-item-cover" type="file" accept="image/jpeg,image/png,image/webp"></label><label>Visibility<select id="jh-item-visibility"><option value="public">Public</option><option value="subscribers">Subscribers</option><option value="private">Private</option></select></label><button class="channel-submit" id="jh-publish-item">Upload and publish</button><p class="jh-note" id="jh-upload-status">Maximum file size: 50 MB.</p></div><h2 class="jh-subhead">Your published content</h2><div class="jh-upload-list">'+(state.uploads.length?state.uploads.map(x=>'<article class="jh-upload-row"><b>'+esc(x.title)+'</b><small>'+esc(x.item_type)+' · '+esc(x.visibility)+'</small></article>').join(''):'<div class="jh-empty">No channel uploads yet.</div>')+'</div><button class="locked" id="jh-back-account">Back to account</button>');
  view.querySelector("#jh-back-account").onclick=renderAccount;
  view.querySelector("#jh-publish-item").onclick=publishChannelItem;
}
async function publishChannelItem(){
  const btn=view.querySelector("#jh-publish-item"),status=view.querySelector("#jh-upload-status"),file=view.querySelector("#jh-item-file").files[0],cover=view.querySelector("#jh-item-cover").files[0],title=view.querySelector("#jh-item-title").value.trim(),c=state.channel;
  if(!title){status.textContent="Enter a title.";return;}
  if(!file&&!cover){status.textContent="Choose a media file or an external source is required.";return;}
  if((file&&file.size>50000000)||(cover&&cover.size>50000000)){status.textContent="Each file must be 50 MB or smaller.";return;}
  btn.disabled=true;status.textContent="Uploading…";
  let fileId=null,coverId=null;
  try{
    if(file){const f=await storage.createFile({bucketId:BUCKET,fileId:ID.unique(),file,permissions:perms(state.user.$id)});fileId=f.$id;}
    if(cover){const f=await storage.createFile({bucketId:BUCKET,fileId:ID.unique(),file:cover,permissions:perms(state.user.$id)});coverId=f.$id;}
    const itemType=c.type==="ebooks"?"ebook":c.type;
    await tables.createRow({databaseId:DB,tableId:"joyhub_channel_items",rowId:ID.unique(),data:{channel_id:c.$id,owner_id:state.user.$id,item_type:itemType,title,description:view.querySelector("#jh-item-desc").value.trim(),file_id:fileId,cover_file_id:coverId,visibility:view.querySelector("#jh-item-visibility").value,price_kobo:0,created_at:new Date().toISOString()},permissions:perms(state.user.$id)});
    toast("Your content has been published to your channel.");renderStudio();
  }catch(e){status.textContent=e.message||"Upload failed. Check your connection and try again.";btn.disabled=false;}
}
async function uploadShort(file,title,caption){
  const u=state.user;if(!u)throw new Error("Please sign in before publishing.");
  if(file.size>50000000)throw new Error("Short videos must be 50 MB or smaller.");
  const f=await storage.createFile({bucketId:BUCKET,fileId:ID.unique(),file,permissions:perms(u.$id)});
  const row=await tables.createRow({databaseId:DB,tableId:"posts",rowId:ID.unique(),data:{user_id:u.$id,post_type:file.type.startsWith("image/")?"image":"video",text_content:caption||"",media_file_id:f.$id,source:"joyhub",title:title||file.name,likes_count:0,comments_count:0,created_at:new Date().toISOString()},permissions:perms(u.$id)});
  return row;
}
async function renderShorts() {
  setPage("Short");
  pageFrame("JoyHub SHORT","Discover and publish short videos.",'<div class="jh-form"><button class="channel-submit" id="jh-short-upload-open">＋ Upload a Short</button><p class="jh-note">Upload a video from your phone (maximum 50 MB).</p></div><div id="jh-short-live-feed" class="jh-short-feed"><div class="jh-empty">Loading published Shorts…</div></div>');
  view.querySelector("#jh-short-upload-open").onclick=openShortUpload;
  try{
    const r=await tables.listRows({databaseId:DB,tableId:"posts",queries:['equal("source", ["joyhub"])','orderDesc("created_at")','limit(40)']});
    const rows=r.rows||[];
    view.querySelector("#jh-short-live-feed").innerHTML=rows.length?rows.map(x=>'<article class="jh-short-card">'+(x.media_file_id?'<video controls playsinline preload="metadata" src="'+esc(fileUrl(x.media_file_id))+'"></video>':'')+'<b>'+esc(x.title||"JoyHub Short")+'</b><p>'+esc(x.text_content||"")+'</p></article>').join(''):'<div class="jh-empty">No creator-published Shorts yet. Be the first to upload.</div>';
  }catch(e){view.querySelector("#jh-short-live-feed").innerHTML='<div class="jh-empty">Could not load Shorts: '+esc(e.message)+'</div>';}
}
function openShortUpload(){
  if(!state.user){document.querySelector("#joyhub-auth-gate")?.classList.add("visible");return;}
  const modal=document.createElement("div");modal.className="jh-modal";modal.innerHTML='<div class="jh-modal-card"><button class="jh-modal-close" aria-label="Close">×</button><h2>Publish a Short</h2><label>Video or image<input id="jh-short-file" type="file" accept="video/mp4,video/webm,video/quicktime,image/jpeg,image/png,image/webp"></label><label>Title<input id="jh-short-title" maxlength="180" placeholder="Give your Short a title"></label><label>Caption<textarea id="jh-short-caption" maxlength="2000" placeholder="Write a caption"></textarea></label><button class="channel-submit" id="jh-short-publish">Publish Short</button><p class="jh-note" id="jh-short-status"></p></div>';document.body.appendChild(modal);
  modal.querySelector(".jh-modal-close").onclick=()=>modal.remove();
  modal.querySelector("#jh-short-publish").onclick=async()=>{const b=modal.querySelector("#jh-short-publish"),s=modal.querySelector("#jh-short-status"),f=modal.querySelector("#jh-short-file").files[0];if(!f){s.textContent="Choose a video or image.";return;}b.disabled=true;s.textContent="Uploading and publishing…";try{await uploadShort(f,modal.querySelector("#jh-short-title").value.trim(),modal.querySelector("#jh-short-caption").value.trim());modal.remove();renderShorts();toast("Your Short is now published.");}catch(e){s.textContent=e.message||"Publishing failed.";b.disabled=false;}};
}
function openGiftPanel(postId){
  const old=document.querySelector(".jh-gift-modal");old?.remove();
  const modal=document.createElement("div");modal.className="jh-modal jh-gift-modal";modal.innerHTML='<div class="jh-modal-card"><button class="jh-modal-close" aria-label="Close">×</button><h2>Send a gift</h2><p>Choose a gift for this creator.</p><div class="jh-gift-balance"><small>YOUR J COIN BALANCE</small><strong>Not connected</strong><span>Coin wallet funding and secure transfers are not live yet.</span></div><div class="jh-gift-grid">'+[['💗','Big Heart','1,000'],['🦁','Lion','5,000'],['🏍️','Motorcycle','10,000'],['🚗','Car','50,000'],['✈️','Aeroplane','100,000'],['🪓','Axe gift','1,000,000']].map(g=>'<div class="jh-gift-option"><span>'+g[0]+'</span><b>'+g[1]+'</b><small>'+g[2]+' J Coins</small><button disabled>Coming soon</button></div>').join('')+'</div><p class="jh-note">Gifts are shown here, but sending is disabled until real wallet funding, creator credits and transaction records are connected.</p></div>';document.body.appendChild(modal);modal.querySelector(".jh-modal-close").onclick=()=>modal.remove();
}
function applyStyles(){
  if(document.querySelector("#jh-live-feature-styles"))return;
  const style=document.createElement("style");style.id="jh-live-feature-styles";style.textContent=`
  body[data-jh-page]:not([data-jh-page="Home"]) .top .search,body[data-jh-page]:not([data-jh-page="Home"]) .top .chips{display:none!important}
  .jh-feature-page{padding:18px 15px 30px;min-height:65vh}.jh-feature-sub,.jh-note{color:var(--muted);font-size:13px}.jh-empty{padding:25px 15px;text-align:center;color:var(--muted);background:var(--surface);border:1px solid var(--line);border-radius:15px;margin:15px 0}
  .jh-profile{display:flex;align-items:center;gap:12px;margin:18px 0}.jh-profile h2{margin:0}.jh-profile p{margin:4px 0;color:var(--muted);font-size:12px}
  .jh-wallet,.jh-form,.jh-upload-row,.jh-short-card{background:var(--surface);border:1px solid var(--line);border-radius:16px;padding:16px;margin:14px 0}.jh-wallet small{display:block;color:var(--purple);font-weight:800;letter-spacing:1px}.jh-wallet strong{display:block;font-size:23px;margin:7px 0}.jh-wallet p{color:var(--muted);font-size:12px;margin:5px 0}
  .jh-form label{display:block;font-size:13px;margin:12px 0;color:var(--muted)}.jh-form input,.jh-form textarea,.jh-form select,.jh-modal input,.jh-modal textarea{display:block;width:100%;margin-top:6px;padding:12px;border:1px solid var(--line);border-radius:10px;background:var(--bg);color:var(--ink);font:inherit}.jh-form textarea,.jh-modal textarea{min-height:78px}
  .jh-subhead{font-size:17px;margin:24px 0 10px}.jh-upload-row b,.jh-upload-row small{display:block}.jh-upload-row small{color:var(--muted);margin-top:5px}
  .jh-short-feed{display:grid;gap:14px}.jh-short-card video{width:100%;max-height:65vh;background:#000;border-radius:12px}.jh-short-card b{display:block;margin-top:8px}
  .jh-modal{position:fixed;inset:0;z-index:10000;background:#000b;display:flex;align-items:flex-end;justify-content:center;padding:12px}.jh-modal-card{width:min(100%,560px);max-height:90vh;overflow:auto;background:var(--surface);color:var(--ink);border:1px solid var(--line);border-radius:20px;padding:20px;position:relative}.jh-modal-close{float:right;border:0;background:transparent;color:var(--ink);font-size:28px}.jh-gift-balance{padding:13px;border-radius:12px;background:var(--bg);margin:14px 0}.jh-gift-balance small,.jh-gift-balance strong,.jh-gift-balance span{display:block}.jh-gift-balance strong{font-size:20px;margin:5px 0}.jh-gift-balance span{font-size:11px;color:var(--muted)}.jh-gift-grid{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:9px}.jh-gift-option{background:var(--bg);border:1px solid var(--line);border-radius:13px;padding:12px;text-align:center}.jh-gift-option span{display:block;font-size:30px}.jh-gift-option b,.jh-gift-option small{display:block}.jh-gift-option small{color:var(--muted);margin:5px}.jh-gift-option button{border:0;border-radius:8px;padding:7px 10px;background:#5b5362;color:#fff}.jh-gift-option button:disabled{opacity:.65}
  `;document.head.appendChild(style);
}
applyStyles();
document.addEventListener("click",async e=>{
  const navButton=e.target.closest(".bottom [data-page]");
  if(navButton){const name=navButton.dataset.page;setPage(name);
    if(name==="Home"){document.body.removeAttribute("data-jh-page");return;}
    if(name==="Account"){e.preventDefault();e.stopImmediatePropagation();renderAccount();return;}
    if(name==="Short"){e.preventDefault();e.stopImmediatePropagation();renderShorts();return;}
    if(name==="Books"){e.preventDefault();e.stopImmediatePropagation();renderBooks();return;}
    if(name==="Affiliate"||name==="News"){return;}
    if(name==="Music"){return;}
  }
  const gift=e.target.closest("[data-short-gift]");
  if(gift){e.preventDefault();e.stopImmediatePropagation();openGiftPanel(gift.dataset.shortGift);}
  const create=e.target.closest("#top-create");
  if(create){e.preventDefault();e.stopImmediatePropagation();if(!state.user){await signedIn();}if(state.user){setPage("Short");renderShorts().then(openShortUpload);}}
},{capture:true});
document.addEventListener("input",e=>{if(e.target.id==="search"&&document.body.dataset.jhPage&&document.body.dataset.jhPage!=="Home")e.stopImmediatePropagation();},true);
document.addEventListener("DOMContentLoaded",async()=>{await signedIn();const u=state.user;if(u){await loadMyChannel().catch(()=>{});}});
