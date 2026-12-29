import { Client, Account, ID, Permission, Role, Storage, TablesDB, Query } from "https://esm.sh/appwrite@17.0.0";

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
const jhVideoDbReady = (async()=>{try{state.user=await account.get();}catch(e){state.user=null;}return state.user;})();
const jhVideoPerms = uid => [Permission.read(Role.any()),Permission.update(Role.user(uid)),Permission.delete(Role.user(uid))];
async function jhVideoRequireUser(){if(!state.user){try{state.user=await account.get();}catch(e){document.querySelector("#joyhub-auth-gate")?.classList.add("visible");throw new Error("Please sign in to use likes and comments.");}}return state.user;}
async function jhVideoRows(table,key){const r=await tables.listRows({databaseId:DB,tableId:table,queries:[Query.equal(table==="video_reactions"?"video_id":"post_id",[key]),Query.orderDesc("created_at"),Query.limit(100)]});return r.rows||[];}
async function jhVideoLoad(key){await jhVideoDbReady;const reactions=await jhVideoRows("video_reactions",key);const comments=await jhVideoRows("comments",key);const uid=state.user?.$id||"";const mine=reactions.find(x=>x.user_id===uid);return {likes:reactions.filter(x=>x.reaction==="like").length,dislikes:reactions.filter(x=>x.reaction==="dislike").length,reaction:mine?.reaction||"",comments:comments.map(x=>({name:x.user_id===uid?(state.user?.name||"You"):"JOYHUb member",text:x.body,at:x.created_at})).reverse()};}
async function jhVideoReact(key,reaction){const u=await jhVideoRequireUser();const rows=await jhVideoRows("video_reactions",key);const mine=rows.find(x=>x.user_id===u.$id);if(mine&&mine.reaction===reaction){await tables.deleteRow({databaseId:DB,tableId:"video_reactions",rowId:mine.$id});}else if(mine){await tables.updateRow({databaseId:DB,tableId:"video_reactions",rowId:mine.$id,data:{reaction,created_at:new Date().toISOString()}});}else{await tables.createRow({databaseId:DB,tableId:"video_reactions",rowId:ID.unique(),data:{video_id:key,user_id:u.$id,reaction,created_at:new Date().toISOString()},permissions:jhVideoPerms(u.$id)});}return jhVideoLoad(key);}
async function jhVideoComment(key,body){const u=await jhVideoRequireUser();let post=null;try{post=await tables.getRow({databaseId:DB,tableId:"posts",rowId:key})}catch(e){}if(post&&post.allow_comments===false)throw new Error("The creator has turned comments off for this Short.");const commentPerms=post?.visibility==="private"?[Permission.read(Role.user(u.$id)),Permission.update(Role.user(u.$id)),Permission.delete(Role.user(u.$id))]:jhVideoPerms(u.$id);await tables.createRow({databaseId:DB,tableId:"comments",rowId:ID.unique(),data:{post_id:key,user_id:u.$id,body,created_at:new Date().toISOString()},permissions:commentPerms});return jhVideoLoad(key);}
window.jhVideoEngagement={ready:jhVideoDbReady,load:jhVideoLoad,react:jhVideoReact,comment:jhVideoComment};


