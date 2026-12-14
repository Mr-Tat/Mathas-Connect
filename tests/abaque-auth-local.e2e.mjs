import test,{before,after} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {randomUUID,randomBytes} from 'node:crypto';
import pg from 'pg';
import {createClient} from '@supabase/supabase-js';
import {chromium} from 'playwright';
import {modal,inputConversion,solveConstruction} from './helpers/abaque-browser-driver.mjs';
import {build,moves,classic,record,pilotClass} from './fixtures/abaque-events.mjs';
const manifest=process.env.ABAQUE_LOCAL_MANIFEST;
if(!/^\/tmp\/mathas-abaque-local\.[a-zA-Z0-9]+\/local\.json$/.test(manifest||''))throw Error('local_auth_fixture_required');
const config=JSON.parse(readFileSync(manifest,'utf8'));
if(!config.localOnly||config.host!=='127.0.0.1'||!/^http:\/\/127\.0\.0\.1:\d+$/.test(config.api))throw Error('local_auth_fixture_required');
const pool=new pg.Pool({host:config.host,port:config.port,database:config.database,user:config.user,password:config.password,max:4});
const sdk=()=>createClient(config.api,config.anon,{auth:{persistSession:false,autoRefreshToken:false}});
const admin=createClient(config.api,config.service,{auth:{persistSession:false,autoRefreshToken:false}});
const endpoint=config.api+'/functions/v1/connect-abaque';
let browser;
before(async()=>{
 for(let attempt=0;attempt<40;attempt++){
  try{const r=await fetch(endpoint,{method:'POST',body:'{}'});if(r.status===401)return;}catch{}
  await new Promise(resolve=>setTimeout(resolve,250));
 }
 throw Error('actual_local_edge_did_not_start');
});
test('Chromium + Auth réels : autorisation décimale, saisie, ACK, bascule et retour classique',async()=>{
 const teacher=await manager(),pupil=await anonymous('Fictif parcours décimal');
 await pool.query("update connect_devices set state='approved' where auth_user_id=$1",[pupil.subject]);
 const mode=async(value,decimalAllowed)=>{const r=await request(teacher,'teacher-mode-set',{mode:value,decimalAllowed,clientSchema:2});assert.equal(r.status,200,r.data.error);return r.data};
 const h=await browserPage(pupil),{page}=h;
 try{
  await mode('all_open',false);
  await page.goto(game);await expectConnected(page);
  assert.equal(await page.locator('#decimalRouteToggle').isVisible(),false);
  await mode('mastery_80',true);
  await page.reload();await expectConnected(page);
  assert.equal(await page.locator('#decimalRouteToggle').isVisible(),true);
  assert.equal(await page.locator('#decimalRouteToggle').isDisabled(),true);
  await mode('all_open_decimal',true);
  await page.reload();await expectConnected(page);
  assert.equal(await page.locator('#decimalRouteToggle').evaluate(el=>getComputedStyle(el).backgroundColor),'rgb(198, 40, 53)');
  await page.locator('#decimalRouteToggle').click();
  await page.waitForFunction(()=>document.body.classList.contains('decimal-route'));
  assert.equal(await page.locator('body').evaluate(el=>el.classList.contains('decimal-route')),true);
  assert.equal(await page.locator('.integerOnlyNote:visible').count(),2);
  assert.equal(await page.locator('#personalTrophyCount').textContent(),'0 / 4');
  assert.equal(await page.locator('[data-mode="three"]').getAttribute('aria-disabled'),'true');
  assert.equal(await page.locator('#launchBtn').evaluate(el=>el.classList.contains('inactivePrerequisite')),true);
  await page.addLocatorHandler(page.locator('#abaque-projection-consent[open]'),async()=>{await page.locator('#abaque-share-no').click()});
  await page.locator('[data-mode="one"]').click();

  // Décimal : même prise sur le repère épais et points nominaux majorés.
  const firstConversion=page.locator('.t3Ex').first();
  assert.equal(await firstConversion.locator('.t3PointBadge').textContent(),'4 pts');
  if(!await firstConversion.locator('.t3Comma').isVisible())await firstConversion.locator('.t3Open').click();
  const decimalComma=firstConversion.locator('.t3Comma');
  const oldComma=Number(await decimalComma.getAttribute('aria-valuenow'));
  const nextComma=oldComma<6?oldComma+1:oldComma-1;
  await firstConversion.locator('.t3CommaGrip').scrollIntoViewIfNeeded();
  const gripBounds=await firstConversion.locator('.t3CommaGrip').boundingBox();
  const slotBounds=await firstConversion.locator('.t3CommaSlot').nth(nextComma).boundingBox();
  assert.ok(gripBounds&&slotBounds);
  await page.mouse.move(gripBounds.x+gripBounds.width/2,gripBounds.y+gripBounds.height/2);
  await page.mouse.down();await page.mouse.move(slotBounds.x+slotBounds.width/2,slotBounds.y+slotBounds.height/2,{steps:8});await page.mouse.up();
  assert.equal(Number(await decimalComma.getAttribute('aria-valuenow')),nextComma);
  await inputConversion(page);await modal(page,'Accueil');
  await page.waitForFunction(()=>document.querySelector('.abaque-account-xp')?.textContent.includes('20 XP acquis'));
  let snap=(await request(pupil,'load',{clientSchema:2})).data;
  assert.equal(snap.xp.max,368);assert.equal(snap.state.decimal.modeScores.one,4);assert.equal(snap.state.modeScores?.one,undefined);
  await page.locator('#decimalRouteToggle').click();assert.equal(await page.locator('#personalTrophyCount').textContent(),'0 / 6');
  await page.locator('[data-mode="one"]').click();await inputConversion(page);await modal(page,'Accueil');
  await page.waitForFunction(()=>document.querySelector('.abaque-account-xp')?.textContent.includes('40 XP acquis'));
  // A V6 ACK lost after server commit must not create another credit.
  await page.locator('#decimalRouteToggle').click();await page.waitForFunction(()=>document.body.classList.contains('decimal-route'));
  await page.locator('[data-mode="one"]').click();await page.locator('.t3Ex').first().waitFor({state:'visible'});
  h.dropNextAck();await inputConversion(page);await modal(page,'Accueil');
  await page.waitForFunction(()=>document.querySelector('#abaque-connect-panel')?.textContent.includes('Hors connexion'));
  assert.equal(await pending(page),1);
  const already=(await request(pupil,'load',{clientSchema:2})).data;
  assert.equal(already.xp.appXp,40);
  await page.reload();await expectConnected(page);
  await page.waitForFunction(()=>!Object.keys(localStorage).some(k=>k.startsWith('mathas.abaque.queue-item.')&&JSON.parse(localStorage.getItem(k)).status==='pending'));
  assert.equal((await request(pupil,'load',{clientSchema:2})).data.revision,already.revision,'ACK V6 rejoué sans nouvelle révision');
  // Start a real decimal exercise before the teacher relocks it; the final proof
  // is recorded locally while Edge is unreachable, then rejected on reconnect.
  await page.locator('#decimalRouteToggle').click();
  await page.waitForFunction(()=>document.body.classList.contains('decimal-route'));
  await page.locator('[data-mode="one"]').click();
  await page.locator('.t3Ex').first().waitFor({state:'visible'});
  h.offline(true);await inputConversion(page);await modal(page,'Accueil');
  assert.equal(await pending(page),1);
  await mode('all_open',false);
  h.offline(false);await page.reload();await expectConnected(page);
  await page.waitForFunction(()=>{const q=Object.keys(localStorage).filter(k=>k.startsWith('mathas.abaque.queue-item.')).map(k=>JSON.parse(localStorage.getItem(k)));return q.filter(x=>x.status==='pending').length===0&&q.filter(x=>x.status==='quarantine').length===1;});
  assert.equal(await page.locator('#decimalRouteToggle').isVisible(),false);
  assert.equal(await page.locator('html').getAttribute('data-abaque-blocked'),null);
  const beforeClassic=(await request(pupil,'load',{clientSchema:2})).data;
  assert.equal(beforeClassic.xp.appXp,40,'aucun nouveau crédit après le refus décimal');
  await page.locator('[data-mode="one"]').click();await inputConversion(page);await modal(page,'Accueil');
  await page.waitForFunction(()=>document.querySelector('#abaque-connect-panel')?.textContent.includes('Résultats enregistrés.'));
  const afterClassic=(await request(pupil,'load',{clientSchema:2})).data;
  assert.equal(afterClassic.revision,beforeClassic.revision+1,'la preuve classique suivante est acceptée');
  assert.equal(afterClassic.xp.appXp,40,'aucun double crédit');
  // Two real tabs share the same approved identity and durable offline queue.
  const second=await h.context.newPage();second.setDefaultTimeout(15000);
  await second.goto(game);await expectConnected(second);
  await second.addLocatorHandler(second.locator('#abaque-projection-consent[open]'),async()=>{await second.locator('#abaque-share-no').click()});
  await page.locator('[data-mode="one"]').click();await page.locator('.t3Ex').first().waitFor({state:'visible'});
  await second.locator('[data-mode="one"]').click();await second.locator('.t3Ex').first().waitFor({state:'visible'});
  h.offline(true);await inputConversion(page);await modal(page,'Accueil');await inputConversion(second);await modal(second,'Accueil');
  assert.equal(await pending(page),2,'les deux preuves restent stockées, même avec deux onglets préchargés');
  h.offline(false);h.dropNextAck();await page.evaluate(()=>window.dispatchEvent(new Event('online')));
  await page.waitForFunction(()=>!document.querySelector('#abaque-connect-panel button').disabled);
  await second.evaluate(()=>window.dispatchEvent(new Event('online')));
  await second.waitForFunction(()=>!document.querySelector('#abaque-connect-panel button').disabled);
  if(await pending(page))await page.evaluate(()=>window.dispatchEvent(new Event('online')));
  await page.waitForFunction(()=>!Object.keys(localStorage).some(k=>k.startsWith('mathas.abaque.queue-item.')&&JSON.parse(localStorage.getItem(k)).status==='pending'));
  snap=(await request(pupil,'load',{clientSchema:2})).data;
  assert.equal(snap.revision,afterClassic.revision+2,'deux preuves distinctes, malgré ACK perdu et onglets concurrents');assert.equal(snap.xp.appXp,40);
  await second.close();
  assert.equal(snap.state.decimal.modeScores.one,4);assert.equal(snap.state.modeScores.one,4);
  const old=(await request(pupil,'load')).data;assert.equal(old.xp.max,204);assert.equal(old.activityAccess.decimalAllowed,false);
 }finally{await mode('all_open',false);await h.context.close();}
});

