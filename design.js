'use strict';
(function(){
 const e=id=>document.getElementById(id);
 const themeKey='razem-ui-theme';
 const toggle=e('themeToggle');
 const system=matchMedia('(prefers-color-scheme: dark)');
 let mode='system';try{mode=localStorage.getItem(themeKey)||'system'}catch{}
 function apply(){const dark=mode==='dark'||(mode==='system'&&system.matches);document.documentElement.dataset.theme=dark?'dark':'light';toggle.setAttribute('aria-pressed',String(dark));toggle.setAttribute('aria-label',dark?'Włącz jasny motyw':'Włącz ciemny motyw');toggle.innerHTML=dark?'<svg class="ui-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" aria-hidden="true"><circle cx="12" cy="12" r="4"/><path d="M12 2v2m0 16v2M2 12h2m16 0h2M5 5l1 1m12 12 1 1M19 5l-1 1M6 18l-1 1"/></svg>':'<svg class="ui-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" aria-hidden="true"><path d="M20 15A9 9 0 0 1 9 4a9 9 0 1 0 11 11Z"/></svg>';document.querySelector('meta[name=theme-color]').content=dark?'#161924':'#f5f6fa'}
 toggle.onclick=()=>{mode=document.documentElement.dataset.theme==='dark'?'light':'dark';try{localStorage.setItem(themeKey,mode)}catch{}apply()};system.addEventListener?.('change',()=>{if(mode==='system')apply()});apply();
 const dateFormat=new Intl.DateTimeFormat('pl-PL',{weekday:'long',day:'numeric',month:'long'});e('todayLabel').textContent=dateFormat.format(new Date()).toLocaleUpperCase('pl-PL');
 function sync(){const dayTasks=tasks.filter(x=>x.day===selected),done=dayTasks.filter(x=>x.done).length,total=dayTasks.length,percent=total?Math.round(done/total*100):0;const weekDone=tasks.filter(x=>x.done).length;
 e('percentText').textContent=percent+'%';e('ringValue').setAttribute('stroke-dasharray',percent+' 100');e('weekBar').value=tasks.length?weekDone/tasks.length*100:0;
 e('progressCaption').textContent=!total?'Brak zadań na ten dzień.':done===total?'Wszystko zrobione!':(total-done)+' do zrobienia';
 e('taskCount').textContent=total?total+' '+(total===1?'zadanie':(total%10>=2&&total%10<=4&&!(total%100>=12&&total%100<=14))?'zadania':'zadań')+' · '+(total-done)+' pozostało':'Zaplanuj dzień po swojemu';
 e('calendarSummary').textContent=new Set(tasks.map(x=>x.day)).size+' / 7 dni';e('monthLabel').textContent=new Intl.DateTimeFormat('pl-PL',{month:'long',year:'numeric'}).format(week).toLocaleUpperCase('pl-PL');e('nAll').textContent=total;e('nOpen').textContent=total-done;e('nDone').textContent=done;for(const b of document.querySelectorAll('[data-filter]'))b.setAttribute('aria-pressed',String(b.dataset.filter===e('filter').value));e('navPush').hidden=!live;
 for(const d of e('days').children){const list=tasks.filter(t=>t.day===d.dataset.day);d.classList.toggle('all-done',list.length>0&&list.every(t=>t.done));d.setAttribute('aria-label',dateFormat.format(parseDate(d.dataset.day))+', '+list.length+' zadań')}
 }
 new MutationObserver(sync).observe(e('tasks'),{childList:true});sync();
 const jump=id=>{e(id).scrollIntoView({behavior:matchMedia('(prefers-reduced-motion: reduce)').matches?'instant':'smooth',block:'start'});e('navPlan').classList.toggle('nav-active',id==='calendarPanel');e('navTasks').classList.toggle('nav-active',id==='weekPanel')};
 e('navPlan').onclick=()=>{e('today').click();jump('calendarPanel')};e('navTasks').onclick=()=>jump('weekPanel');for(const b of document.querySelectorAll('[data-filter]'))b.onclick=()=>{e('filter').value=b.dataset.filter;render()};e('navAdd').onclick=()=>e('add').click();e('inlineAdd').onclick=()=>e('add').click();e('navPush').onclick=()=>e('pushOpen').click();
 for(const d of document.querySelectorAll('dialog'))d.addEventListener('click',ev=>{if(ev.target!==d)return;const r=d.getBoundingClientRect();if(ev.clientX<r.left||ev.clientX>r.right||ev.clientY<r.top||ev.clientY>r.bottom){if(d.id==='pushDialog')e('pushClose').click();else e('close').click()}});
})();