const esc = value => String(value ?? "").replace(/[&<>"']/g, c => ({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
const toast = msg => { if (typeof window.shortToast === "function") window.shortToast(msg); else alert(msg); };
const perms = userId => [Permission.read(Role.any()), Permission.update(Role.user(userId)), Permission.delete(Role.user(userId))];
const privatePerms = userId => [Permission.read(Role.user(userId)), Permission.update(Role.user(userId)), Permission.delete(Role.user(userId))];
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
  pageFrame("Your account","Your JOYHUb profile and creator studio.",'<div class="jh-profile"><div class="account-avatar">'+esc((state.user.name||"J").slice(0,1).toUpperCase())+'</div><div><h2>'+esc(state.user.name||"JOYHUb User")+'</h2><p>'+esc(state.user.email||state.user.phone||"JOYHUb member")+'</p></div></div><div class="jh-wallet"><div><small>J COIN WALLET</small><strong>Balance unavailable</strong><p>Wallet funding and secure coin transactions have not been connected yet. No coins are being shown as spendable.</p></div></div>'+(c?'<div class="channel-create-card"><h3>'+esc(c.name)+'</h3><p>'+esc(c.type)+' creator channel · @'+esc(c.handle)+'</p><button class="locked" id="jh-open-studio">Open creator studio</button></div>':'<div class="channel-create-card"><h3>Creator channels</h3><p>Use the three-line menu to create and manage your channel.</p></div>')+'<button class="locked" id="jh-logout">Sign out</button>');
  view.querySelector("#jh-signin")?.addEventListener("click",()=>document.querySelector("#joyhub-auth-gate")?.classList.add("visible"));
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
  const r=await tables.listRows({databaseId:DB,tableId:"joyhub_channels",queries:[Query.equal("owner_id",u.$id),Query.limit(1)]});
  state.channel=r.rows?.[0]||null;
  if(state.channel) state.channel.type=state.channel.channel_type;
  return state.channel;
}
async function renderStudio() {
  const c=await loadMyChannel();
  if(!c){renderChannelForm();return;}
  const r=await tables.listRows({databaseId:DB,tableId:"joyhub_channel_items",queries:[Query.equal("channel_id",c.$id),Query.orderDesc("created_at"),Query.limit(50)]}).catch(()=>({rows:[]}));
  state.uploads=r.rows||[];
  pageFrame("Creator studio",c.name+" · "+c.type+" channel",'<div class="jh-wallet"><small>CREATOR BALANCE</small><strong>Not connected</strong><p>Creator payments and withdrawals are not configured. This dashboard will not invent earnings.</p></div><div class="jh-form"><h3>Publish content</h3><label>Title<input id="jh-item-title" maxlength="180" placeholder="Content title"></label><label>Description<textarea id="jh-item-desc" placeholder="Describe your content"></textarea></label><label>Media file<input id="jh-item-file" type="file" accept="'+(c.type==="movie"?'video/mp4,video/webm,video/quicktime':c.type==="music"?'audio/*':'application/pdf,.epub')+'"></label><label>Cover image (optional)<input id="jh-item-cover" type="file" accept="image/jpeg,image/png,image/webp"></label><label>Visibility<select id="jh-item-visibility"><option value="public">Public</option></select></label><button class="channel-submit" id="jh-publish-item">Upload and publish</button><p class="jh-note" id="jh-upload-status">Maximum file size: 50 MB.</p></div><h2 class="jh-subhead">Your published content</h2><div class="jh-upload-list">'+(state.uploads.length?state.uploads.map(x=>'<article class="jh-upload-row"><b>'+esc(x.title)+'</b><small>'+esc(x.item_type)+' · '+esc(x.visibility)+'</small></article>').join(''):'<div class="jh-empty">No channel uploads yet.</div>')+'</div><button class="locked" id="jh-back-account">Back to account</button>');
  view.querySelector("#jh-back-account").onclick=renderAccount;
  view.querySelector("#jh-publish-item").onclick=publishChannelItem;
}
async function publishChannelItem(){
  const btn=view.querySelector("#jh-publish-item"),status=view.querySelector("#jh-upload-status"),file=view.querySelector("#jh-item-file").files[0],cover=view.querySelector("#jh-item-cover").files[0],title=view.querySelector("#jh-item-title").value.trim(),c=state.channel;
  if(!title){status.textContent="Enter a title.";return;}
  if(!file){status.textContent="Choose the actual movie, music file or e-book. A cover image alone cannot be published.";return;}
  if(file.size>50000000||(cover&&cover.size>10000000)){status.textContent="The media file must be 50 MB or smaller; cover images must be 10 MB or smaller.";return;}
  const ext=(file.name.split(".").pop()||"").toLowerCase();
  const valid=c.type==="movie"?file.type.startsWith("video/"):c.type==="music"?file.type.startsWith("audio/"):((file.type==="application/pdf"||file.type==="application/epub+zip"||ext==="pdf"||ext==="epub"));
  if(!valid){status.textContent=c.type==="movie"?"Choose a video file.":c.type==="music"?"Choose an audio file.":"Choose a PDF or EPUB e-book.";return;}
  if(cover&&!cover.type.startsWith("image/")){status.textContent="Choose a valid image for the cover.";return;}
  btn.disabled=true;status.textContent="Uploading…";
  let fileId=null,coverId=null;
  try{
    const f=await storage.createFile({bucketId:BUCKET,fileId:ID.unique(),file,permissions:perms(state.user.$id)});fileId=f.$id;
    if(cover){const cf=await storage.createFile({bucketId:BUCKET,fileId:ID.unique(),file:cover,permissions:perms(state.user.$id)});coverId=cf.$id;}
    const itemType=c.type==="ebooks"?"ebook":c.type;
    await tables.createRow({databaseId:DB,tableId:"joyhub_channel_items",rowId:ID.unique(),data:{channel_id:c.$id,owner_id:state.user.$id,item_type:itemType,title,description:view.querySelector("#jh-item-desc").value.trim(),file_id:fileId,cover_file_id:coverId,visibility:view.querySelector("#jh-item-visibility").value,price_kobo:0,created_at:new Date().toISOString()},permissions:perms(state.user.$id)});
    toast("Your content has been published to your channel.");renderStudio();
  }catch(e){
    for(const id of [coverId,fileId])if(id){try{await storage.deleteFile({bucketId:BUCKET,fileId:id})}catch(cleanupError){}}
    status.textContent=e.message||"Upload failed. Check your connection and try again.";btn.disabled=false;
  }
}
async function uploadShort(file,title,caption,meta={},soundFile=null){
  const u=state.user;if(!u)throw new Error("Please sign in before publishing.");
  if(!file||!file.type.startsWith("video/"))throw new Error("Choose a valid video file.");
  if(file.size>50000000)throw new Error("Short videos must be 50 MB or smaller.");
  if(soundFile&&soundFile.size>20000000)throw new Error("Sound file is larger than 20 MB.");
  const audience=meta.audience==="private"?"private":"public";
  const postPerms=audience==="private"?privatePerms(u.$id):perms(u.$id);
  let videoId=null,soundId=null;
  try{
    const f=await storage.createFile({bucketId:BUCKET,fileId:ID.unique(),file,permissions:postPerms});videoId=f.$id;
    if(soundFile){const sf=await storage.createFile({bucketId:BUCKET,fileId:ID.unique(),file:soundFile,permissions:postPerms});soundId=sf.$id;}
    const cleanCaption=[caption||"",meta.hashtags||"",meta.mentions||"",meta.location?("📍 "+meta.location):""].filter(Boolean).join("\n");
    return await tables.createRow({databaseId:DB,tableId:"posts",rowId:ID.unique(),data:{user_id:u.$id,post_type:"video",text_content:cleanCaption,post_metadata:JSON.stringify({...meta,sound_file_id:soundId}),visibility:audience,allow_comments:!!meta.allow_comments,allow_downloads:!!meta.allow_downloads,allow_duet:!!meta.allow_duet,allow_stitch:!!meta.allow_stitch,sound_file_id:soundId,media_file_id:videoId,source:"joyhub",title:title||file.name,likes_count:0,comments_count:0,created_at:new Date().toISOString()},permissions:postPerms});
  }catch(e){
    for(const id of [soundId,videoId])if(id){try{await storage.deleteFile({bucketId:BUCKET,fileId:id})}catch(cleanupError){}}
    throw e;
  }
}
function jhShortPostDetails(raw,storedMeta){let meta={};try{meta=storedMeta?JSON.parse(storedMeta):{}}catch(e){}raw=String(raw||"");const marker="\n\n[JOYHUB_META]",i=raw.indexOf(marker);if(i>=0){try{meta={...meta,...JSON.parse(raw.slice(i+marker.length))}}catch(e){}raw=raw.slice(0,i)}return {caption:raw,meta}}
let jhShortOffset=0,jhShortLoading=false,jhShortHasMore=true,jhShortObserver=null;
async function renderShorts() {
  setPage("Short");
  pageFrame("JOYHUb SHORT","Discover and publish short videos.",'<div class="jh-form"><button class="channel-submit" id="jh-short-upload-open">＋ Create a Short</button></div><div id="jh-short-live-feed" class="jh-short-feed"></div><div id="jh-short-loader" class="jh-endless-loader" aria-hidden="true"></div>');
  view.querySelector("#jh-short-upload-open").onclick=openShortUpload;
  jhShortOffset=0;jhShortHasMore=true;
  if(jhShortObserver)jhShortObserver.disconnect();
  const feed=view.querySelector("#jh-short-live-feed"),loader=view.querySelector("#jh-short-loader");
  const load=async()=>{
    if(jhShortLoading||!jhShortHasMore||!feed.isConnected)return;
    jhShortLoading=true;loader.style.display="flex";
    try{
      const r=await tables.listRows({databaseId:DB,tableId:"posts",queries:[Query.equal("source","joyhub"),Query.orderDesc("created_at"),Query.limit(40),Query.offset(jhShortOffset)]});
      const rows=r.rows||[];jhShortOffset+=rows.length;jhShortHasMore=rows.length===40;
      if(rows.length)feed.insertAdjacentHTML("beforeend",rows.map(x=>{const d=jhShortPostDetails(x.text_content,x.post_metadata);return '<article class="jh-short-card">'+(x.media_file_id?'<video controls playsinline preload="metadata" src="'+esc(fileUrl(x.media_file_id))+'"></video>':'')+'<b>'+esc(x.title||"JOYHUb Short")+'</b><p>'+esc(d.caption)+'</p>'+(d.meta.sound_file_id?'<audio controls preload="none" src="'+esc(fileUrl(d.meta.sound_file_id))+'"></audio>':'')+(x.allow_downloads&&x.media_file_id?'<a class="jh-short-download" href="'+esc(fileUrl(x.media_file_id))+'" download="'+esc((x.title||"JOYHUb-Short").replace(/[^a-z0-9._-]/gi,"_"))+'">Download video</a>':'')+'</article>'}).join(""));
      loader.style.display=jhShortHasMore?"flex":"none";
    }catch(e){loader.style.display="none";}
    finally{jhShortLoading=false;}
  };
  jhShortObserver=new IntersectionObserver(entries=>{if(entries.some(x=>x.isIntersecting))load();},{rootMargin:"900px 0px"});
  jhShortObserver.observe(loader);await load();
}
function openUploadChooser(){
  const chooser=document.createElement("div");chooser.className="jh-modal jh-upload-chooser";
  chooser.innerHTML='<div class="jh-modal-card"><button class="jh-modal-close" aria-label="Close">×</button><div class="jh-editor-kicker">CREATE ON JOY HUB</div><h2>What would you like to upload?</h2><p class="jh-note">Choose where your content belongs.</p><button class="jh-upload-choice" id="jh-choice-short"><span>▶</span><span><b>Create a Short</b><small>Upload a vertical video, preview it and customise its publishing settings.</small></span><strong>›</strong></button><button class="jh-upload-choice" id="jh-choice-channel"><span>▣</span><span><b>Upload to my creator channel</b><small>Publish a movie, music track or e-book through your channel studio.</small></span><strong>›</strong></button></div>';
  document.body.appendChild(chooser);chooser.querySelector(".jh-modal-close").onclick=()=>chooser.remove();
  chooser.querySelector("#jh-choice-short").onclick=()=>{chooser.remove();openShortUpload()};
  chooser.querySelector("#jh-choice-channel").onclick=async()=>{chooser.remove();try{const c=await loadMyChannel();if(c){state.channel=c;renderStudio()}else renderChannelForm()}catch(e){toast(e.message||"Could not open your creator studio.")}};
}
function openShortUpload(){
  if(!state.user){document.querySelector("#joyhub-auth-gate")?.classList.add("visible");return;}
  const old=document.querySelector(".jh-short-editor-modal");old?.remove();
  const modal=document.createElement("div");modal.className="jh-modal jh-short-editor-modal";
  modal.innerHTML='<div class="jh-modal-card jh-short-editor"><button class="jh-modal-close" aria-label="Close">×</button><div class="jh-editor-kicker">JOY HUB SHORT · CREATOR STUDIO</div><h2>Create your Short</h2><p class="jh-note">Add your video, review it, customise your post and choose who can see it before publishing.</p><label class="jh-editor-file">＋ Choose video<input id="jh-short-file" type="file" accept="video/mp4,video/webm,video/quicktime,video/x-m4v"></label><div id="jh-short-preview-wrap" class="jh-short-preview-wrap" hidden><video id="jh-short-preview" controls playsinline preload="metadata"></video><div id="jh-short-overlay" class="jh-short-overlay"></div><div class="jh-editor-file-name" id="jh-short-file-name"></div></div><div class="jh-editor-tabs"><button type="button" class="active" data-jh-editor-tab="details">Details</button><button type="button" data-jh-editor-tab="text">Text & tags</button><button type="button" data-jh-editor-tab="sound">Add sound</button><button type="button" data-jh-editor-tab="settings">Settings</button></div><section class="jh-editor-panel" data-jh-editor-panel="details"><label>Video title<input id="jh-short-title" maxlength="180" placeholder="Give your Short a title"></label><label>Caption<textarea id="jh-short-caption" maxlength="2000" placeholder="Tell people what your video is about…"></textarea></label><label>Cover text<input id="jh-short-cover-text" maxlength="70" placeholder="Optional text shown over the preview"></label><p class="jh-editor-tip">Cover text is shown as an on-screen preview and saved with your post details; it is not permanently burned into the video file yet.</p><label>Location<input id="jh-short-location" maxlength="120" placeholder="Add a place or location"></label><p class="jh-note">Location is optional. Only add a place you are comfortable sharing publicly.</p></section><section class="jh-editor-panel" data-jh-editor-panel="text" hidden><label>Hashtags<input id="jh-short-hashtags" maxlength="500" placeholder="#JOYHUb #Comedy #Music"></label><label>Mentions<input id="jh-short-mentions" maxlength="500" placeholder="@creator1 @creator2"></label><div class="jh-editor-tip">Use #hashtags to help people discover your post and @mentions to refer to creators. Make sure mentions are accurate and respectful.</div></section><section class="jh-editor-panel" data-jh-editor-panel="sound" hidden><label>Add a sound or music file<input id="jh-short-sound" type="file" accept="audio/mpeg,audio/mp4,audio/aac,audio/ogg,audio/wav,audio/webm"></label><audio id="jh-short-sound-preview" controls preload="none" hidden></audio><p class="jh-editor-tip">You can attach a sound file and preview it here. It is stored as a separate sound track; this browser editor does not mix it into the video file. Only upload music you own or have permission to use.</p></section><section class="jh-editor-panel" data-jh-editor-panel="settings" hidden><label>Who can watch this video<select id="jh-short-audience"><option value="public">Public — everyone</option><option value="private">Private — only you</option></select></label><div class="jh-editor-toggle"><span><b>Allow comments</b><small>Let viewers comment on this Short.</small></span><input id="jh-short-comments" type="checkbox" checked></div><div class="jh-editor-toggle"><span><b>Allow downloads</b><small>Let viewers save a copy where supported.</small></span><input id="jh-short-downloads" type="checkbox"></div><div class="jh-editor-toggle"><span><b>Allow Duet</b><small>Allow eligible creators to make a side-by-side response.</small></span><input id="jh-short-duet" type="checkbox" checked></div><div class="jh-editor-toggle"><span><b>Allow Stitch</b><small>Allow eligible creators to use a clip in a response.</small></span><input id="jh-short-stitch" type="checkbox" checked></div><div class="jh-editor-toggle"><span><b>Branded content</b><small>Declare a paid promotion or brand partnership.</small></span><input id="jh-short-branded" type="checkbox"></div><div class="jh-editor-toggle"><span><b>AI-generated or altered</b><small>Declare realistic AI-generated or materially altered media.</small></span><input id="jh-short-ai" type="checkbox"></div><div class="jh-editor-tip">Public and private visibility are enforced by the file and post permissions. Comment, download, Duet and Stitch preferences are saved with the post; the matching enforcement controls still need to be connected to the viewer and moderation systems.</div></section><div class="jh-editor-actions"><button type="button" class="jh-editor-draft" id="jh-short-save-draft">Save draft</button><button type="button" class="channel-submit" id="jh-short-publish">Publish Short</button></div><p class="jh-note" id="jh-short-status" aria-live="polite">Choose a video to begin. Maximum video size: 50 MB.</p></div>';
  document.body.appendChild(modal);
  const $=sel=>modal.querySelector(sel), file=$('#jh-short-file'), video=$('#jh-short-preview'), sound=$('#jh-short-sound'), audio=$('#jh-short-sound-preview');
  let videoUrl=null,soundUrl=null;
  const close=()=>{try{video.pause();audio.pause();if(videoUrl)URL.revokeObjectURL(videoUrl);if(soundUrl)URL.revokeObjectURL(soundUrl)}catch(e){}modal.remove()};
  $('.jh-modal-close').onclick=close;
  modal.querySelectorAll('[data-jh-editor-tab]').forEach(b=>b.onclick=()=>{modal.querySelectorAll('[data-jh-editor-tab]').forEach(x=>x.classList.toggle('active',x===b));modal.querySelectorAll('[data-jh-editor-panel]').forEach(x=>x.hidden=x.dataset.jhEditorPanel!==b.dataset.jhEditorTab)});
  file.onchange=()=>{const f=file.files?.[0];if(!f)return;if(!f.type.startsWith('video/')){$('#jh-short-status').textContent='Please choose a video file.';file.value='';return;}if(f.size>50000000){$('#jh-short-status').textContent='Video is larger than 50 MB. Choose a smaller file.';file.value='';return;}if(videoUrl)URL.revokeObjectURL(videoUrl);videoUrl=URL.createObjectURL(f);video.src=videoUrl;$('#jh-short-preview-wrap').hidden=false;$('#jh-short-file-name').textContent=f.name+' · '+(f.size/1024/1024).toFixed(1)+' MB';$('#jh-short-status').textContent='Preview your video, add details and review publishing settings.';};
  $('#jh-short-cover-text').oninput=e=>{$('#jh-short-overlay').textContent=e.target.value;};
  sound.onchange=()=>{const f=sound.files?.[0];if(!f)return;if(!f.type.startsWith('audio/')){$('#jh-short-status').textContent='Please choose an audio file.';sound.value='';return;}if(f.size>20000000){$('#jh-short-status').textContent='Sound file is larger than 20 MB.';sound.value='';return;}if(soundUrl)URL.revokeObjectURL(soundUrl);soundUrl=URL.createObjectURL(f);audio.src=soundUrl;audio.hidden=false;audio.load();};
  $('#jh-short-save-draft').onclick=()=>{const f=file.files?.[0];if(!f){$('#jh-short-status').textContent='Choose a video before saving a draft.';return;}const draft={title:$('#jh-short-title').value,caption:$('#jh-short-caption').value,hashtags:$('#jh-short-hashtags').value,mentions:$('#jh-short-mentions').value,location:$('#jh-short-location').value,coverText:$('#jh-short-cover-text').value,audience:$('#jh-short-audience').value,comments:$('#jh-short-comments').checked,downloads:$('#jh-short-downloads').checked,duet:$('#jh-short-duet').checked,stitch:$('#jh-short-stitch').checked,branded:$('#jh-short-branded').checked,ai:$('#jh-short-ai').checked,fileName:f.name,savedAt:new Date().toISOString()};try{localStorage.setItem('joyhub-short-draft',JSON.stringify(draft));$('#jh-short-status').textContent='Draft details saved on this device. The video file itself has not been uploaded.';}catch(e){$('#jh-short-status').textContent='Could not save this draft on the device.';}};
  $('#jh-short-publish').onclick=async()=>{const b=$('#jh-short-publish'),status=$('#jh-short-status'),f=file.files?.[0],sf=sound.files?.[0];if(!f){status.textContent='Choose a video first.';return;}if(f.size>50000000){status.textContent='Video is larger than 50 MB.';return;}const meta={hashtags:$('#jh-short-hashtags').value.trim(),mentions:$('#jh-short-mentions').value.trim(),location:$('#jh-short-location').value.trim(),cover_text:$('#jh-short-cover-text').value.trim(),audience:$('#jh-short-audience').value,allow_comments:$('#jh-short-comments').checked,allow_downloads:$('#jh-short-downloads').checked,allow_duet:$('#jh-short-duet').checked,allow_stitch:$('#jh-short-stitch').checked,branded_content:$('#jh-short-branded').checked,ai_generated:$('#jh-short-ai').checked};b.disabled=true;status.textContent='Uploading your video…';try{await uploadShort(f,$('#jh-short-title').value.trim(),$('#jh-short-caption').value.trim(),meta,sf);try{localStorage.removeItem('joyhub-short-draft')}catch(e){}close();toast('Your Short has been published.');}catch(e){status.textContent=e.message||'Publishing failed. Please try again.';b.disabled=false;}};
}function openGiftPanel(postId){
  const old=document.querySelector(".jh-gift-modal");old?.remove();
  const modal=document.createElement("div");modal.className="jh-modal jh-gift-modal";modal.innerHTML='<div class="jh-modal-card"><button class="jh-modal-close" aria-label="Close">×</button><h2>Send a gift</h2><p>Choose a gift for this creator.</p><div class="jh-gift-balance"><small>YOUR J COIN BALANCE</small><strong>Not connected</strong><span>Coin wallet funding and secure transfers are not live yet.</span></div><div class="jh-gift-grid">'+[['💗','Big Heart','1,000'],['🦁','Lion','5,000'],['🏍️','Motorcycle','10,000'],['🚗','Car','50,000'],['✈️','Aeroplane','100,000'],['🪙📦💥','Breaking Coin Box','1,000,000']].map(g=>'<div class="jh-gift-option"><span>'+g[0]+'</span><b>'+g[1]+'</b><small>'+g[2]+' J Coins</small><button disabled>Coming soon</button></div>').join('')+'</div><p class="jh-note">Gifts are shown here, but sending is disabled until real wallet funding, creator credits and transaction records are connected.</p></div>';document.body.appendChild(modal);modal.querySelector(".jh-modal-close").onclick=()=>modal.remove();
}
const jhChooserStyle=document.createElement("style");jhChooserStyle.textContent="\n.jh-upload-choice{display:flex;align-items:center;gap:13px;width:100%;padding:15px;margin:10px 0;border:1px solid var(--line);border-radius:14px;background:var(--bg);color:var(--ink);text-align:left}.jh-upload-choice>span:first-child{width:42px;height:42px;flex:0 0 42px;display:grid;place-items:center;border-radius:12px;background:var(--purple-soft);font-size:21px}.jh-upload-choice>span:nth-child(2){flex:1}.jh-upload-choice b,.jh-upload-choice small{display:block}.jh-upload-choice b{font-size:13px}.jh-upload-choice small{font-size:10px;color:var(--muted);line-height:1.45;margin-top:4px}.jh-upload-choice>strong{font-size:23px;color:var(--muted)}\n";document.head.append(jhChooserStyle);
const jhEditorStyle=document.createElement("style");jhEditorStyle.id="jh-short-editor-style";jhEditorStyle.textContent=`
  .jh-short-editor{padding:18px;max-height:94vh!important}.jh-editor-kicker{font-size:10px;letter-spacing:1.5px;font-weight:900;color:#c12c61;margin:2px 0 8px}.jh-short-editor h2{margin:0 0 6px}.jh-editor-file{display:flex!important;align-items:center;justify-content:center;gap:10px;padding:13px;border:1px dashed var(--purple);border-radius:12px;background:var(--bg);color:var(--ink)!important;font-weight:800!important}.jh-editor-file input{max-width:65%;font-size:11px}.jh-short-preview-wrap{position:relative;margin:12px 0;background:#08060b;border-radius:14px;overflow:hidden;max-height:55vh}.jh-short-preview-wrap video{display:block;width:100%;max-height:55vh;object-fit:contain}.jh-editor-file-name{padding:8px 10px;color:#fff;background:#16101ddd;font-size:11px}.jh-short-overlay{position:absolute;left:8%;right:8%;top:38%;text-align:center;color:white;font-size:clamp(19px,5vw,32px);font-weight:900;text-shadow:0 2px 5px #000,0 0 12px #000;pointer-events:none}.jh-editor-tabs{display:flex;gap:5px;overflow-x:auto;margin:15px 0 8px;padding-bottom:4px}.jh-editor-tabs button{flex:0 0 auto;border:1px solid var(--line);background:var(--bg);color:var(--ink);border-radius:20px;padding:8px 12px;font-size:11px;font-weight:800}.jh-editor-tabs button.active{background:linear-gradient(120deg,#c12c61,#8e5be8);color:#fff;border-color:transparent}.jh-editor-panel label{display:block;font-size:12px;margin:11px 0;color:var(--muted)}.jh-editor-panel input:not([type=checkbox]),.jh-editor-panel textarea,.jh-editor-panel select{display:block;width:100%;margin-top:6px;padding:11px;border:1px solid var(--line);border-radius:10px;background:var(--bg);color:var(--ink);font:inherit}.jh-editor-panel textarea{min-height:82px}.jh-editor-toggle{display:flex;align-items:center;justify-content:space-between;gap:12px;padding:11px 0;border-bottom:1px solid var(--line)}.jh-editor-toggle b,.jh-editor-toggle small{display:block}.jh-editor-toggle b{font-size:12px}.jh-editor-toggle small{font-size:10px;color:var(--muted);margin-top:3px}.jh-editor-toggle input{width:19px;height:19px;accent-color:var(--purple)}.jh-editor-tip{padding:10px;border-radius:10px;background:var(--bg);color:var(--muted);font-size:10px;line-height:1.55;margin:10px 0}.jh-editor-actions{display:grid;grid-template-columns:1fr 1.3fr;gap:9px;margin-top:16px}.jh-editor-actions button{min-height:43px;border-radius:11px;font-weight:850}.jh-editor-draft{border:1px solid var(--line);background:var(--bg);color:var(--ink)}
`;document.head.appendChild(jhEditorStyle);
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
  const gift=e.target.closest("[data-short-gift]");
  if(gift){e.preventDefault();e.stopImmediatePropagation();openGiftPanel(gift.dataset.shortGift);}
  const create=e.target.closest("#top-create");
  if(create){e.preventDefault();e.stopImmediatePropagation();if(!state.user){await signedIn();}if(state.user){openUploadChooser();}}
},{capture:true});
document.addEventListener("input",e=>{if(e.target.id==="search"&&document.body.dataset.jhPage&&document.body.dataset.jhPage!=="Home")e.stopImmediatePropagation();},true);
// Authentication is requested only when a protected action is used; public pages remain browsable.


