/* الدردشة الحية — طبقة المحادثة جوه المنتدى.
   نفس الغرف ونفس الرسائل ونفس التفاعلات اللي في خيط (qalabi.github.io/khayt)،
   قاعدة بيانات واحدة (Supabase)، فالرسالة اللي تتبعت من هنا تظهر هناك والعكس.
   القراءة دون أي حساب. الكتابة باسم تكتبه مرة واحدة — لا جوجل ولا تسجيل دخول. */
(function(){
'use strict';
var SB={url:'https://bwsjwluapsvwlrpvdiex.supabase.co',key:'sb_publishable_uO8NzkAgx_l5BPnpuIHIlw_iplUiGKM'};
var KHAYT='https://qalabi.github.io/khayt/';
var RX=['👍','❤️','🔥','💡','✅'];
var LS={name:'bf-name',uid:'bf-chat-uid',read:'bf-chat-read',lang:'bf-lang'};
var ROOMS=[
 {id:'general',ar:'العام',en:'General',ico:'🌐',sec:''},
 {id:'gaming',ar:'جيمنج',en:'Gaming',ico:'🎮',sec:'gaming'},
 {id:'tech',ar:'تقنية',en:'Tech',ico:'💻',sec:'tech'},
 {id:'money',ar:'فلوس وأعمال',en:'Money',ico:'📈',sec:'money'},
 {id:'stories',ar:'قصص',en:'Stories',ico:'📖',sec:'stories'},
 {id:'product',ar:'المنتج',en:'Product',ico:'🧩',sec:''},
 {id:'design',ar:'التصميم',en:'Design',ico:'🎨',sec:''},
 {id:'support',ar:'الدعم',en:'Support',ico:'🛟',sec:''}
];
function lang(){try{return localStorage.getItem(LS.lang)==='en'?'en':'ar'}catch(e){return 'ar'}}
function T(ar,en){return lang()==='en'?en:ar}
function esc(s){return String(s==null?'':s).replace(/[&<>"']/g,function(c){return {'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]})}
function ls(k,d){try{var v=localStorage.getItem(k);return v==null?d:v}catch(e){return d}}
function lss(k,v){try{localStorage.setItem(k,v)}catch(e){}}
var UID=ls(LS.uid,''); if(!UID){UID='u-'+Math.random().toString(36).slice(2,10)+Date.now().toString(36);lss(LS.uid,UID)}
var read={}; try{read=JSON.parse(ls(LS.read,'{}'))||{}}catch(e){read={}}

var S={room:'general',msgs:[],rx:{},open:false,topic:null,live:false,sb:null,sending:false,lastLen:0,replyTo:null,q:''};
function auth(){ return window.KhaytAuth || null; }
function me(){ var a=auth(); return a && a.user ? a.user : null; }
function myName(){ var a=auth(); return a ? (a.displayName || (a.user && a.user.email ? a.user.email.split('@')[0] : 'عضو')) : 'عضو'; }
var AV=['#1F2B49','#2BA59A','#B4763A','#5B5BD6','#2E7D5B','#A2436B','#3C6E9E'];
function avColor(n){var s=0;String(n||'?').split('').forEach(function(c){s+=c.codePointAt(0)});return AV[s%AV.length]}
function initial(n){return (String(n||'?').trim()[0]||'?').toUpperCase()}
function roomObj(id){for(var i=0;i<ROOMS.length;i++)if(ROOMS[i].id===id)return ROOMS[i];return ROOMS[0]}
function roomLabel(r){return lang()==='en'?r.en:r.ar}

/* ---------- REST ---------- */
function hdr(extra){
 var h={'apikey':SB.key,'Authorization':'Bearer '+SB.key,'Content-Type':'application/json'};
 if(extra)for(var k in extra)h[k]=extra[k];
 return h;
}
function rest(path,opt){
 opt=opt||{};
 return fetch(SB.url+'/rest/v1/'+path,{method:opt.method||'GET',headers:hdr(opt.headers),body:opt.body,cache:'no-store'})
  .then(function(r){
   if(!r.ok)return r.text().then(function(t){throw new Error(r.status+' '+t.slice(0,120))});
   var ct=r.headers.get('content-type')||'';
   return ct.indexOf('json')>-1?r.json():null;
  });
}

/* ---------- rooms: كل قسم في المنتدى له غرفة في خيط ---------- */
function ensureRooms(){
 return rest('khayt_rooms?select=id').then(function(rows){
  var have={};(rows||[]).forEach(function(r){have[r.id]=1});
  var miss=ROOMS.filter(function(r){return !have[r.id]}).map(function(r,i){
   return {id:r.id,name_ar:r.ar,name_en:r.en,icon:r.ico,position:50+i};
  });
  if(!miss.length)return;
  return rest('khayt_rooms',{method:'POST',headers:{'Prefer':'resolution=merge-duplicates,return=minimal'},body:JSON.stringify(miss)});
 }).catch(function(){});
}

/* ---------- messages ---------- */
function loadMsgs(){
 var room=S.room;
 return rest('khayt_messages?select=*&room=eq.'+encodeURIComponent(room)+'&order=created_at.asc&limit=200')
  .then(function(rows){
   if(room!==S.room)return;
   var prev=S.msgs.length;
   S.msgs=rows||[];
   var last=S.msgs[S.msgs.length-1];
   if(S.msgs.length>prev&&last&&last.author_id!==UID)maybeNotify(last);
   return loadRx().then(function(){render();markRead()});
  }).catch(function(){setLive(false)});
}
function loadRx(){
 var ids=S.msgs.map(function(m){return m.id});
 if(!ids.length){S.rx={};return Promise.resolve()}
 return rest('khayt_reactions?select=*&message_id=in.('+ids.join(',')+')').then(function(rows){
  var map={};(rows||[]).forEach(function(r){(map[r.message_id]=map[r.message_id]||[]).push(r)});
  S.rx=map;
 }).catch(function(){});
}
function send(text){
 var body=String(text||'').trim();
 var u=me();
 if(!body||!u||S.sending)return;
 S.sending=true;updateComposer();
 var full=(S.topic?'↳ '+S.topic.title+'\n':'')+body;
 rest('khayt_messages',{method:'POST',headers:{'Prefer':'return=representation'},
  body:JSON.stringify({room:S.room,author:myName(),author_id:u.id,user_id:u.id,body:full,parent_id:S.replyTo?S.replyTo.id:null})})
 .then(function(rows){
  S.sending=false;S.replyTo=null;updateComposer();
  var row=rows&&rows[0];
  if(row&&!S.msgs.some(function(m){return m.id===row.id})){S.msgs.push(row);render();markRead()}
  else loadMsgs();
 }).catch(function(){
  S.sending=false;updateComposer();
  var n=document.getElementById('fchat-note');
  if(n){n.textContent=T('لا يمكنه الإرسال الآن — جرّب مرة أخرى.','Could not send — try again.');n.style.color='#c0483c'}
 });
}
function toggleRx(id,emoji){
 var a=auth(); if(!a||!a.require()) return;
 var u=me(); if(!u) return;
 var list=S.rx[id]||[];
 var mine=list.filter(function(r){return r.emoji===emoji&&r.actor_id===u.id})[0];
 var p=mine
  ? rest('khayt_reactions?message_id=eq.'+id+'&emoji=eq.'+encodeURIComponent(emoji)+'&actor_id=eq.'+encodeURIComponent(u.id),{method:'DELETE'})
  : rest('khayt_reactions',{method:'POST',headers:{'Prefer':'return=minimal'},body:JSON.stringify({message_id:id,emoji:emoji,actor_id:u.id,user_id:u.id})});
 p.then(loadRx).then(render).catch(function(){});
}

/* ---------- notifications + unread ---------- */
function maybeNotify(m){
 if(!me())return;
 var unreadRoom=m.room!==S.room||document.hidden||!S.open;
 if(unreadRoom){read[m.room]=(read[m.room]||0)+1;lss(LS.read,JSON.stringify(read));renderTabs()}
 if(!unreadRoom)return;
 try{
  if(window.Notification&&Notification.permission==='granted'){
   var n=new Notification(m.author+' · '+roomLabel(roomObj(m.room)),{body:String(m.body||'').slice(0,120),tag:'fchat-'+m.room,icon:'brand/mark-96.png'});
   n.onclick=function(){window.focus();open(m.room,null);n.close()};
  }
 }catch(e){}
}
function markRead(){read[S.room]=0;lss(LS.read,JSON.stringify(read));renderTabs()}
function askNotif(){
 try{
  if(!window.Notification){note(T('هذا المتصفح لا يدعم الإشعارات.','This browser has no notifications.'));return}
  Notification.requestPermission().then(function(p){
   note(p==='granted'?T('الإشعارات شغالة.','Notifications are on.'):T('الإشعارات مقفولة من المتصفح.','Notifications are blocked in the browser.'));
  });
 }catch(e){}
}
function note(t){var n=document.getElementById('fchat-note');if(n){n.textContent=t;n.style.color=''}}

/* ---------- render ---------- */
function fmtTime(iso){
 try{var d=new Date(iso);return d.toLocaleTimeString(lang()==='en'?'en':'ar-u-nu-latn',{hour:'2-digit',minute:'2-digit'})}catch(e){return ''}
}
function fmtDay(iso){
 try{
  var d=new Date(iso),n=new Date();
  var same=d.toDateString()===n.toDateString();
  var y=new Date(n.getTime()-864e5).toDateString()===d.toDateString();
  if(same)return T('اليوم','Today');
  if(y)return T('أمس','Yesterday');
  return d.toLocaleDateString(lang()==='en'?'en':'ar-u-nu-latn',{day:'numeric',month:'short'});
 }catch(e){return ''}
}
function rxBar(m){
 var list=S.rx[m.id]||[],counts={},mine={};
 var uid=(me()||{}).id; list.forEach(function(r){counts[r.emoji]=(counts[r.emoji]||0)+1;if(uid&&r.actor_id===uid)mine[r.emoji]=1});
 return '<div class="fchat-rx">'+RX.map(function(e){
  return '<button type="button" data-rx="'+m.id+'" data-emoji="'+e+'" class="'+(mine[e]?'on':'')+'">'+e+(counts[e]?' '+counts[e]:'')+'</button>';
 }).join('')+'</div>';
}
function bodyHtml(b){
 var s=String(b||''),ref='';
 if(s.indexOf('↳ ')==0){var nl=s.indexOf('\n');ref=nl>-1?s.slice(0,nl+1):s;s=nl>-1?s.slice(nl+1):''}
 var out=esc(s).replace(/(https?:\/\/[^\s<]+)/g,function(u){return '<a href="'+u+'" target="_blank" rel="noopener noreferrer">'+u+'</a>'});
 return (ref?'<span class="ref">'+esc(ref.trim())+'</span>':'')+out;
}
function renderStream(){
 var host=document.getElementById('fchat-stream');if(!host)return;
 if(!S.msgs.length){
  host.innerHTML='<div class="fchat-empty"><b>'+esc(T('لا رسائل في هذه الغرفة بعد','No messages in this room yet'))+'</b><br>'+
   esc(T('اكتب أول رسالة، والناس هتشوفها هنا وفي خيط في نفس اللحظة.','Write the first message; people see it here and in Khayt at the same moment.'))+'</div>';
  return;
 }
 var list=S.msgs;
 if(S.q){var q=S.q.toLowerCase();list=S.msgs.filter(function(m){return String(m.body||'').toLowerCase().indexOf(q)>-1||String(m.author||'').toLowerCase().indexOf(q)>-1});
  if(!list.length){host.innerHTML='<div class="fchat-empty"><b>'+esc(T('لا رسالة فيها «'+S.q+'»','No message matches "'+S.q+'"'))+'</b></div>';return}
  host.innerHTML='<div class="fchat-day">'+esc(T('نتائج البحث: '+list.length,'Search results: '+list.length))+'</div>'+list.map(function(m){
   return '<div class="fchat-msg"><div class="fchat-av" style="background:'+avColor(m.author)+'">'+esc(initial(m.author))+'</div>'+
    '<div class="fchat-mb"><div class="fchat-who"><b>'+esc(m.author)+'</b><time>'+esc(fmtTime(m.created_at))+'</time>'+
    '<button type="button" class="fchat-rep" data-reply="'+m.id+'">↩</button></div>'+
    '<div class="fchat-body">'+bodyHtml(m.body)+'</div></div></div>'}).join('');
  return; }
 var roots=list.filter(function(m){return !m.parent_id});
 var kids={};list.filter(function(m){return m.parent_id}).forEach(function(m){(kids[m.parent_id]=kids[m.parent_id]||[]).push(m)});
 var html='',day='';
 function one(m,rep){
  var d=fmtDay(m.created_at);
  if(d!==day){html+='<div class="fchat-day">'+esc(d)+'</div>';day=d}
  html+='<div class="fchat-msg'+(rep?' rep':'')+'"><div class="fchat-av" style="background:'+avColor(m.author)+'">'+esc(initial(m.author))+'</div>'+
   '<div class="fchat-mb"><div class="fchat-who"><b>'+esc(m.author)+'</b>'+(m.is_guest?'<span class="gst">'+esc(T('ضيف','guest'))+'</span>':'')+'<time>'+esc(fmtTime(m.created_at))+'</time>'+
   '<button type="button" class="fchat-rep" data-reply="'+m.id+'" title="'+esc(T('رد','Reply'))+'" aria-label="'+esc(T('رد على الرسالة','Reply to this message'))+'">↩</button></div>'+
   '<div class="fchat-body">'+bodyHtml(m.body)+'</div>'+rxBar(m)+'</div></div>';
 }
 roots.forEach(function(m){one(m,false);(kids[m.id]||[]).forEach(function(k){one(k,true)})});
 host.innerHTML=html;
 var atBottom=host.scrollHeight-host.scrollTop-host.clientHeight<120;
 if(atBottom||S.msgs.length!==S.lastLen)host.scrollTop=host.scrollHeight;
 S.lastLen=S.msgs.length;
}
function renderTabs(){
 var host=document.getElementById('fchat-tabs');if(!host)return;
 host.innerHTML=ROOMS.map(function(r){
  var u=read[r.id]||0;
  return '<button type="button" class="fchat-tab'+(r.id===S.room?' on':'')+'" data-room="'+r.id+'">'+r.ico+' '+esc(roomLabel(r))+(u?' <span class="u">'+u+'</span>':'')+'</button>';
 }).join('');
 var badge=document.getElementById('fchat-badge');
 var total=ROOMS.reduce(function(a,r){return a+(read[r.id]||0)},0);
 if(badge){badge.textContent=total>9?'9+':String(total);badge.hidden=!total}
 var t=document.getElementById('fchat-topic');
 if(t){
  if(S.topic){t.className='fchat-topic on';t.innerHTML='💬 '+esc(T('نقاش حي عن:','Live chat about:'))+' <a href="#/t/'+esc(S.topic.id)+'">'+esc(S.topic.title)+'</a><button type="button" id="fchat-topic-x" aria-label="×">×</button>'}
  else {t.className='fchat-topic';t.innerHTML=''}
 }
}
function render(){renderTabs();renderStream();updateComposer()}
function updateComposer(){
 var signed=!!me();
 var btn=document.getElementById('fchat-send');
 if(btn){btn.disabled=S.sending||!signed;btn.textContent=S.sending?T('جارٍ الإرسال…','Sending…'):(signed?T('إرسال','Send'):T('سجّل دخولك','Sign in'))}
 var rb=document.getElementById('fchat-repbar'),rt=document.getElementById('fchat-reptxt');
 if(rb&&rt){ if(S.replyTo){rt.textContent=T('ترد على '+S.replyTo.author+': '+S.replyTo.snippet,'Replying to '+S.replyTo.author+': '+S.replyTo.snippet);rb.hidden=false} else rb.hidden=true }
 var note=document.getElementById('fchat-note');
 if(note&&!S.sending)note.textContent=signed?T('تكتب باسم '+myName()+'.','Writing as '+myName()+'.'):T('القراءة مفتوحة للجميع. وللكتابة، سجّل دخولك بحساب.','Reading is open to all. Sign in with an account to write.');
}

/* ---------- shell ---------- */
function build(){
 if(document.getElementById('fchat-dock'))return;
 var dock=document.createElement('button');
 dock.id='fchat-dock';dock.className='fchat-dock';dock.type='button';
 dock.innerHTML='<span class="dot"></span>'+esc(T('خيط','Khayt'))+'<span class="n" id="fchat-badge" hidden></span>';
 dock.addEventListener('click',function(){S.open?close():open(roomForPath(),null)});
 document.body.appendChild(dock);

 var p=document.createElement('section');
 p.id='fchat-panel';p.className='fchat-panel';p.hidden=true;
 p.setAttribute('aria-label',T('خيط — غرف ونقاش','Khayt — rooms and threads'));
 p.innerHTML=
  '<div class="fchat-hd"><div class="fchat-tabs" id="fchat-tabs"></div>'+
   '<div class="fchat-tools"><input type="search" id="fchat-q" placeholder="'+esc(T('ابحث','Search'))+'" aria-label="'+esc(T('ابحث في الرسائل','Search messages'))+'">'+
   '<button type="button" id="fchat-acc" title="'+esc(T('حسابي','My account'))+'">👤</button><button type="button" id="fchat-bell" title="'+esc(T('إشعارات المتصفح','Browser notifications'))+'">🔔</button>'+
   '<button type="button" id="fchat-khayt" title="'+esc(T('انسخ رابط الغرفة','Copy room link'))+'">🔗</button>'+
   '<button type="button" id="fchat-x" title="'+esc(T('إغلاق','Close'))+'">✕</button></div></div>'+
  '<div class="fchat-topic" id="fchat-topic"></div>'+
  '<div class="fchat-stream" id="fchat-stream"></div>'+
  '<div class="fchat-ft">'+
   '<div class="fchat-repbar" id="fchat-repbar" hidden><span id="fchat-reptxt"></span><button type="button" id="fchat-repx" aria-label="×">×</button></div>'+
   '<div class="fchat-row"><textarea id="fchat-input" rows="1" placeholder="'+esc(T('اكتب رسالة…','Write a message…'))+'"></textarea>'+
   '<button type="button" id="fchat-send">'+esc(T('إرسال','Send'))+'</button></div>'+
   '<div class="fchat-note" id="fchat-note"></div>'+
  '</div>';
 document.body.appendChild(p);

 p.addEventListener('click',function(ev){
  var roomBtn=ev.target.closest?ev.target.closest('[data-room]'):null;
  if(roomBtn){open(roomBtn.getAttribute('data-room'),null);return}
  var rx=ev.target.closest?ev.target.closest('[data-rx]'):null;
  if(rx){toggleRx(+rx.getAttribute('data-rx'),rx.getAttribute('data-emoji'));return}
  if(ev.target.id==='fchat-x')close();
  if(ev.target.id==='fchat-bell')askNotif();
  if(ev.target.id==='fchat-acc'){ var a=auth(); if(!a) return; if(a.user) a.profile(); else a.open('in'); }
  if(ev.target.id==='fchat-khayt'){var link=location.origin+location.pathname+'#/chat/'+encodeURIComponent(S.room);
   try{navigator.clipboard.writeText(link)}catch(x){}
   var nt=document.getElementById('fchat-note');if(nt){nt.textContent=T('اتنسخ رابط الغرفة.','Room link copied.');nt.style.color=''}}
  if(ev.target.id==='fchat-topic-x'){S.topic=null;renderTabs()}

  var rp=ev.target.closest?ev.target.closest('[data-reply]'):null;
  if(rp){var id=+rp.getAttribute('data-reply');var m=S.msgs.filter(function(x){return x.id===id})[0];
   if(m){S.replyTo={id:m.id,author:m.author,snippet:String(m.body||'').slice(0,80)};updateComposer();var i2=document.getElementById('fchat-input');if(i2)i2.focus()}
   return}
  if(ev.target.id==='fchat-repx'){S.replyTo=null;updateComposer();return}
  if(ev.target.id==='fchat-send')doSend();
 });
 var qel=document.getElementById('fchat-q');
 if(qel)qel.addEventListener('input',function(){S.q=qel.value.trim();renderStream()});
 var inp=document.getElementById('fchat-input');
 inp.addEventListener('keydown',function(e){
  if(e.key==='Enter'&&!e.shiftKey){e.preventDefault();doSend()}
 });
 inp.addEventListener('input',function(){inp.style.height='auto';inp.style.height=Math.min(inp.scrollHeight,96)+'px'});

 // لو المستخدم غيّر اللغة من هيدر المنتدى
 document.addEventListener('click',function(e){
  var b=e.target.closest&&e.target.closest('[data-lang]');
  if(b)setTimeout(function(){render();var d=document.getElementById('fchat-dock');if(d)d.innerHTML='<span class="dot"></span>'+esc(T('خيط','Khayt'))+'<span class="n" id="fchat-badge" hidden></span>';
   var q=document.getElementById('fchat-q');if(q){q.placeholder=T('ابحث','Search');q.setAttribute('aria-label',T('ابحث في الرسائل','Search messages'))}
   var p2=document.getElementById('fchat-panel');if(p2)p2.setAttribute('aria-label',T('خيط — غرف ونقاش','Khayt — rooms and threads'));
   var in2=document.getElementById('fchat-input');if(in2)in2.placeholder=T('اكتب رسالة…','Write a message…');
   renderTabs();renderStream()},30);
 },true);
}
function doSend(){
 var a=auth(); if(!a) return;
 if(!a.require()) return;
 var inp=document.getElementById('fchat-input');
 var v=inp.value;
 inp.value='';inp.style.height='auto';
 send(v);
}

/* ---------- realtime ---------- */
function setLive(v){S.live=v}
function onRow(row){
 if(!row||row.room!==S.room)return;
 if(S.msgs.some(function(m){return m.id===row.id}))return;
 S.msgs.push(row);
 if(row.author_id!==UID)maybeNotify(row);
 render();
}
function initLive(){
 var mod;
 try{mod=import('https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2/+esm')}catch(e){mod=null}
 if(mod&&mod.then){
  mod.then(function(m){
   S.sb=m.createClient(SB.url,SB.key,{realtime:{params:{eventsPerSecond:10}}});
   S.sb.channel('forum-chat-live')
    .on('postgres_changes',{event:'*',schema:'public',table:'khayt_messages'},function(p){
     setLive(true);
     var row=p['new'];
     if(!row)return;
     if(row.room!==S.room){maybeNotify(row);return}
     onRow(row);
    })
    .on('postgres_changes',{event:'*',schema:'public',table:'khayt_reactions'},function(){loadRx().then(render)})
    .subscribe(function(st){if(st==='SUBSCRIBED')setLive(true)});
  }).catch(function(){});
 }
 // شبكة أمان: تحديث دوري لو الـ realtime اتقطع
 setInterval(function(){if(S.open)loadMsgs()},4000);
 setInterval(function(){if(!S.open)loadMsgs()},25000);
}

/* ---------- api ---------- */
function roomForPath(){
 var h=location.hash.replace(/^#\/?/,''),p=h.split('/').filter(Boolean);
 if(p[0]==='s'&&p[1]){var r=ROOMS.filter(function(x){return x.sec===p[1]})[0];if(r)return r.id}
 return S.room;
}
function open(roomId,topic){
 build();
 S.open=true;
 if(roomId&&roomId!==S.room){S.room=roomId;S.msgs=[];S.lastLen=0}
 S.topic=topic||null;
 document.getElementById('fchat-panel').hidden=false;
 render();markRead();
 loadMsgs();
 if(window.innerWidth>560){var i=document.getElementById('fchat-input');if(i)i.focus()}
}
function close(){
 S.open=false;S.topic=null;
 var p=document.getElementById('fchat-panel');if(p)p.hidden=true;
 renderTabs();
}
window.ForumChat={open:open,close:close,room:function(){return S.room}};

function boot(){
 build();
 var a=auth();
 if(a){ a.init().then(function(){ a.onChange(function(){ updateComposer(); renderStream(); }); updateComposer(); }); }
 ensureRooms().then(function(){loadMsgs()});
 initLive();
}
if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',boot);else boot();
})();
