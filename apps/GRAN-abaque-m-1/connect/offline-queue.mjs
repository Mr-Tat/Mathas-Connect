import {APP_KEY,judgeCompletion} from './completion-contract.mjs?v=20261209-decimal-v8';
const uuid=/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
const index=value=>Number.isSafeInteger(value)&&value>=0;
export function createAbaqueQueue({storage,classId,authSubject,studentId,post,onState=()=>{}}){
 if(![classId,authSubject,studentId].every(value=>uuid.test(value))||typeof post!=='function')throw Error('invalid_identity');
 classId=classId.toLowerCase();authSubject=authSubject.toLowerCase();studentId=studentId.toLowerCase();
 const identity=[classId,authSubject,studentId].join('.');
 const key='mathas.abaque.connect.'+identity+'.v1';
 // An independent durable entry per event prevents stale tabs from overwriting
 // another tab's unsent work. The old aggregate remains read-only for migration.
 const prefix='mathas.abaque.queue-item.'+identity+'.';
 const lockName='mathas-abaque-flush:'+identity;
 let pending=[],quarantine=[],revision=null,epoch=null,busy=null,blocked=null;
 const unpersisted=new Map();
 function checked(item){
  judgeCompletion(item.event);
  if(!index(item.epoch)||item.event.expectedResetEpoch!==item.epoch)throw Error('corrupt_queue');
  return item;
 }
 function put(record){
  const id=record.item.event.eventId;
  unpersisted.set(id,record);
  storage.setItem(prefix+id,JSON.stringify(record));
  unpersisted.delete(id);
 }
 function refresh(){
  const records=new Map();
  for(let i=0;i<storage.length;i++){
   const k=storage.key(i);if(!k?.startsWith(prefix))continue;
   const value=storage.getItem(k);if(value===null)continue;
   const rec=JSON.parse(value);
   if(!['pending','quarantine','acked'].includes(rec?.status)||!index(rec.at)||k!==prefix+checked(rec.item).event.eventId)throw Error('corrupt_queue');
   records.set(rec.item.event.eventId,rec);
  }
  for(const [id,rec] of unpersisted)records.set(id,rec);
  // Never write the historical aggregate: an old V1–V5 tab may still use it.
  // Import without deleting, and retain an ACK tombstone for each legacy entry.
  const legacyIds=new Set(),old=JSON.parse(storage.getItem(key)||'null');
  if(old){
   if(!Array.isArray(old.pending)||!Array.isArray(old.quarantine)||old.pending.length>100||old.quarantine.length>100)throw Error('corrupt_queue');
   for(const [status,items] of [['pending',old.pending],['quarantine',old.quarantine]]){
    for(let i=0;i<items.length;i++){
     const item=checked(items[i]),id=item.event.eventId;legacyIds.add(id);
     if(!records.has(id)){const rec={status,item,at:i};put(rec);records.set(id,rec);}
    }
   }
  }
  const ordered=[...records.values()].sort((a,b)=>a.at-b.at||a.item.event.eventId.localeCompare(b.item.event.eventId));
  pending=ordered.filter(r=>r.status==='pending').map(r=>r.item);
  quarantine=ordered.filter(r=>r.status==='quarantine').map(r=>r.item);
  return {records,legacyIds};
 }
 function storageFailure(error){blocked='storage';onState('storage-error',error);return Error('queue_storage_unavailable',{cause:error});}
 function sync(){
  try{
   for(const rec of [...unpersisted.values()])put(rec);
   const {records,legacyIds}=refresh();
   const prune=quarantine.filter(item=>!legacyIds.has(item.event.eventId)).slice(0,Math.max(0,quarantine.length-100));
   for(const item of prune)storage.removeItem(prefix+item.event.eventId);
   for(const [id,rec] of records)if(rec.status==='acked'&&!legacyIds.has(id))storage.removeItem(prefix+id);
   if(prune.length)refresh();
   return records;
  }catch(error){throw storageFailure(error);}
 }
 function isolate(item,records){
  const rec=records.get(item.event.eventId);
  put({status:'quarantine',item,at:rec?.at??Date.now()});
 }
 try{refresh();}catch(error){throw Error('queue_storage_unavailable',{cause:error});}
 async function flush(){
  if(busy)return busy;
  if(revision===null||(blocked&&blocked!=='storage'))return false;
  const run=async()=>{
   try{sync();if(blocked==='storage')blocked=null;}catch{return false;}
   let rebases=0;
   while(pending.length&&!blocked){
    const item=pending[0];
    try{
     if(item.epoch!==epoch){isolate(item,refresh().records);sync();onState('quarantined');continue;}
     const ack=await post({action:'record',appKey:APP_KEY,classId,expectedStudentId:studentId,revision,resetEpoch:epoch,event:item.event});
     if(ack?.ok!==true||ack.eventId!==item.event.eventId||ack.studentId!==studentId||ack.appKey!==APP_KEY||
      ack.authSubject!==authSubject||ack.resetEpoch!==epoch||!index(ack.revision)||ack.revision<revision||
      (!ack.duplicate&&ack.revision!==revision+1))throw Error('invalid_ack');
     revision=ack.revision;put({status:'acked',item,at:Date.now()});sync();rebases=0;onState('saved',ack,item.event);
    }catch(error){
     // A different tab/device may have advanced the revision. Re-read the
     // authenticated snapshot, keep the same event/epoch, and let SQL revalidate.
     if(error.status===409&&error.code==='revision_conflict'&&rebases<3&&!blocked){
      try{
       const current=await post({action:'load',appKey:APP_KEY,classId,expectedStudentId:studentId});
       if(current?.ok===true&&current.studentId===studentId&&current.authSubject===authSubject&&current.appKey===APP_KEY&&
        current.classId===classId&&current.resetEpoch===epoch&&index(current.revision)&&current.revision>revision){
        revision=current.revision;rebases++;sync();continue;
       }
      }catch{/* Preserve the proof; explicit reconnect is still available. */}
     }
     if(error.status===403&&(['teacher_authorization_required','activity_locked'].includes(error.code)&&[6,8].includes(item.event.version)||error.code==='activity_locked'&&['one','three','five','sudden','lives'].includes(item.event.kind))){
      try{isolate(item,refresh().records);sync();}catch(e){if(blocked!=='storage')storageFailure(e);return false;}
      rebases=0;onState('decimal-refused',error,item.event);continue;
     }
     if([401,403].includes(error.status)||error.code==='identity_binding_conflict')blocked='auth';
     if(error.code==='identity_binding_conflict'){blocked='auth';onState('unauthorized',error);}
     else if(error.status===409){blocked='conflict';onState('conflict',error);}
     else if(error.status===400){blocked='rejected';onState('rejected',error);}
     else onState(blocked==='storage'?'storage-error':blocked?'unauthorized':'offline',error);
     return false;
    }
   }
   return true;
  };
  // Web Locks serialize network drains across same-origin tabs when available;
  // the per-event journal and server idempotence also protect fallback browsers.
  const locks=globalThis.navigator?.locks;
  busy=(locks?.request?locks.request(lockName,run):run()).finally(()=>{busy=null});
  return busy;
 }
 return Object.freeze({
  key,
  initialize(nextRevision,nextEpoch){
   if(!index(nextRevision)||!index(nextEpoch)||busy)throw Error('invalid_revision');
   revision=nextRevision;epoch=nextEpoch;blocked=null;
   const {records}=refresh();
   if(pending.some(item=>item.epoch!==epoch)){
    try{for(const item of pending.filter(item=>item.epoch!==epoch))isolate(item,records);sync();onState('quarantined');}
    catch(error){throw storageFailure(error);}
   }
   return true;
  },
  enqueue(event){
   const judged=judgeCompletion(event);event={...event,eventId:judged.eventId};
   if(event.expectedResetEpoch!==epoch){onState('conflict');return false;}
   refresh();
   if(revision===null||blocked||pending.length>=100){onState(pending.length>=100?'queue-full':'blocked');return false;}
   if(pending.some(item=>item.event.eventId===event.eventId)||quarantine.some(item=>item.event.eventId===event.eventId))return false;
   const item={event:structuredClone(event),epoch},rec={status:'pending',item,at:Date.now()};
   try{put(rec);sync();}catch(error){refresh();throw storageFailure(error);}
   onState('pending');return true;
  },
  flush,
  halt(){blocked='auth';},
  pending:()=>{try{refresh();}catch{}return pending.length;},
  hasPending:id=>{try{refresh();}catch{return true;}return pending.some(item=>item.event.eventId===id);},
  quarantined:()=>{try{refresh();}catch{}return quarantine.length;},
  version:()=>({revision,resetEpoch:epoch}),
 });
}
