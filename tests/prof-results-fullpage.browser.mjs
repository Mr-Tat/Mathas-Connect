import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {chromium} from 'playwright';

const moduleCode=readFileSync(new URL('../results-overview-sticky.mjs',import.meta.url),'utf8');

for (const width of [1280,390]) {
 test('résultats professeur : scroll page, entête et élève fixes à '+width+'px',async()=>{
  const browser=await chromium.launch({
    headless:true,
    executablePath:process.env.CHROME_BIN||undefined,
    args:['--no-sandbox']
  });
  try {
   const page=await browser.newPage({viewport:{width,height:640}});
   const rows=Array.from({length:35},(_,i)=>
    '<tr><td><button>Élève '+i+'</button></td>'+
    Array.from({length:5},(_,j)=>'<td>Résultat '+i+' / '+j+'</td>').join('')+'</tr>').join('');
   const columns='<th>Élève</th>'+Array.from({length:5},(_,i)=>'<th>Application '+i+'</th>').join('');
   await page.setContent('<div style="height:240px"></div>'+
    '<div id="teacher-results"><div id="results-list">'+
    '<div class="results-overview-scroll" style="width:100%">'+
    '<table class="results-overview-table"><thead><tr>'+columns+'</tr></thead>'+
    '<tbody>'+rows+'</tbody></table></div></div></div>'+
    '<div style="height:900px"></div>');
   await page.addStyleTag({path:new URL('../style.css',import.meta.url).pathname});
   await page.evaluate(async code=>{
     const src=URL.createObjectURL(new Blob([code],{type:'text/javascript'}));
     try {
       const mod=await import(src);
       window.__disposeSticky=mod.attachResultsOverviewSticky(
         document.querySelector('.results-overview-scroll'),
         document.querySelector('.results-overview-table')
       );
     } finally {URL.revokeObjectURL(src)}
   },moduleCode);
   const dimensions=await page.evaluate(()=>{
     const w=document.querySelector('.results-overview-scroll');
     return {wrapperHeight:w.clientHeight,wrapperScrollHeight:w.scrollHeight,
       viewportHeight:window.innerHeight,pageHeight:document.documentElement.scrollHeight};
   });
   assert.ok(dimensions.wrapperHeight>dimensions.viewportHeight,'le tableau est plus haut que la fenêtre');
   assert.ok(dimensions.pageHeight>dimensions.viewportHeight,'la page peut défiler');
   assert.ok(Math.abs(dimensions.wrapperScrollHeight-dimensions.wrapperHeight)<3,
    'le tableau ne possède pas de défilement vertical indépendant');
   await page.evaluate(()=>window.scrollTo(0,520));
   await page.waitForTimeout(100);
   let floating=await page.locator('.results-overview-floating-head').evaluate(e=>({
     visible:!e.hidden,top:e.getBoundingClientRect().top,
     first:e.querySelector('th').getBoundingClientRect().left,
     left:e.getBoundingClientRect().left
   }));
   assert.equal(floating.visible,true,'en-tête affiché pendant le scroll page');
   assert.ok(Math.abs(floating.top)<2,'en-tête au sommet de la fenêtre');
   assert.ok(Math.abs(floating.first-floating.left)<3,'colonne Élève fixée initialement');
   await page.evaluate(()=>{
      document.querySelector('.results-overview-scroll').scrollLeft=230;
   });
   await page.waitForTimeout(90);
   const metrics=await page.evaluate(()=>{
      const w=document.querySelector('.results-overview-scroll');
      const h=document.querySelector('.results-overview-floating-head');
      const first=w.querySelector('tbody td:first-child');
      return {scrollLeft:w.scrollLeft,cell:first.getBoundingClientRect().left,
        wrapperLeft:w.getBoundingClientRect().left,cloneFirst:h.querySelector('th').getBoundingClientRect().left,
        floatingLeft:h.getBoundingClientRect().left};
   });
   assert.ok(metrics.scrollLeft>100,'le tableau défile horizontalement');
   assert.ok(Math.abs(metrics.cell-metrics.wrapperLeft)<4,'la première colonne reste fixe');
   assert.ok(Math.abs(metrics.cloneFirst-metrics.floatingLeft)<4,'l’entête Élève reste fixe');
   await page.evaluate(()=>window.scrollTo(0,document.documentElement.scrollHeight));
   await page.waitForTimeout(90);
   assert.equal(await page.locator('.results-overview-floating-head').evaluate(e=>e.hidden),true,
     'l’en-tête ne doit pas flotter après la fin du tableau');
  }finally{await browser.close()}
 });
}

