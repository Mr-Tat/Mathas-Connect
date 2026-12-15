import test from 'node:test';
import assert from 'node:assert/strict';
import {individualProportions,compactActivity,individualRecent,hasLegacyRecords,periodFrom,PERIODS} from '../pedagogical-results-ui.mjs';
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