test('Chromium + Auth réels : trois et cinq pages décimales, seuils normaux, Mort subite et 3 vies',async()=>{
 const teacher=await manager(),pupil=await anonymous('Fictif parcours décimal complet');
 await pool.query("update connect_devices set state='approved' where auth_user_id=$1",[pupil.subject]);
 for(const e of [build(10),build(10),moves(7),moves(7),classic('one',4),classic('three',12),classic('five',20)])await seed(pupil,e);
 const mode=async(value,decimalAllowed)=>{const r=await request(teacher,'teacher-mode-set',{mode:value,decimalAllowed,clientSchema:2});assert.equal(r.status,200,r.data.error)};
 const h=await browserPage(pupil),{page}=h;
 try{
  await mode('mastery_80',true);await page.goto(game);await expectConnected(page);
  assert.equal(await page.locator('#decimalRouteToggle').isDisabled(),false);
  await page.locator('#decimalRouteToggle').click();await page.waitForFunction(()=>document.body.classList.contains('decimal-route'));
  for(const width of [320,390]){await page.setViewportSize({width,height:740});assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1),'menu décimal '+width+'px');}
  await page.setViewportSize({width:1024,height:900});
  await page.addLocatorHandler(page.locator('#abaque-projection-consent[open]'),async()=>{await page.locator('#abaque-share-no').click()});
  assert.equal(await page.locator('[data-mode="three"]').getAttribute('aria-disabled'),'true');
  for(const [kind,count,score] of [['one',1,4],['three',3,12],['five',5,20]]){
   await page.locator('[data-mode="'+kind+'"]').click();
   for(let n=0;n<count;n++){await inputConversion(page);await modal(page,n+1===count?'Accueil':'Page suivante');}
   await page.waitForFunction(()=>document.querySelector('#abaque-connect-panel')?.textContent.includes('Résultats enregistrés.'));
   const snapshot=(await request(pupil,'load',{clientSchema:2})).data;assert.equal(snapshot.state.decimal.modeScores[kind],score);
  }
  for(const variant of ['lives','sudden']){
   await page.locator('[data-variant="'+variant+'"]').click();
   for(let n=1;n<=15;n++){await inputConversion(page,false,{expectModal:n%5===0});if(n%5===0)await modal(page,'Page suivante');}
   const losses=variant==='lives'?3:1;
   for(let n=1;n<=losses;n++){await inputConversion(page,true,{expectModal:n===losses});if(n===losses)await modal(page,'Accueil');}
   await page.waitForFunction(()=>document.querySelector('#abaque-connect-panel')?.textContent.includes('Résultats enregistrés.'));
   const snapshot=(await request(pupil,'load',{clientSchema:2})).data;assert.ok(snapshot.state.decimal.recordsByMode[variant]>0);
  }
  const snapshot=(await request(pupil,'load',{clientSchema:2})).data;
  assert.equal(snapshot.xp.remainingDecimal.one,0);assert.equal(snapshot.xp.remainingDecimal.three,0);assert.equal(snapshot.xp.remainingDecimal.five,0);
  assert.equal(snapshot.xp.remainingDecimal.sudden,48);assert.equal(snapshot.xp.remainingDecimal.lives,48);
  assert.ok(snapshot.trophies.includes('abaque:decimal:gold'));
 }finally{await mode('all_open',false);await h.context.close();}
});

