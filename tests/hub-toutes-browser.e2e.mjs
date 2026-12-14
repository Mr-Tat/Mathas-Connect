import test from 'node:test';
import assert from 'node:assert/strict';
import {createServer} from 'node:http';
import {readFile} from 'node:fs/promises';
import {resolve,extname} from 'node:path';
import {fileURLToPath} from 'node:url';

const {chromium}=await import(process.env.PLAYWRIGHT_MODULE||'playwright');
const root=resolve(fileURLToPath(new URL('..',import.meta.url)));
const testClass='4bf3400d-a315-4ea4-a2f3-afaca24dc9b9';
const contentTypes={'.html':'text/html','.js':'text/javascript','.mjs':'text/javascript','.css':'text/css','.json':'application/json','.svg':'image/svg+xml','.png':'image/png','.webp':'image/webp'};
const apps=[
 ['addition-ecrite-simple','Addition écrite','calculs_ecrits','published'],
 ['multiplication-ecrite-simple','Multiplication écrite','calculs_ecrits','published'],
 ['soustraction-ecrite-simple','Soustraction écrite','calculs_ecrits','test'],
 ['addition-ecrite-multiple','Addition de plusieurs nombres','calculs_ecrits','published'],
 ['melange-calculs-ecrits','Calculs écrits mélangés','calculs_ecrits','test'],
 ['abaque-longueurs','Abaque des longueurs','outil','test'],
 ['milieu-segment','La moitié','outil','test']
].map(([app_key,title,hub_section,stage],i)=>({app_key,title,hub_section,stage,all_order:10+i*10,display_order:10+i*10,enabled:true,visible:true,in_test:true,all_section:stage==='test'?'test':hub_section,featured:false,launch_url:'https://mr-tat.github.io/Mathas-Connect/apps/'+(app_key==='milieu-segment'?'DIV-Milieu-de-segment-1/?hub=toutes':app_key==='soustraction-ecrite-simple'?'soustraction-simple/':app_key+'/'),image_url:null}));
const session={user:{id:'11111111-1111-4111-8111-111111111111',is_anonymous:false},access_token:'FAKE_TEST_ONLY_TEACHER_JWT'};
const pupilSession={user:{id:'22222222-2222-4222-8222-222222222222',is_anonymous:true},access_token:'FAKE_TEST_ONLY_PUPIL_JWT'};
const sdk=(authorized,pupil)=>'export function createClient(url,key,options){return {auth:{getSession:async()=>({data:{session:options?.auth?.storageKey?'+JSON.stringify(authorized?session:null)+':'+JSON.stringify(pupil?pupilSession:null)+'}}),signOut:async()=>({error:null})}}}';
async function fixture(authorized,pupil=false,pupilApproved=true){
 const server=createServer(async(req,res)=>{
   const uri=new URL(req.url,'http://localhost');
   const path=resolve(root,'.'+(uri.pathname.endsWith('/')?uri.pathname+'index.html':uri.pathname));
   if(path!==root&&!path.startsWith(root+'/')){res.writeHead(403).end();return}
   try{const data=await readFile(path);res.writeHead(200,{'content-type':contentTypes[extname(path)]||'application/octet-stream','cache-control':'no-store'});res.end(data)}
   catch{res.writeHead(404).end()}
 });
 await new Promise(done=>server.listen(0,'127.0.0.1',done));
 const browser=await chromium.launch({headless:true,args:['--no-sandbox']});
 const page=await browser.newPage({viewport:{width:1200,height:900}});
  page.on('pageerror',error=>console.error('HUB_TOUTES_PAGEERROR',error.message));
 let allRequests=0;
 const approvals=[];const abaqueApprovals=[];const apiActions=[];let pending=true;
 const base='https://mr-tat.github.io/Mathas-Connect';
 await page.route('**/*',async route=>{
   const url=route.request().url();
   if(url.startsWith(base+'/')){
     const pathname=new URL(url).pathname.replace(/^\/Mathas-Connect/,'');
     const path=resolve(root,'.'+(pathname.endsWith('/')?pathname+'index.html':pathname));
     if(path!==root&&!path.startsWith(root+'/'))return route.fulfill({status:403,body:'forbidden'});
     try{const data=await readFile(path);return route.fulfill({status:200,contentType:contentTypes[extname(path)]||'application/octet-stream',body:data})}
     catch{return route.fulfill({status:404,body:'not found'})}
   }
   if(url.startsWith('https://esm.sh/'))return route.fulfill({status:200,contentType:'text/javascript',body:sdk(authorized,pupil)});
   if(url.includes('/functions/v1/connect-lab-catalog')){
     allRequests++;
     const body=JSON.parse(route.request().postData()||'{}');
     assert.equal(body.action,pupil?'reference-all':'all');
     const allowed=pupil?pupilApproved:authorized;
     if(pupil)assert.equal(route.request().headers().authorization,'Bearer '+pupilSession.access_token);
     return route.fulfill({status:allowed?200:403,contentType:'application/json',headers:{'access-control-allow-origin':'*'},body:JSON.stringify(allowed?{ok:true,apps}:{ok:false,error:'approved_pupil_required'})});
   }
   if(url.includes('/functions/v1/connect-abaque')){
     const body=JSON.parse(route.request().postData()||'{}');
     assert.equal(body.appKey,'abaque-longueurs');
     assert.equal(body.classId,testClass);
     if(body.action==='teacher-pilot-approve')abaqueApprovals.push(body);
     const answer=body.action==='teacher-pilot-status'?{ok:true,ready:true}:{ok:true,approvedCount:body.studentIds?.length+(body.includeTeacher?1:0)};
     return route.fulfill({status:authorized?200:403,contentType:'application/json',headers:{'access-control-allow-origin':'*'},body:JSON.stringify(authorized?answer:{ok:false,error:'professor_required'})});
   }
   if(url.includes('/functions/v1/connect-api')){
     const body=JSON.parse(route.request().postData()||'{}');
     apiActions.push(body.action);
     if(body.action==='teacher-review-join'){approvals.push(body);pending=false}
     const data=body.action==='teacher-dashboard'?{
       ok:true,classes:[{id:testClass}],students:[{id:'22222222-2222-4222-8222-222222222222',display_name:'Élève.A'}],
       requests:pending?[{id:'33333333-3333-4333-8333-333333333333',first_name:'Élève',last_initial:'A',verify_code:'7412'}]:[]
     }:body.action==='student-me'?{ok:true,status:pupilApproved?'approved':'wrong_class',classId:testClass,displayName:'Élève.A',progress:{apps:[]}}:{ok:true,status:'approved',classId:testClass,displayName:'Monsieur T',progress:{apps:[]}};
     return route.fulfill({status:200,contentType:'application/json',headers:{'access-control-allow-origin':'*'},body:JSON.stringify(data)});
   }
   return route.abort();
 });
 return {browser,page,server,base,getRequests:()=>allRequests,getApprovals:()=>approvals,getAbaqueApprovals:()=>abaqueApprovals,getApiActions:()=>apiActions};
}
async function close(f){await f.browser.close();await new Promise(done=>f.server.close(done))}
test('HUB Toutes : Abaque connecté dans Tests uniquement, sans doublons scolaires', {timeout:60000},async()=>{
 const f=await fixture(true);
 try{
   await f.page.goto(f.base+'/hub.html?toutes=1&joueur=prof&class='+testClass+'&name=Toutes',{waitUntil:'domcontentloaded'});
   await f.page.locator('.level-title').first().waitFor({timeout:20000});
   try{await f.page.waitForFunction(()=>document.querySelectorAll('#levels .app-card').length===7,null,{timeout:15000});}
    catch(error){
      const state=await f.page.evaluate(()=>({appCount:document.querySelectorAll('#levels .app-card').length,sectionTitles:[...document.querySelectorAll('#levels .level-title')].map(el=>el.textContent),daily:document.querySelector('#dailyApps')?.textContent,levelsSnippet:document.querySelector('#levels')?.textContent?.slice(0,300),url:location.href}));
      console.error('HUB_TOUTES_DIAGNOSTIC',JSON.stringify({state,requests:f.getRequests()}));
      throw error;
    }
   const sections=await f.page.locator('#levels .level-title').allTextContents();
   assert.match(sections[0],/Tests/);
    assert.equal(await f.page.locator('#levels .level').first().locator('.app-card').count(),4,'l Abaque est dans Tests de Toutes');
   assert.equal(await f.page.locator('#levels .app-card[data-app-key="abaque-longueurs"]').count(),1);
   assert.equal(await f.page.locator('#levels .app-card[data-app-key="abaque-longueurs"]').count(),1);
   assert.equal(await f.page.locator('#levels .app-card').count(),7);
   assert.equal(await f.page.locator('#levels .level').first().getAttribute('aria-expanded'),null);
   assert.equal(await f.page.locator('#levels .level').first().locator('button.level-toggle').getAttribute('aria-expanded'),'true');
   assert.equal(await f.page.locator('.daily-section').isVisible(),false);
   const hrefs=await f.page.locator('#levels .app-card').evaluateAll(elements=>elements.map(a=>a.dataset.schoolHref));
   assert.equal(new Set(hrefs).size,7);
   for(const link of hrefs){assert.ok(link.includes('class='+testClass));assert.ok(link.includes('joueur=prof'),'tous les jeux Connect gardent le profil Monsieur T : '+link)}
   for(const [key,slug] of [['addition-ecrite-simple','addition-simple'],['addition-ecrite-multiple','addition-multiple']]){
    const link=new URL(await f.page.locator('[data-app-key="'+key+'"]').getAttribute('data-school-href'));
    assert.match(link.pathname,/objective-record\/eleve\.html$/);
    assert.equal(link.searchParams.get('app'),slug);
    assert.equal(link.searchParams.get('hub'),'toutes');
   }
   const sub=new URL(await f.page.locator('[data-app-key="soustraction-ecrite-simple"]').getAttribute('data-school-href'));
   assert.match(sub.pathname,/apps\/soustraction-simple\/$/,'moteur scolaire, pas ancien pilote');
   const milieuCard=f.page.locator('[data-app-key="milieu-segment"]');
   await f.page.locator('#identity-box.identity-connected').waitFor();
   assert.equal(await milieuCard.getAttribute('href'),await milieuCard.getAttribute('data-school-href'),'Monsieur T authentifié et approuvé dispose du lien scolaire');
   const milieu=new URL(await milieuCard.getAttribute('data-school-href'));
   assert.equal(milieu.searchParams.get('requireConnect'),'1');assert.equal(milieu.searchParams.get('joueur'),'prof');assert.equal(milieu.searchParams.get('hub'),'toutes');assert.equal(milieu.searchParams.has('libre'),false);
   assert.equal(f.getRequests(),1);
 }finally{await close(f)}
});
test('Sans authentification professeur, aucun catalogue Tests ne se charge', {timeout:60000},async()=>{
 const f=await fixture(false);
 try{
   await f.page.goto(f.base+'/hub.html?toutes=1&joueur=prof&class='+testClass,{waitUntil:'domcontentloaded'});
   await f.page.waitForFunction(()=>document.querySelector('#dailyApps')?.textContent?.includes('Catalogue professeur indisponible'));
   assert.equal(await f.page.locator('#levels .app-card').count(),0);
   assert.equal(f.getRequests(),0);
 }finally{await close(f)}
});

