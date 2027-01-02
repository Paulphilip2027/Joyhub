(function(){
  const PROJECT="6b1aae58003e3f98611e",DB="gistme_core",ENDPOINT="https://nyc.cloud.appwrite.io/v1";
  let sdk=null,client=null,account=null,tables=null,user=null,profiles=[],messages=[],selected=null,panel=null,poll=null,kind="chat",unsubscribe=null,chatTab="all";
  const esc=v=>String(v??"").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
  function styles(){if(document.getElementById("jh-chat-bridge-style"))return;const s=document.createElement("style");s.id="jh-chat-bridge-style";s.textContent=`
  .jhcb-panel{position:fixed;inset:0;z-index:20050;background:var(--bg,#090a0c);color:var(--ink,#fff);display:flex;flex-direction:column;padding:env(safe-area-inset-top) 0 env(safe-area-inset-bottom);font-family:inherit}
  .jhcb-head{height:60px;flex:none;display:flex;align-items:center;gap:12px;padding:0 15px;background:var(--surface,#17181d);border-bottom:1px solid var(--line,#333)}
  .jhcb-head button{border:0;background:none;color:inherit;font-size:27px;padding:5px 9px}.jhcb-head strong{font-size:18px;flex:1}
  .jhcb-body{padding:14px;overflow:auto;flex:1}.jhcb-search,.jhcb-compose input{width:100%;box-sizing:border-box;padding:13px;border-radius:12px;border:1px solid var(--line,#444);background:var(--surface,#17181d);color:inherit;font:inherit}
  .jhcb-row{display:flex;align-items:center;gap:12px;width:100%;padding:13px 4px;border:0;border-bottom:1px solid var(--line,#333);background:transparent;color:inherit;text-align:left}
  .jhcb-avatar{width:42px;height:42px;flex:none;border-radius:50%;display:grid;place-items:center;background:linear-gradient(135deg,#c12c61,#8e5be8);font-weight:800;color:#fff}
  .jhcb-copy{min-width:0;flex:1}.jhcb-copy b,.jhcb-copy small{display:block}.jhcb-copy small{color:var(--muted,#aaa);font-size:12px;margin-top:4px;overflow-wrap:anywhere}
  .jhcb-empty{padding:28px 12px;text-align:center;color:var(--muted,#aaa)}.jhcb-bubble{max-width:84%;width:max-content;margin:10px 0;padding:11px 13px;border-radius:15px;background:var(--surface,#222);overflow-wrap:anywhere}.jhcb-bubble.mine{margin-left:auto;background:#57234a}.jhcb-bubble small{display:block;margin-top:5px;font-size:10px;opacity:.7}.jhcb-unread{display:inline-grid;place-items:center;min-width:20px;height:20px;padding:0 6px;border-radius:20px;background:#c12c61;color:#fff;font-size:11px;font-weight:800}.jhcb-seen{color:#d7a7ff}
  .jhcb-compose{display:flex;gap:8px;padding:10px;border-top:1px solid var(--line,#333)}.jhcb-compose input{flex:1;min-width:0}.jhcb-compose button,.jhcb-primary{border:0;border-radius:12px;padding:0 17px;background:linear-gradient(120deg,#c12c61,#8e5be8);color:white;font-weight:800}
  .jhcb-back{border:0;background:none;color:inherit;padding:8px 0;font-weight:700}.jhcb-tabs{display:flex;gap:8px;padding:10px 0;overflow:auto}.jhcb-tabs button{flex:none;border:1px solid var(--line,#444);border-radius:22px;padding:8px 14px;background:var(--surface,#17181d);color:inherit}.jhcb-tabs button.active{background:linear-gradient(120deg,#a72b62,#7045b7);border-color:transparent;color:#fff}.jhcb-callbar{display:flex;gap:9px;padding:2px 0 12px}.jhcb-callbar button{flex:1;border:1px solid var(--line,#444);border-radius:12px;padding:10px 6px;background:var(--surface,#17181d);color:inherit;font-weight:700}.jhcb-callnote{margin:12px 0;padding:14px;border:1px solid var(--line,#444);border-radius:13px;background:var(--surface,#17181d);color:var(--muted,#aaa);font-size:13px}
  `;document.head.appendChild(s)}
  async function init(){if(tables&&user)return true;try{sdk=await import("https://esm.sh/appwrite@17.0.0");client=new sdk.Client().setEndpoint(ENDPOINT).setProject(PROJECT);account=new sdk.Account(client);}catch(e){throw new Error("JOYHUb chat could not load its secure connection. Reload the app and try again.");}try{user=await account.get();}catch(e){user=null;return false;}try{tables=new sdk.TablesDB(client);if(unsubscribe)unsubscribe();unsubscribe=client.subscribe(["databases.gistme_core.tables.joyhub_messages.rows","databases.gistme_core.tables.joyhub_notifications.rows"],({payload})=>{const row=payload||{};if(kind==="notifications"&&panel&&row.recipient_user_id===user.$id)loadNotifications();if(kind==="chat"&&panel&&(row.sender_id===user.$id||row.recipient_id===user.$id)){if(selected&&(row.sender_id===selected||row.recipient_id===selected))loadConversation(true);else if(!selected)loadContacts(true)}});const existing=await tables.listRows({databaseId:DB,tableId:"joyhub_profiles",queries:[sdk.Query.equal("user_id",user.$id),sdk.Query.limit(1)]});if(!(existing.rows||[]).length){await tables.createRow({databaseId:DB,tableId:"joyhub_profiles",rowId:sdk.ID.unique(),data:{user_id:user.$id,display_name:user.name||"JOYHUb member",account_type:"viewer",account_status:"active",created_at:new Date().toISOString()},permissions:[sdk.Permission.read(sdk.Role.users()),sdk.Permission.update(sdk.Role.user(user.$id)),sdk.Permission.delete(sdk.Role.user(user.$id))]});}return true;}catch(e){console.error("JOYHUb chat data service failed",e);throw new Error("You are signed in to JOYHUb, but the chat service could not connect to its message database. Your account is still signed in. Please try again shortly.");}}
  function ensure(){styles();if(panel)return panel;panel=document.createElement("section");panel.className="jhcb-panel";panel.innerHTML='<header class="jhcb-head"><button id="jhcb-close" aria-label="Close">‹</button><strong id="jhcb-title">Chat</strong><button id="jhcb-refresh" aria-label="Refresh">↻</button></header><div class="jhcb-body" id="jhcb-body"></div>';document.body.appendChild(panel);panel.querySelector("#jhcb-close").onclick=close;panel.querySelector("#jhcb-refresh").onclick=()=>kind==="notifications"?loadNotifications():selected?loadConversation():loadContacts();return panel}
  function close(){if(poll){clearInterval(poll);poll=null}if(unsubscribe){unsubscribe();unsubscribe=null}panel?.remove();panel=null;selected=null}
  function callNotice(type){
    const label=type==="video"?"Video calling":"Voice calling";
    const b=panel?.querySelector("#jhcb-body");
    if(!b)return;
    let note=b.querySelector(".jhcb-callnote");
    if(!note){note=document.createElement("div");note.className="jhcb-callnote";b.prepend(note)}
    note.textContent=label+" is not connected yet. JOYHUb needs a live-call signalling and media service before calls can be placed. No call has been started.";
  }
  function authPrompt(){const p=ensure(),b=p.querySelector("#jhcb-body");b.innerHTML='<div class="jhcb-empty"><div style="font-size:42px">🔐</div><b>Sign in to use JOYHUb '+(kind==="notifications"?"Notifications":"Chat")+'</b><p>Your messages and alerts are private to your account.</p><button class="jhcb-primary" id="jhcb-login" style="padding:13px 20px">Sign in to JOYHUb</button></div>';b.querySelector("#jhcb-login").onclick=()=>{close();document.querySelector("#joyhub-auth-gate")?.classList.add("visible")}}
  async function digestPin(pin,salt){const enc=new TextEncoder();const key=await crypto.subtle.importKey("raw",enc.encode(pin),"PBKDF2",false,["deriveBits"]);const bits=await crypto.subtle.deriveBits({name:"PBKDF2",salt:enc.encode(salt),iterations:150000,hash:"SHA-256"},key,256);return [...new Uint8Array(bits)].map(x=>x.toString(16).padStart(2,"0")).join("")}
  async function savePinState(prefs){await account.updatePrefs({...prefs})}
  async function privacyGate(){
    const prefs=await account.getPrefs();
    const pinHash=prefs.joyhub_chat_pin_hash||"";
    const salt=prefs.joyhub_chat_pin_salt||"";
    const skipped=prefs.joyhub_chat_pin_skipped===true;
    if(!pinHash&&!skipped){
      const b=panel.querySelector("#jhcb-body");
      b.innerHTML='<div class="jhcb-empty"><div style="font-size:34px">🔒</div><b>Protect your private chats</b><p>Create a 6-digit Chat PIN to add a privacy check before opening your chats on this JOYHUb account. You can also skip and use Chat without a PIN.</p><input id="jhcb-pin-new" inputmode="numeric" maxlength="6" autocomplete="new-password" placeholder="Create 6-digit PIN" style="display:block;width:100%;max-width:260px;margin:16px auto;padding:14px;border-radius:12px;border:1px solid var(--line,#444);background:var(--surface,#17181d);color:inherit;text-align:center;font-size:22px;letter-spacing:8px"><input id="jhcb-pin-confirm" inputmode="numeric" maxlength="6" autocomplete="new-password" placeholder="Confirm PIN" style="display:block;width:100%;max-width:260px;margin:10px auto;padding:14px;border-radius:12px;border:1px solid var(--line,#444);background:var(--surface,#17181d);color:inherit;text-align:center;font-size:22px;letter-spacing:8px"><p id="jhcb-pin-error" role="alert"></p><button class="jhcb-primary" id="jhcb-pin-save" style="padding:13px 22px">Set Chat PIN</button> <button id="jhcb-pin-skip" style="padding:12px;border:1px solid var(--line,#444);border-radius:12px;background:transparent;color:inherit">Skip for now</button></div>';
      b.querySelector("#jhcb-pin-save").onclick=async()=>{const p=b.querySelector("#jhcb-pin-new").value.trim(),q=b.querySelector("#jhcb-pin-confirm").value.trim(),err=b.querySelector("#jhcb-pin-error");if(!/^\d{6}$/.test(p)){err.textContent="Enter exactly 6 digits.";return}if(p!==q){err.textContent="The PINs do not match.";return}const saltBytes=new Uint8Array(16);crypto.getRandomValues(saltBytes);const s=[...saltBytes].map(x=>x.toString(16).padStart(2,"0")).join("");try{const h=await digestPin(p,s);await savePinState({...prefs,joyhub_chat_pin_hash:h,joyhub_chat_pin_salt:s,joyhub_chat_pin_skipped:false});await continueAfterPrivacy()}catch(e){err.textContent="Could not save your PIN. Please try again.";console.error(e)}};
      b.querySelector("#jhcb-pin-skip").onclick=async()=>{try{await savePinState({...prefs,joyhub_chat_pin_skipped:true});await continueAfterPrivacy()}catch(e){b.querySelector("#jhcb-pin-error").textContent="Could not save this choice. Please try again."}};
      return false;
    }
    if(pinHash){
      const b=panel.querySelector("#jhcb-body");
      b.innerHTML='<div class="jhcb-empty"><div style="font-size:34px">🔐</div><b>Enter your Chat PIN</b><p>Your JOYHUb account is already signed in. This PIN only protects access to your private chats.</p><input id="jhcb-pin-entry" type="password" inputmode="numeric" maxlength="6" autocomplete="current-password" placeholder="6-digit Chat PIN" style="display:block;width:100%;max-width:260px;margin:16px auto;padding:14px;border-radius:12px;border:1px solid var(--line,#444);background:var(--surface,#17181d);color:inherit;text-align:center;font-size:22px;letter-spacing:8px"><p id="jhcb-pin-error" role="alert"></p><button class="jhcb-primary" id="jhcb-pin-unlock" style="padding:13px 22px">Unlock Chat</button></div>';
      const unlock=async()=>{const p=b.querySelector("#jhcb-pin-entry").value.trim(),err=b.querySelector("#jhcb-pin-error");if(!/^\d{6}$/.test(p)){err.textContent="Enter your 6-digit PIN.";return}try{if(await digestPin(p,salt)!==pinHash){err.textContent="That PIN is incorrect. Try again.";return}await continueAfterPrivacy()}catch(e){err.textContent="Could not verify PIN. Please try again."}};
      b.querySelector("#jhcb-pin-unlock").onclick=unlock;b.querySelector("#jhcb-pin-entry").onkeydown=e=>{if(e.key==="Enter")unlock()};return false;
    }
    return true;
  }
  async function continueAfterPrivacy(){if(kind==="notifications"){await loadNotifications();poll=setInterval(()=>{if(panel&&kind==="notifications")loadNotifications()},12000)}else{await loadContacts();poll=setInterval(()=>{if(panel&&kind==="chat"){if(selected)loadConversation(true);else loadContacts(true)}},8000)}}
  async function open(next){kind=next==="notifications"?"notifications":"chat";selected=null;const p=ensure();p.querySelector(".jhcb-compose")?.remove();p.querySelector("#jhcb-title").textContent=kind==="notifications"?"Notifications":"Chat";p.querySelector("#jhcb-body").innerHTML='<div class="jhcb-empty">Connecting securely…</div>';if(poll){clearInterval(poll);poll=null}try{if(!await init()){authPrompt();return}if(kind==="chat"&&!await privacyGate())return;if(kind==="notifications"){await loadNotifications();poll=setInterval(()=>{if(panel&&kind==="notifications")loadNotifications()},12000)}else{await loadContacts();poll=setInterval(()=>{if(panel&&kind==="chat"){if(selected)loadConversation(true);else loadContacts(true)}},8000)}}catch(e){const b=panel?.querySelector("#jhcb-body");if(b)b.innerHTML='<div class="jhcb-empty"><b>JOYHUb Chat is temporarily unavailable</b><p>'+esc(e.message||"Please try again shortly.")+'</p><button class="jhcb-primary" id="jhcb-retry" style="padding:12px 18px">Try again</button></div>';b?.querySelector("#jhcb-retry")?.addEventListener("click",()=>open(kind));}}
  async function loadContacts(quiet){
    const b=panel?.querySelector("#jhcb-body");
    if(!b)return;
    panel?.querySelector(".jhcb-compose")?.remove();
    if(!quiet)b.innerHTML='<div class="jhcb-empty">Loading people and conversations…</div>';
    try{
      const results=await Promise.all([
        tables.listRows({databaseId:DB,tableId:"joyhub_profiles",queries:[sdk.Query.limit(200)]}),
        tables.listRows({databaseId:DB,tableId:"joyhub_messages",queries:[sdk.Query.equal("sender_id",user.$id),sdk.Query.orderDesc("created_at"),sdk.Query.limit(150)]}),
        tables.listRows({databaseId:DB,tableId:"joyhub_messages",queries:[sdk.Query.equal("recipient_id",user.$id),sdk.Query.orderDesc("created_at"),sdk.Query.limit(150)]})
      ]);
      profiles=(results[0].rows||[]).filter(x=>x.user_id!==user.$id);
      messages=[...(results[1].rows||[]),...(results[2].rows||[])].sort((a,z)=>String(z.created_at).localeCompare(String(a.created_at))).slice(0,300);
      const unreadTotal=messages.filter(m=>m.recipient_id===user.$id&&!m.read_at).length;
      document.querySelectorAll("#top-inbox,#short-inbox,#short-chat").forEach(btn=>{
        btn.dataset.unread=String(unreadTotal);
        btn.setAttribute("aria-label",unreadTotal?"Chat, "+unreadTotal+" unread messages":"Chat");
        let badge=btn.querySelector(".jhcb-nav-badge");
        if(unreadTotal){if(!badge){badge=document.createElement("span");badge.className="jhcb-nav-badge";badge.style.cssText="position:absolute;top:-4px;right:-4px;min-width:17px;height:17px;padding:0 4px;border-radius:12px;background:#c12c61;color:white;font:800 10px/17px system-ui;text-align:center";btn.style.position="relative";btn.appendChild(badge)}badge.textContent=unreadTotal>99?"99+":String(unreadTotal)}else if(badge)badge.remove();
      });
      const latest=new Map();
      messages.forEach(m=>{const id=m.sender_id===user.$id?m.recipient_id:m.sender_id;if(!latest.has(id))latest.set(id,m)});
      const ordered=[...profiles].sort((a,z)=>String(latest.get(z.user_id)?.created_at||"").localeCompare(String(latest.get(a.user_id)?.created_at||"")));
      if(!quiet){
        b.innerHTML='<div class="jhcb-tabs" role="tablist" aria-label="Chat filters"><button type="button" data-chat-tab="all" class="active">All</button><button type="button" data-chat-tab="unread">Unread</button><button type="button" data-chat-tab="groups">Groups</button><button type="button" data-chat-tab="calls">Calls</button><button type="button" data-chat-tab="updates">Updates</button><button type="button" data-chat-tab="friends">Friends</button></div><div class="jhcb-callbar"><button type="button" data-jhcb-call="voice">☎ Voice call</button><button type="button" data-jhcb-call="video">▣ Video call</button></div><input class="jhcb-search" id="jhcb-search" placeholder="Search JOYHUb members…"><div id="jhcb-people"></div>';
        b.querySelector("#jhcb-search").oninput=e=>renderPeople(e.target.value);
        b.querySelectorAll("[data-chat-tab]").forEach(t=>t.onclick=()=>{chatTab=t.dataset.chatTab;b.querySelectorAll("[data-chat-tab]").forEach(x=>x.classList.toggle("active",x===t));if(chatTab==="updates"){kind="notifications";panel.querySelector("#jhcb-title").textContent="Updates";loadNotifications();}else if(chatTab==="friends"){kind="friends";panel.querySelector("#jhcb-title").textContent="Friends";loadFriends();}else{kind="chat";panel.querySelector("#jhcb-title").textContent="Chat";renderPeople(b.querySelector("#jhcb-search").value)}});
        b.querySelectorAll("[data-jhcb-call]").forEach(t=>t.onclick=()=>callNotice(t.dataset.jhcbCall));
      }
      renderPeople(b.querySelector("#jhcb-search")?.value||"");
      function renderPeople(q){
        const list=panel?.querySelector("#jhcb-people");
        if(!list)return;
        let rows=ordered.filter(x=>String(x.display_name||"").toLowerCase().includes(q.toLowerCase()));
        if(chatTab==="unread")rows=rows.filter(x=>messages.some(m=>m.sender_id===x.user_id&&m.recipient_id===user.$id&&!m.read_at));
        if(chatTab==="updates"||chatTab==="friends"){return}if(chatTab==="groups"||chatTab==="calls"){
          list.innerHTML=chatTab==="groups"?'<div class="jhcb-empty">Group conversations are not connected yet.</div>':'<div class="jhcb-empty">Call history will appear here when live voice and video calling are connected.</div>';
          return;
        }
        list.innerHTML=rows.length?rows.map(x=>{
          const m=latest.get(x.user_id),unread=messages.filter(v=>v.sender_id===x.user_id&&v.recipient_id===user.$id&&!v.read_at).length;
          return '<button class="jhcb-row" data-peer="'+esc(x.user_id)+'"><span class="jhcb-avatar">'+esc((x.display_name||"J").slice(0,1).toUpperCase())+'</span><span class="jhcb-copy"><b>'+esc(x.display_name||"JOYHUb member")+'</b><small>'+(m?esc(m.body):"Start a conversation")+'</small></span>'+(unread?'<span class="jhcb-unread">'+(unread>99?"99+":unread)+'</span>':'')+'</button>';
        }).join(""):'<div class="jhcb-empty">No other JOYHUb profiles are available yet. People will appear here when they join.</div>';
        list.querySelectorAll("[data-peer]").forEach(x=>x.onclick=()=>{selected=x.dataset.peer;loadConversation()});
      }
    }catch(e){b.innerHTML='<div class="jhcb-empty">Chat could not load: '+esc(e.message||"Please try again.")+'</div>'}
  }
  async function loadConversation(quiet){const b=panel?.querySelector("#jhcb-body");if(!b||!selected)return;try{const conversation=[user.$id,selected].sort().join("_");const r=await tables.listRows({databaseId:DB,tableId:"joyhub_messages",queries:[sdk.Query.equal("conversation_id",conversation),sdk.Query.orderAsc("created_at"),sdk.Query.limit(300)]});const rows=r.rows||[];const person=profiles.find(x=>x.user_id===selected);panel.querySelector("#jhcb-title").textContent=person?.display_name||"Conversation";if(!quiet){b.innerHTML='<button class="jhcb-back" id="jhcb-back">← All chats</button><div id="jhcb-log"></div>';panel.querySelector("#jhcb-back").onclick=()=>{selected=null;loadContacts()};const form=document.createElement("form");form.className="jhcb-compose";form.innerHTML='<input id="jhcb-message" maxlength="4000" placeholder="Write a message…" autocomplete="off"><button type="submit">Send</button>';panel.appendChild(form);form.onsubmit=sendMessage}const log=panel.querySelector("#jhcb-log");if(log){log.innerHTML=rows.length?rows.map(m=>'<div class="jhcb-bubble '+(m.sender_id===user.$id?"mine":"")+'">'+esc(m.body)+'<small>'+esc(new Date(m.created_at).toLocaleString())+(m.sender_id===user.$id?' · <span class="jhcb-seen">'+(m.read_at?"Seen":"Sent")+'</span>':'')+'</small></div>').join(""):'<div class="jhcb-empty">This is the beginning of your conversation. Say hello.</div>';log.scrollTop=log.scrollHeight;for(const m of rows){if(m.recipient_id===user.$id&&!m.read_at){tables.updateRow({databaseId:DB,tableId:"joyhub_messages",rowId:m.$id,data:{read_at:new Date().toISOString()}}).catch(()=>{})}}}}catch(e){b.innerHTML='<div class="jhcb-empty">Messages could not load: '+esc(e.message||"Please try again.")+'</div>'}}
  async function sendMessage(e){e.preventDefault();const input=panel.querySelector("#jhcb-message"),body=input.value.trim();if(!body||!selected)return;const btn=e.submitter;btn.disabled=true;try{const now=new Date().toISOString();await tables.createRow({databaseId:DB,tableId:"joyhub_messages",rowId:sdk.ID.unique(),data:{conversation_id:[user.$id,selected].sort().join("_"),sender_id:user.$id,recipient_id:selected,body,created_at:now},permissions:[sdk.Permission.read(sdk.Role.user(user.$id)),sdk.Permission.update(sdk.Role.user(user.$id)),sdk.Permission.read(sdk.Role.user(selected)),sdk.Permission.update(sdk.Role.user(selected))]});try{await tables.createRow({databaseId:DB,tableId:"joyhub_notifications",rowId:sdk.ID.unique(),data:{recipient_user_id:selected,actor_user_id:user.$id,type:"message",title:"New message",body:(user.name||"A JOYHUb member")+" sent you a message.",reference_id:[user.$id,selected].sort().join("_"),dedupe_key:"message-"+Date.now(),is_read:false,created_at:now},permissions:[sdk.Permission.read(sdk.Role.user(selected)),sdk.Permission.update(sdk.Role.user(selected))]})}catch{}input.value="";await loadConversation()}catch(e){window.shortToast?.("Message was not sent: "+(e.message||"Please try again."))}finally{btn.disabled=false}}
  async function loadNotifications(){
    const b=panel?.querySelector("#jhcb-body");
    if(!b)return;
    b.innerHTML='<div class="jhcb-empty">Loading updates…</div>';
    try{
      const r=await tables.listRows({databaseId:DB,tableId:"joyhub_notifications",queries:[sdk.Query.equal("recipient_user_id",user.$id),sdk.Query.orderDesc("created_at"),sdk.Query.limit(100)]});
      const rows=r.rows||[];
      b.innerHTML='<button class="jhcb-back" id="jhcb-updates-back">← Back to chats</button>'+(rows.length?rows.map(n=>'<article class="jhcb-row" style="opacity:'+(n.is_read?".7":"1")+'"><span class="jhcb-avatar">'+(n.type==="message"?"✉":"🔔")+'</span><span class="jhcb-copy"><b>'+esc(n.title||"JOYHUb update")+'</b><small>'+esc(n.body||"")+' · '+esc(new Date(n.created_at).toLocaleString())+'</small></span>'+(n.is_read?"":'<span class="jhcb-unread">New</span>')+'</article>').join(""):'<div class="jhcb-empty"><div style="font-size:40px">🔔</div><b>You are all caught up</b><p>New messages, follows and activity will appear here.</p></div>');
      b.querySelector("#jhcb-updates-back").onclick=()=>{kind="chat";chatTab="all";loadContacts()};
      for(const n of rows){if(!n.is_read)tables.updateRow({databaseId:DB,tableId:"joyhub_notifications",rowId:n.$id,data:{is_read:true}}).catch(()=>{})}
    }catch(e){b.innerHTML='<div class="jhcb-empty">Updates could not load: '+esc(e.message||"Please try again.")+'</div>'}
  }

  async function loadFriends(){
    const b=panel?.querySelector("#jhcb-body");if(!b)return;
    b.innerHTML='<div class="jhcb-empty">Loading friend requests…</div>';
    try{
      const [incoming,sent,friendRows]=await Promise.all([
        tables.listRows({databaseId:DB,tableId:"joyhub_friend_requests",queries:[sdk.Query.equal("recipient_id",user.$id),sdk.Query.equal("status","pending"),sdk.Query.orderDesc("created_at"),sdk.Query.limit(100)]}),
        tables.listRows({databaseId:DB,tableId:"joyhub_friend_requests",queries:[sdk.Query.equal("sender_id",user.$id),sdk.Query.equal("status","pending"),sdk.Query.limit(100)]}),
        tables.listRows({databaseId:DB,tableId:"joyhub_friendships",queries:[sdk.Query.equal("user_id",user.$id),sdk.Query.limit(200)]})
      ]);
      const pending=incoming.rows||[],outgoing=sent.rows||[],friends=friendRows.rows||[],known=new Set(friends.map(x=>x.friend_user_id));
      const profile=id=>profiles.find(x=>x.user_id===id)||{user_id:id,display_name:"JOYHUb member"};
      const card=(id,action,caption)=>{const p=profile(id);return '<div class="jhcb-row"><span class="jhcb-avatar">'+esc((p.display_name||"J").slice(0,1).toUpperCase())+'</span><span class="jhcb-copy"><b>'+esc(p.display_name||"JOYHUb member")+'</b><small>'+esc(caption)+'</small></span>'+action+'</div>'};
      b.innerHTML='<input class="jhcb-search" id="jhcb-friend-search" placeholder="Search people on JOYHUb…"><h3 style="font-size:15px">Friend requests <span class="jhcb-unread">'+pending.length+'</span></h3><div id="jhcb-incoming"></div><h3 style="font-size:15px;margin-top:20px">People you may know</h3><div id="jhcb-suggestions"></div><h3 style="font-size:15px;margin-top:20px">Your friends</h3><div id="jhcb-friend-list"></div>';
      b.querySelector("#jhcb-incoming").innerHTML=pending.length?pending.map(x=>card(x.sender_id,'<button class="jhcb-primary" data-accept="'+esc(x.$id)+'" style="padding:9px 12px">Accept</button> <button data-decline="'+esc(x.$id)+'" style="padding:9px;border:1px solid var(--line);border-radius:10px;background:transparent;color:inherit">Ignore</button>','Wants to be your friend')).join(""):'<div class="jhcb-empty">No new friend requests.</div>';
      b.querySelector("#jhcb-friend-list").innerHTML=friends.length?friends.map(x=>card(x.friend_user_id,'<button class="jhcb-primary" data-message="'+esc(x.friend_user_id)+'" style="padding:9px 12px">Message</button>','Friend')).join(""):'<div class="jhcb-empty">Friends you accept will appear here.</div>';
      const draw=q=>{const list=b.querySelector("#jhcb-suggestions");const rows=profiles.filter(x=>!known.has(x.user_id)&&!pending.some(r=>r.sender_id===x.user_id)&&!outgoing.some(r=>r.recipient_id===x.user_id)&&String(x.display_name||"").toLowerCase().includes(q.toLowerCase())).slice(0,80);list.innerHTML=rows.length?rows.map(x=>card(x.user_id,'<button class="jhcb-primary" data-add="'+esc(x.user_id)+'" style="padding:9px 12px">Add friend</button>','Suggested for you')).join(""):'<div class="jhcb-empty">No matching people found.</div>';list.querySelectorAll("[data-add]").forEach(x=>x.onclick=()=>sendFriendRequest(x.dataset.add,x))};
      draw("");b.querySelector("#jhcb-friend-search").oninput=e=>draw(e.target.value);
      b.querySelectorAll("[data-accept]").forEach(x=>x.onclick=()=>respondFriendRequest(x.dataset.accept,true,x));
      b.querySelectorAll("[data-decline]").forEach(x=>x.onclick=()=>respondFriendRequest(x.dataset.decline,false,x));
      b.querySelectorAll("[data-message]").forEach(x=>x.onclick=()=>{selected=x.dataset.message;kind="chat";loadConversation()});
    }catch(e){b.innerHTML='<div class="jhcb-empty">Friends could not load: '+esc(e.message||"Please try again.")+'</div>'}
  }
  async function sendFriendRequest(recipient,button){
    button.disabled=true;try{const now=new Date().toISOString();
      await tables.createRow({databaseId:DB,tableId:"joyhub_friend_requests",rowId:sdk.ID.unique(),data:{sender_id:user.$id,recipient_id:recipient,status:"pending",created_at:now},permissions:[sdk.Permission.read(sdk.Role.user(user.$id)),sdk.Permission.update(sdk.Role.user(user.$id)),sdk.Permission.read(sdk.Role.user(recipient)),sdk.Permission.update(sdk.Role.user(recipient))]});
      try{await tables.createRow({databaseId:DB,tableId:"joyhub_notifications",rowId:sdk.ID.unique(),data:{recipient_user_id:recipient,actor_user_id:user.$id,type:"friend_request",title:"New friend request",body:(user.name||"A JOYHUb member")+" sent you a friend request.",reference_id:user.$id,dedupe_key:"friend-"+user.$id+"-"+recipient,is_read:false,created_at:now},permissions:[sdk.Permission.read(sdk.Role.user(recipient)),sdk.Permission.update(sdk.Role.user(recipient))]})}catch{}
      await loadFriends();
    }catch(e){button.disabled=false;window.shortToast?.("Friend request could not be sent: "+(e.message||"Please try again."))}
  }
  async function respondFriendRequest(id,accept,button){
    button.disabled=true;try{const row=await tables.getRow({databaseId:DB,tableId:"joyhub_friend_requests",rowId:id}),now=new Date().toISOString();
      await tables.updateRow({databaseId:DB,tableId:"joyhub_friend_requests",rowId:id,data:{status:accept?"accepted":"declined",responded_at:now}});
      if(accept){for(const [a,z] of [[user.$id,row.sender_id],[row.sender_id,user.$id]])await tables.createRow({databaseId:DB,tableId:"joyhub_friendships",rowId:sdk.ID.unique(),data:{user_id:a,friend_user_id:z,created_at:now},permissions:[sdk.Permission.read(sdk.Role.user(a)),sdk.Permission.update(sdk.Role.user(a)),sdk.Permission.read(sdk.Role.user(z))]});
        try{await tables.createRow({databaseId:DB,tableId:"joyhub_notifications",rowId:sdk.ID.unique(),data:{recipient_user_id:row.sender_id,actor_user_id:user.$id,type:"friend_accepted",title:"Friend request accepted",body:(user.name||"A JOYHUb member")+" accepted your friend request.",reference_id:user.$id,dedupe_key:"accepted-"+id,is_read:false,created_at:now},permissions:[sdk.Permission.read(sdk.Role.user(row.sender_id)),sdk.Permission.update(sdk.Role.user(row.sender_id))]})}catch{}
      }await loadFriends();
    }catch(e){button.disabled=false;window.shortToast?.("Could not update request: "+(e.message||"Please try again."))}
  }
  window.joyhubOpenChat=open;
  document.addEventListener("click",e=>{const c=e.target.closest("#top-inbox,#short-inbox,#short-chat");const n=e.target.closest("#top-notifications,#short-notifications");if(c||n){e.preventDefault();e.stopImmediatePropagation();open(n?"notifications":"chat")}},true);
})();