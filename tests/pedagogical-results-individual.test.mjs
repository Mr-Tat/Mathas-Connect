import test from 'node:test';
import assert from 'node:assert/strict';
import {individualProportions,compactActivity,individualRecent,hasLegacyRecords,periodFrom,PERIODS,hasNativeResults,renderIndividualCard,individualLegend,mountTeacherResults,renderStudentResults} from '../pedagogical-results-ui.mjs';
test('la barre individuelle regroupe trois catégories sans réécrire les preuves',()=>{
 const summary={proportions:{none:.25,unknown:.25,ruler:.125,'ruler+hint':.125,error:.25},autonomyRate:null};
 assert.deepEqual(individualProportions(summary),{none:.5,'assisted-unknown':.25,error:.25});
 assert.equal(summary.proportions.unknown,.25);
 assert.equal(summary.autonomyRate,null);
});
test('aucune donnée ne vaut pas échec',()=>{
 assert.deepEqual(individualProportions(null),{none:0,'assisted-unknown':0,error:0});
 assert.deepEqual(individualRecent(null,null),[]);
});
test('les trois dernières réponses gardent niveau, activité et mode',()=>{
 const entries=[1,2,3,4].map(n=>({correct:n,attempted:4,activity:'native',level:String(n),mode:'classic',at:'2026-12-15T10:00:00Z'}));
 const recent=individualRecent({recent:entries});
 assert.equal(recent.length,3);assert.equal(recent[0].score,'1/4');
 assert.equal(recent[2].activity,'Niv. 3');
 assert.equal(compactActivity({activity:'4',level:'native',mode:'hard-challenge'}),'Act. 4 · HARD 5');
 assert.equal(compactActivity({activity:'conversions',level:'decimal',mode:'five'}),'Conversions · Décimaux · 5 pages');
});
test('le résultat natif plus récent reste disponible sans fusion de doublons',()=>{
 const state={recent:[{score:20,total:20,level:2,mode:'classic',at:'2026-12-15T11:00:00Z'}]};
 const report={recent:[{correct:3,attempted:4,level:'1',mode:'classic',at:'2026-12-15T10:00:00Z'}]};
 assert.equal(individualRecent(report,state)[0].score,'20/20');
 assert.equal(individualRecent(report,state)[0].activity,'Niv. 2');
 assert.equal(individualRecent(report,state).length,1);
 assert.equal(hasLegacyRecords('addition-ecrite-simple'),true);
 assert.equal(hasLegacyRecords('abaque-longueurs'),false);
});

test('périodes glissantes, historique complet par défaut',()=>{
 const now=Date.parse('2026-12-15T11:00:00Z');
 assert.deepEqual(PERIODS.map(([v])=>v),['all','14','30','90']);
 assert.equal(periodFrom('all',now),null);
 assert.equal(periodFrom('14',now),'2026-12-01T11:00:00.000Z');
 assert.equal(periodFrom('30',now),'2026-11-15T11:00:00.000Z');
 assert.equal(periodFrom('90',now),'2026-09-16T11:00:00.000Z');
 assert.throws(()=>periodFrom('7',now),/invalid_period/);
});

