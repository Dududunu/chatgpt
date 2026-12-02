const fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict');
const html=fs.readFileSync('index.html','utf8'),sw=fs.readFileSync('sw.js','utf8'),app=fs.readFileSync('app.js','utf8');
const ids=[...html.matchAll(/\bid="([^"]+)"/g)].map(x=>x[1]);assert.equal(new Set(ids).size,ids.length,'duplicate DOM ids');
for(const [file,regex] of [['app.js',/\$\('([^']+)'\)/g],['push.js',/\bel\('([^']+)'\)/g],['login.js',/\be\('([^']+)'\)/g]]){for(const [,id] of fs.readFileSync(file,'utf8').matchAll(regex))assert(ids.includes(id),file+': missing '+id)}
for(const [,asset] of html.matchAll(/(?:src|href)="([^"]+\?v=\d+)"/g))assert(sw.includes("'./"+asset+"'"),'cache asset mismatch: '+asset);
assert(!/sessionStorage\.setItem|localStorage\.setItem\(['"]razem-session/.test(app),'persistent session');
const ctx=vm.createContext({window:{RAZEM_CONFIG:{url:'https://test.supabase.co',publishableKey:'sb_publishable_test'}},document:{getElementById:()=>null},console});
vm.runInContext(app.slice(0,app.indexOf("$('multiRecipient').onclick=")),ctx);
const check=(code,expected)=>assert.equal(vm.runInContext(code,ctx),expected,code);
check("dateValid('2028-02-29')",true);check("dateValid('2026-02-29')",false);check("dateKey(changeMonth(parseDate('2026-12-01'),1))",'2027-01-01');
check("me=null;canEdit({})",false);check("me={user_id:'a',is_admin:false};canEdit({created_by:'b',assigned_to:'c'})",false);
check("canEdit({assigned_to:'a'})",true);check("canReassign({assigned_to:'a',created_by:'b'})",false);
check("canComplete({assigned_to:null,assignee:''})",true);check("canEdit({assigned_to:null,assignee:'',created_by:'b'})",false);
check("mineMatch({assigned_to:'b'})",false);check("mineMatch({assigned_to:'a'})",true);check("mineMatch({assigned_to:null,assignee:' '})",true);
check("me.is_admin=true;canReassign({created_by:'b'})",true);console.log('DOM, cache, dates, session storage and task permission checks passed');
