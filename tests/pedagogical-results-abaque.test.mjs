import {test} from 'node:test';
import assert from 'node:assert/strict';
import {judgeCompletion,judgePedagogicalSummary} from '../apps/GRAN-abaque-m-1/connect/completion-contract.mjs';
const base={version:7,eventId:'00000000-0000-4000-8000-000000000001',expectedResetEpoch:0,master:false,completed:true};
const task=(good=true,manip=false,units=false)=>({from:'m',to:'cm',source:2,answer:good?200:20,manip,units});
test('20 questions, 17 réussites, 7 autonomes, aides combinées et erreurs corrigées',()=>{
 const raw={...base,kind:'five',tasks:[...Array.from({length:7},()=>task()),...Array.from({length:7},()=>task(true,false,true)),...Array.from({length:3},()=>task(true,true,true)),...Array.from({length:3},()=>({...task(false,true),correctedAnswer:200}))]};
 assert.deepEqual(judgePedagogicalSummary(raw),{success:{none:7,abaque:7,'abaque+virgule':3},failed:{virgule:3}});
 assert.equal(judgeCompletion(raw).firstTry,17);
});
test('mort subite après dix réussites : agrégat compact, erreur finale incluse',()=>{
 const raw={...base,kind:'sudden',tasks:Array.from({length:10},()=>task()),tailAidSegments:[{counts:[0,1,2,3],error:3},{counts:[0,0,0,0],error:null}]};
 assert.deepEqual(judgePedagogicalSummary(raw),{success:{none:10,virgule:1,abaque:2,'abaque+virgule':3},failed:{'abaque+virgule':1}});
});
test('ancienne preuve : autonomie non déduite',()=>{
 const raw={...base,version:5,kind:'one',tasks:[task(),task(true,true),task(true,false,true),task(false)]};
 assert.deepEqual(judgePedagogicalSummary(raw),{success:{unknown:3},failed:{unknown:1}});
});
test('abandon : seules questions réalisées comptées',()=>{
 const raw={...base,kind:'lives',completed:false,abandoned:true,tasks:[task(),task(false,false,true)]};
 assert.deepEqual(judgePedagogicalSummary(raw),{success:{none:1},failed:{abaque:1}});
});
