// Real GoTrue JWT + real Edge Runtime + PostgREST + PostgreSQL, synthetic data only.
import assert from 'node:assert/strict';
import {randomUUID} from 'node:crypto';
const {createClient}=await import(process.env.SUPABASE_SDK_MODULE||'@supabase/supabase-js');
const url=process.env.API_URL,anon=process.env.ANON_KEY,service=process.env.SERVICE_ROLE_KEY;
assert.match(url||'',/^http:\/\/127\.0\.0\.1:\d+$/);assert.ok(anon&&service);
const client=key=>createClient(url,key,{auth:{persistSession:false,autoRefreshToken:false}}),admin=client(service),pupil=client(anon),outsider=client(anon),teacher=client(anon);
const check=(r,msg)=>{if(r.error)throw Error(msg+': '+r.error.message);return r.data};
const classId=process.env.MATHAS_MIXED_PILOT_CLASS_ID,studentId=randomUUID(),teacherStudent=randomUUID();
assert.match(classId||'',/^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/);
const student=check(await pupil.auth.signInAnonymously(),'pupil auth').session;
const other=check(await outsider.auth.signInAnonymously(),'outsider auth').session;
const teacherEmail='local-'+randomUUID()+'@example.test',teacherPassword='LocalOnly!'+randomUUID();
const prof=check(await teacher.auth.signUp({email:teacherEmail,password:teacherPassword}),'teacher auth').session;
assert.ok(student.user.is_anonymous&&!prof.user.is_anonymous);
check(await admin.from('connect_students').insert([{id:studentId,display_name:'Fictif Mélange'},{id:teacherStudent,display_name:'Monsieur T'}]),'profiles');
check(await admin.from('connect_classes').insert({id:classId,name:'Classe fictive Mélange'}),'class');
check(await admin.from('connect_multiplier_locks').insert({class_id:classId,scope_key:'class',multipliers:[4,9]}),'existing multiplication-only lock');
check(await admin.from('connect_enrollments').insert({id:randomUUID(),class_id:classId,student_id:studentId}),'membership');
check(await admin.from('connect_devices').insert({id:randomUUID(),auth_user_id:student.user.id,student_id:studentId,state:'approved'}),'approval');
check(await admin.from('connect_teachers').insert({auth_user_id:prof.user.id}),'teacher');
check(await admin.from('connect_teacher_players').insert({teacher_id:prof.user.id,student_id:teacherStudent}),'teacher player');
check(await admin.from('connect_class_permissions').insert({class_id:classId,teacher_id:prof.user.id,can_manage:true}),'permission');
check(await admin.from('connect_xp_credits').insert({student_id:studentId,app_key:'addition-ecrite-simple',xp_credited:22}),'old XP');
async function post(session,body={},endpoint='connect-results'){
 const response=await fetch(url+'/functions/v1/'+endpoint,{method:'POST',headers:{apikey:anon,...(session?{authorization:'Bearer '+session.access_token}:{}),'content-type':'application/json'},body:JSON.stringify({classId,appKey:'melange-calculs-ecrits',expectedStudentId:session?.user?.id===prof.user.id?teacherStudent:studentId,...body})});
 return {status:response.status,body:await response.json()};
}
const ok=r=>{assert.equal(r.status,200,JSON.stringify(r));assert.equal(r.body.ok,true);return r.body};
check(await admin.from('connect_apps').update({enabled:false}).eq('app_key','melange-calculs-ecrits'),'LOCAL reset catalogue fixture');
assert.equal((await post(null,{action:'student-load'})).status,401);
assert.equal((await post(student,{action:'student-load'})).body.error,'app_disabled');
check(await admin.from('connect_apps').update({enabled:true}).eq('app_key','melange-calculs-ecrits'),'LOCAL enable only');
assert.equal((await post(other,{action:'student-load'})).status,403);
const outsideClass=await post(student,{action:'student-load',classId:randomUUID()});
assert.equal(outsideClass.status,403);assert.equal(outsideClass.body.error,'forbidden');
assert.equal(ok(await post(student,{action:'student-me'},'connect-api')).status,'approved');
assert.equal(ok(await post(prof,{action:'teacher-player'},'connect-api')).status,'approved');
const event={action:'game-record-v2',schemaVersion:1,eventId:randomUUID(),mode:'classic',level:1,score:4,total:4,points:0,expectedRevision:0,expectedResetEpoch:0,
 operationsSelectedAtStart:['add','sub','mul'],operationsCompleted:['add','sub','mul','add'],firstTry:[true,true,true,true],aidUsed:false,masterMode:false};
