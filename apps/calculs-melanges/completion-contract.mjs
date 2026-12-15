import {normalizeRewards} from './rewards-contract.mjs';
// Candidate mixed_v1. These proofs are browser observations, not cryptographic attestation.
export const APP_KEY='melange-calculs-ecrits';
const OPS=['add','sub','mul'];
const uuid=v=>typeof v==='string'&&/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(v);
const int=(v,max)=>Number.isSafeInteger(v)&&v>=0&&v<=max;
export function normalizeCompletion(e){
 if(!e||e.schemaVersion!==1||e.appKey!==APP_KEY||!uuid(e.eventId)||!['classic','sudden','hard','three-lives','hard-three-lives'].includes(e.mode)
  ||![1,2,3].includes(e.level)||!int(e.score,1000)||!int(e.expectedRevision,1e9)||!int(e.expectedResetEpoch,1e9)
  ||typeof e.aidUsed!=='boolean'||typeof e.masterMode!=='boolean')return null;
 if(e.mode==='classic'?(![4,10,20].includes(e.total)||e.score>e.total):e.total!==null)return null;
 const selected=e.operationsSelectedAtStart,completed=e.operationsCompleted,first=e.firstTry;
 if(!Array.isArray(selected)||!selected.length||selected.length>3||new Set(selected).size!==selected.length||selected.some(x=>!OPS.includes(x)))return null;
 if(!Array.isArray(completed)||completed.length>1000||completed.some(x=>!selected.includes(x))
  ||!Array.isArray(first)||first.length!==completed.length||first.some(x=>typeof x!=='boolean'))return null;
 if(e.mode==='classic'?(completed.length!==e.total||first.filter(Boolean).length!==e.score)
   :e.mode.endsWith('three-lives')?(completed.length!==e.score+3||first.filter(Boolean).length!==e.score||first.at(-1)!==false)
   :(completed.length!==e.score||first.some(x=>!x)))return null;
 const p=e.pedagogical;
 const validAid=(op,aid)=>aid==='none'||(op==='mul'?aid==='table':aid==='ruler');
 // Optional evidence: a malformed extension must not discard a valid native result.
 const extra=p&&Array.isArray(p.aids)&&p.aids.length===completed.length&&p.aids.every((aid,i)=>validAid(completed[i],aid))&&
   (['sudden','hard'].includes(e.mode)?p.terminal&&selected.includes(p.terminal.op)&&validAid(p.terminal.op,p.terminal.aid):p.terminal===null)
   ?{pedagogical:{aids:[...p.aids],terminal:p.terminal?{op:p.terminal.op,aid:p.terminal.aid}:null}}:{};
 const multiplierPool=e.multipliersSelectedAtStart;
 if(multiplierPool!==undefined&&(!Array.isArray(multiplierPool)||!multiplierPool.length||multiplierPool.length>8||new Set(multiplierPool).size!==multiplierPool.length||multiplierPool.some(n=>!Number.isInteger(n)||n<2||n>9)))return null;
 return Object.freeze({schemaVersion:1,appKey:APP_KEY,eventId:e.eventId.toLowerCase(),mode:e.mode,level:e.level,score:e.score,total:e.total,
  operationsSelectedAtStart:[...selected],...(multiplierPool?{multipliersSelectedAtStart:[...multiplierPool]}:{}),operationsCompleted:[...completed],firstTry:[...first],aidUsed:e.aidUsed,masterMode:e.masterMode,
  expectedRevision:e.expectedRevision,expectedResetEpoch:e.expectedResetEpoch,...extra,...(e.startAuthorized===true?{startAuthorized:true}:{}),...(normalizeRewards(e.rewards)?{rewards:normalizeRewards(e.rewards)}:{})});
}
// Teacher-approved policy: the immutable START selection determines the rate.
// A lucky single-operation draw with all three selected still receives 100%.
// normalizeCompletion and SQL still require the actual completed score journal.
export function eligible(e){return !e.masterMode&&e.operationsSelectedAtStart.length===3}