after(async()=>{await browser?.close();await pool.end();});
async function anonymous(name){
 const client=sdk(),{data,error}=await client.auth.signInAnonymously();assert.equal(error,null,'création Auth locale fictive');
 const studentId=randomUUID();
 await pool.query('insert into connect_students(id,display_name) values($1,$2)',[studentId,name]);
 await pool.query('insert into connect_abaque_pilot_students(student_id) values($1)',[studentId]);
 await pool.query("insert into connect_devices(auth_user_id,student_id,state) values($1,$2,'pending')",[data.user.id,studentId]);
 await pool.query('insert into connect_enrollments(id,class_id,student_id) values($1,$2,$3)',[randomUUID(),pilotClass,studentId]);
 return {client,subject:data.user.id,studentId,session:data.session};
}
async function request(identity,action,fields={}){
 const response=await fetch(endpoint,{method:'POST',headers:{authorization:'Bearer '+identity.session.access_token,apikey:config.anon,'content-type':'application/json'},
  body:JSON.stringify({action,appKey:'abaque-longueurs',classId:pilotClass,...fields})});
 return {status:response.status,data:await response.json()};
}
async function seed(identity,event){
 const loaded=await request(identity,'load');assert.equal(loaded.status,200,loaded.data.error||'chargement réel local');
 const result=await request(identity,'record',{expectedStudentId:identity.studentId,revision:loaded.data.revision,resetEpoch:loaded.data.resetEpoch,event:{...event,expectedResetEpoch:loaded.data.resetEpoch}});
 assert.equal(result.status,200,result.data.error||'enregistrement réel local');return result.data;
}
async function manager(){
 const email='abaque-local-'+randomUUID()+'@example.invalid',password=randomBytes(24).toString('hex');
 const created=await admin.auth.admin.createUser({email,password,email_confirm:true});assert.equal(created.error,null,'création professeur local fictif');
 const client=sdk(),signed=await client.auth.signInWithPassword({email,password});assert.equal(signed.error,null,'connexion professeur local fictif');
 const subject=signed.data.user.id;
 await pool.query('insert into connect_teachers(auth_user_id) values($1)',[subject]);
 await pool.query('insert into connect_class_permissions(teacher_id,class_id,can_manage) values($1,$2,true)',[subject,pilotClass]);
 return {client,subject,session:signed.data.session};
}
async function browserPage(identity,{teacher=false}={}){
 browser??=await chromium.launch({...(process.env.CHROME_BIN?{executablePath:process.env.CHROME_BIN}:{}),headless:true,args:['--no-sandbox']});
 const context=await browser.newContext(),page=await context.newPage();page.setDefaultTimeout(15000);
 const external=[],errors=[];let offline=false,dropAck=false,heldLoad=null;
 await page.addInitScript(({key,session})=>{if(session)localStorage.setItem(key,JSON.stringify(session));else localStorage.removeItem(key);},{key:teacher?'mathas-connect-professor-auth-v1':'sb-awmhpfofacaglewammxt-auth-token',session:identity?.session??null});
 page.on('pageerror',error=>errors.push(error.message));
 await context.route('**/*',async route=>{
  const url=route.request().url();
  if(url.startsWith(config.static+'/')||url.startsWith(config.api+'/'))return route.continue();
  if(url==='https://esm.sh/@supabase/supabase-js@2.95.0')return route.fulfill({status:200,contentType:'text/javascript',headers:{'access-control-allow-origin':'*'},body:readFileSync(config.lab+'/browser-sdk.mjs')});
  // Les choix visuels de profil sont fournis par Connect API en production.
  // Ce banc d'essai démarre volontairement uniquement connect-abaque en local :
  // répondre avec un avatar fictif SEULEMENT pour la session approuvée par
  // le vrai Edge testé plus haut, sans appeler un Supabase hébergé.
  if(url==='https://awmhpfofacaglewammxt.supabase.co/functions/v1/connect-api'){
   const body=route.request().postDataJSON();
   const expected=teacher?'teacher-player':'student-me';
   assert.equal(body.action,expected,'avatar lecture seule liée au bon rôle');
   assert.equal(body.classId,pilotClass);
   const bearer=route.request().headers().authorization;
   assert.equal(bearer,'Bearer '+identity?.session?.access_token);
   const profile={ok:true,status:'approved',classId:pilotClass,
    displayName:teacher?'Monsieur T fictif Abaque':'Élève fictif Abaque',
    avatar:teacher?{kind:'letter',value:'T',color:'transparent'}
       :{kind:'animal',value:'fox',color:'ocean'}};
   return route.fulfill({status:200,contentType:'application/json',
    headers:{'access-control-allow-origin':'*'},body:JSON.stringify(profile)});
  }
  if(url==='https://awmhpfofacaglewammxt.supabase.co/functions/v1/connect-abaque'){
   if(offline)return route.abort();
   const response=await route.fetch({url:endpoint});
   if(heldLoad&&route.request().method()==='POST'&&route.request().postDataJSON()?.action==='load'){
    const held=heldLoad;heldLoad=null;held.arrive();await held.promise;
   }
   if(dropAck&&route.request().postDataJSON()?.action==='record'){dropAck=false;return route.abort();}
   return route.fulfill({response});
  }
  external.push(url);return route.abort();
 });
 return {page,context,external,errors,offline:value=>{offline=value},dropNextAck:()=>{dropAck=true},
  holdNextLoad(){
   let release,arrive;
   const promise=new Promise(resolve=>{release=resolve}),arrived=new Promise(resolve=>{arrive=resolve});
   heldLoad={promise,arrive};
   return {release,async wait(){let timer;try{await Promise.race([arrived,new Promise((_,reject)=>{timer=setTimeout(()=>reject(Error('local_load_not_received')),12000)})]);}finally{clearTimeout(timer);}}};
  }};
}
// Show only the public status text of the local test, never JWTs or fixture keys.
async function expectConnected(page){
 try{await page.locator('html[data-abaque-connected]').waitFor();}
 catch(error){
  const state=await page.evaluate(()=>({panel:document.querySelector('#abaque-connect-panel')?.textContent?.slice(0,320),
   pending:document.documentElement.dataset.abaquePending,blocked:document.documentElement.dataset.abaqueBlocked}));
  throw Error('local_abaque_connection_failed: '+JSON.stringify(state)+'; '+error.message);
 }
}
const game=config.static+'/apps/GRAN-abaque-m-1/?connect=1&class='+pilotClass;
async function pending(page){return page.evaluate(()=>Object.keys(localStorage).filter(k=>k.startsWith('mathas.abaque.queue-item.')&&JSON.parse(localStorage.getItem(k)).status==='pending').length);}