test('un résultat historique de zéro ne disparaît pas ; les réglages seuls ne sont pas un résultat',()=>{
 assert.equal(hasNativeResults({classic:[{4:0}],bestPoints:null}),true);
 assert.equal(hasNativeResults({recent:[],bestPoints:0}),true);
 assert.equal(hasNativeResults({suddenMethods:{addBottom:[null,0]}}),true);
 assert.equal(hasNativeResults({classic:[{},{}],sudden:[null,null],progress:{level2:true},recent:[]}),false);
});
function fakeNode(tag){
 return {tag,children:[],textContent:'',className:'',hidden:false,open:false,style:{},isConnected:true,attrs:{},
  classList:{add(){}},addEventListener(){},setAttribute(k,v){this.attrs[k]=v},
  append(...items){this.children.push(...items)},replaceChildren(...items){this.children=items}};
}
const walk=n=>[n,...n.children.flatMap(walk)];
const settle=()=>new Promise(resolve=>setImmediate(resolve));
test('vraies cartes : vide compact confirmé, résultat visible, historique et erreur conservés',async()=>{
 globalThis.document={createElement:fakeNode,createTextNode:t=>({...fakeNode('#text'),textContent:t})};
 try{
  const empty=renderIndividualCard({appKey:'addition-ecrite-simple',report:{summary:{attempted:0}}});
  assert.equal(empty.attrs['data-empty'],'true');
  assert.equal(walk(empty).find(n=>n.tag==='details').hidden,true);
  assert.equal(walk(empty).find(n=>n.className==='pedag-individual-detail').children.length,0);
  assert.equal(walk(empty).find(n=>n.className==='pedag-empty-label').hidden,false);
  assert.equal(walk(empty).some(n=>n.textContent==='3 derniers résultats'),false);
  const report={summary:{attempted:4,successRate:.75,proportions:{none:.75,error:.25},success:{none:3},failed:{},incorrect:1},groups:[],recent:[]};
  let calls=0;
  const full=renderIndividualCard({appKey:'addition-ecrite-simple',report,loadState:async()=>{calls++;return null}});
  const old=renderIndividualCard({appKey:'addition-ecrite-simple',report:{summary:{attempted:0}},loadState:async()=>({bestPoints:0}),useLegacyRecent:false});
  const lazyEmpty=renderIndividualCard({appKey:'addition-ecrite-simple',loadState:async()=>null});
  const error=renderIndividualCard({appKey:'addition-ecrite-simple',loadState:async()=>{throw Error('offline')}});
  const reportError=renderIndividualCard({appKey:'addition-ecrite-simple',loadReport:async()=>{throw Error('offline')}});
  await settle();
  assert.equal(calls,0);
  assert.equal(full.attrs['data-empty'],'false');
  assert.equal(old.attrs['data-empty'],'false');
  assert.equal(walk(old).find(n=>n.tag==='details').hidden,false);
  assert.ok(walk(old).some(n=>n.textContent==='Record : 0 pts'));
  assert.equal(lazyEmpty.attrs['data-empty'],'true');
  assert.equal(error.attrs['data-empty'],'false');
  assert.equal(reportError.attrs['data-empty'],'false');
  assert.deepEqual(walk(individualLegend()).filter(n=>n.tag==='#text').map(n=>n.textContent),['Seul*','Avec aide','Raté']);
 }finally{delete globalThis.document}
});
test('synthèse classe en tête et légende unique dans les fiches professeur/élève',async()=>{
 globalThis.document={createElement:fakeNode,createTextNode:t=>({...fakeNode('#text'),textContent:t})};
 try{
  const root=fakeNode('div'),summary={attempted:0};
  mountTeacherResults(root,{load:async()=>({students:[{id:'fake',name:'Élève fictif',summary}],classSummary:{students:0,enrolled:1}})});
  await settle();
  const table=walk(root).find(n=>n.className==='pedag-class-table');
  assert.equal(table.children[1].children[0].className,'pedag-class-total');
  assert.equal(table.children[1].children[0].children[0].textContent,'Classe');
  assert.equal(walk(root).filter(n=>n.className.includes('pedag-summary-legend')).length,1);
  const btn=walk(root).find(n=>n.className==='pedag-student-link');btn.onclick();
  assert.equal(walk(root).filter(n=>n.className.includes('pedag-summary-legend')).length,1);
  assert.equal(walk(root).filter(n=>n.attrs['data-empty']==='true').length,7);
  const pupil=fakeNode('div');
  renderStudentResults(pupil,{apps:[{appKey:'addition-ecrite-simple',summary}]});
  assert.equal(walk(pupil).filter(n=>n.attrs['data-empty']==='true').length,1);
  assert.equal(walk(pupil).filter(n=>n.className.includes('pedag-summary-legend')).length,1);
 }finally{delete globalThis.document}
});
