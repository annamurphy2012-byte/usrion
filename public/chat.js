// Shared USRION chat. Fill in both values from your Supabase project.
// Use the public "anon" / "publishable" key. NEVER the secret or service_role key.
const SUPABASE_URL = "https://gfdhhfayqnjvuqlsagew.supabase.co";
const SUPABASE_KEY = "sb_publishable_Ppl_H5Z_XAVojm-SVl1zgg_BjpVP5DA";

(() => {
if (!SUPABASE_URL || !SUPABASE_KEY) return; // keeps the browser-only chat until configured
const ROOMS = ['general','games','homework'], EMOJI = [...'😀😂😊😍😎🤔😭😡🥳👍👎👏🙏🔥✨🎉💯❤'];
const el = (t,c,x) => { const n=document.createElement(t); if(c)n.className=c; if(x!==undefined)n.textContent=x; return n };
const btn = (x,fn,c) => { const n=el('button',c,x); n.type='button'; n.onclick=fn; return n };
let ready;
const client = () => ready || (ready = new Promise((ok,no) => {
  const s=el('script'); s.src='https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2.45.4/dist/umd/supabase.js';
  s.onload=()=>ok(supabase.createClient(SUPABASE_URL,SUPABASE_KEY)); s.onerror=()=>{ready=null;no(new Error('Could not load chat.'))};
  document.head.append(s) }));
const check = r => { if(r.error) throw r.error; return r.data };
let stop = () => {};

apps.chat = async b => {
  stop(); b.textContent='Connecting…';
  let db; try { db=await client() } catch(e) { b.textContent=e.message; return }
  const { data:{session} } = await db.auth.getSession();
  session ? room(b,db,session.user.id) : auth(b,db,false);
};

function auth(b,db,signup) {
  stop();
  b.innerHTML='<div class="dc dc-auth"><form class="dc-card"><h2></h2>'+'<label>USERNAME<input name="u" autocomplete="username" required></label>'+(signup?'<label>INVITE CODE<input name="code" required></label>':'')+'<label>PASSWORD<input name="p" type="password" minlength="8" required></label><p class="dc-err" role="alert"></p><button class="dc-main"></button><button type="button" class="dc-link"></button></form></div>';
  const f=b.querySelector('form'), err=b.querySelector('.dc-err'), go=b.querySelector('.dc-main'), swap=b.querySelector('.dc-link');
  b.querySelector('h2').textContent=signup?'Create an account':'Sign in to USRION';
  go.textContent=signup?'Sign Up':'Sign In'; swap.textContent=signup?'Already have an account? Sign in':'Need an account? Sign up';
  swap.onclick=()=>auth(b,db,!signup);
  if(signup) f.u.pattern='[A-Za-z0-9_]{3,24}';
  f.onsubmit=async e => { e.preventDefault(); go.disabled=true; err.textContent='';
    try {
      const name=f.u.value.trim();
      // Supabase needs an email, so build a placeholder from the username. Older email accounts can still type their email.
      const cred={email:name.includes('@')?name:name.toLowerCase()+'@ua2421e.vercel.app',password:f.p.value};
      const d=check(signup ? await db.auth.signUp({...cred,options:{data:{username:name,invite:f.code.value.trim()}}}) : await db.auth.signInWithPassword(cred));
      if(d.session) room(b,db,d.user.id); else err.textContent='Account not signed in. Turn off Confirm email in Supabase.';
    } catch(x) { err.textContent=signup&&/database/i.test(x.message)?'Check your invite code, or try another username.':x.message }
    go.disabled=false };
}

function room(b,db,me) {
  let view={type:'chat',room:'general'}, reply=null, turn=0;
  b.innerHTML='<div class="dc dc-app"><div class="dc-rail"></div><div class="dc-side"><header>USRION</header><nav></nav><div class="dc-me"></div></div><main><header class="dc-title"></header><div class="dc-feed"></div><div class="dc-pop" hidden></div><div class="dc-replying" hidden></div><form class="dc-compose"><input maxlength="2000" autocomplete="off"><button type="button" class="g">GIF</button><button type="button" class="m">😀</button><button>Send</button></form></main><aside></aside></div>';
  const q=s=>b.querySelector(s), feed=q('.dc-feed'), form=q('.dc-compose'), input=form.querySelector('input'), pop=q('.dc-pop'), bar=q('.dc-replying'), root=q('.dc-app');
  const run=async fn => { try { check(await fn()); await draw() } catch(x) { alert(x.message) } };
  const go=v => { view=v; reply=null; pop.hidden=true; input.value=''; showReply(); draw(true) };
  const showReply=()=>{ bar.hidden=!reply; bar.textContent=''; if(reply) bar.append(el('span','','Replying to '+reply.name),btn('✕',()=>{reply=null;showReply()})) };
  const target=()=>view.group?{group_id:view.group}:{room:view.room};
  const send=async extra => { try { check(await db.from('messages').insert({...target(),reply_to:reply?.id??null,...extra})); reply=null; showReply(); pop.hidden=true; await draw(true); return true } catch(x) { alert(x.message); return false } };
  const av=p=>{ const n=el('span','dc-av',(p?.username||'?')[0].toUpperCase()); if(p)n.style.background=p.color; return n };

  async function draw(down) {
    if(!root.isConnected) return stop();
    const mine=++turn;
    let query=null;
    if(view.type==='chat') { query=db.from('messages').select('*, reactions(user_id,emoji)').order('id',{ascending:false}).limit(100); query=view.group?query.eq('group_id',view.group):query.eq('room',view.room) }
    let people,groups,members,friends,blocks,admin,msgs;
    try { [people,groups,members,friends,blocks,admin,msgs]=(await Promise.all([db.from('profiles').select('*'),db.from('groups').select('*'),db.from('members').select('*'),db.from('friends').select('*'),db.from('blocks').select('*'),db.from('admins').select('*'),query||{data:[]}])).map(check) }
    catch(x) { feed.textContent='Could not load chat: '+x.message; return }
    if(mine!==turn) return;
    const who=Object.fromEntries(people.map(p=>[p.id,p])), self=who[me];
    const joined=groups.filter(g=>members.some(m=>m.group_id===g.id&&m.user_id===me));
    if(view.group&&!joined.some(g=>g.id===view.group)) view={type:'chat',room:'general'};
    const blocked=id=>blocks.some(x=>x.blocked===id);
    const nav=q('nav'); nav.textContent='';
    const item=(label,v,on)=>nav.append(btn(label,()=>go(v),on?'on':''));
    const asks=friends.filter(f=>f.to_id===me&&!f.accepted).length;
    item('👥 People'+(asks?' ('+asks+')':''),{type:'people'},view.type==='people');
    item('🔎 Groups',{type:'groups'},view.type==='groups');
    nav.append(el('h5','','PUBLIC CHAT')); ROOMS.forEach(r=>item('# '+r,{type:'chat',room:r},view.room===r));
    nav.append(el('h5','','MY GROUPS')); joined.forEach(g=>item(g.name,{type:'chat',group:g.id},view.group===g.id));
    const foot=q('.dc-me'); foot.textContent=''; foot.append(btn(self?.username||'Me',()=>go({type:'profile',id:me}),'dc-who'),btn('Sign out',async()=>{await db.auth.signOut();auth(b,db,false)}));
    const side=q('aside'); side.textContent='';
    const ids=view.group?members.filter(m=>m.group_id===view.group).map(m=>m.user_id):people.map(p=>p.id);
    const person=(id,...more)=>{ const r=el('div','dc-member'), n=btn('',()=>go({type:'profile',id}),'dc-who'); n.append(av(who[id]),el('span','',who[id]?.username||'?')); r.append(n,...more); return r };
    side.append(el('h5','','MEMBERS — '+ids.length)); ids.forEach(id=>side.append(person(id)));
    q('.dc-title').textContent=view.type==='chat'?(view.group?joined.find(g=>g.id===view.group).name:'# '+view.room):view.type==='people'?'People':view.type==='groups'?'Groups':'Profile';
    form.hidden=view.type!=='chat';
    const top=feed.scrollTop, bottom=feed.scrollHeight-top-feed.clientHeight<40;
    // keep half-typed forms when live updates arrive
    if(!down && view.type!=='chat' && feed.contains(document.activeElement) && document.activeElement.tagName==='INPUT') return;
    feed.textContent='';
    const friendButtons=id=>{ if(id===me) return [];
      const f=friends.find(x=>[x.from_id,x.to_id].includes(id));
      const remove=()=>run(()=>db.from('friends').delete().match({from_id:f.from_id,to_id:f.to_id}));
      const out=!f?[btn('Add friend',()=>run(()=>db.from('friends').insert({to_id:id})),'dc-pill')]
        :f.accepted?[btn('Remove friend',remove,'dc-pill')]
        :f.to_id===me?[btn('Accept',()=>run(()=>db.from('friends').update({accepted:true}).match({from_id:id,to_id:me})),'dc-pill'),btn('Ignore',remove,'dc-pill')]
        :[btn('Cancel request',remove,'dc-pill')];
      out.push(blocked(id)?btn('Unblock',()=>run(()=>db.from('blocks').delete().match({blocker:me,blocked:id})),'dc-pill'):btn('Block',()=>run(()=>db.from('blocks').insert({blocked:id})),'dc-pill'));
      return out };

    if(view.type==='chat') {
      if(!msgs.length) feed.append(el('p','dc-empty','No messages yet. Say hi.'));
      msgs.reverse().forEach(m=>{ const u=who[m.author], r=el('div','dc-msg'), t=el('div','dc-text'), head=el('div');
        if(self && m.body && m.body.toLowerCase().split(/[^\w.@]+/).some(w=>w.replace(/\.+$/,'')==='@'+self.username.toLowerCase())) r.classList.add('pinged');
        const q2=m.reply_to&&msgs.find(x=>x.id===m.reply_to); if(q2) t.append(el('div','dc-quote','↪ '+(who[q2.author]?.username||'?')+': '+(q2.body||'GIF').slice(0,80)));
        const name=btn(u?.username||'?',()=>go({type:'profile',id:m.author}),'dc-name'); if(u)name.style.color=u.color==='#555555'?'inherit':u.color;
        head.append(name,el('small','',' '+new Date(m.created_at).toLocaleString([],{month:'short',day:'numeric',hour:'numeric',minute:'2-digit'}))); t.append(head);
        if(m.body) t.append(el('div','',m.body));
        if(m.gif) { const i=new Image(); i.src=m.gif; i.alt='GIF'; i.className='dc-gif'; t.append(i) }
        const react=e=>{ const k={message_id:m.id,user_id:me,emoji:e}; run(()=>m.reactions.some(x=>x.user_id===me&&x.emoji===e)?db.from('reactions').delete().match(k):db.from('reactions').insert(k)) };
        const chips=el('div','dc-chips'); [...new Set(m.reactions.map(x=>x.emoji))].forEach(e=>chips.append(btn(e+' '+m.reactions.filter(x=>x.emoji===e).length,()=>react(e),m.reactions.some(x=>x.user_id===me&&x.emoji===e)?'on':''))); t.append(chips);
        const tools=el('div','dc-tools'); ['👍','❤','😂'].forEach(e=>tools.append(btn(e,()=>react(e))));
        tools.append(btn('Reply',()=>{reply={id:m.id,name:u?.username||'?'};showReply();input.focus()}));
        if(m.author===me||admin.length) tools.append(btn('Delete',()=>run(()=>db.from('messages').delete().eq('id',m.id))));
        r.append(av(u),t,tools); feed.append(r) });
    } else if(view.type==='people') {
      people.filter(p=>p.id!==me).forEach(p=>{ const c=el('div','dc-box'); c.append(person(p.id),...friendButtons(p.id)); feed.append(c) });
    } else if(view.type==='groups') {
      const f=el('form','dc-box'); f.innerHTML='<h3>Make a group</h3><input name="n" maxlength="32" placeholder="Group name" required><input name="a" maxlength="120" placeholder="What is it about?"><button class="dc-pill">Create group</button>';
      f.onsubmit=e=>{e.preventDefault();document.activeElement.blur();run(()=>db.from('groups').insert({name:f.n.value.trim(),about:f.a.value.trim()}))}; feed.append(f);
      groups.forEach(g=>{ const c=el('div','dc-box'), inIt=joined.includes(g); c.append(el('h3','',g.name),el('p','',g.about));
        if(inIt) c.append(btn('Open',()=>go({type:'chat',group:g.id}),'dc-pill'),btn('Leave',()=>run(()=>db.from('members').delete().match({group_id:g.id,user_id:me})),'dc-pill'));
        else c.append(btn('Join',()=>run(()=>db.from('members').insert({group_id:g.id})),'dc-pill')); feed.append(c) });
    } else {
      const u=who[view.id]; if(!u) return;
      const c=el('div','dc-box dc-profile'); c.style.borderTop='48px solid '+u.color; c.append(av(u),el('h3','',u.username),el('p','',u.status),el('p','',u.bio||'Nothing here yet.'),...friendButtons(u.id)); feed.append(c);
      if(u.id===me) { const f=el('form','dc-box'); f.innerHTML='<h3>Edit profile</h3><label>Status<input name="s" maxlength="60"></label><label>About me<input name="a" maxlength="200"></label><label>Color<input name="c" type="color"></label><button class="dc-pill">Save</button>';
        f.s.value=u.status; f.a.value=u.bio; f.c.value=u.color; f.onsubmit=e=>{e.preventDefault();document.activeElement.blur();run(()=>db.from('profiles').update({status:f.s.value,bio:f.a.value,color:f.c.value}).eq('id',me))}; feed.append(f) }
    }
    feed.scrollTop=down||(bottom&&view.type==='chat')?feed.scrollHeight:top;
  }

  form.onsubmit=async e=>{e.preventDefault();const text=input.value.trim();if(!text)return;input.value='';if(!await send({body:text}))input.value=text};
  q('.m').onclick=()=>{pop.hidden=false;pop.textContent='';const g=el('div','dc-emojis');EMOJI.forEach(e=>g.append(btn(e,()=>{input.value+=e;input.focus()})));pop.append(btn('✕ Close',()=>pop.hidden=true),g)};
  q('.g').onclick=()=>{pop.hidden=false;pop.textContent='';const f=el('form'),i=el('input'),grid=el('div','dc-gifs');i.placeholder='Search GIFs';f.append(i,el('button','dc-pill','Search'));pop.append(btn('✕ Close',()=>pop.hidden=true),f,grid,el('small','','Powered by GIPHY'));
    const load=async()=>{grid.textContent='Loading…';try{const r=await fetch('/api/gifs?q='+encodeURIComponent(i.value.trim())),d=await r.json();if(!r.ok)throw new Error(d.error);grid.textContent=d.gifs.length?'':'No GIFs found.';d.gifs.forEach(x=>{const c=btn('',()=>send({gif:x.url})),img=new Image();img.src=x.preview;img.alt=x.title||'GIF';c.append(img);grid.append(c)})}catch(x){grid.textContent=x.message}};
    f.onsubmit=e=>{e.preventDefault();load()};load()};

  let wait; const later=()=>{clearTimeout(wait);wait=setTimeout(()=>draw(),250)};
  const live=db.channel('usrion').on('postgres_changes',{event:'*',schema:'public'},later).subscribe();
  const poll=setInterval(later,15000);
  stop=()=>{clearInterval(poll);clearTimeout(wait);db.removeChannel(live);stop=()=>{}};
  draw(true);
}
})();
