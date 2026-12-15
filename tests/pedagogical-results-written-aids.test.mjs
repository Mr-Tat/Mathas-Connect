import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {runInNewContext} from 'node:vm';
import {injectNativeSubtractionProof} from '../apps/soustraction-simple/native-proof-adapter.mjs';
import {normalizeAdditionFirstAttempt} from '../apps/objective-record/certified-addition.mjs';
import {normalizeMultiFirstAttempt} from '../apps/objective-record/certified-multiple.mjs';
import {normalizeExtendedAttempt} from '../apps/objective-record/certified-extended.mjs';
import {summarize} from '../pedagogical-results-model.mjs';

const read=path=>readFileSync(new URL('../'+path,import.meta.url),'utf8');

test('reglette et indice: categorie combinee exclusive, sans modifier la note',()=>{
 const row={studentId:'fictif',classId:'test',eventId:'ruler',appKey:'addition-ecrite-simple',
  activity:'calcul-pose',level:'1',mode:'classic',at:'2026-12-15T08:00:00Z',
  planned:20,attempted:20,correct:17,score:17,points:null,
  success:{none:7,ruler:7,'ruler+hint':3},failed:{ruler:1,'ruler+hint':2}};
 const s=summarize([row]);
 assert.equal(s.attempted,20);assert.equal(s.correct,17);assert.equal(s.alone,7);
 assert.equal(s.assisted,10);assert.equal(s.incorrect,3);assert.equal(s.success['ruler+hint'],3);
});

test('preuves certificatives acceptent le marqueur de reglette sans changer chiffres et retenues',()=>{
 const simple=normalizeAdditionFirstAttempt({id:'q1',digits:['9','7','5'],carries:['','',''],pedagogicalAid:'ruler+hint'}, {id:'q1',a:123,b:456});
 assert.equal(simple?.pedagogicalAid,'ruler+hint');assert.deepEqual(simple.digits,['9','7','5']);
 const multiple=normalizeMultiFirstAttempt({id:'q1',digits:['0','0','0','0','6'],carries:['','','','',''],pedagogicalAid:'ruler'}, {id:'q1',addends:[10000,20000,30000]},1);
 assert.equal(multiple?.pedagogicalAid,'ruler');
 const extended=normalizeExtendedAttempt({id:'q1',addends:['123','456'],width:3}, {id:'q1',digits:['9','7','5'],carries:['','',''],pedagogicalAid:'ruler+hint'});
 assert.equal(extended?.pedagogicalAid,'ruler+hint');
});

test('injection scolaire addition multiple reste compatible avec moteur natif',()=>{
 const sandbox={window:{}};
 runInNewContext(read('apps/objective-record/engines/addition-multiple/certified-multiple-patch.js'),sandbox);
 const original=read('apps/objective-record/engines/addition-multiple/index.html');
 const patched=sandbox.window.MathasCertifiedMultiPatch(original);
 assert.ok(patched.length>original.length);
 assert.match(patched,/__pedagogicalRuler=true/);
 assert.match(patched,/ruler\+hint/);
 assert.match(patched,/__mathasServerCertifiedMulti/);
});

test('capture addition simple preservant la reglette affichee sur la paire suivante',()=>{
 const engine=read('apps/objective-record/engines/addition-simple/game-original.html');
 assert.match(engine,/if\(scoreRulerVisible\)for\(const state of states\)state\.__pedagogicalRuler=true/);
 assert.match(engine,/pedagogicalAid:s\.__pedagogicalRuler/);
 const survival=read('apps/objective-record/native-certified-survival-patch.js');
 assert.match(survival,/__pedagogicalRuler/);
});

test('le patch 3 vies / Mort subite demeure compatible apres la preparation des moteurs',()=>{
 const sandbox={window:{}};
 runInNewContext(read('apps/objective-record/native-certified-survival-patch.js'),sandbox);
 const multi={window:{}};
 runInNewContext(read('apps/objective-record/engines/addition-multiple/certified-multiple-patch.js'),multi);
 for(const {kind,engine,wrapper} of [
  {kind:'add',engine:'apps/objective-record/engines/addition-simple/game-original.html',wrapper:'apps/objective-record/engines/addition-simple/essai-mode-score-3-vies.html'},
  {kind:'multi',engine:'apps/objective-record/engines/addition-multiple/index.html',wrapper:'apps/objective-record/engines/addition-multiple/essai-objectif-record-3-vies.html'}
 ]){
  let game=read(engine);
  if(kind==='multi')game=multi.window.MathasCertifiedMultiPatch(game);
  const source=read(wrapper),start=source.indexOf('const threeLivesBranch=['),close="].join('\\n');",end=source.indexOf(close,start);
  assert.ok(start>=0&&end>start,'contenu natif trois vies');
  const branch=runInNewContext(source.slice(start,end+close.length)+'\nthreeLivesBranch');
  const marker="    if(session.mode==='sudden'){\n      let newly=0;";
  assert.equal(game.split(marker).length,2,'validation native attendue');
  game=game.replace(marker,branch+marker);
  const patched=sandbox.window.MathasCertifiedSurvivalPatch(game,kind);
  assert.ok(patched.includes('ruler+hint'));
  assert.match(patched,/MathasCertifiedExtendedAttempt/);
 }
});

test('Soustraction scolaire : la preuve certifiée intercepte 3 vies avant le moteur entraînement',()=>{
 const wrapper=read('apps/soustraction-simple/index.html');
 const start=wrapper.indexOf(' const patched=[');
 const stop=wrapper.indexOf(' ];\n for(const [oldText,newText] of patched)',start);
 assert.ok(start>=0&&stop>start,'greffes scolaires réelles détectées');
 const changes=runInNewContext(wrapper.slice(start,stop+3)+'\npatched');
 let engine=read('apps/soustraction-simple/game-original.html');
 for(const [from,to] of changes){
  assert.equal(engine.split(from).length,2,'une seule greffe native attendue');
  engine=engine.replace(from,to);
 }
 const certified=injectNativeSubtractionProof(engine);
 const certifiedBranch=certified.indexOf("if(proofFeed?.active&&proofFeed.run.mode==='three-lives')");
 const freeBranch=certified.indexOf('// Trois vies : même moteur de vérification');
 assert.ok(certifiedBranch>=0&&freeBranch>=0&&certifiedBranch<freeBranch,
  'la capture doit passer avant le chemin natif non certifié');
 const capture=certified.indexOf('proofFeed.receiver.record({id:state.__mathasProofId');
 assert.ok(capture>=0&&capture<freeBranch,'enregistrer les premiers essais avant les trois vies');
 assert.match(certified,/if\(session.mode==='three-lives'\)/,'mode libre intact');
});