test('Le HUB Toutes reste lisible sur un petit écran de téléphone', {timeout:60000},async()=>{
 const f=await fixture(true);
 try{
   await f.page.setViewportSize({width:390,height:844});
   await f.page.goto(f.base+'/hub.html?toutes=1&joueur=prof&class='+testClass+'&name=Toutes',{waitUntil:'domcontentloaded'});
   try{await f.page.waitForFunction(()=>document.querySelectorAll('#levels .app-card').length===7,null,{timeout:15000});}
    catch(error){
      const state=await f.page.evaluate(()=>({appCount:document.querySelectorAll('#levels .app-card').length,sectionTitles:[...document.querySelectorAll('#levels .level-title')].map(el=>el.textContent),daily:document.querySelector('#dailyApps')?.textContent,levelsSnippet:document.querySelector('#levels')?.textContent?.slice(0,300),url:location.href}));
      console.error('HUB_TOUTES_DIAGNOSTIC',JSON.stringify({state,requests:f.getRequests()}));
      throw error;
    }
   assert.equal(await f.page.locator('#levels .level-title').first().textContent(),'🧪 Tests');
   const layout=await f.page.evaluate(()=>({
     viewport:innerWidth,
     documentWidth:document.documentElement.scrollWidth,
     firstCardWidth:document.querySelector('#levels .app-card')?.getBoundingClientRect().width,
     levelClass:document.querySelector('#levels .level')?.className,
     sectionDisplay:getComputedStyle(document.querySelector('#levels .level-content')).display,
     levelsDisplay:getComputedStyle(document.querySelector('#levels')).display
   }));
   assert.ok(layout.firstCardWidth>100,'carte lisible : '+JSON.stringify(layout));
   assert.ok(layout.documentWidth<=layout.viewport+4,'pas de débordement horizontal');
 }finally{await close(f)}
});