assert.equal((await post(student,{...event,action:'game-record'})).body.error,'start_ticket_required');
const slug='class-'+classId.replace(/-/g,'');
 const matrix=ok(await post(prof,{action:'teacher-app-matrix-get'}));
 assert.deepEqual(matrix.spaces.map(s=>({classId:s.classId,slug:s.slug})),[{classId,slug}],'only actual managed classes');
 assert.ok(matrix.apps.some(a=>a.app_key==='melange-calculs-ecrits'),'mixed remains available for teacher activation');
 assert.equal(matrix.entries.filter(x=>x.app_key==='melange-calculs-ecrits').length,0,'new class has no explicit visible entry');
 const entry={slug,appKey:'melange-calculs-ecrits',section:'calculs_ecrits',order:60,visible:true,featured:false};
 const startRequest={action:'game-start',mode:'classic',level:1,total:4,operationsSelectedAtStart:['add','sub','mul'],expectedRevision:0,expectedResetEpoch:0,expectedMultiplierLockVersion:null,expectedTableAidAllowed:true};
 assert.equal((await post(student,startRequest)).body.error,'app_hidden_for_class');
 assert.equal((await post(student,{action:'teacher-app-matrix-save',changes:[entry]})).status,403);
 assert.equal((await post(prof,{action:'teacher-app-matrix-save',changes:[{...entry,slug:'observation'}]})).status,400);
 ok(await post(prof,{action:'teacher-app-matrix-save',changes:[entry]}));
 // Directly verify real PostgREST FK relation and catalogue Edge before the browser.
 const catalogueRows=check(await admin.from('connect_hub_preset_entries').select('app_key,connect_apps!inner(enabled)').eq('preset_slug',slug).eq('visible',true),'local PostgREST catalogue relationship');
 assert.ok(catalogueRows.some(row=>row.app_key===entry.appKey&&row.connect_apps?.enabled===true));
 const catalogueReply=await fetch(url+'/functions/v1/connect-catalog?class='+classId);
 assert.equal(catalogueReply.status,200,'real catalogue Edge HTTP');const catalogue=await catalogueReply.json();
 assert.ok(catalogue.ok&&catalogue.apps.some(row=>row.app_key===entry.appKey));
 console.log('PASS actual catalogue Edge + PostgreSQL relationship');
 // Directly verify isolated teacher operation permissions and pupil inheritance.
 const multiplicationLocksBefore=check(await admin.from('connect_multiplier_locks').select('multipliers').eq('class_id',classId).eq('scope_key','class'),'multiplication locks baseline');
 const initialOps=ok(await post(prof,{action:'teacher-operations-get'}));
 assert.equal(initialOps.locks.length,0);
 assert.equal((await post(student,{action:'teacher-operations-set',operations:['add']})).status,403);
 ok(await post(prof,{action:'teacher-operations-set',operations:['add']}));
 let locked=ok(await post(student,{action:'student-load'}));
 assert.deepEqual(locked.operationLock,['add']);
 assert.ok(locked.operationLockVersion);
 assert.equal((await post(student,{...startRequest,operationsSelectedAtStart:['sub'],
   expectedOperationLockVersion:locked.operationLockVersion})).body.error,'start_permissions_required');
 // An individual exception replaces the inherited class minimum.
 ok(await post(prof,{action:'teacher-operations-set',studentId,operations:['sub']}));
 locked=ok(await post(student,{action:'student-load'}));
 assert.deepEqual(locked.operationLock,['sub']);
 assert.equal((await post(student,{...startRequest,operationsSelectedAtStart:['add'],
   expectedOperationLockVersion:locked.operationLockVersion})).body.error,'start_permissions_required');
 ok(await post(prof,{action:'teacher-operations-set',studentId,operations:null}));
 locked=ok(await post(student,{action:'student-load'}));
 assert.deepEqual(locked.operationLock,['add']);
 ok(await post(prof,{action:'teacher-operations-set',operations:null}));
 locked=ok(await post(student,{action:'student-load'}));
 assert.equal(locked.operationLock,null);
 assert.equal(locked.operationLockVersion,null);
 const multiplicationLocks=check(await admin.from('connect_multiplier_locks').select('multipliers').eq('class_id',classId).eq('scope_key','class'),'multiplication locks unchanged');
 assert.deepEqual(multiplicationLocks,multiplicationLocksBefore,'les réglages de Multiplication simple sont restés identiques');
 const issued=ok(await post(student,startRequest));assert.ok(issued.eventId);
 assert.equal((await post(student,{...event,action:'game-record-v2',eventId:randomUUID()})).body.error,'start_ticket_invalid');
 assert.equal((await post(student,{...event,action:'game-record-v2',eventId:issued.eventId,level:2,expectedRevision:1})).body.error,'start_ticket_invalid');
 assert.equal((await post(student,{...event,eventId:issued.eventId,multipliersSelectedAtStart:[2,7]})).body.error,'start_ticket_invalid','pool absent from ticket must not be added to proof');
 assert.ok((await pupil.from('connect_school_start_tickets').select('event_id')).error,'no direct pupil ticket access');
 event.eventId=issued.eventId;
const result=ok(await post(student,event));assert.equal(result.xp.delta,28);assert.equal(result.xp.total,50);
const projected=check(await admin.from('connect_projection_score_events').select('event_id,class_id').eq('student_id',studentId).single(),'first certified captured event');assert.equal(projected.event_id,event.eventId);assert.equal(projected.class_id,classId);
const firstHistory=ok(await post(student,{action:'student-score-history'},'connect-projection-v2'));
assert.equal(firstHistory.todayBest.eventId,event.eventId);assert.equal(firstHistory.boardTodayBest,0);
console.log('PASS actual projection Edge + SQL summary before native browser');
const duplicate=ok(await post(student,event));assert.equal(duplicate.duplicate,true);assert.equal(duplicate.xp.delta,0);
const loaded=ok(await post(student,{action:'student-load'}));assert.equal(loaded.state.classic[0][4],4);assert.equal(loaded.state.eligible.classic[0][4],4);
const legacyAck=ok(await post(student,{...event,action:'game-record'}));assert.equal(legacyAck.duplicate,true);assert.equal(legacyAck.xp.delta,0);
 const updatedMatrix=ok(await post(prof,{action:'teacher-app-matrix-get'}));
 assert.deepEqual(updatedMatrix.entries.filter(x=>x.app_key===entry.appKey).map(x=>[x.preset_slug,x.visible,x.featured]),[[slug,true,false]]);
 const legacy=check(await admin.from('connect_hub_preset_entries').select('preset_slug,visible').eq('app_key',entry.appKey).in('preset_slug',['observation','phase1','phase2','2eco']),'isolated historical fixtures');
 assert.equal(legacy.length,4);assert.ok(legacy.every(x=>!x.visible),'unmanaged historical settings untouched');
