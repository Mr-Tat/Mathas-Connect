import test from 'node:test';
import assert from 'node:assert/strict';
import {createAbaqueQueue} from '../apps/GRAN-abaque-m-1/connect/offline-queue.mjs';
import {judgeCompletion} from '../apps/GRAN-abaque-m-1/connect/completion-contract.mjs';

const event=(overrides={})=>({
 version:6,route:'decimal',eventId:'12345678-1234-4234-8234-123456789abc',
 expectedResetEpoch:0,kind:'one',completed:true,master:false,
 tasks:[
 {from:'m',to:'cm',source:'2,5',answer:'250',manip:true,units:true},
 {from:'cm',to:'m',source:'45',answer:'0.450',manip:true,units:true},
 {from:'km',to:'m',source:'1,25',answer:'1250',manip:true,units:true},
 {from:'cm',to:'m',source:'3,5',answer:'0,035',manip:true,units:true}
 ],...overrides
});
test('V6 computes exact values, keeps free aids, and applies +25% to final score',()=>{
 const j=judgeCompletion(event());
 assert.equal(j.route,'decimal');assert.equal(j.firstTry,4);assert.equal(j.total,4);
 assert.equal(j.points,15);assert.equal(j.assisted,false);assert.equal(j.cleanPerfect,true);
});
test('V6 does not accept a decimal route flag with an old version or a stage 1/2 proof',()=>{
 for(const bad of [{version:5},{route:'classic'},{route:undefined},{kind:'build'},{kind:'moves'}])
 assert.throws(()=>judgeCompletion(event(bad)),/invalid_completion/);
});
test('V6 distinguishes incorrect decimals and does not award for corrections',()=>{
 const e=event();e.tasks[0].answer='249,9';e.tasks[0].correctedAnswer='250';
 e.tasks[1].answer='0,45001';e.tasks[2].answer='0,';
 const j=judgeCompletion(e);assert.equal(j.firstTry,1);assert.equal(j.points,4);assert.equal(j.cleanPerfect,false);
});
test('V6 rejects non-teaching units, sub-millimetre source and spoofed points',()=>{
 for(const patch of [{from:'dm'},{to:'hm'},{source:'0,0001'},{source:'2e3'}]){
 const e=event();Object.assign(e.tasks[0],patch);assert.throws(()=>judgeCompletion(e),/invalid_completion/);
 }
 assert.throws(()=>judgeCompletion(event({points:500})),/invalid_completion/);
});
test('V5 keeps its original points and judgement structure',()=>{
 const e=event({version:5,route:undefined,tasks:Array.from({length:4},()=>({from:'m',to:'cm',source:2,answer:200,manip:true,units:true}))});
 const j=judgeCompletion(e);assert.equal(j.points,12);assert.equal(j.firstTry,4);assert.equal(j.cleanPerfect,true);assert.equal(Object.hasOwn(j,'route'),false);
});

test('V6 teacher revocation quarantines only the denied proof; classic queue continues',async()=>{
 const store=new Map(),storage={getItem:k=>store.get(k)??null,setItem:(k,v)=>store.set(k,v),removeItem:k=>store.delete(k),key:i=>[...store.keys()][i]??null,get length(){return store.size}};
 const id='12345678-1234-4234-8234-123456789abc',other='12345678-1234-4234-8234-123456789abd';
 const states=[],sent=[];
 const queue=createAbaqueQueue({storage,classId:id,authSubject:id,studentId:id,onState:(s,e,p)=>states.push([s,p?.eventId]),post:async b=>{
  sent.push(b.event.eventId);
  if(b.event.version===6)throw Object.assign(Error('teacher_authorization_required'),{status:403,code:'teacher_authorization_required'});
  return {ok:true,eventId:b.event.eventId,studentId:id,appKey:'abaque-longueurs',authSubject:id,resetEpoch:0,revision:b.revision+1};
 }});
 queue.initialize(0,0);
 assert.equal(queue.enqueue(event()),true);
 assert.equal(queue.enqueue(event({eventId:other,version:5,route:undefined,tasks:Array.from({length:4},()=>({from:'m',to:'cm',source:2,answer:200,manip:true,units:true}))})),true);
 assert.equal(await queue.flush(),true);assert.deepEqual(sent,[id,other]);assert.equal(queue.pending(),0);assert.equal(queue.quarantined(),1);assert.equal(queue.version().revision,1);
 assert.ok(states.some(([s,p])=>s==='decimal-refused'&&p===id));
 assert.ok(states.some(([s,p])=>s==='saved'&&p===other));
 const persisted=[...store.entries()].filter(([k])=>k.startsWith('mathas.abaque.queue-item.')).map(([,v])=>JSON.parse(v));
 assert.ok(persisted.some(v=>v.status==='quarantine'&&v.item.event.eventId===id));
});