test('Le professeur choisit une fiche fictive, puis seule la connexion native Connect est proposée', {timeout:60000},async()=>{
 const f=await fixture(true);
 try{
   await f.page.goto(f.base+'/hub.html?toutes=1&joueur=prof&class='+testClass,{waitUntil:'domcontentloaded'});
   await f.page.locator('#toutes-connect-student:not([disabled])').waitFor({timeout:20000});
   assert.equal(await f.page.locator('#toutes-student-select option').first().textContent(),'Élève.A');
   assert.equal(await f.page.locator('#toutes-switch').isVisible(),false);
   assert.equal(await f.page.locator('#toutes-connect-student').textContent(),'Se connecter avec Élève.A');
   await f.page.locator('#toutes-connect-student').click();
   await f.page.waitForURL(/index\.html\?/);
   const url=new URL(f.page.url());
   assert.equal(url.searchParams.get('class'),testClass);
   assert.equal(url.searchParams.get('testFirst'),'Élève');
   assert.equal(url.searchParams.get('testInitial'),'A');
   assert.equal(url.searchParams.get('toutesReturn'),'1');
   assert.equal(url.searchParams.has('joueur'),false);
   assert.equal(f.getApprovals().length,0);
 }finally{await close(f)}
});
test('La demande native exige consentement, vérification du code et professeur authentifié', {timeout:60000},async()=>{
 const f=await fixture(true);
 try{
   f.page.on('dialog',d=>d.accept());
   await f.page.goto(f.base+'/hub.html?toutes=1&joueur=prof&class='+testClass,{waitUntil:'domcontentloaded'});
   await f.page.locator('#toutes-requests-open:not([disabled])').waitFor({timeout:20000});
   await f.page.locator('#toutes-requests-open').click();
   assert.match(await f.page.locator('#toutes-pending-requests').textContent(),/7412/);
   const approve=f.page.getByRole('button',{name:'Accepter la connexion'});
   assert.equal(await approve.isDisabled(),true);
   await f.page.locator('#toutes-fictive-confirm').check();
   assert.equal(await approve.isDisabled(),false);
   await approve.click();
   await f.page.waitForFunction(()=>document.querySelector('#toutes-pending-requests')?.textContent?.includes('Aucune demande'));
   const records=f.getApprovals();
   assert.equal(records.length,1);
   assert.deepEqual({action:records[0].action,classId:records[0].classId,approve:records[0].approve,existingStudentId:records[0].existingStudentId},
     {action:'teacher-review-join',classId:testClass,approve:true,existingStudentId:'22222222-2222-4222-8222-222222222222'});
 }finally{await close(f)}
});
test('Sans session professeur, ni profils fictifs ni contrôle des demandes ne sont accessibles', {timeout:60000},async()=>{
 const f=await fixture(false);
 try{
   await f.page.goto(f.base+'/hub.html?toutes=1&class='+testClass,{waitUntil:'domcontentloaded'});
   await f.page.waitForFunction(()=>document.querySelector('#toutes-auth-current')?.textContent==='Accès professeur nécessaire');
   assert.equal(await f.page.locator('#toutes-connect-student').isDisabled(),true);
   assert.equal(await f.page.locator('#toutes-requests-open').isVisible(),false);
   assert.equal(f.getApprovals().length,0);
 }finally{await close(f)}
});