test('Auth + Edge Deno + PostgreSQL réels : approbation, JWT, identité liée, RPC privées et appareil révoqué',async()=>{
 const pupil=await anonymous('Fictif Auth Abaque');
 const reference=await pupil.client.auth.getUser(pupil.session.access_token);
 assert.equal(reference.error,null);assert.equal(reference.data.user.id,pupil.subject);assert.equal(reference.data.user.is_anonymous,true);
 assert.equal((await request(pupil,'load')).status,403,'appareil en attente refusé');
 await pool.query("update connect_devices set state='approved' where auth_user_id=$1",[pupil.subject]);
 await pool.query('delete from connect_abaque_pilot_students where student_id=$1',[pupil.studentId]);
 assert.equal((await request(pupil,'load')).status,403,'l’appartenance à la classe ne remplace pas l’approbation fictive explicite');
 await pool.query('insert into connect_abaque_pilot_students(student_id) values($1)',[pupil.studentId]);
 const first=await seed(pupil,build(10));assert.equal(first.xp.delta,8);assert.equal(first.authSubject,pupil.subject);
 const forged=await request(pupil,'record',{expectedStudentId:pupil.studentId,revision:first.revision,resetEpoch:0,event:{...build(),xp:160}});
 assert.equal(forged.status,400);
 const wrong=await request(pupil,'record',{expectedStudentId:randomUUID(),revision:first.revision,resetEpoch:0,event:build()});assert.equal(wrong.status,409);
 const privateRpc=await pupil.client.rpc('connect_abaque_load_v1',{p_actor:pupil.subject,p_class:pilotClass,p_teacher:false});assert.ok(privateRpc.error,'JWT élève ne peut pas appeler la RPC privée directement');
 assert.equal((await request(pupil,'teacher-summary')).status,403);
 const invalid=await fetch(endpoint,{method:'POST',headers:{authorization:'Bearer local-invalid-token','content-type':'application/json'},body:JSON.stringify({action:'load',appKey:'abaque-longueurs',classId:pilotClass})});assert.equal(invalid.status,401);
 await pool.query("update connect_devices set state='revoked' where auth_user_id=$1",[pupil.subject]);
 assert.equal((await request(pupil,'load')).status,403,'révocation vérifiée dans la transaction');
});

