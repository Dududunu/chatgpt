'use strict';
const $=id=>document.getElementById(id),cfg=window.RAZEM_CONFIG||{},live=Boolean(cfg.url&&cfg.publishableKey),root=String(cfg.url||'').replace(/\/$/,'');
const localKey='razem-demo-v1',demoMember={user_id:'demo-self',display_name:'Ja',active:true};
const dayFmt=new Intl.DateTimeFormat('pl-PL',{weekday:'long',day:'numeric',month:'long'}),monthFmt=new Intl.DateTimeFormat('pl-PL',{month:'long',year:'numeric'}),shortFmt=new Intl.DateTimeFormat('pl-PL',{day:'numeric',month:'short'});
function dateKey(d){return d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0')+'-'+String(d.getDate()).padStart(2,'0')}
function parseDate(s){return new Date(s+'T12:00:00')}
function today(){return dateKey(new Date())}
function monthStart(d){return new Date(d.getFullYear(),d.getMonth(),1,12)}
function changeMonth(d,n){return new Date(d.getFullYear(),d.getMonth()+n,1,12)}
function dateValid(s){return /^\d{4}-\d{2}-\d{2}$/.test(s)&&dateKey(parseDate(s))===s}
let session=null,refreshPromise=null,loginEmail='',members=[],me=null,page='mine',month=monthStart(new Date()),selectedDay=null,mineTasks=[],monthTasks=[],editTask=null,returnPage='mine',busy=false,loading=0,loaded=false,recipientMulti=false,recipientSignature='',sessionEpoch=0,monthLoaded='',mineLoaded=false;
function notice(s=''){$('message').textContent=s;$('retryLoad').hidden=!s||!session}
function showAuth(){sessionEpoch++;refreshPromise=null;monthLoaded='';mineLoaded=false;month=monthStart(new Date());try{sessionStorage.removeItem('razem-session-v1')}catch{}session=null;me=null;members=[];mineTasks=[];monthTasks=[];loading++;loaded=false;busy=false;editTask=null;page='mine';selectedDay=null;$('planner').hidden=true;$('auth').hidden=false;$('logout').hidden=true;$('headerName').textContent='';$('mineList').replaceChildren();$('familyList').replaceChildren();$('monthGrid').replaceChildren();$('memberList').replaceChildren();$('taskForm').reset();$('recipients').replaceChildren();recipientSignature='';recipientMulti=false;$('extraDates').replaceChildren();$('formMessage').textContent='';$('accountName').textContent='';$('accountEmail').textContent=''}
function showPlanner(){$('auth').hidden=true;$('planner').hidden=false;$('logout').hidden=!live;$('demo').hidden=live;switchPage('mine',false)}
async function request(path,{method='GET',body,token,prefer}={}){if(!/^https:\/\/[a-z0-9-]+\.supabase\.co$/.test(root)||!String(cfg.publishableKey).startsWith('sb_publishable_'))throw Error('Niepoprawna konfiguracja połączenia.');const headers={apikey:cfg.publishableKey,Accept:'application/json'};if(token)headers.Authorization='Bearer '+token;if(body!==undefined)headers['Content-Type']='application/json';if(prefer)headers.Prefer=prefer;let r;const controller=new AbortController();const timeout=setTimeout(()=>controller.abort(),15000);try{r=await fetch(root+path,{method,headers,body:body===undefined?undefined:JSON.stringify(body),cache:'no-store',credentials:'omit',referrerPolicy:'no-referrer',signal:controller.signal})}catch(err){throw Error(err.name==='AbortError'?'Serwer nie odpowiada. Sprawdź połączenie.':'Brak połączenia z serwerem. Spróbuj ponownie.')}finally{clearTimeout(timeout)}let out=null;const raw=await r.text();if(raw){try{out=JSON.parse(raw)}catch{out=null}}if(!r.ok){const e=new Error(path==='/functions/v1/razem-login'&&typeof out?.error==='string'?out.error:r.status===403?'Brak uprawnień do tej operacji.':r.status===429?'Za dużo prób. Spróbuj później.':'Operacja nie powiodła się ('+r.status+').');e.status=r.status;throw e}return out}
function setSession(s){if(!s?.access_token||!s?.refresh_token)throw Error('Brak prawidłowej sesji.');session={access_token:s.access_token,refresh_token:s.refresh_token,expires:Date.now()+Number(s.expires_in||3600)*1000,user:s.user};}
async function access(){
 if(!session)throw Error('Zaloguj się ponownie.');
 if(session.expires-Date.now()>60000)return session.access_token;
 if(!refreshPromise){const old=session,epoch=sessionEpoch;const pending=request('/auth/v1/token?grant_type=refresh_token',{method:'POST',body:{refresh_token:old.refresh_token}}).then(s=>{if(sessionEpoch!==epoch||session!==old)throw Error('Sesja zakończona.');setSession(s);return session.access_token}).catch(e=>{if(session===old&&sessionEpoch===epoch&&[400,401,403].includes(e.status))showAuth();throw e}).finally(()=>{if(refreshPromise===pending)refreshPromise=null});refreshPromise=pending}
 return refreshPromise
}
async function api(path,opts={}){const epoch=sessionEpoch;const token=await access();if(epoch!==sessionEpoch)throw Error('Sesja zakończona.');try{const result=await request('/rest/v1/'+path,{...opts,token});if(epoch!==sessionEpoch)throw Error('Sesja zakończona.');return result}catch(e){if(epoch===sessionEpoch&&e.status===401)showAuth();throw e}}

async function checkMember(){
 const uid=session?.user?.id;if(!uid)throw Error('Brak identyfikatora konta.');
 const rows=await api('family_members?select=user_id,display_name,active,is_admin&user_id=eq.'+encodeURIComponent(uid)+'&active=eq.true');
 if(!rows?.length){showAuth();throw Error('To konto nie ma dostępu do rodziny.')}me=rows[0];return me
}
async function roster(){if(!live){me=demoMember;members=[demoMember];return}await checkMember();const rows=await api('family_members?select=user_id,display_name,active&active=eq.true&order=display_name.asc,user_id.asc');members=rows||[]}
function demoData(){try{const a=JSON.parse(localStorage.getItem(localKey)||'[]');return Array.isArray(a)?a:[]}catch{return []}}
function mineMatch(t){return Boolean(me&&(t.assigned_to===me.user_id||(!t.assigned_to&&(!t.assignee?.trim()||t.assignee==='Wszyscy'||t.assignee===me.display_name))))}
function sortTasks(a,b){return a.day.localeCompare(b.day)||Number(a.done)-Number(b.done)||(a.time||'99').localeCompare(b.time||'99')||String(a.id).localeCompare(String(b.id))}
async function allRows(params){
 const rows=[];for(let offset=0;;offset+=500){const q=new URLSearchParams(params);q.set('limit','500');q.set('offset',String(offset));q.set('order','day.asc,time.asc.nullslast,id.asc');const batch=await api('family_tasks?'+q);if(!Array.isArray(batch))throw Error('Nie udało się odczytać zadań.');rows.push(...batch);if(batch.length<500)return rows;if(offset>=20000)throw Error('Za dużo zadań. Ogranicz zakres.')}
}
async function readMine(){if(!live)return demoData().filter(t=>mineMatch(t)&&(!t.done||t.day===today())).sort(sortTasks);
 const uid=me.user_id, d=today();const [own,shared]=await Promise.all([
 allRows({select:'*',assigned_to:'eq.'+uid,or:'(done.eq.false,day.eq.'+d+')'}),
 allRows({select:'*',assigned_to:'is.null',or:'(done.eq.false,day.eq.'+d+')'})
 ]);return [...own,...shared.filter(mineMatch)].sort(sortTasks)}
async function readMonth(m){const first=dateKey(m),last=dateKey(changeMonth(m,1));if(!live)return demoData().filter(t=>t.day>=first&&t.day<last).sort(sortTasks);
 return (await allRows({select:'*',and:'(day.gte.'+first+',day.lt.'+last+')'})).sort(sortTasks)}
function currentPage(){return page==='mine'?'pageMine':page==='calendar'?'pageCalendar':page==='add'?'pageAdd':'pageSettings'}
function switchPage(next,fetchData=true){
 page=next;for(const id of ['pageMine','pageCalendar','pageAdd','pageSettings'])$(id).hidden=id!==currentPage();
 for(const b of document.querySelectorAll('[data-page]')){if(b.dataset.page===next)b.setAttribute('aria-current','page');else b.removeAttribute('aria-current')}
 if(next==='calendar'){if(monthLoaded!==dateKey(month))monthTasks=[];renderCalendar();}if(next==='settings')renderSettings();if(next==='mine')renderMine();
 window.scrollTo(0,0);if(fetchData)load()
}
function renderSettings(){
 $('headerName').textContent=me?.display_name||'';$('accountName').textContent=me?.display_name||'Konto';$('accountEmail').textContent=live?(me?.is_admin?'Administrator':'Członek rodziny'):'Tryb demonstracyjny';
 const list=members.map(m=>{const row=document.createElement('div');row.className='setting-row member-row';const identity=document.createElement('span');const avatar=document.createElement('span');avatar.className='member-initial';avatar.textContent=initials(m.display_name);const name=document.createElement('span');name.textContent=m.display_name+(m.user_id===me?.user_id?' (Ty)':'');identity.append(avatar,name);const add=document.createElement('button');add.type='button';add.className='quiet member-add';add.textContent='＋ Zadanie';add.setAttribute('aria-label','Dodaj zadanie dla '+m.display_name);add.onclick=()=>openAdd(today(),m.user_id);row.append(identity,add);return row});$('memberList').replaceChildren(...list);$('familyInvite').hidden=!live||!me?.is_admin;$('memberHint').textContent=members.length<=1?(me?.is_admin?'Zaproś kolejną osobę, aby przypisywać jej zadania.':'Administrator może zaprosić inne osoby.'):'';
}
function empty(text){const p=document.createElement('p');p.className='emptymsg';p.textContent=text;return p}
function person(t){if(t.assigned_to)return members.find(m=>m.user_id===t.assigned_to)?.display_name||t.assignee||'Nieaktywny członek';return t.assignee||'Wszyscy'}
function canReassign(t){return !live||Boolean(me&&(me.is_admin||t.created_by===me.user_id))}
function canEdit(t){return canReassign(t)||Boolean(me&&t.assigned_to===me.user_id)}
function canComplete(t){return canEdit(t)||Boolean(me&&!t.assigned_to&&(!t.assignee?.trim()||t.assignee==='Wszyscy'))}
function taskNode(t,showPerson=true){
 const el=$('taskTemplate').content.firstElementChild.cloneNode(true);el.classList.toggle('done',!!t.done);el.querySelector('.tasktitle').textContent=t.title;const note=el.querySelector('.notes');note.textContent=t.notes||'';note.hidden=!t.notes;
 el.querySelector('.meta').textContent=[t.time?.slice(0,5),t.category,showPerson?person(t):(!t.assigned_to?'Wspólne':null)].filter(Boolean).join(' · ');
 const tick=el.querySelector('.tick');tick.textContent=t.done?'✓':'';tick.setAttribute('aria-pressed',String(!!t.done));tick.setAttribute('aria-label',(t.done?'Odznacz: ':'Wykonano: ')+t.title);tick.onclick=()=>mutate('patch',[t.id],{done:!t.done});
 el.querySelector('.edit').onclick=()=>openEdit(t);el.querySelector('.delete').onclick=()=>{if(confirm('Usunąć zadanie „'+t.title+'”?'))mutate('delete',[t.id])};el.querySelectorAll('button').forEach(b=>b.disabled=busy);tick.disabled=busy||!canComplete(t);el.querySelector('.task-actions').hidden=!canEdit(t);return el
}
function groupLabel(d){return d===today()?'Dzisiaj':d<today()?'Zaległe · '+shortFmt.format(parseDate(d)):dayFmt.format(parseDate(d))}
function renderMine(){
 const box=$('mineList');if(!mineTasks.length){box.replaceChildren(empty(mineLoaded?'Nie masz żadnych zadań.':'Wczytywanie zadań…'));return}
 const groups=new Map();for(const t of mineTasks){if(!groups.has(t.day))groups.set(t.day,[]);groups.get(t.day).push(t)}
 const nodes=[];for(const [d,ts] of groups){const section=document.createElement('section');section.className='task-group';const head=document.createElement('div');head.className='group-header';const h=document.createElement('h2');h.textContent=groupLabel(d);const all=document.createElement('button');all.className='quiet';all.type='button';const done=ts.every(t=>t.done);all.textContent=done?'Odznacz wszystkie':'Zaznacz wszystkie';all.disabled=busy;all.onclick=()=>bulk(ts);head.append(h,all);section.append(head,...ts.map(t=>taskNode(t,false)));nodes.push(section)}box.replaceChildren(...nodes)
}
function renderCalendar(){
 $('monthView').hidden=Boolean(selectedDay);$('dayView').hidden=!selectedDay;
 if(selectedDay){renderDay();return}
 $('monthTitle').textContent=monthFmt.format(month);const first=(month.getDay()+6)%7,total=new Date(month.getFullYear(),month.getMonth()+1,0).getDate(),cells=[];
 const counts=new Map();for(const t of monthTasks){const c=counts.get(t.day)||{total:0,open:0};c.total++;if(!t.done)c.open++;counts.set(t.day,c)}
 for(let i=0;i<first;i++){const blank=document.createElement('span');blank.setAttribute('aria-hidden','true');cells.push(blank)}
 for(let d=1;d<=total;d++){const key=dateKey(new Date(month.getFullYear(),month.getMonth(),d,12));const c=counts.get(key);const b=document.createElement('button');b.type='button';b.className='month-day'+(c?' has-tasks':'')+(key===today()?' is-today':'');b.setAttribute('aria-label',dayFmt.format(parseDate(key))+(c?', '+c.total+' zadań':''));const n=document.createElement('strong');n.textContent=d;const s=document.createElement('small');s.textContent=c?String(c.open):'';b.classList.toggle('all-complete',Boolean(c&&c.open===0));b.append(n,s);b.onclick=()=>{selectedDay=key;renderCalendar();window.scrollTo(0,0)};cells.push(b)}
 $('monthGrid').replaceChildren(...cells)
}
function renderDay(){
 $('dayTitle').textContent=dayFmt.format(parseDate(selectedDay));const list=monthTasks.filter(t=>t.day===selectedDay).sort(sortTasks);
 const ready=monthLoaded===dateKey(month);$('dayCount').textContent=!ready?'Wczytywanie…':list.length?list.filter(t=>t.done).length+' z '+list.length+' wykonanych':'Brak zadań';
 const permitted=list.filter(canComplete);$('dayAll').disabled=busy||!permitted.length;$('dayAll').textContent=permitted.length&&permitted.every(t=>t.done)?'Odznacz dostępne':'Zaznacz dostępne';
 const groups=new Map();for(const t of list){const key=t.assigned_to||'shared:'+person(t);if(!groups.has(key))groups.set(key,{name:person(t),tasks:[]});groups.get(key).tasks.push(t)}const sections=[...groups.values()].map(g=>{const box=document.createElement('section');box.className='person-group';const head=document.createElement('h2');head.className='person-heading';const avatar=document.createElement('span');avatar.className='member-initial';avatar.textContent=initials(g.name);const name=document.createElement('span');name.textContent=g.name;head.append(avatar,name);box.append(head,...g.tasks.map(t=>taskNode(t,false)));return box});$('familyList').replaceChildren(...(sections.length?sections:[empty(ready?'Brak zadań rodziny na ten dzień.':'Wczytywanie zadań…')]))
}
async function load(){
 if(live&&!session)return;const seq=++loading,which=page,m=new Date(month);
 try{await roster();if(seq!==loading)return;renderSettings();
 if(which==='mine'){const data=await readMine();if(seq!==loading||page!==which)return;const changed=JSON.stringify(data)!==JSON.stringify(mineTasks)||!mineLoaded;mineLoaded=true;mineTasks=data;if(changed||!$('mineList').children.length)renderMine();$('mineStatus').textContent=''}
 if(which==='calendar'){const data=await readMonth(m);if(seq!==loading||page!==which)return;const changed=monthLoaded!==dateKey(m)||JSON.stringify(monthTasks)!==JSON.stringify(data);monthLoaded=dateKey(m);monthTasks=data;if(changed)renderCalendar();$('calendarStatus').textContent='';$('dayLoadStatus').textContent=''}
 if(which==='add'&&recipientSignature!==rosterSignature())renderRecipients();notice();
 if(!loaded){loaded=true;if(which==='mine')renderMine()}
 }catch(e){if(seq!==loading)return;notice(e.message);if(which==='mine')$('mineStatus').textContent='Nie udało się pobrać zadań.';if(which==='calendar'){$('calendarStatus').textContent='Nie udało się pobrać kalendarza.';$('dayLoadStatus').textContent='Nie udało się pobrać zadań.'}}
}
function bulk(list){list=list.filter(canComplete);if(!list.length||busy)return;const done=!list.every(t=>t.done);if(confirm((done?'Oznaczyć jako wykonane':'Odznaczyć')+' wszystkie zadania z tej listy?'))mutate('patch',list.map(t=>t.id),{done})}
async function mutate(kind,ids,payload){
 if(busy)return false;busy=true;loading++;notice();if(page==='mine')renderMine();if(page==='calendar')renderCalendar();
 try{if(live){if(kind==='create')await api('family_tasks',{method:'POST',body:payload,prefer:'return=minimal'});else{for(let i=0;i<ids.length;i+=100){const part=ids.slice(i,i+100),path='family_tasks?id=in.('+part.map(encodeURIComponent).join(',')+')';const result=await api(path,{method:kind==='patch'?'PATCH':'DELETE',body:kind==='patch'?payload:undefined,prefer:'return=representation'});if(!Array.isArray(result)||result.length!==part.length)throw Error('Nie wszystkie zadania zostały zmienione.')}}}else{let data=demoData();if(kind==='create')data.push(...payload.map(x=>({...x,id:crypto.randomUUID(),done:false,created_at:new Date().toISOString()})));else if(kind==='patch')data=data.map(t=>ids.includes(t.id)?{...t,...payload}:t);else data=data.filter(t=>!ids.includes(t.id));localStorage.setItem(localKey,JSON.stringify(data))}
 await load();return true
 }catch(e){const message=e.message;await load();notice(message);return false}finally{busy=false;if(page==='mine')renderMine();if(page==='calendar')renderCalendar()}
}

function initials(name){return String(name||'?').trim().split(/\s+/).slice(0,2).map(s=>Array.from(s)[0]||'').join('').toLocaleUpperCase('pl-PL')||'?'}
function rosterSignature(){return JSON.stringify(members.map(m=>[m.user_id,m.display_name]))}
function chosenRecipients(){return [...$('recipients').querySelectorAll('input:checked')].map(e=>e.value)}
function recipientSummary(){
 const ids=chosenRecipients();$('recipientHint').textContent=ids.includes('shared')?'Jedno wspólne zadanie':ids.length>1?'Osobne zadanie dla '+ids.length+' osób':ids.length===1?'Jedna osoba':'Wybierz osobę';
}
function renderRecipients(values){
 const previous=values||chosenRecipients(),valid=new Set([...members.map(m=>m.user_id),'shared']);
 const selected=previous.filter(id=>valid.has(id));if(!selected.length&&!previous.length&&me&&valid.has(me.user_id))selected.push(me.user_id);
 if(editTask)recipientMulti=false;if(selected.length>1)recipientMulti=true;
 $('multiRecipient').hidden=Boolean(editTask)||members.length<2;$('multiRecipient').setAttribute('aria-pressed',String(recipientMulti));$('multiRecipient').textContent=recipientMulti?'Wybierz jedną':'Wybierz kilka';
 $('rosterEmpty').hidden=!live||members.length>1;
 const people=[...members].sort((a,b)=>Number(b.user_id===me?.user_id)-Number(a.user_id===me?.user_id)||a.display_name.localeCompare(b.display_name,'pl'));
 const choices=[...people.map(m=>({value:m.user_id,name:m.user_id===me?.user_id?'Ja':m.display_name,detail:m.user_id===me?.user_id?m.display_name:'',avatar:initials(m.display_name)})),{value:'shared',name:'Wszyscy',detail:'Jedno wspólne zadanie',avatar:'+'}];
 const nodes=choices.map(c=>{
 const l=document.createElement('label');l.className='recipient-row';const input=document.createElement('input');input.type=recipientMulti?'checkbox':'radio';input.name='recipient';input.value=c.value;input.checked=selected.includes(c.value);
 const avatar=document.createElement('span');avatar.className='member-initial';avatar.setAttribute('aria-hidden','true');avatar.textContent=c.avatar;
 const s=document.createElement('span');s.className='recipient-name';const name=document.createElement('strong');name.textContent=c.name;s.append(name);if(c.detail){const d=document.createElement('small');d.textContent=c.detail;s.append(d)}
 l.append(avatar,s,input);
 input.onchange=()=>{if(recipientMulti&&input.checked){for(const other of $('recipients').querySelectorAll('input'))if(other!==input&&(input.value==='shared'||other.value==='shared'))other.checked=false}recipientSummary()};return l});
 $('recipients').replaceChildren(...nodes);if(editTask&&!canReassign(editTask)){$('recipients').querySelectorAll('input').forEach(x=>x.disabled=true);$('multiRecipient').hidden=true}recipientSignature=rosterSignature();recipientSummary()
}
$('multiRecipient').onclick=()=>{const ids=chosenRecipients();recipientMulti=!recipientMulti;renderRecipients(recipientMulti?ids:ids.slice(0,1))};
function goInvite(){if(busy)return;switchPage('settings');if(me?.is_admin){$('inviteDetail').open=true;$('inviteDetail').scrollIntoView({block:'start'})}else $('familySettings').scrollIntoView({block:'start'})}
$('inviteShortcut').onclick=goInvite;$('familyInvite').onclick=goInvite;$('mineAdd').onclick=()=>openAdd();
function extraDate(value=''){const row=document.createElement('div');row.className='extra-date';const input=document.createElement('input');input.type='date';input.required=true;input.value=value;input.setAttribute('aria-label','Kolejny dzień');const remove=document.createElement('button');remove.type='button';remove.textContent='×';remove.setAttribute('aria-label','Usuń dzień');remove.onclick=()=>row.remove();row.append(input,remove);$('extraDates').append(row)}
function resetForm(day=today(),target=me?.user_id){
 editTask=null;recipientMulti=false;$('taskDetails').open=false;$('taskForm').reset();$('editorTitle').textContent='Nowe zadanie';$('save').textContent='Dodaj zadanie';$('formMessage').classList.remove('saved');$('dateInput').value=day;$('dateInput').disabled=false;$('extraDateTools').hidden=false;$('extraDates').replaceChildren();$('cancelEdit').hidden=true;$('formMessage').textContent='';renderRecipients(target?[target]:[])
}
function openAdd(day=today(),target=me?.user_id){if(busy)return;returnPage=page==='add'?'mine':page;resetForm(day,target);switchPage('add')}
function openEdit(t){if(busy||!canEdit(t))return;returnPage=page;editTask=t;recipientMulti=false;$('taskForm').reset();$('taskDetails').open=Boolean(t.notes)||t.category!=='Dom';$('editorTitle').textContent='Edytuj zadanie';$('save').textContent='Zapisz zmiany';$('title').value=t.title;$('notes').value=t.notes||'';$('dateInput').value=t.day;$('dateInput').disabled=true;$('time').value=t.time?.slice(0,5)||'';$('category').value=t.category||'Dom';$('extraDateTools').hidden=true;$('extraDates').replaceChildren();$('cancelEdit').hidden=false;$('formMessage').textContent='';renderRecipients([t.assigned_to||'shared']);switchPage('add')}
$('addDate').onclick=()=>{if($('extraDates').children.length<30)extraDate()};
$('cancelEdit').onclick=()=>{if(busy)return;editTask=null;resetForm();switchPage(returnPage)};
$('taskForm').onsubmit=async e=>{
 e.preventDefault();if(busy)return;const title=$('title').value.trim(),recipientIds=chosenRecipients(),days=[...new Set([$('dateInput').value,...[...$('extraDates').querySelectorAll('input')].map(x=>x.value)])];
 const error=s=>{$('formMessage').classList.remove('saved');$('formMessage').textContent=s};error('');if(!title||!recipientIds.length||!days.every(dateValid)){error('Wpisz nazwę, wybierz osobę i dzień.');return}
 if(recipientIds.some(x=>x!=='shared'&&!members.some(m=>m.user_id===x))){error('Wybierz aktywnych członków rodziny.');return}
 const base={title,notes:$('notes').value.trim(),time:$('time').value||null,category:$('category').value};const forPerson=id=>({...base,assigned_to:id==='shared'?null:id,assignee:id==='shared'?'':members.find(m=>m.user_id===id)?.display_name||''});
 $('save').disabled=true;$('save').textContent='Zapisywanie…';const editing=editTask,origin=returnPage;
 const payload=editing?(canReassign(editing)?forPerson(recipientIds[0]):base):days.flatMap(day=>recipientIds.map(id=>({...forPerson(id),day})));
 const ok=await mutate(editing?'patch':'create',editing?[editing.id]:[],payload);$('save').disabled=false;$('save').textContent=editing?'Zapisz zmiany':'Dodaj zadanie';
 if(ok&&(!live||session)){if(editing){resetForm();switchPage(origin)}else{const who=recipientIds.includes('shared')?'wszystkich':recipientIds.map(id=>members.find(m=>m.user_id===id)?.display_name||'').filter(Boolean).join(', ');resetForm(days[0],recipientIds[0]);$('formMessage').classList.add('saved');$('formMessage').textContent='Dodano dla: '+who+(payload.length>1?' · '+payload.length+' zadań':'');}}else if(!ok)error('Nie udało się zapisać. Spróbuj ponownie.')
};
for(const b of document.querySelectorAll('[data-page]'))b.onclick=()=>{if(busy)return;const next=b.dataset.page;if(next===page){if(next==='calendar'&&selectedDay){selectedDay=null;renderCalendar()}return;}if(next==='add'){openAdd();return}if(next==='calendar'){selectedDay=null;month=monthStart(new Date())}switchPage(next)};
$('prevMonth').onclick=()=>{month=changeMonth(month,-1);monthTasks=[];monthLoaded='';renderCalendar();load()};
$('nextMonth').onclick=()=>{month=changeMonth(month,1);monthTasks=[];monthLoaded='';renderCalendar();load()};
$('calendarToday').onclick=()=>{month=monthStart(new Date());selectedDay=today();monthTasks=[];monthLoaded='';renderCalendar();load()};
$('backMonth').onclick=()=>{selectedDay=null;renderCalendar();window.scrollTo(0,0)};
$('dayAll').onclick=()=>bulk(monthTasks.filter(t=>t.day===selectedDay));
$('dayAdd').onclick=()=>openAdd(selectedDay);$('retryLoad').onclick=()=>load();
$('emailForm').onsubmit=async e=>{e.preventDefault();const button=e.target.querySelector('button');button.disabled=true;loginEmail=$('email').value.trim();notice();try{await request('/auth/v1/otp?redirect_to='+encodeURIComponent(location.origin+location.pathname.replace(/index\.html$/,'')),{method:'POST',body:{email:loginEmail,create_user:false}});$('otpForm').hidden=false;notice('Sprawdź skrzynkę. Jeżeli konto jest dostępne, otrzymasz wiadomość z linkiem lub kodem.')}catch{notice('Nie udało się wysłać wiadomości. Odczekaj minutę i spróbuj ponownie.')}finally{button.disabled=false}};
$('otpForm').onsubmit=async e=>{e.preventDefault();const button=e.target.querySelector('button');button.disabled=true;notice();try{const s=await request('/auth/v1/verify',{method:'POST',body:{email:loginEmail,token:$('otp').value.trim(),type:'email'}});setSession(s);await checkMember();$('otp').value='';showPlanner();await load()}catch(e){showAuth();notice(e.message)}finally{button.disabled=false}};
$('logout').onclick=async()=>{let token=session?.access_token;try{if(session)token=await access()}catch{}showAuth();$('otpForm').hidden=true;$('emailForm').reset();$('otpForm').reset();notice();if(token)try{await request('/auth/v1/logout?scope=local',{method:'POST',token})}catch{notice('Wylogowano lokalnie. Nie udało się zakończyć sesji na serwerze.')}};
async function handleLink(){const fragment=new URLSearchParams(location.hash.slice(1));const query=new URLSearchParams(location.search);const type=fragment.get('type')||query.get('type');const token=fragment.get('access_token'),refresh=fragment.get('refresh_token'),hash=query.get('token_hash');if(!token&&!refresh&&!hash&&!fragment.has('error')&&!query.has('error'))return;history.replaceState(null,'',location.pathname);if(fragment.has('error')||query.has('error')){notice('Link jest nieważny lub wygasł. Poproś o nowy.');return}if(!['magiclink','email','invite'].includes(type)){notice('Nieobsługiwany typ linku. Poproś o link do logowania.');return}try{if(hash){const s=await request('/auth/v1/verify',{method:'POST',body:{token_hash:hash,type:type==='magiclink'?'email':type}});setSession(s)}else{if(!token||!refresh)throw Error('Niekompletny link logowania.');const user=await request('/auth/v1/user',{token});setSession({access_token:token,refresh_token:refresh,expires_in:Math.min(Number(fragment.get('expires_in'))||3600,3600),user})}await checkMember();showPlanner();await load()}catch(e){showAuth();notice(e.message)}}

async function startAuth(){showAuth();await handleLink()}
if(live){startAuth();setInterval(()=>{if(session&&!busy&&!document.hidden)load()},15000);document.addEventListener('visibilitychange',()=>{if(!document.hidden&&session&&!busy)load()})}else{roster().then(()=>{showPlanner();load()});window.addEventListener('storage',e=>{if(e.key===localKey)load()})}
if('serviceWorker'in navigator&&location.protocol!=='file:')navigator.serviceWorker.register('./sw.js').catch(()=>{});