test('Toutes : autorisation Abaque ciblée uniquement après consentement explicite', {timeout:60000},async()=>{
 const f=await fixture(true);
 try{
  f.page.on('dialog',d=>d.accept());
  await f.page.goto(f.base+'/hub.html?toutes=1&joueur=prof&class='+testClass,{waitUntil:'domcontentloaded'});
  await f.page.locator('#toutes-abaque-controls').waitFor({timeout:20000});
  await f.page.locator('#toutes-abaque-controls summary').click();
  const pupil=f.page.locator('#toutes-abaque-approve-student');
  await f.page.waitForFunction(()=>document.querySelector('#toutes-abaque-status')?.textContent?.includes('actif'));
  assert.equal(await pupil.isDisabled(),true,'aucune autorisation sans consentement');
  await f.page.locator('#toutes-abaque-fictive').check();
  assert.equal(await pupil.isDisabled(),false);
  await pupil.click();
  await f.page.waitForFunction(()=>document.querySelector('#toutes-abaque-status')?.textContent?.includes('autorisé'));
  assert.deepEqual(f.getAbaqueApprovals().map(({action,classId,studentIds,includeTeacher,fictiveConfirmed})=>({action,classId,studentIds,includeTeacher,fictiveConfirmed})),[{
   action:'teacher-pilot-approve',classId:testClass,studentIds:['22222222-2222-4222-8222-222222222222'],includeTeacher:false,fictiveConfirmed:true
  }]);
  assert.equal(f.getApprovals().length,0,'autoriser l Abaque n approuve pas un appareil');
 }finally{await close(f)}
});