// JOYHUB REAL CHAT + NOTIFICATIONS (Appwrite)
const jhMsgStyle = document.createElement("style");
jhMsgStyle.id="jh-messaging-styles";
jhMsgStyle.textContent=`
.jhm-overlay{position:fixed;inset:0;z-index:15000;background:#100b16;color:#faf5ff;display:none;flex-direction:column}
.jhm-overlay.open{display:flex}.jhm-head{height:60px;flex:0 0 60px;display:flex;align-items:center;gap:12px;padding:0 14px;border-bottom:1px solid #49304f;background:#201326}
.jhm-back{width:38px;height:38px;border:1px solid #49304f;border-radius:50%;background:#100b16;color:#fff;font-size:20px}
.jhm-head h2{font-size:18px;margin:0;flex:1}.jhm-content{flex:1;min-height:0;overflow:auto;padding:14px}.jhm-tabs{display:grid;grid-template-columns:repeat(4,1fr);gap:5px;margin:0 0 13px;padding:5px;background:#201326;border-radius:13px;position:sticky;top:0;z-index:2}.jhm-tab{border:0;border-radius:9px;padding:10px 3px;background:transparent;color:#b9a9c5;font-size:12px;font-weight:800}.jhm-tab span{display:block;font-size:18px;margin-bottom:3px}.jhm-tab.active{background:linear-gradient(120deg,#8e285b,#603b91);color:#fff}
.jhm-search,.jhm-compose input{width:100%;height:44px;padding:0 14px;border-radius:13px;border:1px solid #49304f;background:#201326;color:#fff;font:inherit;outline:none}
.jhm-row{padding:13px;border:1px solid #49304f;background:#201326;border-radius:14px;margin:9px 0;display:flex;align-items:center;gap:11px;color:#fff;width:100%;text-align:left}
.jhm-avatar{width:42px;height:42px;flex:0 0 42px;border-radius:50%;display:grid;place-items:center;background:linear-gradient(135deg,#c12c61,#8e5be8);font-weight:900}
.jhm-copy{min-width:0;flex:1}.jhm-copy b,.jhm-copy small{display:block;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}.jhm-copy small{color:#b9a9c5;font-size:11px;margin-top:4px}
.jhm-empty{padding:28px 14px;text-align:center;color:#b9a9c5;line-height:1.6}
.jhm-chatlog{display:flex;flex-direction:column;gap:9px;padding-bottom:14px}
.jhm-bubble{max-width:82%;padding:10px 13px;border-radius:16px;background:#291d33;align-self:flex-start;overflow-wrap:anywhere}
.jhm-bubble.mine{align-self:flex-end;background:linear-gradient(120deg,#8e285b,#603b91)}
.jhm-bubble small{display:block;font-size:9px;opacity:.72;margin-top:5px;text-align:right}
.jhm-compose{display:flex;gap:8px;padding:10px 12px calc(12px + env(safe-area-inset-bottom));border-top:1px solid #49304f;background:#201326}
.jhm-compose input{flex:1;min-width:0}.jhm-send{border:0;border-radius:13px;padding:0 17px;background:linear-gradient(120deg,#c12c61,#8e5be8);color:#fff;font-weight:800}
.jhm-result{width:100%;text-align:left}.jhm-unread{width:9px;height:9px;border-radius:50%;background:#c12c61}
.jh-notify-dot{display:none}.jh-notify-dot.active{display:block}
`;
document.head.appendChild(jhmMsgStyle);
let jhmUser=null,jhmProfile=null,jhmSelected=null,jhmPoll=null,jhmProfiles=[];
const jhmEsc=v=>String(v??"").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
const jhmPerms=(ids)=>[...new Set(ids)].flatMap(id=>[Permission.read(Role.user(id)),Permission.update(Role.user(id))]);
window.joyhubOpenChat = kind => jhmOpen(kind === "notifications" ? "notifications" : "chat");
document.addEventListener("click",e=>{
 const chat=e.target.closest("#short-inbox");if(chat){e.preventDefault();e.stopImmediatePropagation();jhmOpen("chat");return}
 const note=e.target.closest("#short-notifications");if(note){e.preventDefault();e.stopImmediatePropagation();jhmOpen("notifications");return}
},true);
function jhmEnsureOverlay(){
 let el=document.getElementById("jhm-overlay");if(el)return el;
 el=document.createElement("section");el.id="jhm-overlay";el.className="jhm-overlay";el.innerHTML='<header class="jhm-head"><button class="jhm-back" id="jhm-back" aria-label="Back">‹</button><h2 id="jhm-title">Chat</h2><button class="jhm-back" id="jhm-new" aria-label="New chat">＋</button></header><div class="jhm-content" id="jhm-content"></div><form class="jhm-compose" id="jhm-compose" hidden><input id="jhm-message" maxlength="4000" placeholder="Write a message…" autocomplete="off"><button class="jhm-send" type="submit">Send</button></form>';
 document.body.appendChild(el);
 el.querySelector("#jhm-back").onclick=()=>{if(jhmSelected){jhmSelected=null;jhmRenderInbox("Friends")}else jhmClose()};
 el.querySelector("#jhm-new").onclick=()=>jhmRenderNew();
 el.querySelector("#jhm-compose").onsubmit=jhmSendMessage;
 return el;
}
function jhmClose(){const el=document.getElementById("jhm-overlay");el?.classList.remove("open");if(jhmPoll){clearInterval(jhmPoll);jhmPoll=null}jhmSelected=null}
async function jhmInit(){
 jhmUser=await signedIn();if(!jhmUser)return false;
 try{
  const r=await tables.listRows({databaseId:DB,tableId:"profiles",queries:[Query.equal("user_id",jhmUser.$id),Query.limit(1)]});
  jhmProfile=r.rows?.[0]||null;
  if(!jhmProfile){
   const base=(jhmUser.name||"member").toLowerCase().replace(/[^a-z0-9]/g,"").slice(0,24)||"member";
   const handle=base+"_"+jhmUser.$id.slice(-6).toLowerCase();
   jhmProfile=await tables.createRow({databaseId:DB,tableId:"profiles",rowId:ID.unique(),data:{user_id:jhmUser.$id,handle,display_name:jhmUser.name||"JOYHUb member",bio:"",followers_count:0,created_at:new Date().toISOString()},permissions:[Permission.read(Role.users()),Permission.update(Role.user(jhmUser.$id)),Permission.delete(Role.user(jhmUser.$id))]});
  }
  return true;
 }catch(e){toast("Chat setup could not access your profile: "+(e.message||"Please try again."));return false}
}
async function jhmOpen(kind){
 const el=jhmEnsureOverlay(),body=el.querySelector("#jhm-content"),form=el.querySelector("#jhm-compose");
 el.classList.add("open");
 if(jhmPoll){clearInterval(jhmPoll);jhmPoll=null}
 el.querySelector("#jhm-title").textContent=kind==="notifications"?"Notifications":"Chat";
 form.hidden=true;
 body.innerHTML='<div class="jhm-empty">Checking your JOYHUb account…</div>';
 try{jhmUser=await account.get();}
 catch{
  body.innerHTML='<div class="jhm-empty"><div style="font-size:38px">'+(kind==="notifications"?'🔔':'💬')+'</div><b>'+(kind==="notifications"?'Your notifications':'Your private chats')+'</b><p>Sign in to your JOYHUb account to view '+(kind==="notifications"?'notifications':'messages')+' and use this feature.</p><button class="jhm-send" id="jhm-login" type="button">Sign in to JOYHUb</button></div>';
  body.querySelector("#jhm-login").onclick=()=>{jhmClose();document.querySelector("#joyhub-auth-gate")?.classList.add("visible")};
  return;
 }
 if(!await jhmInit()){
  body.innerHTML='<div class="jhm-empty">Your account could not be prepared for '+(kind==="notifications"?'notifications':'chat')+'. Please close this panel and try again.</div>';
  return;
 }
 if(kind==="notifications"){await jhmRenderNotifications();return}
 await jhmRenderInbox("Friends");
 jhmPoll=setInterval(()=>{if(el.classList.contains("open")){if(jhmSelected)jhmRenderConversation(jhmSelected,true);else jhmRenderInbox("Friends",true)}},6000);
}
async function jhmRenderInbox(tab="Friends",quiet=false){
 const el=jhmEnsureOverlay(),body=el.querySelector("#jhm-content"),form=el.querySelector("#jhm-compose");
 el.querySelector("#jhm-title").textContent="Chat";form.hidden=true;
 const tabs='<div class="jhm-tabs">'+[['Unread','✉'],['Read','✓'],['Friends','♧'],['Calls','☎']].map(([name,ico])=>'<button type="button" class="jhm-tab '+(tab===name?'active':'')+'" data-jhm-tab="'+name+'"><span>'+ico+'</span>'+name+'</button>').join("")+'</div>';
 const search='<input class="jhm-search" id="jhm-friend-search" placeholder="Search friends…" autocomplete="off">';
 if(!quiet)body.innerHTML=tabs+(tab==="Friends"?search:"")+'<div id="jhm-list"><div class="jhm-empty">Loading…</div></div>';
 else {const existing=body.querySelector(".jhm-tabs");if(existing)existing.outerHTML=tabs;}
 body.querySelectorAll("[data-jhm-tab]").forEach(b=>b.onclick=()=>jhmRenderInbox(b.dataset.jhmTab));
 if(tab==="Calls"){
  body.querySelector("#jhm-list").innerHTML='<div class="jhm-empty"><div style="font-size:42px">☎</div><b>Calls</b><p>Your call history will appear here. Voice and video calling need a separate secure calling connection, which is not yet configured.</p></div>';
  return;
 }
 try{
  const [mr,pr]=await Promise.all([
   tables.listRows({databaseId:DB,tableId:"joyhub_messages",queries:[Query.orderDesc("created_at"),Query.limit(200)]}),
   tables.listRows({databaseId:DB,tableId:"profiles",queries:[Query.limit(500)]})
  ]);
  const messages=(mr.rows||[]).filter(x=>x.sender_id===jhmUser.$id||x.recipient_id===jhmUser.$id);
  jhmProfiles=pr.rows||[];
  const byId=new Map(jhmProfiles.map(p=>[p.user_id,p]));
  // Do not depend on the follows table here: its current permissions are private.
  // The chat directory uses visible JOYHUb profiles, while messages remain private to their two participants.
  const friendIds=new Set(jhmProfiles.map(p=>p.user_id).filter(id=>id&&id!==jhmUser.$id));
  const latest=new Map();
  messages.forEach(m=>{const other=m.sender_id===jhmUser.$id?m.recipient_id:m.sender_id;if(!latest.has(other))latest.set(other,m)});
  let items=[];
  if(tab==="Friends"){
   items=[...friendIds].filter(id=>id&&id!==jhmUser.$id).map(id=>({id,p:byId.get(id),msg:latest.get(id)}));
  }else{
   const grouped=new Map();
   messages.forEach(m=>{const other=m.sender_id===jhmUser.$id?m.recipient_id:m.sender_id;if(!grouped.has(other))grouped.set(other,[]);grouped.get(other).push(m)});
   items=[...grouped.entries()].map(([id,rows])=>({id,p:byId.get(id),msg:rows[0],rows}));
   items=items.filter(x=>tab==="Unread"?x.rows.some(m=>m.sender_id===x.id&&m.recipient_id===jhmUser.$id&&!m.read_at):x.rows.every(m=>m.sender_id===jhmUser.$id||!!m.read_at));
  }
  items.sort((a,b)=>String(b.msg?.created_at||"").localeCompare(String(a.msg?.created_at||"")));
  const render=arr=>{
   const list=body.querySelector("#jhm-list");if(!list)return;
   list.innerHTML=arr.length?arr.map(x=>'<button class="jhm-row" data-jhm-person="'+jhmEsc(x.id)+'"><span class="jhm-avatar">'+jhmEsc((x.p?.display_name||"J").slice(0,1).toUpperCase())+'</span><span class="jhm-copy"><b>'+jhmEsc(x.p?.display_name||"JOYHUb member")+'</b><small>'+jhmEsc(x.p?.handle?"@"+x.p.handle:"Friend")+(x.msg?" · "+jhmEsc(x.msg.body):" · Start a conversation")+'</small></span>'+(x.rows?.some(m=>m.sender_id===x.id&&m.recipient_id===jhmUser.$id&&!m.read_at)?'<i class="jhm-unread"></i>':'')+'</button>').join(""):'<div class="jhm-empty">'+(tab==="Friends"?"Follow someone or get followed to add them to your friends list.":tab==="Unread"?"No unread messages.":"No read conversations yet.")+'</div>';
   list.querySelectorAll("[data-jhm-person]").forEach(b=>b.onclick=()=>jhmRenderConversation(b.dataset.jhmPerson));
  };
  render(items);
  const input=body.querySelector("#jhm-friend-search");if(input)input.oninput=()=>render(items.filter(x=>((x.p?.display_name||"")+" "+(x.p?.handle||"")).toLowerCase().includes(input.value.toLowerCase())));
 }catch(e){body.querySelector("#jhm-list").innerHTML='<div class="jhm-empty">Chat list could not load: '+jhmEsc(e.message)+'</div>'}
}async function jhmRenderNew(){
 const el=jhmEnsureOverlay(),body=el.querySelector("#jhm-content");el.querySelector("#jhm-title").textContent="New chat";el.querySelector("#jhm-compose").hidden=true;
 body.innerHTML='<input class="jhm-search" id="jhm-find" placeholder="Search JOYHUb members by name or username"><div id="jhm-results" class="jhm-empty">Search for a member to start a conversation.</div>';
 const input=body.querySelector("#jhm-find");
 input.oninput=async()=>{
  const q=input.value.trim().toLowerCase(),out=body.querySelector("#jhm-results");if(q.length<2){out.className="jhm-empty";out.textContent="Type at least 2 letters.";return}
  out.className="jhm-empty";out.textContent="Searching members…";
  try{
   const r=await tables.listRows({databaseId:DB,tableId:"profiles",queries:[Query.limit(100)]});
   jhmProfiles=r.rows||[];
   const found=jhmProfiles.filter(p=>p.user_id!==jhmUser.$id&&((p.display_name||"").toLowerCase().includes(q)||(p.handle||"").toLowerCase().includes(q)));
   if(!found.length){out.className="jhm-empty";out.textContent="No matching JOYHUb members found. They may need to create an account first.";return}
   const rel=await tables.listRows({databaseId:DB,tableId:"follows",queries:[Query.equal("follower_id",jhmUser.$id),Query.limit(500)]}).catch(()=>({rows:[]}));
   const following=new Set((rel.rows||[]).map(x=>x.creator_id));
   out.className="";out.innerHTML=found.map(p=>'<div class="jhm-row jhm-result"><span class="jhm-avatar">'+jhmEsc((p.display_name||"J").slice(0,1).toUpperCase())+'</span><span class="jhm-copy"><b>'+jhmEsc(p.display_name)+'</b><small>@'+jhmEsc(p.handle)+'</small></span><button type="button" class="jhm-send" data-jhm-follow="'+jhmEsc(p.user_id)+'">'+(following.has(p.user_id)?"Following":"Follow")+'</button><button type="button" class="jhm-send" data-jhm-start="'+jhmEsc(p.user_id)+'">Message</button></div>').join("");
   out.querySelectorAll("[data-jhm-start]").forEach(b=>b.onclick=()=>jhmRenderConversation(b.dataset.jhmStart));
   out.querySelectorAll("[data-jhm-follow]").forEach(b=>b.onclick=async()=>{
    const id=b.dataset.jhmFollow;if(b.textContent==="Following")return;
    b.disabled=true;
    try{
     await tables.createRow({databaseId:DB,tableId:"follows",rowId:ID.unique(),data:{follower_id:jhmUser.$id,creator_id:id,created_at:new Date().toISOString()},permissions:[Permission.read(Role.any()),Permission.update(Role.user(jhmUser.$id)),Permission.delete(Role.user(jhmUser.$id))]});
     b.textContent="Following";
     try{await tables.createRow({databaseId:DB,tableId:"joyhub_notifications",rowId:ID.unique(),data:{recipient_id:id,actor_id:jhmUser.$id,event_type:"follow",title:"New follower",body:(jhmUser.name||"A JOYHUb member")+" started following you.",target_id:jhmUser.$id,created_at:new Date().toISOString()},permissions:[Permission.read(Role.user(id)),Permission.update(Role.user(id))]})}catch{}
     toast("Following "+(found.find(x=>x.user_id===id)?.display_name||"member")+". They are now in your Friends list.");
    }catch(err){b.disabled=false;toast("Could not follow this member: "+(err.message||"Please try again."))}
   });
  }catch(e){out.className="jhm-empty";out.textContent="Member search is unavailable: "+e.message}
 };
}
async function jhmRenderConversation(otherId,quiet=false){
 const el=jhmEnsureOverlay(),body=el.querySelector("#jhm-content"),form=el.querySelector("#jhm-compose");
 jhmSelected=otherId;form.hidden=false;el.querySelector("#jhm-title").textContent="Conversation";
 if(!quiet)body.innerHTML='<div class="jhm-empty">Loading messages…</div>';
 try{
  const r=await tables.listRows({databaseId:DB,tableId:"joyhub_messages",queries:[Query.orderAsc("created_at"),Query.limit(100)]});
  const rows=(r.rows||[]).filter(x=>(x.sender_id===jhmUser.$id&&x.recipient_id===otherId)||(x.sender_id===otherId&&x.recipient_id===jhmUser.$id));
  const p=jhmProfiles.find(x=>x.user_id===otherId);
  el.querySelector("#jhm-title").textContent=p?.display_name||"JOYHUb chat";
  body.innerHTML='<div class="jhm-chatlog">'+(rows.length?rows.map(m=>'<div class="jhm-bubble '+(m.sender_id===jhmUser.$id?'mine':'')+'">'+jhmEsc(m.body)+'<small>'+new Date(m.created_at).toLocaleString()+(m.sender_id===jhmUser.$id?(m.read_at?' · Read':' · Sent'):'')+'</small></div>').join(""):'<div class="jhm-empty">This is the beginning of your conversation. Say hello.</div>')+'</div>';
  body.scrollTop=body.scrollHeight;
  const unread=rows.filter(m=>m.sender_id===otherId&&!m.read_at);
  for(const m of unread){try{await tables.updateRow({databaseId:DB,tableId:"joyhub_messages",rowId:m.$id,data:{read_at:new Date().toISOString()}})}catch{}}
 }catch(e){body.innerHTML='<div class="jhm-empty">Could not load messages: '+jhmEsc(e.message)+'</div>'}
}
async function jhmSendMessage(e){
 e.preventDefault();const input=document.getElementById("jhm-message"),body=input.value.trim();if(!body||!jhmSelected)return;
 const btn=e.submitter;btn.disabled=true;
 try{
  const now=new Date().toISOString();
  await tables.createRow({databaseId:DB,tableId:"joyhub_messages",rowId:ID.unique(),data:{conversation_id:[jhmUser.$id,jhmSelected].sort().join("_"),sender_id:jhmUser.$id,recipient_id:jhmSelected,body,created_at:now},permissions:jhmPerms([jhmUser.$id,jhmSelected])});
  try{await tables.createRow({databaseId:DB,tableId:"joyhub_notifications",rowId:ID.unique(),data:{recipient_id:jhmSelected,actor_id:jhmUser.$id,event_type:"message",title:"New message",body:(jhmUser.name||"A JOYHUb member")+" sent you a message.",target_id:jhmUser.$id,created_at:now},permissions:[Permission.read(Role.user(jhmSelected)),Permission.update(Role.user(jhmSelected))]})}catch{}
  input.value="";await jhmRenderConversation(jhmSelected);
 }catch(err){toast("Message was not sent: "+(err.message||"Please try again."))}
 finally{btn.disabled=false}
}
async function jhmRenderNotifications(){
 const el=jhmEnsureOverlay(),body=el.querySelector("#jhm-content");el.querySelector("#jhm-title").textContent="Notifications";el.querySelector("#jhm-compose").hidden=true;
 body.innerHTML='<div class="jhm-empty">Loading notifications…</div>';
 try{
  const r=await tables.listRows({databaseId:DB,tableId:"joyhub_notifications",queries:[Query.equal("recipient_id",jhmUser.$id),Query.orderDesc("created_at"),Query.limit(100)]});
  const rows=r.rows||[],unread=rows.filter(x=>!x.read_at).length;
  document.querySelectorAll(".jh-notify-dot").forEach(d=>d.classList.toggle("active",unread>0));
  if(!rows.length){body.innerHTML='<div class="jhm-empty"><div style="font-size:38px">🔔</div><b>You are all caught up</b><p>Likes, follows, messages and JOYHUb announcements will appear here when events happen.</p></div>';return}
  body.innerHTML=rows.map(n=>'<article class="jhm-row" style="opacity:'+(n.read_at?'0.72':'1')+'"><span class="jhm-avatar">'+(n.event_type==="message"?"✉":"🔔")+'</span><span class="jhm-copy"><b>'+jhmEsc(n.title)+'</b><small>'+jhmEsc(n.body||"")+' · '+jhmEsc(new Date(n.created_at).toLocaleString())+'</small></span>'+(n.read_at?'':'<i class="jhm-unread"></i>')+'</article>').join("");
  for(const n of rows.filter(x=>!x.read_at)){try{await tables.updateRow({databaseId:DB,tableId:"joyhub_notifications",rowId:n.$id,data:{read_at:new Date().toISOString()}})}catch{}}
  document.querySelectorAll(".jh-notify-dot").forEach(d=>d.classList.remove("active"));
 }catch(e){body.innerHTML='<div class="jhm-empty">Could not load notifications: '+jhmEsc(e.message)+'</div>'}
}