const detail=ok(await post(prof,{action:'teacher-detail',studentId}));assert.equal(detail.state.classic[0][4],4);assert.equal(detail.xp.appXp,28);
assert.equal((await post(student,{action:'teacher-parcours-restart',scope:'class',repeatXp:false})).status,403);
const reset=ok(await post(prof,{action:'teacher-parcours-restart',scope:'student',studentId,repeatXp:false}));assert.equal(reset.parcours,2);
assert.equal((await post(student,event)).body.error,'stale_reset_epoch');
async function recordFresh(session,e){const ticket=ok(await post(session,{action:'game-start',mode:e.mode,level:e.level,total:e.total,operationsSelectedAtStart:e.operationsSelectedAtStart,expectedRevision:e.expectedRevision,expectedResetEpoch:e.expectedResetEpoch,expectedMultiplierLockVersion:null,expectedTableAidAllowed:true,...(e.expectedStudentId?{expectedStudentId:e.expectedStudentId}:{})}));e.eventId=ticket.eventId;return ok(await post(session,e));}
const replay=await recordFresh(student,{...event,expectedRevision:2,expectedResetEpoch:1});assert.equal(replay.xp.delta,0);assert.equal(replay.xp.total,50);
const forbidden=await pupil.rpc('connect_mixed_xp_sync_v1',{p_student:studentId,p_app:'melange-calculs-ecrits',p_force:false});assert.ok(forbidden.error,'no authenticated direct RPC');
const old=check(await admin.from('connect_xp_credits').select('xp_credited').eq('student_id',studentId).eq('app_key','addition-ecrite-simple').single(),'old XP retained');assert.equal(old.xp_credited,22);
// Same authenticated pipeline, new fictitious pupil: browser-supplied rate hints
// cannot turn a one-operation journal into full credit.
const rateStudent=randomUUID();
check(await admin.from('connect_students').insert({id:rateStudent,display_name:'Fictif taux XP'}),'rate profile');
check(await admin.from('connect_enrollments').insert({id:randomUUID(),class_id:classId,student_id:rateStudent}),'rate membership');
check(await admin.from('connect_devices').insert({id:randomUUID(),auth_user_id:other.user.id,student_id:rateStudent,state:'approved'}),'rate approval');
const quarterEvent={...event,eventId:randomUUID(),expectedStudentId:rateStudent,operationsSelectedAtStart:['add'],operationsCompleted:Array(4).fill('add'),xpRate:1,xpPoints:594};
const quarterAck=await recordFresh(other,quarterEvent);assert.equal(quarterAck.xp.delta,7);assert.equal(quarterAck.xp.appXp,7);assert.equal(quarterAck.xp.rulesetVersion,3);
const halfEvent={...quarterEvent,eventId:randomUUID(),expectedRevision:1,operationsSelectedAtStart:['add','sub']};
const halfAck=await recordFresh(other,halfEvent);assert.equal(halfAck.xp.delta,7);assert.equal(halfAck.xp.appXp,14);
const topupEvent={...halfEvent,eventId:randomUUID(),expectedRevision:2,operationsSelectedAtStart:['add','sub','mul']};
const topupAck=await recordFresh(other,topupEvent);assert.equal(topupAck.xp.delta,14);assert.equal(topupAck.xp.appXp,28);
assert.equal(ok(await post(other,topupEvent)).xp.delta,0);
assert.equal((await recordFresh(other,{...topupEvent,expectedRevision:3})).xp.delta,0);
console.log('PASS real Auth+Edge+SQL: one selected → 7 XP, two → only 7, three → only 14, repeated proof/game → 0; client rate hints ignored');
console.log('PASS real local Auth+Edge+SQL without release secret: foreign-class 403, approved pupil, teacher player, 28 XP ACK, duplicate0, professor results, reset epoch, no recollection, other game intact');
if(process.env.SDK_BROWSER_PATH){
 const {readFileSync}=await import('node:fs'),{chromium}=await import(process.env.PLAYWRIGHT_MODULE||'playwright');
 const {playMixedClassic}=await import('./calculs-melanges-real-play-helper.mjs');
 const sdk=readFileSync(process.env.SDK_BROWSER_PATH,'utf8'),site=process.env.MATHAS_TEST_SITE||'http://127.0.0.1:8765',SDK_URL='https://esm.sh/@supabase/supabase-js@2.95.0';
 assert.match(site,/^http:\/\/127\.0\.0\.1:\d+$/);
 const browser=await chromium.launch({headless:true,args:['--no-sandbox'],...(process.env.CHROMIUM_PATH?{executablePath:process.env.CHROMIUM_PATH}:{})});
 const errors=[];
 async function setup(context){
  // Chromium's local-network permission is scoped to this disposable loopback origin.
  await context.grantPermissions(['local-network-access'],{origin:site});
  await context.route('**/*',route=>{
   const u=new URL(route.request().url());if([new URL(site).origin,new URL(url).origin].includes(u.origin))return route.continue();
   // Public catalogue/avatars render decorative images. The local Auth
   // recipe never reaches these hosts; unexpected external API/script
   // requests still fail, as before.
   if(['stylesheet','font'].includes(route.request().resourceType())&&['https://fonts.googleapis.com','https://fonts.gstatic.com'].includes(u.origin))return route.abort('blockedbyclient');
   if(route.request().resourceType()==='image'&&['https://raw.githubusercontent.com','https://mr-tat.github.io','https://avatars.githubusercontent.com'].includes(u.origin))
    return route.abort('blockedbyclient');
   throw Error('No external request allowed in local auth recipe: '+route.request().resourceType()+' '+u.origin+u.pathname);
  });
  await context.route(SDK_URL,route=>route.fulfill({status:200,contentType:'text/javascript',body:sdk}));
  await context.route('**/tests/.mixed-auth-only.html',route=>route.fulfill({status:200,contentType:'text/html',body:'<!doctype html><title>Local Auth only</title>'}));
 }
 try{
  const context=await browser.newContext();await setup(context);
  await context.addInitScript(()=>{let seed=5168789;Math.random=()=>{seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296}});
  async function configureGame(context){
  await context.route(u=>u.pathname.endsWith('/apps/calculs-melanges/connect-host.mjs'),async route=>{
   const response=await route.fetch(),lines=(await response.text()).split('\n');const i=lines.findIndex(x=>x.includes("throw Error('untrusted_connect_endpoint')"));assert.ok(i>=0);
   lines[i]=' if(baseUrl!=='+JSON.stringify(url)+'||apikey!=='+JSON.stringify(anon)+")throw Error('untrusted_connect_endpoint');";
   const original=lines.join('\n').replace(/export const CONNECT_URL='[^']+';/,'export const CONNECT_URL='+JSON.stringify(url)+';').replace(/export const CONNECT_PUBLISHABLE_KEY='[^']+';/,'export const CONNECT_PUBLISHABLE_KEY='+JSON.stringify(anon)+';');
   await route.fulfill({response,contentType:'text/javascript',body:original});
  });
  await context.route(u=>u.pathname==='/hub.js',async route=>{
   const response=await route.fetch(),source=await response.text();
   await route.fulfill({response,contentType:'text/javascript',body:source.replace(/const url = '[^']+';/,'const url = '+JSON.stringify(url)+';').replace(/const key = '[^']+';/,'const key = '+JSON.stringify(anon)+';')});
  });
  await context.route('**/projection-consent.mjs',async route=>{
   const response=await route.fetch(),source=await response.text();
   await route.fulfill({response,contentType:'text/javascript',body:source.replace(/const URL='[^']+';/,'const URL='+JSON.stringify(url)+';').replace(/const KEY='[^']+';/,'const KEY='+JSON.stringify(anon)+';')});
  });
  await context.route('**/apps/calculs-melanges/edge-transport.mjs',async route=>{
   const response=await route.fetch(),lines=(await response.text()).split('\n');const i=lines.findIndex(x=>x.includes("throw Error('invalid_transport')"));assert.ok(i>=0);
   lines[i]=' if(endpoint!=='+JSON.stringify(url+'/functions/v1/connect-results')+"||typeof getToken!=='function')throw Error('invalid_transport');";
   await route.fulfill({response,contentType:'text/javascript',body:lines.join('\n')});
  });
  }
  const unauthenticated=await browser.newContext();await setup(unauthenticated);await configureGame(unauthenticated);
  const noSession=await unauthenticated.newPage();noSession.on('pageerror',e=>errors.push('unauthenticated: '+e.message));
  for(const suffix of ['?class='+classId,'?class='+classId+'&joueur=prof']){
   await noSession.goto(site+'/apps/calculs-melanges/'+suffix);
   await noSession.getByText('Connexion Connect impossible ou non autorisée.',{exact:false}).waitFor();
   assert.equal(await noSession.locator('#game').getAttribute('srcdoc'),null);
   assert.equal(await noSession.locator('#xp-total').innerText(),'0 XP');
   assert.equal(await noSession.evaluate(()=>Object.keys(localStorage).filter(k=>k.startsWith('mathas.calculs-melanges.connect.')).length),0);
  }
  await noSession.goto(site+'/apps/calculs-melanges/?joueur=prof');
  await noSession.getByText('Ouvrez le jeu depuis votre classe dans le HUB pour jouer avec Monsieur T.').waitFor();
  assert.equal(await noSession.locator('#game').getAttribute('srcdoc'),null);
  await unauthenticated.close();
  console.log('PASS actual release candidate: unauthenticated class/teacher and teacher-without-class never start the game, queue or XP');
  await configureGame(context);
  let page=await context.newPage();
  function observePage(p){p.on('pageerror',e=>errors.push(e.message));p.on('console',m=>{if(m.type()==='error')console.error('browser console:',m.text())});p.on('requestfailed',r=>console.error('browser failed:',new URL(r.url()).pathname,r.failure()?.errorText));p.on('response',async r=>{if(r.status()>=400&&new URL(r.url()).pathname.endsWith('/connect-projection-v2')){const b=await r.json().catch(()=>null);console.error('LOCAL_PROJECTION_HTTP',r.status(),b?.error??'non_json')}})}
  observePage(page);
  await page.goto(site+'/tests/.mixed-auth-only.html');
  const signed=await page.evaluate(async({url,anon,SDK_URL})=>{const {createClient}=await import(SDK_URL);const sb=createClient(url,anon,{auth:{persistSession:true,autoRefreshToken:true,detectSessionInUrl:false}});const r=await sb.auth.signInAnonymously();if(r.error)throw r.error;return r.data.user.id},{url,anon,SDK_URL});
  const browserStudent=randomUUID();
  check(await admin.from('connect_students').insert({id:browserStudent,display_name:'Élève Chromium Mélange'}),'browser profile');
  check(await admin.from('connect_enrollments').insert({id:randomUUID(),class_id:classId,student_id:browserStudent}),'browser membership');
  check(await admin.from('connect_devices').insert({id:randomUUID(),auth_user_id:signed,student_id:browserStudent,state:'approved'}),'browser approval');
  check(await admin.from('connect_xp_credits').insert({student_id:browserStudent,app_key:'addition-ecrite-simple',xp_credited:22}),'browser previous XP');
  async function openGame(){await page.goto(site+'/apps/calculs-melanges/?class='+classId);await page.waitForFunction(()=>document.getElementById('game')?.contentWindow?.__mathasGameStorageScope?.startsWith('connect.'),null,{timeout:15000});await page.waitForTimeout(300);return page.frames().find(f=>f.parentFrame())}
  check(await admin.from('connect_mixed_multiplier_locks').insert({class_id:classId,scope_key:'class',multipliers:[2,7]}),'mixed-only table minimums');
  // Real HUB (not a fabricated launch link): actual public catalogue and authenticated identity.
  check(await admin.from('connect_apps').update({launch_url:site+'/apps/calculs-melanges/',image_url:site+'/assets/miniatures/melange-calculs-ecrits.webp'}).eq('app_key','melange-calculs-ecrits'),'local HUB origin');
  await page.goto(site+'/hub.html?class='+classId);
  const card=page.locator('a.app-card[data-app-key="melange-calculs-ecrits"]');
  await card.waitFor({timeout:15000});
  await page.waitForFunction(()=>document.querySelector('a.app-card[data-app-key="melange-calculs-ecrits"]')?.href.includes('requireConnect=1'),null,{timeout:15000});
  const launchUrl=new URL(await card.getAttribute('href'),site);assert.equal(launchUrl.searchParams.get('class'),classId);assert.equal(launchUrl.searchParams.get('connect'),'1');
  const launched=context.waitForEvent('page');await card.click();page=await launched;observePage(page);
  await page.waitForFunction(()=>document.getElementById('game')?.contentWindow?.__mathasGameStorageScope?.startsWith('connect.'),null,{timeout:15000});
  let frame=page.frames().find(f=>f.parentFrame());console.log('PASS actual pupil HUB → class catalogue → authenticated native Mixed launch');
  await frame.locator('.mult-chip[data-mult="3"]').click();
  for(const n of [2,7]){
   const chip=frame.locator('.mult-chip[data-mult="'+n+'"]');
   assert.equal(await chip.isDisabled(),true,'mandatory table cannot be deselected');
   assert.ok(await chip.evaluate(e=>e.classList.contains('active')));
  }
  assert.equal(await frame.locator('.mult-chip[data-mult="3"]').isEnabled(),true,'optional table remains editable');
  await page.waitForFunction(()=>document.getElementById('xp-total')?.textContent==='22 XP');
  // A loaded, approved menu does not authorize a new official offline game.
  await context.setOffline(true);
  await frame.locator('.countBtn[data-count="4"]').click();
  await frame.locator('#mathasMixedStartStatus').waitFor();
  assert.match(await frame.locator('#mathasMixedStartStatus').innerText(),/Connexion nécessaire|Connexion ou autorisation/);
  assert.equal(await frame.locator('#menuScreen').isVisible(),true);
  assert.equal(await frame.locator('#gameScreen').isVisible(),false);
  assert.equal(check(await admin.from('connect_school_start_tickets').select('event_id').eq('student_id',browserStudent),'offline new start denied').length,0);
  await context.setOffline(false);
  // Hide the fictitious class app only AFTER the game has a server ticket.
  await playMixedClassic({frame,page,total:4,afterStart:async()=>{
   await context.setOffline(true);
   // A pupil now has two active enrolments: only the issued ticket may select the projection class.
   const extraClass=randomUUID();
   check(await admin.from('connect_classes').insert({id:extraClass,name:'Autre classe fictive projection'}),'second test class');
   check(await admin.from('connect_enrollments').insert({id:randomUUID(),class_id:extraClass,student_id:browserStudent}),'second active enrolment');
   ok(await post(prof,{action:'teacher-app-matrix-save',changes:[{...entry,visible:false}]}));
  }});
  await page.waitForFunction(()=>document.getElementById('result')?.textContent?.includes('en attente (offline)'));
  const queueKey='mathas.calculs-melanges.connect.'+classId+'.'+signed+'.'+browserStudent+'.v1';
  const queued=await page.evaluate(k=>JSON.parse(localStorage.getItem(k)||'[]'),queueKey);assert.equal(queued.length,1);assert.equal(queued[0].score,4);assert.equal(new Set(queued[0].operationsCompleted).size>=2,true);
  assert.equal(queued[0].action,'game-record-v2');
  assert.equal(queued[0].startAuthorized,true);
  const ticket=check(await admin.from('connect_school_start_tickets').select('student_id,class_id,auth_user_id,reset_epoch,game_config').eq('event_id',queued[0].eventId).single(),'actual browser-issued ticket');
  assert.equal(ticket.student_id,browserStudent);assert.equal(ticket.class_id,classId);assert.equal(ticket.auth_user_id,signed);assert.equal(ticket.reset_epoch,0);
  assert.equal(ticket.game_config.mode,'classic');assert.equal(ticket.game_config.total,4);
  assert.equal(await page.locator('#xp-total').innerText(),'22 XP');
  assert.equal(check(await admin.from('connect_states').select('student_id').eq('student_id',browserStudent).eq('app_key','melange-calculs-ecrits'),'offline DB').length,0);
  await context.setOffline(false);await page.waitForFunction(()=>document.getElementById('xp-total')?.textContent==='50 XP',null,{timeout:20000});
  assert.equal(await page.evaluate(k=>JSON.parse(localStorage.getItem(k)||'[]').length,queueKey),0);
  const saved=check(await admin.from('connect_states').select('revision,state_data').eq('student_id',browserStudent).eq('app_key','melange-calculs-ecrits').single(),'browser SQL');
  assert.equal(saved.revision,1);assert.equal(saved.state_data.rewards.mastery[4][0],true);
  // Real capture from a native result, real projection Edge/SQL and explicit refusal.
  const captured=check(await admin.from('connect_projection_score_events').select('event_id,class_id,game_points').eq('student_id',browserStudent).single(),'native captured projection');
  assert.equal(captured.event_id,queued[0].eventId);assert.equal(captured.class_id,classId);assert.ok(captured.game_points>0);
  const directSummary=check(await admin.rpc('connect_projection_mixed_verified_summary_v1',{p_student:browserStudent,p_class:classId,p_app:'melange-calculs-ecrits'}),'direct SQL daily summary');assert.equal(directSummary.todayBest.eventId,captured.event_id);
  const offer=page.locator('.mathas-projection-offer:visible');await offer.waitFor({timeout:15000});
  const historical=randomUUID(),older=new Date(Date.now()-86400000*2).toISOString();
  check(await admin.from('connect_mixed_receipts').insert({student_id:browserStudent,event_id:historical,reset_epoch:0}),'synthetic historic receipt');
  check(await admin.from('connect_projection_score_events').insert({student_id:browserStudent,class_id:classId,app_key:'melange-calculs-ecrits',event_id:historical,game_mode:'classic',game_score:4,game_total:4,game_points:captured.game_points+100,played_at:older,captured_at:older}),'synthetic historic score');
  check(await admin.from('connect_projection_score_consents').insert({student_id:browserStudent,class_id:classId,app_key:'melange-calculs-ecrits',event_id:historical}),'synthetic historic consent');
  await offer.getByRole('button',{name:'NON',exact:true}).click();
  assert.equal(check(await admin.from('connect_projection_score_consents').select('event_id').eq('student_id',browserStudent),'refusal').filter(x=>x.event_id===captured.event_id).length,0);
  // A direct URL may load the pupil's existing results/queue, but cannot
  // start a new official game while the class visibility is off.
  frame=await openGame();
  await frame.locator('.countBtn[data-count="4"]').click();
  await frame.locator('#mathasMixedStartStatus').waitFor();
  assert.match(await frame.locator('#mathasMixedStartStatus').innerText(),/professeur/);
  assert.equal(await frame.locator('#gameScreen').isVisible(),false);
  ok(await post(prof,{action:'teacher-app-matrix-save',changes:[entry]}));
  console.log('PASS online ticket → offline start denied → class hidden mid-game → durable ACK → direct hidden start denied');
  await page.goto(site+'/tests/.mixed-auth-only.html');
  const refreshed=await page.evaluate(async({url,anon,SDK_URL})=>{const {createClient}=await import(SDK_URL);const sb=createClient(url,anon,{auth:{persistSession:true,autoRefreshToken:true,detectSessionInUrl:false}});const r=await sb.auth.refreshSession();if(r.error)throw r.error;return r.data.user.id},{url,anon,SDK_URL});
  assert.equal(refreshed,signed);
  frame=await openGame();assert.equal(await frame.evaluate(()=>JSON.parse(localStorage.getItem('mixcalc_classic_v1'))[1].score),4);
  const top=frame.locator('#mathasPointsQuick .mathas-points-quick-item--best');
  await top.locator('.mathas-school-share-hint').filter({hasText:'Envoyer au tableau'}).waitFor({timeout:15000});
  await top.click();await offer.waitFor();await offer.getByRole('button',{name:'OUI !',exact:true}).click();
  await top.locator('.mathas-school-share-hint').filter({hasText:/Score envoyé|Meilleur score déjà envoyé/i}).waitFor({timeout:15000});
  assert.equal(check(await admin.from('connect_projection_score_consents').select('event_id').eq('student_id',browserStudent).eq('event_id',captured.event_id).single(),'explicit YES').event_id,captured.event_id);
  frame=await openGame();await frame.locator('.mathas-school-share-hint').filter({hasText:/Meilleur score déjà envoyé/i}).waitFor({timeout:15000});
  const summary=check(await admin.rpc('connect_projection_mixed_verified_summary_v1',{p_student:browserStudent,p_class:classId,p_app:'melange-calculs-ecrits'}),'verified daily summary');
  assert.equal(summary.boardBest,captured.game_points+100);assert.equal(summary.boardTodayBest,captured.game_points);
  console.log('PASS real native result → NO/no consent → reload → YES/real Edge + SQL ACK below historical best → sent after reload');
  // Actual professor password login and actual compiled UI; only endpoints
  // are redirected to this isolated laboratory.
  const tc=await browser.newContext();await setup(tc);await configureGame(tc);await tc.route(u=>u.pathname==='/app.js',async route=>{
   const response=await route.fetch(),source=await response.text();const config="const url='https://awmhpfofacaglewammxt.supabase.co', key='sb_publishable_oI2Pyl3kXzmLkK-CBnw9Nw_66a4fZgM';";assert.ok(source.includes(config));
   assert.ok(source.includes('const MIXED_TEACHER_READY=true;'));
   await route.fulfill({response,contentType:'text/javascript',body:source.replace(config,'const url='+JSON.stringify(url)+', key='+JSON.stringify(anon)+';')});
  });
  const professor=await tc.newPage();professor.on('pageerror',e=>errors.push('teacher: '+e.message));await professor.goto(site+'/?portail=prof&profClass='+classId);
  await professor.locator('#login-form:visible').waitFor();await professor.locator('#email').fill(teacherEmail);await professor.locator('#password').fill(teacherPassword);await professor.locator('#login-form button[type=submit]').click();
  await professor.locator('#pedagogical-results-section .pedag-class-table').waitFor({timeout:30000});
  assert.equal(await professor.locator('#results-section').isVisible(),false,'nouvelle vue principale');
  await professor.locator('#results-pedagogical-toggle').click();
  await professor.locator('.results-overview-table:not(.results-overview-floating-table)').waitFor({timeout:30000});
  assert.equal(await professor.evaluate(()=>Boolean(localStorage.getItem('mathas-connect-professor-auth-v1'))),true);
  await professor.reload();await professor.locator('#pedagogical-results-section .pedag-class-table').waitFor({timeout:30000});
  assert.equal(await professor.locator('#results-section').isVisible(),false,'nouvelle vue principale');
  await professor.locator('#results-pedagogical-toggle').click();
  await professor.locator('.results-overview-table:not(.results-overview-floating-table)').waitFor({timeout:30000});
  await professor.locator('.results-overview-table:not(.results-overview-floating-table)').getByRole('button',{name:'Voir les résultats de Élève Chromium Mélange dans Calculs écrits mélangés'}).click();
  const rows=await professor.locator('#results-student-content .result-table tr').allTextContents();assert.match(rows.join('|'),/4\/4/);assert.doesNotMatch(rows[0],/HARD 5/);
  await professor.waitForFunction(()=>document.querySelector('#results-student-content .mixed-xp')?.textContent?.includes('28 XP'));
  // Real HUB professor controls: class minimums, pupil override, inheritance,
  // native enforcement after reload, and isolation from multiplication-simple.
  await professor.locator('#results-student-content').getByRole('button',{name:'⚙ Autorisations de multiplication'}).click();
  await professor.locator('#teacher-authorizations:visible').waitFor();
  await professor.locator('#auth-restart:enabled').waitFor({timeout:20000});
  assert.equal(await professor.locator('#auth-class').inputValue(),classId);
  assert.equal(await professor.locator('#auth-app').inputValue(),'melange-calculs-ecrits');
  assert.equal(await professor.locator('#auth-student').inputValue(),browserStudent);
  await professor.waitForFunction(()=>document.getElementById('auth-inheritance')?.textContent.includes('hérité de la classe'));
  const tableScope=professor.locator('#auth-scope');
  async function saveMinimums(scope,values){
   await tableScope.selectOption(scope);
   for(let n=2;n<=9;n++)await professor.locator('#auth-multipliers input[type="checkbox"][value="'+n+'"]').setChecked(values.includes(n));
   await professor.locator('#auth-multipliers-save').click();
   await professor.waitForFunction(()=>document.getElementById('auth-feedback')?.textContent==='Enregistré.');
  }
  async function assertMinimums(values){
   frame=await openGame();
   assert.deepEqual(await frame.evaluate(()=>window.__mathasMixedMultiplierLock),values);
   for(const n of values){
    const chip=frame.locator('.mult-chip[data-mult="'+n+'"]');
    assert.equal(await chip.isDisabled(),true,'teacher-required table must be locked');
    assert.ok(await chip.evaluate(e=>e.classList.contains('active')));
   }
  }
  await saveMinimums('class',[3,8]);
  const classMinimum=check(await admin.from('connect_mixed_multiplier_locks').select('multipliers').eq('class_id',classId).eq('scope_key','class').single(),'class minimum from actual professor UI');
  assert.deepEqual(classMinimum.multipliers,[3,8]);await assertMinimums([3,8]);
  await saveMinimums('student',[2,9]);
  const pupilMinimum=check(await admin.from('connect_mixed_multiplier_locks').select('multipliers').eq('class_id',classId).eq('scope_key',browserStudent).single(),'pupil override from actual professor UI');
  assert.deepEqual(pupilMinimum.multipliers,[2,9]);await assertMinimums([2,9]);
  await professor.locator('#auth-multipliers-clear').click();
  await professor.waitForFunction(()=>document.getElementById('auth-feedback')?.textContent==='Enregistré.');
  assert.equal(check(await admin.from('connect_mixed_multiplier_locks').select('scope_key').eq('class_id',classId).eq('scope_key',browserStudent),'pupil override removed').length,0);
  await assertMinimums([3,8]);
  const existingMinimum=check(await admin.from('connect_multiplier_locks').select('multipliers').eq('class_id',classId).eq('scope_key','class').single(),'published multiplication preferences untouched');
  assert.deepEqual(existingMinimum.multipliers,[4,9]);
  await saveMinimums('class',[2,7]);
  // Operations use independent UI, class inheritance, pupil exception and native disabled controls.
  async function saveOps(scope,ops){
   await tableScope.selectOption(scope);
   if(scope==='student')await professor.locator('#auth-student').selectOption(browserStudent);
   for(const op of ['add','sub','mul'])await professor.locator('#auth-operations input[value="'+op+'"]').setChecked(ops.includes(op));
   await professor.locator('#auth-operations-save').click();
   await professor.waitForFunction(()=>document.getElementById('auth-feedback')?.textContent==='Enregistré.');
  }
  async function assertOps(ops){
   frame=await openGame();
   for(const op of ops){const button=frame.locator('.op-toggle[data-op="'+op+'"]');assert.ok(await button.isDisabled());assert.ok(await button.evaluate(e=>e.classList.contains('active')))}
   for(const op of ['add','sub','mul'].filter(o=>!ops.includes(o)))assert.ok(await frame.locator('.op-toggle[data-op="'+op+'"]').isEnabled());
  }
  await saveOps('class',['add']);await assertOps(['add']);
  await saveOps('student',['sub']);await assertOps(['sub']);
  await professor.locator('#auth-operations-clear').click();await professor.waitForFunction(()=>document.getElementById('auth-feedback')?.textContent==='Enregistré.');
  await assertOps(['add']);await tableScope.selectOption('class');await professor.locator('#auth-operations-clear').click();await professor.waitForFunction(()=>document.getElementById('auth-feedback')?.textContent==='Enregistré.');
  assert.equal(check(await admin.from('connect_mixed_operation_locks').select('scope_key').eq('class_id',classId),'operations cleared').length,0);
  console.log('PASS actual professor operations and multipliers → class/pupil minimums → native enforcement, inheritance and independent settings');
  await tableScope.selectOption('student');await professor.locator('#auth-student').selectOption(browserStudent);await professor.locator('#teacher-authorizations:visible').waitFor();await professor.locator('#auth-restart:enabled').waitFor({timeout:20000});assert.equal(await professor.locator('#auth-class').inputValue(),classId);assert.equal(await professor.locator('#auth-app').inputValue(),'melange-calculs-ecrits');assert.equal(await professor.locator('#auth-scope').inputValue(),'student');assert.equal(await professor.locator('#auth-student').inputValue(),browserStudent);await professor.locator('#auth-restart').click();const dialog=professor.locator('dialog.parcours-dialog');await dialog.waitFor();await dialog.locator('input[type=checkbox]').uncheck();await dialog.locator('input[required]').fill('Élève Chromium Mélange');await dialog.getByRole('button',{name:'Confirmer le nouveau parcours'}).click();await dialog.waitFor({state:'detached'});
  frame=await openGame();await page.waitForFunction(()=>document.getElementById('xp-total')?.textContent==='50 XP');assert.deepEqual(await frame.evaluate(()=>JSON.parse(localStorage.getItem('mixcalc_classic_v1'))),{});
  const after=check(await admin.from('connect_states').select('reset_epoch,state_data').eq('student_id',browserStudent).eq('app_key','melange-calculs-ecrits').single(),'UI reset');assert.equal(after.reset_epoch,1);assert.deepEqual(after.state_data,{});
  const playerPage=await tc.newPage();playerPage.on('pageerror',e=>errors.push('teacher player: '+e.message));
  await playerPage.goto(site+'/apps/calculs-melanges/?class='+classId+'&joueur=prof');
  await playerPage.waitForFunction(()=>document.getElementById('game')?.contentWindow?.__mathasGameStorageScope?.startsWith('connect.'),null,{timeout:15000});
  const playerFrame=playerPage.frames().find(f=>f.parentFrame());
  // Teacher has direct HARD access even with no previous pupil-style unlocks.
  for(const [selected,sudden,lives] of [[['add'],10,6],[['add','sub'],20,10],[['add','sub','mul'],40,20]]){
   for(const op of ['add','sub','mul']){
    const b=playerFrame.locator('.op-toggle[data-op="'+op+'"]');if(await b.evaluate(e=>e.classList.contains('active'))!==selected.includes(op))await b.click();
   }
   await playerFrame.waitForFunction(([a,b])=>document.querySelector('.hard-sudden .mathas-mixed-xp-badge')?.textContent==='Reste '+a+' XP'&&document.querySelector('.hard-three-lives .mathas-mixed-xp-badge')?.textContent==='Reste '+b+' XP',[sudden,lives]);
  }
  await playMixedClassic({frame:playerFrame,page:playerPage,total:4});
  await playerPage.waitForFunction(()=>document.getElementById('result')?.textContent?.startsWith('Connect :'),null,{timeout:15000});
  const teacherRecord=check(await admin.from('connect_states').select('state_data').eq('student_id',teacherStudent).eq('app_key','melange-calculs-ecrits').single(),'real Monsieur T result');assert.equal(teacherRecord.state_data.classic[0][4],4);
  const pupilAfter=check(await admin.from('connect_states').select('state_data').eq('student_id',browserStudent).eq('app_key','melange-calculs-ecrits').single(),'pupil unchanged by teacher player');assert.deepEqual(pupilAfter.state_data,{});
  console.log('PASS real Monsieur T game uses professor auth storage and separate server player, no pupil overwrite');
  // Same JWT/device, new pupil: match revision+epoch so only identity binding can stop the old proof.
  frame=await openGame();await playMixedClassic({frame,page,total:4,afterStart:()=>context.setOffline(true)});
  await page.waitForFunction(()=>document.getElementById('result')?.textContent?.includes('en attente (offline)'));
  const rebound=randomUUID(),oldVersion=check(await admin.from('connect_states').select('revision,reset_epoch').eq('student_id',browserStudent).eq('app_key','melange-calculs-ecrits').single(),'old binding version');
  check(await admin.from('connect_students').insert({id:rebound,display_name:'Fictif réaffecté même JWT'}),'rebound pupil');
  check(await admin.from('connect_enrollments').insert({id:randomUUID(),class_id:classId,student_id:rebound}),'rebound class');
  check(await admin.from('connect_states').insert({student_id:rebound,app_key:'melange-calculs-ecrits',schema_version:1,revision:oldVersion.revision,reset_epoch:oldVersion.reset_epoch,state_data:{}}),'matching version fixture');
  check(await admin.from('connect_devices').update({student_id:rebound}).eq('auth_user_id',signed),'same JWT reassignment');
  await context.setOffline(false);await page.waitForFunction(()=>document.getElementById('result')?.textContent?.includes('en attente (conflict)'));
  const staleProjection=await page.evaluate(async({url,anon,classId,browserStudent,SDK_URL})=>{
   const {createClient}=await import(SDK_URL);const sb=createClient(url,anon,{auth:{persistSession:true,autoRefreshToken:true,detectSessionInUrl:false}});const token=(await sb.auth.getSession()).data.session.access_token;
   const result=await fetch(url+'/functions/v1/connect-projection-v2',{method:'POST',headers:{apikey:anon,authorization:'Bearer '+token,'content-type':'application/json'},body:JSON.stringify({action:'student-score-history',classId,appKey:'melange-calculs-ecrits',expectedStudentId:browserStudent})});return {status:result.status,body:await result.json()};
  },{url,anon,classId,browserStudent,SDK_URL});
  assert.equal(staleProjection.status,409);assert.equal(staleProjection.body.error,'identity_changed');
  assert.equal(await frame.evaluate(()=>document.body.inert),true,'conflicting profile cannot continue playing');
  const reboundState=check(await admin.from('connect_states').select('revision,state_data').eq('student_id',rebound).eq('app_key','melange-calculs-ecrits').single(),'rebound untouched');assert.equal(reboundState.revision,oldVersion.revision);assert.deepEqual(reboundState.state_data,{});
  frame=await openGame();assert.equal(await frame.evaluate(()=>JSON.parse(localStorage.getItem('mixcalc_classic_v1'))[1]??null),null);
  assert.equal(await page.evaluate(k=>JSON.parse(localStorage.getItem(k)||'[]').length,queueKey),1,'old pupil proof remains under old binding');
  assert.equal((await frame.evaluate(()=>window.__mathasGameStorageScope)).endsWith('.'+rebound),true);
  console.log('PASS same JWT reassigned: stale offline proof rejected despite matching revision/epoch, no new-pupil record, separate cache and queue');
  // Capacity stress uses 100 explicitly synthetic journal copies, not 100 claimed real games.
  const blockRecords=async route=>{if(['game-record','game-record-v2'].includes(route.request().postDataJSON()?.action))return route.abort('internetdisconnected');return route.continue()};
  await context.route(url+'/functions/v1/connect-results',blockRecords);
  const newQueueKey='mathas.calculs-melanges.connect.'+classId+'.'+signed+'.'+rebound+'.v1';
  const copies=await page.evaluate(({oldKey,key,pupil})=>{
   const proof=JSON.parse(localStorage.getItem(oldKey))[0],items=Array.from({length:100},()=>({...proof,eventId:crypto.randomUUID(),expectedStudentId:pupil}));
   localStorage.setItem(key,JSON.stringify(items));return items;
  },{oldKey:queueKey,key:newQueueKey,pupil:rebound});
  // Explicit synthetic tickets for the queue-capacity stress, in this disposable
  // DB only: no production ticket or purported native completion is fabricated.
  check(await admin.from('connect_school_start_tickets').insert(copies.map(e=>({
   event_id:e.eventId,student_id:rebound,class_id:classId,auth_user_id:signed,app_key:e.appKey,reset_epoch:e.expectedResetEpoch,
   game_config:{mode:e.mode,level:e.level,total:e.total,operationsSelectedAtStart:[...e.operationsSelectedAtStart].sort(),
    ...(e.multipliersSelectedAtStart===undefined?{}:{multipliersSelectedAtStart:[...e.multipliersSelectedAtStart].sort((a,b)=>a-b)})}
  }))), 'synthetic capacity-test start tickets');
  frame=await openGame();await page.waitForFunction(()=>document.getElementById('game')?.inert===true);
  assert.match(await page.locator('#result').innerText(),/File offline pleine/);
  await assert.rejects(frame.locator('.countBtn[data-count="4"]').click({timeout:800}),/Timeout/);
  assert.deepEqual(await page.evaluate(k=>JSON.parse(localStorage.getItem(k)),newQueueKey),copies,'all 100 exact proofs remain before ACK');
  const ids=copies.map(e=>e.eventId);
  // Rebound is a fresh disposable pupil: all its receipts must belong to this
  // stress run. Avoid a 100-UUID IN URL exceeding the local gateway request limit.
  assert.equal(check(await admin.from('connect_mixed_receipts').select('event_id').eq('student_id',rebound),'no premature receipts').length,0);
  await context.unroute(url+'/functions/v1/connect-results',blockRecords);
  await page.locator('#retry').click();
  await page.waitForFunction(k=>JSON.parse(localStorage.getItem(k)||'[]').length===0,newQueueKey,{timeout:120000});
  await page.waitForFunction(()=>document.getElementById('game')?.inert===false && document.getElementById('game')?.contentDocument?.body?.inert===false);
  const receipts=check(await admin.from('connect_mixed_receipts').select('event_id').eq('student_id',rebound),'100 durable PostgreSQL receipts');
  assert.deepEqual(receipts.map(x=>x.event_id).sort(),[...ids].sort());
  const drained=check(await admin.from('connect_states').select('revision,reset_epoch').eq('student_id',rebound).eq('app_key','melange-calculs-ecrits').single(),'drained state');
  assert.equal(drained.revision,oldVersion.revision+100);assert.equal(drained.reset_epoch,oldVersion.reset_epoch);
  assert.equal(await page.evaluate(k=>JSON.parse(localStorage.getItem(k)||'[]').length,queueKey),1,'previous identity proof remains isolated');
  console.log('PASS queue100: real controls blocked, proofs preserved, explicit retry drains ACKs and unlocks game');
  // Real native games for the half tier and its one-time complement, including
  // an offline full-rate run that must keep displaying the acknowledged 14 XP.
  const halfContext=await browser.newContext();await setup(halfContext);await configureGame(halfContext);
  const halfPage=await halfContext.newPage();halfPage.on('pageerror',e=>errors.push('half-rate pupil: '+e.message));
  await halfPage.goto(site+'/tests/.mixed-auth-only.html');
  const halfSubject=await halfPage.evaluate(async({url,anon,SDK_URL})=>{const {createClient}=await import(SDK_URL);const sb=createClient(url,anon,{auth:{persistSession:true,autoRefreshToken:true,detectSessionInUrl:false}});const r=await sb.auth.signInAnonymously();if(r.error)throw r.error;return r.data.user.id},{url,anon,SDK_URL});
  const halfPupil=randomUUID();
  check(await admin.from('connect_students').insert({id:halfPupil,display_name:'Élève Chromium demi-XP'}),'half browser pupil');
  check(await admin.from('connect_enrollments').insert({id:randomUUID(),class_id:classId,student_id:halfPupil}),'half browser class');
  check(await admin.from('connect_devices').insert({id:randomUUID(),auth_user_id:halfSubject,student_id:halfPupil,state:'approved'}),'half browser approval');
  async function openHalfGame(){await halfPage.goto(site+'/apps/calculs-melanges/?class='+classId);await halfPage.waitForFunction(()=>document.getElementById('game')?.contentWindow?.__mathasGameStorageScope?.startsWith('connect.'),null,{timeout:15000});await halfPage.waitForTimeout(250);return halfPage.frames().find(f=>f.parentFrame())}
  let halfFrame=await openHalfGame();
  await playMixedClassic({frame:halfFrame,page:halfPage,total:4,operations:['add']});
  await halfPage.waitForFunction(()=>document.getElementById('xp-total')?.textContent==='7 XP',null,{timeout:20000});
  halfFrame=await openHalfGame();await halfPage.waitForFunction(()=>document.getElementById('xp-total')?.textContent==='7 XP');
  await playMixedClassic({frame:halfFrame,page:halfPage,total:4,operations:['add','sub'],afterStart:()=>halfContext.setOffline(true)});
  await halfPage.waitForFunction(()=>document.getElementById('result')?.textContent?.includes('en attente (offline)'));
  assert.equal(await halfPage.locator('#xp-total').innerText(),'7 XP');
  await halfContext.setOffline(false);
  await halfPage.waitForFunction(()=>document.getElementById('xp-total')?.textContent==='14 XP',null,{timeout:20000});
  halfFrame=await openHalfGame();await halfPage.waitForFunction(()=>document.getElementById('xp-total')?.textContent==='14 XP');
  await playMixedClassic({frame:halfFrame,page:halfPage,total:4,operations:['add','sub','mul'],afterStart:()=>halfContext.setOffline(true)});
  await halfPage.waitForFunction(()=>document.getElementById('result')?.textContent?.includes('en attente (offline)'));
  assert.equal(await halfPage.locator('#xp-total').innerText(),'14 XP');
  await halfContext.setOffline(false);
  await halfPage.waitForFunction(()=>document.getElementById('xp-total')?.textContent==='28 XP',null,{timeout:20000});
  halfFrame=await openHalfGame();await halfPage.waitForFunction(()=>document.getElementById('xp-total')?.textContent==='28 XP');
  await playMixedClassic({frame:halfFrame,page:halfPage,total:4,operations:['add','sub','mul']});
  await halfPage.waitForFunction(()=>document.getElementById('game')?.getAttribute('data-revision')==='4',null,{timeout:20000});
  assert.equal(await halfPage.locator('#xp-total').innerText(),'28 XP');
  const halfFinal=check(await admin.from('connect_xp_credits').select('xp_credited,ruleset_version').eq('student_id',halfPupil).eq('app_key','melange-calculs-ecrits').single(),'half browser final credit');
  assert.equal(halfFinal.xp_credited,28);assert.equal(halfFinal.ruleset_version,3);
  await halfContext.close();
  console.log('PASS real native games: 1 operation ACK7 → 2 operations offline stays7 then ACK14 → 3 operations offline stays14 then ACK28 → repeat stays28');
  assert.deepEqual(errors,[]);console.log('PASS real Chromium + native anonymous SDK + 4 mixed calculations offline → one real Edge/SQL ACK +28 XP and trophy → reload → actual professor login/results/reset → XP retained');
 }finally{await browser.close()}
}