test('Côté élève, seul le retour vers Monsieur T est proposé ; approbations cachées', {timeout:60000},async()=>{
 const f=await fixture(true);
 try{
   await f.page.goto(f.base+'/hub.html?toutes=1&class='+testClass+'&name=Toutes',{waitUntil:'domcontentloaded'});
   await f.page.locator('#toutes-switch:not([disabled])').waitFor({timeout:20000});
   assert.equal(await f.page.locator('#toutes-switch').textContent(),'Se connecter avec Monsieur T');
   assert.equal(await f.page.locator('#toutes-connect-student').isVisible(),false);
   assert.equal(await f.page.locator('#toutes-requests-open').isVisible(),false);
   assert.equal(await f.page.locator('#levels .app-card').count(),7);
   const milieuCard=f.page.locator('[data-app-key="milieu-segment"]');
   assert.equal(new URL(await milieuCard.getAttribute('href')).pathname,new URL(f.base+'/index.html').pathname,
    'sans profil autorisé, le lien du menu contextuel ouvre la connexion');
   const milieu=new URL(await milieuCard.getAttribute('data-school-href'));
   assert.equal(milieu.searchParams.get('requireConnect'),'1');assert.equal(milieu.searchParams.get('class'),testClass);assert.equal(milieu.searchParams.has('joueur'),false);
   const abaqueHref=await f.page.locator('#levels .app-card[data-app-key="abaque-longueurs"]').getAttribute('data-school-href');
   assert.ok(!abaqueHref.includes('joueur=prof'),'un élève de Toutes ne joue jamais avec Monsieur T');
   assert.equal(await f.page.locator('#toutes-abaque-controls').count(),0,'administration cachée côté élève');
   assert.equal(f.getApiActions().includes('teacher-dashboard'),false,'aucune lecture de code ou demande professeur sur la page élève');
   assert.equal(await f.page.locator('#toutes-pending-requests').textContent(),'');
   await f.page.locator('#toutes-switch').click();
   await f.page.waitForURL(/joueur=prof/);
   const u=new URL(f.page.url());
   assert.equal(u.searchParams.get('class'),testClass);
   assert.equal(u.searchParams.get('toutes'),'1');
   assert.equal(u.searchParams.get('joueur'),'prof');
 }finally{await close(f)}
});


test('Toutes : élève fictif approuvé, sans aucune session professeur', {timeout:60000},async()=>{
 const f=await fixture(false,true);
 try{
  await f.page.goto(f.base+'/hub.html?toutes=1&class='+testClass,{waitUntil:'domcontentloaded'});
  await f.page.waitForFunction(()=>document.querySelectorAll('#levels .app-card').length===7);
  await f.page.locator('#identity-box.identity-connected').waitFor();
  await f.page.waitForFunction(()=>document.querySelector('#toutes-auth-current')?.textContent?.includes('Élève.A'));
  const addition=f.page.locator('[data-app-key="addition-ecrite-simple"]');
  assert.equal(await addition.getAttribute('href'),await addition.getAttribute('data-school-href'));
  assert.equal(new URL(await addition.getAttribute('href')).searchParams.get('hub'),'toutes');
  assert.equal(await f.page.locator('#toutes-requests-open').isVisible(),false);
  assert.equal(await f.page.locator('#toutes-abaque-controls').count(),0);
  assert.equal(f.getApiActions().includes('teacher-dashboard'),false);
 }finally{await close(f)}
});
test('Toutes : un JWT élève hors de TEST ne donne pas accès au catalogue', {timeout:60000},async()=>{
 const f=await fixture(false,true,false);
 try{
  await f.page.goto(f.base+'/hub.html?toutes=1&class='+testClass,{waitUntil:'domcontentloaded'});
  await f.page.waitForFunction(()=>document.querySelector('#dailyApps')?.textContent?.includes('Catalogue professeur indisponible'));
  assert.equal(await f.page.locator('#levels .app-card').count(),0);
  assert.equal(f.getRequests(),1);
 }finally{await close(f)}
});
