import test from 'node:test';
import assert from 'node:assert/strict';
import {summarize,classSummary,indicator,records,deduplicate,normalizeEvidence} from '../pedagogical-results-model.mjs';
const base={studentId:'fictif',classId:'test',eventId:'a',appKey:'abaque-longueurs',activity:'conversion',level:'classic',mode:'five',at:'2026-12-15T08:00:00Z',planned:20,attempted:20,correct:17,score:17,points:42,success:{none:7,abaque:7,'abaque+virgule':3},failed:{none:1,virgule:2}};
test('exemple validé: 85% de réussite, 35% seul, aides exclusives et erreurs conservées',()=>{
 const s=summarize([base]);assert.equal(s.successRate,.85);assert.equal(s.autonomyRate,.35);
 assert.equal(s.assisted,10);assert.equal(s.incorrect,3);assert.equal(s.failed.virgule,2);
 assert.equal(Object.values(s.proportions).reduce((a,b)=>a+b,0),1);
});
test('historique inconnu distinct, jamais assimilé à sans aide',()=>{
 const s=summarize([{...base,success:{unknown:17}}]);assert.equal(s.autonomyRate,null);assert.equal(s.alone,0);assert.equal(s.successRate,.85);
 assert.equal(indicator(s),'Autonomie à préciser');
});
test('moyenne individuelle, données absentes exclues',()=>{
 const s=classSummary([summarize([base]),summarize([{...base,studentId:'b',attempted:1,correct:1,score:1,success:{none:1},failed:{},planned:null}]),summarize([])]);
 assert.equal(s.students,2);assert.equal(s.enrolled,3);assert.equal(s.successRate,.925);assert.equal(s.autonomyRate,.675);
});
test('questions non réalisées hors dénominateur, survie',()=>{
 const s=summarize([{...base,mode:'sudden',planned:null,attempted:3,correct:2,score:2,success:{none:2},failed:{none:1}}]);
 assert.equal(s.successRate,2/3);assert.equal(s.incorrect,1);assert.equal(indicator(s),'Données insuffisantes');
});
test('doublon idempotent et collision refusée',()=>{
 assert.equal(deduplicate([base,base]).length,1);assert.throws(()=>deduplicate([base,{...base,points:5}]),/event_collision/);
});
test('compteurs invalides et doubles aides rejetés',()=>{
 assert.throws(()=>normalizeEvidence({...base,success:{none:17,abaque:7}}),/inconsistent/);
 assert.throws(()=>normalizeEvidence({...base,success:{none:-1,unknown:18}}),/invalid_counter/);
 assert.throws(()=>normalizeEvidence({...base,failed:{none:4}}),/inconsistent/);
});
test('records comparables uniquement et meilleure partie sans aide y compris erreurs',()=>{
 const clean={...base,eventId:'b',correct:15,score:15,success:{none:15},failed:{none:5}};
 const aidedFailure={...clean,eventId:'c',correct:16,score:16,success:{none:16},failed:{abaque:4}};
 const other={...clean,eventId:'d',level:'decimal',correct:20,score:20,success:{none:20},failed:{}};
 const r=records([base,clean,aidedFailure,other]);assert.equal(r.groups.length,2);
 const g=r.groups.find(x=>x.reference.level==='classic');assert.equal(g.best.eventId,'a');assert.equal(g.bestAlone.eventId,'b');
});