test('Chromium + Auth/Edge réels : clavier, XP, trophées, réponse perdue/offline, autre appareil et réaffectation',async()=>{
 const pupil=await anonymous('Fictif Navigateur Abaque');
 await pool.query("update connect_devices set state='approved' where auth_user_id=$1",[pupil.subject]);
 for(const event of [build(10),build(10),moves(7),moves(7)])await seed(pupil,event);
 const h=await browserPage(pupil),{page}=h;
 try{
  await page.goto(game.replace('/apps/GRAN-abaque-m-1/','/apps/abaque-longueurs/'));
  await page.waitForURL(url=>url.pathname==='/apps/GRAN-abaque-m-1/'&&url.searchParams.get('connect')==='1');await expectConnected(page);
  assert.match(await page.locator('.abaque-account-xp').textContent(),/28 XP acquis/);
  assert.equal(await page.locator('[data-mode="one"] .abaque-xp-remaining').textContent(),'Reste 20 XP');
  await page.setViewportSize({width:320,height:740});
  assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1),true,'menus Connect utilisables à 320 px');
  assert.equal(await page.locator('#launchBtn>.abaque-xp-remaining').isVisible(),true);
  await page.setViewportSize({width:1024,height:900});
  assert.equal(await page.locator('#masterToggle').isVisible(),false,'Master interdit à un élève scolaire');
  assert.equal((await request(pupil,'load')).data.xp.appXp,28,'aucun crédit sans partie');
  assert.equal(await pending(page),0);
  let declined=0;
  await page.addLocatorHandler(page.locator('#abaque-projection-consent[open]'),async()=>{
   await page.locator('#abaque-share-no').click();declined++;
  });
  await page.locator('[data-mode="one"]').click();await inputConversion(page);await modal(page,'Accueil');
  await page.waitForFunction(()=>document.querySelector('.abaque-account-xp')?.textContent.includes('48 XP acquis'));
  assert.ok(declined>=1,'le consentement de projection est réellement présenté et refusé');
  await page.locator('#launchBtn').click();await page.locator('#unitBank [data-id="km"]').waitFor();
  h.offline(true);await solveConstruction(page,{started:true});
  await page.waitForFunction(()=>document.querySelector('#abaque-connect-panel').textContent.includes('Hors connexion'));
  assert.equal(await pending(page),1);
  assert.equal(await page.locator('#trophy-launchBtn').getAttribute('data-earned'),'false','pas de trophée connecté avant ACK serveur');
  await page.reload();await page.waitForFunction(()=>document.querySelector('#abaque-connect-panel')?.textContent.includes('Connexion non disponible'));
  assert.equal(await page.locator('.shell').isVisible(),false,'le cache ne permet pas de lancer une nouvelle partie scolaire');
  assert.equal(await pending(page),1,'résultat conservé au rechargement hors connexion');
  assert.equal(await page.locator('.abaque-xp-remaining:visible').count(),0,'pas de projection XP extrapolée hors connexion');
  h.offline(false);h.dropNextAck();await page.evaluate(()=>window.dispatchEvent(new Event('online')));
  await page.waitForFunction(()=>!document.querySelector('#abaque-connect-panel button').disabled);
  if(await pending(page))await page.evaluate(()=>window.dispatchEvent(new Event('online')));
  await page.waitForFunction(()=>document.querySelector('.abaque-account-xp')?.textContent.includes('54 XP acquis'));
  await page.waitForFunction(()=>!Object.keys(localStorage).some(k=>k.startsWith('mathas.abaque.queue-item.')&&JSON.parse(localStorage.getItem(k)).status==='pending'));
  assert.equal(await pending(page),0);
  assert.equal(await page.locator('#trophy-launchBtn').getAttribute('data-earned'),'false','deux séries parfaites exigées');
  assert.equal(await page.locator('#personalTrophyCount').textContent(),'0 / 6');
  assert.equal((await request(pupil,'load')).data.xp.appXp,54,'complément unique malgré la réponse perdue');
  await seed(pupil,classic('three',10));await seed(pupil,classic('five',16));
  await page.evaluate(()=>window.dispatchEvent(new Event('online')));
  await page.waitForFunction(()=>document.querySelector('.abaque-account-xp')?.textContent.includes('100 XP acquis'));
  await page.locator('[data-variant="lives"]').click();
  for(let i=1;i<=5;i++){await inputConversion(page,false,{expectModal:i%5===0});if(i%5===0)await modal(page,'Page suivante');}
  for(let i=1;i<=3;i++){await inputConversion(page,true,{expectModal:i===3});if(i===3)await modal(page,'Accueil');}
  await page.waitForFunction(()=>document.querySelector('.abaque-account-xp')?.textContent.includes('100 XP acquis'));
  assert.equal(await page.locator('[data-variant="sudden"] .abaque-xp-remaining').textContent(),'Reste 72 XP');
  assert.equal(await page.locator('#recordChoice .record-caption .abaque-xp-remaining').count(),0,'XP hors du cadre sombre');
  assert.equal(await page.locator('[data-variant="sudden"]').evaluate(button=>{
   const bounds=button.getBoundingClientRect(),inner=button.querySelector('.record-caption').getBoundingClientRect(),hint=button.querySelector('.abaque-xp-remaining').getBoundingClientRect(),cups=button.querySelector('.record-trophies').getBoundingClientRect();
   return hint.top>=inner.bottom&&hint.bottom<=bounds.bottom&&bounds.bottom-hint.bottom<22&&hint.left-bounds.left<18&&hint.right<cups.left&&bounds.right-cups.right<18&&cups.top>inner.bottom;
  }),true,'XP et coupes séparés en bas du bouton, hors du cadre sombre');
  await page.locator('[data-variant="sudden"]').click();
  for(let i=1;i<=40;i++){await inputConversion(page,false,{expectModal:i%5===0});assert.equal(await page.locator('.record-trophies .earned').count(),0,'coupes Connect attendent la preuve validée serveur');if(i%5===0)await modal(page,'Page suivante');}
  await inputConversion(page,true);await modal(page,'Accueil');
  await page.waitForFunction(()=>document.querySelector('.abaque-account-xp')?.textContent.includes('148 XP acquis'));
  const recorded=await request(pupil,'load');assert.equal(recorded.data.state.suddenBest,40);
  assert.deepEqual(recorded.data.trophies,['abaque:sudden-bronze','abaque:sudden-gold','abaque:sudden-silver'],'trois coupes réservées à Mort subite validées serveur');
  assert.equal(await page.locator('#personalTrophyCount').textContent(),'3 / 6');
  assert.equal(await page.locator('.record-trophies .earned').count(),3);
  const second=sdk(),auth=await second.auth.signInAnonymously();assert.equal(auth.error,null);
  await pool.query("insert into connect_devices(auth_user_id,student_id,state) values($1,$2,'approved')",[auth.data.user.id,pupil.studentId]);
  const another=await browserPage({session:auth.data.session});
  try{await another.page.goto(game);await expectConnected(another.page);assert.match(await another.page.locator('.abaque-account-xp').textContent(),/148 XP acquis/);assert.equal(await another.page.locator('#trophy-launchBtn').getAttribute('data-earned'),'false');assert.equal(await another.page.locator('#personalTrophyCount').textContent(),recorded.data.trophies.length+' / 6');assert.equal(await another.page.locator('#personalBest').textContent(),String(recorded.data.state.scoreRecords.allBest));assert.deepEqual(another.external,[]);assert.deepEqual(another.errors,[]);}finally{await another.context.close();}
  const replacement=randomUUID();await pool.query('insert into connect_students(id,display_name) values($1,$2)',[replacement,'Autre profil fictif']);
  await pool.query('insert into connect_abaque_pilot_students(student_id) values($1)',[replacement]);
  await pool.query('insert into connect_enrollments(id,class_id,student_id) values($1,$2,$3)',[randomUUID(),pilotClass,replacement]);
  await pool.query('update connect_devices set student_id=$1 where auth_user_id=$2',[replacement,pupil.subject]);
  await page.evaluate(()=>window.dispatchEvent(new Event('online')));
  await page.waitForFunction(()=>document.querySelector('#abaque-connect-panel').textContent.includes('identity_binding_conflict'));
  assert.equal(await page.locator('.abaque-account-xp').textContent(),'');assert.equal(await page.locator('.shell').isVisible(),false);
  assert.deepEqual(h.external,[]);assert.deepEqual(h.errors,[]);
 }finally{await h.context.close();}
});