const uiCode=readFileSync(new URL('../pedagogical-results-ui.mjs',import.meta.url),'utf8');
const modelCode=readFileSync(new URL('../pedagogical-results-model.mjs',import.meta.url),'utf8');
const appCode=readFileSync(new URL('../app.js',import.meta.url),'utf8');
const pageCode=readFileSync(new URL('../index.html',import.meta.url),'utf8');
const start=appCode.indexOf('let pedagogicalMode='),end=appCode.indexOf('async function showLegacyResults()',start);
assert.ok(start>=0&&end>start,'bascule réelle des résultats identifiable');
for(const width of [320,1280]){
 test('synthèse pédagogique réelle et secours historique à '+width+'px',async()=>{
  const browser=await chromium.launch({headless:true,executablePath:process.env.CHROME_BIN||undefined,args:['--no-sandbox']});
  try{
   const page=await browser.newPage({viewport:{width,height:800}});
   await page.setContent('<main id="fixture"></main><div id="pupil"></div>');
   await page.addStyleTag({path:new URL('../style.css',import.meta.url).pathname});
   await page.addStyleTag({path:new URL('../pedagogical-results.css',import.meta.url).pathname});
   await page.evaluate(async({uiCode,modelCode,pageCode,toggleCode})=>{
    const model=URL.createObjectURL(new Blob([modelCode],{type:'text/javascript'}));
    const ui=URL.createObjectURL(new Blob([uiCode.replace('./pedagogical-results-model.mjs',model)],{type:'text/javascript'}));
    const parsed=new DOMParser().parseFromString(pageCode,'text/html');
    const fixture=document.querySelector('#fixture');
    for(const id of ['results-pedagogical-toggle','pedagogical-results-section','results-section'])fixture.append(parsed.getElementById(id));
    const selector=document.createElement('select');selector.id='class-selector';selector.append(new Option('TEST fictive','fake'));fixture.append(selector);
    const mod=await import(ui);
    const summary={attempted:4,successRate:.75,proportions:{none:.5,ruler:.25,error:.25},success:{none:2,ruler:1},failed:{},incorrect:1};
    const report={summary,groups:[],recent:[{correct:3,attempted:4,activity:'native',level:'1',mode:'classic',at:'2026-12-15T10:00:00Z',success:{none:2,ruler:1}}]};
    const empty={summary:{attempted:0},groups:[],recent:[]};
    const data={load:async({appKey})=>({students:[{id:'fake',name:'Élève fictif',...(appKey==='addition-ecrite-simple'?report:empty)}],classSummary:appKey==='addition-ecrite-simple'?{...summary,students:1,enrolled:1}:{students:0,enrolled:1}})};
    mod.renderStudentResults(document.querySelector('#pupil'),{apps:[{appKey:'addition-ecrite-simple',...report},{appKey:'abaque-longueurs',...empty},{appKey:'melange-calculs-ecrits',...empty}]},{loadState:async key=>key==='melange-calculs-ecrits'?{bestPoints:0}:null});
    // Exécuter la bascule effective du portail, sur DOM réel et données exclusivement fictives.
    const source="import {mountTeacherResults} from "+JSON.stringify(ui)+";\n"+
     "const $=id=>document.getElementById(id),run=fn=>fn(),syncResultsClassPicker=()=>{};\n"+
     "const resultCall=async(action,q)=>action==='teacher-pedagogical'?window.__fixture.load(q):({state:null});\n"+
     "async function showLegacyResults(){window.__legacyCalls=(window.__legacyCalls||0)+1}\n"+
     toggleCode+"\nawait showResults();";
    window.__fixture=data;
    await import(URL.createObjectURL(new Blob([source],{type:'text/javascript'})));
   },{uiCode,modelCode,pageCode,toggleCode:appCode.slice(start,end)});
   const teacher=page.locator('#pedagogical-results-section'),legacy=page.locator('#results-section'),toggle=page.locator('#results-pedagogical-toggle');
   await teacher.locator('.pedag-class-total').waitFor();
   assert.equal(await legacy.isVisible(),false);
   assert.match(await toggle.textContent(),/Ancienne vue/);
   assert.equal(await teacher.locator('.pedag-class-table tbody tr').first().locator('th').textContent(),'Classe');
   const total=await teacher.locator('.pedag-class-total td').first().evaluate(e=>({weight:getComputedStyle(e).fontWeight,bg:getComputedStyle(e).backgroundColor,border:parseFloat(getComputedStyle(e).borderBottomWidth)}));
   assert.ok(Number(total.weight)>=700&&total.border>=3&&total.bg!=='rgba(0, 0, 0, 0)');
   await teacher.locator('.pedag-student-link').click();
   await teacher.locator('[data-empty="true"]').first().waitFor();
   assert.equal(await teacher.locator('.pedag-summary-legend').count(),1);
   assert.equal((await teacher.locator('.pedag-summary-legend').textContent()).replace(/\s+/g,''),'Seul*AvecaideRaté');
   const pupil=page.locator('#pupil');
   await pupil.locator('[data-empty="true"]').first().waitFor();
   const compact=pupil.locator('[data-empty="true"]'),full=pupil.locator('[data-empty="false"]').first();
   assert.equal(await compact.count(),1);
   assert.equal(await compact.locator('details').isVisible(),false);
   assert.equal(await compact.locator('.pedag-individual-overview').isVisible(),false);
   assert.match(await compact.locator('.pedag-individual-heading').textContent(),/Abaque.*Aucun résultat/);
   assert.ok((await compact.boundingBox()).height<(await full.boundingBox()).height*.6,'bandeau nettement moins haut');
   assert.equal(await pupil.locator('.pedag-summary-legend').count(),1);
   const historical=pupil.locator('.pedag-individual-card').filter({hasText:'Calculs mélangés'});
   await historical.locator('summary').click();
   assert.match(await historical.locator('details').textContent(),/Record : 0 pts/);
   await toggle.click();
   assert.equal(await legacy.isVisible(),true);
   assert.equal(await teacher.isVisible(),false);
   assert.equal(await page.locator('#results-backup').count(),1);
   assert.equal(await page.evaluate(()=>window.__legacyCalls),1);
   await toggle.click();
   await teacher.locator('.pedag-class-total').waitFor();
   assert.equal(await legacy.isVisible(),false);
  }finally{await browser.close()}
 });
}