test('two stale tabs retain both offline proofs and rebase a stale revision without double credit',async()=>{
 const store=new Map(),storage={getItem:k=>store.get(k)??null,setItem:(k,v)=>store.set(k,v),removeItem:k=>store.delete(k),key:i=>[...store.keys()][i]??null,get length(){return store.size}};
 const id='12345678-1234-4234-8234-123456789abc',other='12345678-1234-4234-8234-123456789abd';
 let revision=0;const receipts=new Set();let fail=true;
 const post=async b=>{
  if(fail)throw Error('offline');
  const base={ok:true,studentId:id,appKey:'abaque-longueurs',authSubject:id,classId:id,resetEpoch:0};
  if(b.action==='load')return {...base,revision};
  const duplicate=receipts.has(b.event.eventId);
  if(!duplicate&&b.revision!==revision)throw Object.assign(Error('revision_conflict'),{status:409,code:'revision_conflict'});
  if(!duplicate){receipts.add(b.event.eventId);revision++;}
  return {...base,eventId:b.event.eventId,revision,duplicate};
 };
 const options={storage,classId:id,authSubject:id,studentId:id,post};
 // A legacy queue must survive a new-client migration, even in a stale tab.
 const oldKey='mathas.abaque.connect.'+[id,id,id].join('.')+'.v1';
 storage.setItem(oldKey,JSON.stringify({pending:[{event:event(),epoch:0}],quarantine:[]}));
 const a=createAbaqueQueue(options),b=createAbaqueQueue(options);a.initialize(0,0);b.initialize(0,0);
 assert.equal(b.enqueue(event({eventId:other})),true);
 assert.equal(a.pending(),2);assert.equal(b.pending(),2);
 assert.equal(JSON.parse(storage.getItem(oldKey)).pending.length,1,'legacy queue is not rewritten by a V6 tab');
 assert.equal(await a.flush(),false);assert.equal(a.pending(),2);
 fail=false;assert.equal(await a.flush(),true);assert.equal(b.pending(),0);assert.equal(revision,2);
 const third='12345678-1234-4234-8234-123456789abe';assert.equal(b.enqueue(event({eventId:third})),true);
 assert.equal(await b.flush(),true);assert.equal(revision,3);assert.equal(a.pending(),0);assert.equal(receipts.size,3);
 const restored=createAbaqueQueue(options);restored.initialize(3,0);assert.equal(restored.pending(),0,'ACK tombstone prevents reimport of the untouched legacy aggregate');
 assert.equal(await restored.flush(),true);assert.equal(receipts.size,3);
});

test('Chaque page décimale contient deux passages vers un entier et un passage inverse',async()=>{
 const {generateDecimalSeries,decimalShape,parseLength}=await import('../apps/GRAN-abaque-m-1/decimal-conversions.mjs');
 for(const count of [4,5])for(let precision=1;precision<=6;precision++)for(const maxShift of [3,5,6]){
  for(let page=0;page<25;page++){
   const tasks=generateDecimalSeries({count,maxShift,maxDecimalPlaces:precision,offset:page});
   const shapes=tasks.map(decimalShape);
   assert.ok(shapes.filter(x=>x==='source').length>=2);
   assert.ok(shapes.includes('result'));
   assert.equal(new Set(tasks.map(t=>t.from+'/'+t.to+'/'+t.mm)).size,count);
   for(const t of tasks){
    assert.equal(parseLength(t.source,t.from),t.mm);
    assert.equal(parseLength(t.result,t.to),t.mm);
    assert.ok(Math.max((t.source.split(',')[1]||'').length,(t.result.split(',')[1]||'').length)<=precision);
   }
   if(precision>=3)assert.ok(shapes.includes('both'));
  }
 }
 const history=[];
 for(let page=0;page<10;page++){
  const tasks=generateDecimalSeries({count:4,maxShift:3,maxDecimalPlaces:1,offset:page,history,random:()=>0});
  assert.equal(new Set(tasks.map(t=>t.from+'/'+t.to+'/'+t.mm)).size,4);
 }
});

test('V7/V8 : aides indépendantes, longues parties assistées et historique immuable',async()=>{
 const {conversionPoints}=await import('../apps/GRAN-abaque-m-1/connect/completion-contract.mjs');
 for(const v of [7,8])for(const [kind,expected] of [['one',[3,3,3,3]],['three',[3,3,2,2]],['five',[3,2,2,1]],['lives',[3,2,2,1]],['sudden',[6,5,5,4]]]){
  assert.deepEqual([{}, {units:true},{manip:true},{units:true,manip:true}].map(h=>conversionPoints(kind,h,v)),expected);
 }
 assert.equal(conversionPoints('sudden',{units:true,manip:true},6),2);
 const t={from:'m',to:'cm',source:'2,5',answer:'250',manip:false,units:false};
 const long=event({version:8,kind:'sudden',tasks:Array.from({length:10},()=>({...t})),tailAidSegments:[{counts:[100,10,20,30],error:3},{counts:[0,0,0,0],error:null}]});
 const j=judgeCompletion(long);assert.equal(j.firstTry,170);assert.equal(j.errors,1);assert.equal(j.points,Math.round((60+600+50+100+120)*1.25));assert.equal(j.assisted,true);assert.equal(j.cleanRecord,false);
 assert.throws(()=>judgeCompletion({...long,tailSegments:[2,0]}),/invalid_completion/);
 assert.throws(()=>judgeCompletion({...long,tailAidSegments:[{counts:[1,0,0,0],error:0},{counts:[1,0,0,0],error:null}]}),/invalid_completion/);
 const classic={...long,version:7,route:undefined,tasks:Array.from({length:10},()=>({...t,source:2,answer:200}))};
 assert.equal(judgeCompletion(classic).points,930);
 const correction=event({version:8});correction.tasks[0].answer='0';correction.tasks[0].correctedAnswer='250';
 assert.equal(judgeCompletion(correction).points,11);
});