test('Professeur réel local : consentement avant lecture, progression et reset Abaque sans recollection',async()=>{
 const pupil=await anonymous('Fictif Résultats Abaque');await pool.query("update connect_devices set state='approved' where auth_user_id=$1",[pupil.subject]);
 await seed(pupil,build());await seed(pupil,build());
 const teacher=await manager(),h=await browserPage(teacher,{teacher:true}),{page}=h;
 try{
  await page.goto(config.static+'/apps/GRAN-abaque-m-1/professeur.html?class='+pilotClass);
  await page.locator('#load').click();assert.equal(await page.locator('#results tr').count(),0);
  await page.locator('#fictive-confirm').check();await page.locator('#load').click();
  const row=page.locator(`tr[data-student-id="${pupil.studentId}"]`);await row.waitFor();assert.match(await row.textContent(),/20 XP acquis/);assert.match(await row.textContent(),/Parcours : bronze/);
  assert.equal(await row.getByRole('checkbox',{name:'Regagner les XP'}).isChecked(),true,'nouveau parcours : rejeu XP coché par défaut');
  await row.getByRole('checkbox',{name:'Regagner les XP'}).uncheck();
  page.once('dialog',dialog=>dialog.accept());await row.getByRole('button',{name:'Nouveau parcours'}).click();
  await page.waitForFunction(()=>document.querySelector('#status').textContent.includes('réinitialisé'));
  const reset=await request(pupil,'load');assert.equal(reset.data.resetEpoch,1);assert.equal(reset.data.xp.appXp,20);assert.deepEqual(reset.data.trophies,['abaque:bronze']);
  const replay=await seed(pupil,build());assert.equal(replay.xp.delta,0);
  await page.locator('#fictive-confirm').uncheck();assert.equal(await page.locator('#results tr').count(),0);
  assert.deepEqual(h.external,[]);assert.deepEqual(h.errors,[]);
 }finally{await h.context.close();}
});

