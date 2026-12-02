'use strict';
(function(){
 const e=id=>document.getElementById(id);
 const feedback=s=>{e('authFeedback').textContent=s};
 const adminFeedback=s=>{e('adminFeedback').textContent=s};
 let authBusy=false,adminBusy=false,lastAdmin=null;
 async function call(body,authorized=false){return request('/functions/v1/razem-login',{method:'POST',body,token:authorized?await access():undefined})}
 e('nickForm').onsubmit=async ev=>{ev.preventDefault();if(authBusy)return;authBusy=true;const btn=ev.target.querySelector('button');btn.disabled=true;btn.textContent='Logowanie…';feedback('');notice();try{const s=await call({action:'code_login',nickname:e('nickname').value.trim(),code:e('loginCode').value.trim()});setSession(s);await checkMember();e('nickForm').reset();e('adminLogin').open=false;showPlanner();await load()}catch(err){showAuth();feedback(err.message)}finally{e('loginCode').value='';btn.disabled=false;btn.textContent='Wejdź';authBusy=false}};
 function statusText(s){if(s.used)return 'Zaproszenie wykorzystane.';if(s.locked)return 'Kod zablokowany — ustaw nowy.';if(Date.parse(s.expires_at)<=Date.now())return 'Kod wygasł — ustaw nowy.';if(s.reserved)return 'Trwa rejestracja.';return 'Zaproszenie aktywne do '+new Intl.DateTimeFormat('pl-PL',{dateStyle:'short',timeStyle:'short'}).format(new Date(s.expires_at))+'.'}
 async function refreshAdmin(full=false){const uid=me?.user_id;if(!session||!me?.is_admin||page!=='settings')return;try{const p=await call({action:'invite_status'},true);if(me?.user_id!==uid)return;e('inviteStatus').textContent=statusText(p);if(full){const [a,targets]=await Promise.all([call({action:'profile'},true),call({action:'login_targets'},true)]);if(me?.user_id!==uid)return;e('adminNick').value=a.nickname||'';const old=e('loginTarget').value;const opts=targets.map(t=>{const o=document.createElement('option');o.value=t.id;o.textContent=t.nickname+(t.id===uid?' (Ty)':'');return o});e('loginTarget').replaceChildren(...opts);if(targets.some(t=>t.id===old))e('loginTarget').value=old}}catch(err){adminFeedback(err.message)}}
 function sync(){const allowed=Boolean(live&&session&&me?.is_admin);e('adminSettings').hidden=!allowed;if(!allowed){lastAdmin=null;e('newInvite').value='';e('targetCode').value='';e('adminNick').value='';e('inviteStatus').textContent='';e('loginTarget').replaceChildren();adminFeedback('');return}if(page==='settings'&&lastAdmin!==me.user_id){lastAdmin=me.user_id;refreshAdmin(true)}else if(page!=='settings')lastAdmin=null}
 const oldRender=renderSettings;renderSettings=function(){oldRender();sync()};
 new MutationObserver(sync).observe(e('pageSettings'),{attributes:true,attributeFilter:['hidden']});
 new MutationObserver(()=>{if(e('planner').hidden){e('nickForm').reset();e('adminLogin').open=false}sync()}).observe(e('planner'),{attributes:true,attributeFilter:['hidden']});
 function randomCode(){const x=new Uint32Array(1);const limit=Math.floor(4294967296/90000000)*90000000;do{crypto.getRandomValues(x)}while(x[0]>=limit);return String(10000000+x[0]%90000000)}
 e('generateInvite').onclick=()=>{e('newInvite').value=randomCode()};
 e('generateTargetCode').onclick=()=>{e('targetCode').value=randomCode()};
 async function runAdmin(form,action){if(adminBusy||!me?.is_admin||!session)return;adminBusy=true;const btn=form.querySelector('button[type=submit]');btn.disabled=true;adminFeedback('');try{await action()}catch(err){adminFeedback(err.message)}finally{btn.disabled=false;adminBusy=false}}
 e('adminNickForm').onsubmit=ev=>{ev.preventDefault();runAdmin(ev.target,async()=>{const p=await call({action:'set_nick',nickname:e('adminNick').value.trim()},true);e('adminNick').value=p.nickname;adminFeedback('Nick zapisany.');await refreshAdmin(true)})};
 e('inviteForm').onsubmit=ev=>{ev.preventDefault();runAdmin(ev.target,async()=>{await call({action:'rotate',code:e('newInvite').value.trim()},true);adminFeedback('Zaproszenie zapisane. Przekaż kod jednej nowej osobie.');await refreshAdmin()})};
 e('loginIssueForm').onsubmit=ev=>{ev.preventDefault();runAdmin(ev.target,async()=>{await call({action:'issue_login',code:e('targetCode').value.trim(),target_uid:e('loginTarget').value},true);adminFeedback('Kod logowania zapisany. Przekaż go wybranej osobie.')})};
 setInterval(()=>{if(!document.hidden&&page==='settings'&&!adminBusy)refreshAdmin()},15000);sync();
})();