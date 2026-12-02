'use strict';
(function(){
 const el=id=>document.getElementById(id);
 const defaults={notify_new:true,notify_change:false,notify_done:false,reminder:60,daily:false,daily_min:480,weekly:false,weekly_min:1140,quiet:false,quiet_start:1320,quiet_end:420,details:false};
 let registration=null,subscription=null,publicKey=null,registered=false,working=false;
 const supported=()=>window.isSecureContext&&'serviceWorker'in navigator&&'PushManager'in window&&'Notification'in window;
 const ios=()=>/iPhone|iPad|iPod/.test(navigator.userAgent)||(navigator.platform==='MacIntel'&&navigator.maxTouchPoints>1);
 const installed=()=>navigator.standalone===true||window.matchMedia('(display-mode: standalone)').matches;
 const note=s=>{el('pushStatus').textContent=s};
 function fill(p){p={...defaults,...p};el('pNew').checked=p.notify_new;el('pReminder').checked=p.reminder>0;el('pDetails').checked=p.details}
 function read(){return {...defaults,notify_new:el('pNew').checked,reminder:el('pReminder').checked?60:0,details:el('pDetails').checked}}
 function update(){el('pushEnable').hidden=registered;el('pushEnable').disabled=working||!publicKey||!registration||!supported()||Notification.permission==='denied';el('pushDisable').hidden=!subscription&&!registered;el('pushDisable').disabled=working;el('pushFields').disabled=working||!registered;el('pushClose').disabled=working}
 async function call(body){if(!session)throw Error('Zaloguj się ponownie.');return request('/functions/v1/razem-push',{method:'POST',body,token:await access()})}
 function bytes(key){const v=key.replace(/-/g,'+').replace(/_/g,'/');return Uint8Array.from(atob(v+'='.repeat((4-v.length%4)%4)),c=>c.charCodeAt(0))}
 async function ready(){const reg=await navigator.serviceWorker.register('./sw.js');if(reg.active)return reg;return Promise.race([navigator.serviceWorker.ready,new Promise((_,reject)=>setTimeout(()=>reject(Error('Uruchom aplikację ponownie.')),10000))])}
 async function open(){if(!session||working)return;if(!el('pushDialog').open)el('pushDialog').showModal();working=true;registration=null;subscription=null;publicKey=null;registered=false;fill(defaults);note('Sprawdzanie ustawień…');update();try{if(ios()&&!installed()){note('Na iPhonie dodaj Razem do ekranu początkowego i uruchom z ikony.');return}if(!supported()){note('Ta przeglądarka nie obsługuje Web Push.');return}if(Notification.permission==='denied'){note('Powiadomienia zablokowane. Sprawdź ustawienia systemu.');return}registration=await ready();subscription=await registration.pushManager.getSubscription();const data=await call({action:'get',endpoint:subscription?.endpoint});publicKey=data.publicKey;registered=Boolean(subscription&&data.settings);if(data.settings)fill(data.settings);note(registered?'Powiadomienia włączone na tym urządzeniu.':'Powiadomienia wyłączone. Włącz je, aby otrzymywać przypomnienia.')}catch(e){note(e.message)}finally{working=false;update()}}
 el('pushOpen').onclick=open;
 el('pushClose').onclick=()=>{if(!working)el('pushDialog').close()};
 el('pushDialog').addEventListener('cancel',e=>{if(working)e.preventDefault()});
 el('pushEnable').onclick=async()=>{if(working||!registration||!publicKey||!session)return;working=true;update();try{let permission=Notification.permission;if(permission!=='granted')permission=await Notification.requestPermission();if(permission!=='granted')throw Error('Nie udzielono zgody.');if(!subscription)subscription=await registration.pushManager.subscribe({userVisibleOnly:true,applicationServerKey:bytes(publicKey)});const result=await call({action:'save',subscription:subscription.toJSON(),settings:read()});fill(result.settings);registered=true;note('Włączono. Wyślij powiadomienie testowe.')}catch(e){note(e.message)}finally{working=false;update()}};
 el('pushSettings').onsubmit=async e=>{e.preventDefault();if(working||!subscription||!registered)return;const settings=read();working=true;update();try{const result=await call({action:'save',subscription:subscription.toJSON(),settings});fill(result.settings);note('Zapisano ustawienia.')}catch(e){note(e.message)}finally{working=false;update()}};
 el('pushTest').onclick=async()=>{if(working||!registered||!subscription)return;working=true;update();try{await call({action:'test',endpoint:subscription.endpoint});note('Usługa push przyjęła test. Sprawdź centrum powiadomień.')}catch(e){note(e.message)}finally{working=false;update()}};
 async function stop(sub){if(!sub)return true;let removed=false,unsub=false;try{await call({action:'remove',endpoint:sub.endpoint});removed=true}catch{}try{unsub=await sub.unsubscribe()}catch{}return removed||unsub}
 el('pushDisable').onclick=async()=>{if(working)return;working=true;update();try{if(!await stop(subscription))throw Error('Nie udało się wyłączyć powiadomień.');subscription=null;registered=false;note('Powiadomienia wyłączone.')}catch(e){note(e.message)}finally{working=false;update()}};
 const oldLogout=el('logout').onclick;
 el('logout').onclick=async()=>{if(working)return;working=true;let ok=true;try{if(supported()){const reg=await navigator.serviceWorker.getRegistration('./');ok=await stop(reg?await reg.pushManager.getSubscription():null)}}catch{ok=false}finally{working=false;if(el('pushDialog').open)el('pushDialog').close();await oldLogout();if(!ok)notice('Nie potwierdzono wyłączenia powiadomień. Sprawdź ustawienia telefonu.')}};
 new MutationObserver(()=>{if(el('planner').hidden&&el('pushDialog').open)el('pushDialog').close();el('pushOpen').hidden=!live}).observe(el('planner'),{attributes:true,attributeFilter:['hidden']});
 el('pushOpen').hidden=!live;
})();