test('Panneau Tests en ligne avec Auth/Edge réels : confirmation des profils et Monsieur T séparé des élèves',async()=>{
 const pupil=await anonymous('Fictif Autorisation Abaque');
 await pool.query("update connect_devices set state='approved' where auth_user_id=$1",[pupil.subject]);
 await pool.query('delete from connect_abaque_pilot_students where student_id=$1',[pupil.studentId]);
 const teacher=await manager(),teacherStudent=randomUUID();
 await pool.query('insert into connect_students(id,display_name) values($1,$2)',[teacherStudent,'Monsieur T fictif Abaque']);
 await pool.query('insert into connect_teacher_players(teacher_id,student_id) values($1,$2)',[teacher.subject,teacherStudent]);
 const h=await browserPage(teacher,{teacher:true}),{page}=h;
 try{
  await page.goto(config.static+'/apps/GRAN-abaque-m-1/professeur.html?class='+pilotClass);
  await page.setContent('<label><input id="confirmed" type="checkbox">Profils fictifs vérifiés</label><article id="pilot"><a id="student" href="#">Tester côté élève</a><button id="teacher">Monsieur T</button></article><p id="notice"></p>');
  await page.evaluate(async({classId,studentId})=>{
   const {mountAbaquePilot,ABAQUE_ONLINE_APP}=await import('/apps/GRAN-abaque-m-1/connect/laboratory-pilot.mjs');
   const panel=mountAbaquePilot({
    card:document.querySelector('#pilot'),app:{...ABAQUE_ONLINE_APP,enabled:true},launches:[document.querySelector('#student')],teacherButton:document.querySelector('#teacher'),
    confirmed:()=>document.querySelector('#confirmed').checked,profiles:()=>[{id:studentId}],teacherReady:()=>true,
    notify:message=>{document.querySelector('#notice').textContent=message;},
    request:async(action,fields={})=>{
     const session=JSON.parse(localStorage.getItem('mathas-connect-professor-auth-v1'));
     const response=await fetch('https://awmhpfofacaglewammxt.supabase.co/functions/v1/connect-abaque',{method:'POST',headers:{authorization:'Bearer '+session.access_token,'content-type':'application/json'},body:JSON.stringify({action,appKey:'abaque-longueurs',classId,...fields})});
     const data=await response.json();if(!response.ok||!data.ok)throw Error('pilot_request_refused');return data;
    }
   });
   document.querySelector('#confirmed').addEventListener('change',panel.refreshConsent);
  },{classId:pilotClass,studentId:pupil.studentId});
  await page.waitForFunction(()=>document.querySelector('[data-abaque-pilot-status]').textContent.includes('XP, trophées'));
  const approve=page.locator('[data-abaque-pilot-approve]');assert.equal(await approve.isDisabled(),true);
  assert.equal((await request(pupil,'load')).status,403,'l’appareil approuvé ne suffit pas sans confirmation fictive');
  await page.locator('#confirmed').check();await approve.click();
  await page.waitForFunction(()=>document.querySelector('#notice').textContent.includes('2 profil'));
  assert.equal((await request(pupil,'load')).data.xp.appXp,0);
  const teacherLoaded=await request(teacher,'load');assert.equal(teacherLoaded.status,200);assert.equal(teacherLoaded.data.studentId,teacherStudent);
  await page.goto(game+'&joueur=prof');await expectConnected(page);
  await solveConstruction(page);
  await page.waitForFunction(()=>document.querySelector('.abaque-account-xp').textContent.includes('14 XP acquis'));
  assert.equal((await request(teacher,'load')).data.xp.appXp,14);
  assert.equal((await request(pupil,'load')).data.xp.appXp,0,'les XP de Monsieur T ne vont pas à l’élève');
  assert.deepEqual(h.errors,[]);assert.deepEqual(h.external,[]);
 }finally{await h.context.close();}
});


test('Chromium + Auth réels : XP absents sans compte/approbation, hors ligne et après déconnexion avec réponse tardive',async()=>{
 const loggedOut=await browserPage(null);
 try{
  await loggedOut.page.goto(game);
  await loggedOut.page.waitForFunction(()=>document.querySelector('#abaque-connect-panel')?.textContent.includes('session_missing'));
  assert.equal(await loggedOut.page.locator('.abaque-xp-remaining:visible').count(),0);
  assert.deepEqual(loggedOut.errors,[]);
 }finally{await loggedOut.context.close();}
 const pupil=await anonymous('Fictif Visibilité XP');
 const refused=await browserPage(pupil);
 try{
  await refused.page.goto(game);
  await refused.page.waitForFunction(()=>document.querySelector('#abaque-connect-panel')?.textContent.includes('approved_identity_required'));
  assert.equal(await refused.page.locator('.abaque-xp-remaining:visible').count(),0);
 }finally{await refused.context.close();}
 await pool.query("update connect_devices set state='approved' where auth_user_id=$1",[pupil.subject]);
 const h=await browserPage(pupil),{page}=h;let delayed=null;
 try{
  await page.goto(config.static+'/apps/GRAN-abaque-m-1/');
  assert.equal(await page.locator('.abaque-xp-remaining:visible').count(),0,'pas de XP en mode démo même avec une session enregistrée');
  await page.goto(game);await expectConnected(page);
  assert.equal(await page.locator('#abaque-demo-controls').count(),0,'pas de simulateur dans la connexion réelle');
  assert.equal(await page.locator('.abaque-demo-xp').count(),0);
  assert.equal(await page.evaluate(()=>{try{window.MATHAS_PROGRESS.setDemoPreview({state:{},trophies:[]});return false;}catch(error){return error.message==='preview_not_available_in_connect';}}),true,'le profil fictif ne peut pas remplacer un état Connect');
  assert.equal(await page.locator('#launchBtn>.abaque-xp-remaining').textContent(),'Reste 20 XP');
  assert.equal(await page.locator('#launchBtn>.abaque-xp-remaining').isVisible(),true);
  assert.equal(await page.locator('#launchBtn>.abaque-xp-remaining').evaluate(el=>getComputedStyle(el).fontWeight),'400','mention discrète sans gras');
  await h.context.setOffline(true);
  await page.waitForFunction(()=>document.querySelector('#launchBtn>.abaque-xp-remaining')?.hidden===true);
  assert.equal(await page.locator('.abaque-xp-remaining:visible').count(),0,'masquage immédiat sans attendre une nouvelle partie');
  await h.context.setOffline(false);
  await page.waitForFunction(()=>document.querySelector('#launchBtn>.abaque-xp-remaining')?.hidden===false);
  // The preceding real online refresh exposes XP before its finally block re-enables the button.
  // Wait for that refresh to finish, then trigger and hold a distinct actual Edge request.
  await page.waitForFunction(()=>!document.querySelector('#abaque-connect-panel button').disabled);
  delayed=h.holdNextLoad();await page.evaluate(()=>window.dispatchEvent(new Event('online')));await delayed.wait();
  const signOut=await page.evaluate(async({api,anon})=>{
   const {createClient}=await import('https://esm.sh/@supabase/supabase-js@2.95.0');
   const client=createClient(api,anon,{auth:{persistSession:true,autoRefreshToken:false,detectSessionInUrl:false,storageKey:'sb-awmhpfofacaglewammxt-auth-token'}});
   const {error}=await client.auth.signOut({scope:'local'});return error?.code??null;
  },{api:config.api,anon:config.anon});
  assert.equal(signOut,null);
  await page.waitForFunction(()=>document.querySelector('#abaque-connect-panel')?.textContent.includes('Session à reconnecter'));
  assert.equal(await page.locator('.abaque-xp-remaining:visible').count(),0);
  delayed.release();await page.waitForFunction(()=>!document.querySelector('#abaque-connect-panel button').disabled);
  assert.equal(await page.locator('.abaque-xp-remaining:visible').count(),0,'une réponse approuvée reçue après logout ne doit pas réafficher les XP');
  assert.deepEqual(h.external,[]);assert.deepEqual(h.errors,[]);
 }finally{delayed?.release();await h.context.close();}
});

// Local disposable profiles only: exercise the SQL guard through authenticated Edge.
test('Quatre modes : autorisations SQL réelles, seuils 80/75 et Mort subite immédiate',async()=>{
 const teacher=await manager(),pupil=await anonymous('Fictif quatre modes');
 await pool.query("update connect_devices set state='approved' where auth_user_id=$1",[pupil.subject]);
 const mode=async value=>{const r=await request(teacher,'teacher-mode-set',{mode:value});assert.equal(r.status,200,r.data.error);assert.equal(r.data.mode,value)};
 const denied=async(event,error)=>{const l=await request(pupil,'load');assert.equal(l.status,200,l.data.error);const r=await request(pupil,'record',{expectedStudentId:pupil.studentId,revision:l.data.revision,resetEpoch:l.data.resetEpoch,event:{...event,expectedResetEpoch:l.data.resetEpoch}});assert.equal(r.status,403,JSON.stringify(r.data));assert.equal(r.data.error,error)};
 try{
  await mode('stage1_only');await denied(moves(),'teacher_authorization_required');
  await mode('through_2');await denied(moves(),'activity_locked');
  await seed(pupil,build(10));await denied(moves(),'activity_locked');await seed(pupil,build(10));
  await seed(pupil,moves(7));await denied(classic('one'),'teacher_authorization_required');
  await mode('mastery_80');await denied(classic('one'),'activity_locked');await seed(pupil,moves(7));
  await denied(classic('three'),'activity_locked');await seed(pupil,classic('one',3));
  await denied(classic('five'),'activity_locked');await seed(pupil,classic('three',9));
  await denied(record('sudden',1),'activity_locked');await seed(pupil,classic('five',15));await seed(pupil,record('sudden',1));
  const free=await anonymous('Fictif libre sans acquis');await pool.query("update connect_devices set state='approved' where auth_user_id=$1",[free.subject]);
  await mode('all_open');
  const snap=(await request(free,'load')).data;
  const refused=await request(free,'record',{expectedStudentId:free.studentId,revision:snap.revision,resetEpoch:snap.resetEpoch,event:{...record('sudden',1),expectedResetEpoch:snap.resetEpoch}});
  assert.equal(refused.status,403);assert.equal(refused.data.error,'activity_locked');
  for(const e of [classic('one',3),classic('three',9),classic('five',15)])await seed(free,e);
  await seed(free,record('sudden',1));await seed(free,record('lives',1));
 }finally{await mode('all_open')}
});
