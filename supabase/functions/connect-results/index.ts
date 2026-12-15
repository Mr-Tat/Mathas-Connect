import {pedagogicalRead} from './pedagogical-read.mjs';
import {createClient} from 'npm:@supabase/supabase-js@2.95.0';
const url=Deno.env.get('SUPABASE_URL')!,pub=Deno.env.get('SUPABASE_ANON_KEY')!,priv=Deno.env.get('SUPABASE_'+'SERVICE_ROLE_KEY')!;
const db=createClient(url,priv,{auth:{persistSession:false,autoRefreshToken:false}});
const headers={'content-type':'application/json','cache-control':'no-store','access-control-allow-origin':'*','access-control-allow-headers':'authorization,apikey,content-type','access-control-allow-methods':'POST,OPTIONS'};
const answer=(v:object,status=200)=>new Response(JSON.stringify(v),{status,headers});
const deny=(e:string,status=400)=>answer({ok:false,error:e},status);
const valid=(v:any)=>typeof v==='string'&&/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(v);
const app='addition-ecrite-simple',mul='multiplication-ecrite-simple',sub='soustraction-ecrite-simple',lab='connect-lab',addMulti='addition-ecrite-multiple';
// Audit 2026-10-29: keep the new game blocked EVEN IF the catalog is accidentally enabled.
// Lift only after atomic real XP/RPC, scoped storage and Chromium connected E2E validation.
const ADD_MULTI_SERVER_READY=true;
// The trophy registry returns SQL NULL when a pupil has not yet earned
// any trophy. That is a VERIFIED EMPTY registry, not an unavailable one.
// Keep the 25 award placeholders visible for school written additions.
const EMPTY_SCHOOL_ADDITION_TROPHIES=Object.freeze({
 version:3,
 mastery:{'4':[false,false,false],'10':[false,false,false],'20':[false,false,false]},
 sudden:[false,false,false],
 hardAwards:{bronze:[false,false,false],silver:[false,false,false],gold:[false,false,false]},
 scoreOne:{bronze:false,silver:false,gold:false},
 unlockedGold:false
});
// Student release authorized 2026-10-31. The catalogue still controls activation;
// every pupil needs its approved device, class membership and bound identity.
const MIXED_SERVER_READY=true;
const mixed='melange-calculs-ecrits';
// Compatibility is bounded by an explicit UTC release deadline. Empty,
// invalid or expired means strict mode. Set the release deadline only when
// coordinating Edge + Pages; no indefinite fallback and no fabricated tickets.
const MIXED_LEGACY_RELEASE_UNTIL='2026-12-08T12:00:00Z';
const mixedLegacyUntil=(Deno.env.get('CONNECT_MIXED_LEGACY_UNTIL')??MIXED_LEGACY_RELEASE_UNTIL).trim();
const mixedLegacyOpen=()=>/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(?:\.\d{3})?Z$/.test(mixedLegacyUntil)
 && Number.isFinite(Date.parse(mixedLegacyUntil))&&Date.now()<Date.parse(mixedLegacyUntil)
 &&Date.now()<Date.parse(MIXED_LEGACY_RELEASE_UNTIL);
const SCHOOL_TEST_CLASS='4bf3400d-a315-4ea4-a2f3-afaca24dc9b9';
const legacy:Record<string,string>={'8fe170fa-9e8f-4e80-885a-b0ba68026f64':'observation','71f5f4a5-3f25-4ec7-ac29-c33d2e6b395e':'phase1','1b021ed9-4846-4203-9c7b-4b5fa8d7adab':'phase2','0d8ba828-59cc-468b-a4b8-7b2a1af10b88':'phase2b','a9195199-0a28-4e86-99ce-47b36dd6e646':'2eco'};
const schoolPreset=(classId:string)=>legacy[classId.toLowerCase()]||'class-'+classId.toLowerCase().replace(/-/g,'');
// Normal release needs no extra secret. Optional emergency/pilot overrides:
// closed, pilot:<uuid>[,<uuid>...], open. Empty/invalid overrides stay closed.
const mixedAccess=(Deno.env.get('CONNECT_MIXED_ACCESS')??'open').trim();
const mixedPilotIds=mixedAccess.startsWith('pilot:')?mixedAccess.slice(6).split(',').map(s=>s.trim().toLowerCase()):[];
const mixedClassAllowed=(classId:string)=>mixedAccess==='open'||(mixedPilotIds.length>0&&mixedPilotIds.every(valid)&&mixedPilotIds.includes(classId.toLowerCase()));
// All XP/teacher operations share the same audited enablement boundary.
const xpAppAllowed=(k:any)=>k===app||k===mul||k===sub||(ADD_MULTI_SERVER_READY&&k===addMulti);
const appAllowed=(k:any)=>k===app||k===mul||k===sub||k===lab||k===addMulti||(MIXED_SERVER_READY&&k===mixed);
const belgianDay=()=>new Intl.DateTimeFormat('sv-SE',{timeZone:'Europe/Brussels',year:'numeric',month:'2-digit',day:'2-digit'}).format(new Date());
const read=async(q:any)=>{const {data,error}=await q.maybeSingle();if(error)throw Error('db_error');return data};
const int=(n:any,min:number,max:number)=>Number.isSafeInteger(n)&&n>=min&&n<=max;
// Récompenses privées de l'élève : collectées côté jeu, non transmises au tableau professeur.
function normalizeRewards(raw:any){
 if(raw==null)return null;
 if(!raw||typeof raw!=='object'||Array.isArray(raw))throw Error('rewards');
 const triple=(a:any)=>{if(!Array.isArray(a)||a.length!==3||a.some(v=>typeof v!=='boolean'))throw Error('rewards');return a;};
 const mastery:any={};for(const k of ['4','10','20'])mastery[k]=triple(raw.mastery?.[k]);
 const hardAwards:any={};for(const c of ['bronze','silver','gold'])hardAwards[c]=triple(raw.hardAwards?.[c]);
 const scoreOne:any={};for(const c of ['bronze','silver','gold']){if(typeof raw.scoreOne?.[c]!=='boolean')throw Error('rewards');scoreOne[c]=raw.scoreOne[c]}
 if(typeof raw.unlockedGold!=='boolean')throw Error('rewards');
 return {version:3,mastery,sudden:triple(raw.sudden),hardAwards,scoreOne,unlockedGold:raw.unlockedGold};
}
function mergeRewards(before:any,after:any){
 if(!after)return before;
 if(!before)return after;
 const out=structuredClone(before);
 for(const k of ['4','10','20'])for(let i=0;i<3;i++)out.mastery[k][i]=before.mastery[k][i]||after.mastery[k][i];
 for(let i=0;i<3;i++)out.sudden[i]=before.sudden[i]||after.sudden[i];
 for(const c of ['bronze','silver','gold']){
   out.scoreOne[c]=before.scoreOne[c]||after.scoreOne[c];
   for(let i=0;i<3;i++)out.hardAwards[c][i]=before.hardAwards[c][i]||after.hardAwards[c][i];
 }
 out.unlockedGold=before.unlockedGold||after.unlockedGold;
 return out;
}
function validate(s:any){
 if(!s||typeof s!=='object'||Array.isArray(s))throw Error('bad_state');
 const classic=Array.from({length:3},(_,i)=>{const x=s.classic?.[i]??{};if(typeof x!=='object'||Array.isArray(x))throw Error('classic');const y:any={};for(const count of [4,10,20])if(x[count]!=null){if(!int(x[count],0,count))throw Error('classic');y[count]=x[count]}return y});
 const sequence=(k:string)=>Array.from({length:3},(_,i)=>{const v=s[k]?.[i];if(v==null)return null;if(!int(v,0,100000))throw Error(k);return v});
 const recent=(s.recent??[]);if(!Array.isArray(recent)||recent.length>3)throw Error('recent');
 const runs=recent.map((v:any)=>{if(!v||!['classic','sudden','three-lives','hard','hard-challenge','hard-sudden','hard-three-lives'].includes(v.mode)||!int(v.level,1,3)||!int(v.score,0,100000)||!/^\d{4}-\d{2}-\d{2}T/.test(v.at||''))throw Error('recent');if(v.total!=null&&(![4,5,10,20].includes(v.total)||v.score>v.total))throw Error('recent');return {mode:v.mode,level:v.level,score:v.score,total:v.total??null,points:int(v.points,0,10000000)?v.points:0,eventId:valid(v.eventId)?v.eventId:null,at:String(v.at).slice(0,32),...(v.mode==='sudden'&&['addBottom','takeTop'].includes(v.method)?{method:v.method}:{})}});
 const best=s.bestPoints??null;if(best!==null&&!int(best,0,10000000))throw Error('best');
 const today=s.todayBest??null;if(today!==null&&(!/^\d{4}-\d{2}-\d{2}$/.test(today.day||'')||!int(today.points,0,10000000)))throw Error('today');
 const prog:any={};for(const k of ['level2','level3','sudden1','sudden2','sudden3','perfect1','perfect2','perfect3','hard']){if(s.progress?.[k]!=null){if(typeof s.progress[k]!=='boolean')throw Error('progress');prog[k]=s.progress[k]}}
 const ids=Array.isArray(s.ids)?s.ids.slice(0,50).filter(valid):[];
 const topThree=Array.isArray(s.topThree)?s.topThree.filter((v:any)=>int(v,0,10000000)).slice(0,3):[];
 const hardThree=Array.from({length:3},(_,i)=>{const value=s.hardThree?.[i];if(value==null)return null;if(!int(value,0,5))throw Error('hardThree');return value});
 const suddenMethods:any={};for(const method of ['addBottom','takeTop'])suddenMethods[method]=Array.from({length:3},(_,i)=>{const v=s.suddenMethods?.[method]?.[i];if(v==null)return null;if(!int(v,0,100000))throw Error('suddenMethods');return v});
 return {classic,sudden:sequence('sudden'),threeLives:sequence('threeLives'),suddenMethods,
  hard:sequence('hard'),hardThreeLives:sequence('hardThreeLives'),recent:runs,bestPoints:best,todayBest:today,progress:prog,ids,topThree,hardThree,rewards:normalizeRewards(s.rewards)};
}
function mergeHistorical(current:any,old:any){
 if(!old||typeof old!=='object'||Array.isArray(old))throw Error('invalid_import');
 const next=structuredClone(current);
 for(let i=0;i<3;i++){
  for(const method of ['addBottom','takeTop']){const v=old.suddenMethods?.[method]?.[i];if(v!=null){if(!int(v,0,100000))throw Error('invalid_import');next.suddenMethods[method][i]=Math.max(next.suddenMethods[method][i]??0,v)}}
  for(const n of [4,10,20]){const value=old.classic?.[i]?.[n];if(value!=null){if(!int(value,0,n))throw Error('invalid_import');next.classic[i][n]=Math.max(next.classic[i][n]??0,value)}}
  for(const group of ['sudden','threeLives','hard','hardThreeLives']){const value=old[group]?.[i];if(value!=null){if(!int(value,0,100000))throw Error('invalid_import');next[group][i]=Math.max(next[group][i]??0,value)}}
  const hardThree=old.hardThree?.[i];if(hardThree!=null){if(!int(hardThree,0,5))throw Error('invalid_import');next.hardThree[i]=Math.max(next.hardThree[i]??0,hardThree)}
 }
 for(const key of ['level2','level3','sudden1','sudden2','sudden3','perfect1','perfect2','perfect3','hard']){
  const value=old.progress?.[key];if(value!=null&&typeof value!=='boolean')throw Error('invalid_import');
  if(value===true)next.progress[key]=true;
 }
 if(old.bestPoints!=null){if(!int(old.bestPoints,0,10000000))throw Error('invalid_import');next.bestPoints=Math.max(next.bestPoints??0,old.bestPoints)}
 if(!Array.isArray(old.topThree)||old.topThree.length>3||old.topThree.some((n:any)=>!int(n,0,10000000)))throw Error('invalid_import');
 next.topThree=[...new Set([...next.topThree,...old.topThree,...(old.bestPoints==null?[]:[old.bestPoints])])].sort((a,b)=>b-a).slice(0,3);
 if(old.rewards)next.rewards=mergeRewards(next.rewards,normalizeRewards(old.rewards));
 return next;
}
// Une restauration n'invente aucune partie : les dates/id historiques sont conservés.
// Le score/perfection/trophée est fusionné dans le compte ACTUEL, sans remplacer un meilleur record.
function restorePreviewState(current:any,snapshot:any){
 const old=validate(snapshot),now=validate(current||{});
 const next=mergeHistorical(now,old);
 const id=(a:any)=>a.eventId||JSON.stringify([a.at,a.mode,a.level,a.score,a.total]);
 const rows=new Map<string,any>();
 for(const item of [...now.recent,...old.recent]){
  const key=id(item);if(!rows.has(key))rows.set(key,item);
 }
 next.recent=[...rows.values()].sort((a:any,b:any)=>b.at.localeCompare(a.at)).slice(0,3);
 next.ids=[...new Set([...now.ids,...old.ids,...next.recent.map((v:any)=>v.eventId).filter(valid)])].slice(-50);
 if(old.todayBest?.day===belgianDay())next.todayBest={day:belgianDay(),points:Math.max(next.todayBest?.day===belgianDay()?next.todayBest.points:0,old.todayBest.points)};
 return {before:now,after:validate(next)};
}
function restoreSummary(state:any){
 return {bestPoints:state.bestPoints??null,classic:state.classic,sudden:state.sudden,
   hard:state.hard,hardThree:state.hardThree,suddenMethods:state.suddenMethods,progress:state.progress,
   trophies:state.rewards?Object.values(state.rewards.mastery).flat().filter(Boolean).length+Object.values(state.rewards.hardAwards).flat().filter(Boolean).length+state.rewards.sudden.filter(Boolean).length+Object.values(state.rewards.scoreOne).filter(Boolean).length+Number(state.rewards.unlockedGold):0,
   lastThree:state.recent.map((v:any)=>({mode:v.mode,level:v.level,score:v.score,total:v.total,at:v.at,...(v.method?{method:v.method}:{})})),
   topThree:state.topThree};
}
Deno.serve(async req=>{
 if(req.method==='OPTIONS')return new Response('',{headers});
 if(req.method!=='POST')return deny('method',405);
 const token=req.headers.get('authorization')?.match(/^Bearer (\S+)$/i)?.[1];if(!token)return deny('auth',401);
 const client=createClient(url,pub,{auth:{persistSession:false,autoRefreshToken:false}});
 const {data:{user},error}=await client.auth.getUser(token);if(error||!user)return deny('auth',401);
 const raw=await req.text();if(raw.length>18000)return deny('too_large',413);
 let b:any;try{b=JSON.parse(raw)}catch{return deny('json')};
 if(!valid(b?.classId))return deny('class');
 // Activation switch: every school class with server-issued arithmetic
 // proofs must stop the legacy browser-declared score path. These four
 // school games require server-issued arithmetic proofs.
 // Deploy this Edge version BEFORE enabling SCHOOL_ADDITIONS_ROLLOUT in Pages.
 // This also covers newly created classes; their UUID must never allow a browser-declared score.
 if(b.action==='game-record'
    &&(b.appKey===app||b.appKey===addMulti||b.appKey===mul||b.appKey===sub))
   return deny('server_proof_required',403);
 if(b.appKey===mixed&&!MIXED_SERVER_READY)return deny('integration_not_ready',403);
 if(b.appKey===mixed&&!mixedClassAllowed(b.classId))return deny('integration_not_open_for_class',403);
 const selected=appAllowed(b.appKey)?b.appKey:null;
 try{
  const managed=async()=>!user.is_anonymous&&!!await read(db.from('connect_class_permissions').select('class_id').eq('teacher_id',user.id).eq('class_id',b.classId).eq('can_manage',true));
  const identity=async()=>{if(!user.is_anonymous){
     if(!await managed())return null;
     const player=await read(db.from('connect_teacher_players').select('student_id').eq('teacher_id',user.id));
     if(!player)return null;
     // Le compte joueur du professeur peut jouer dans chacune de ses classes.
     // managed() ci-dessus vérifie l'autorisation pour la classe demandée.
     const active=await read(db.from('connect_students').select('id').eq('id',player.student_id).is('archived_at',null));
     return active?player.student_id:null;
    }const device=await read(db.from('connect_devices').select('student_id').eq('auth_user_id',user.id).eq('state','approved').limit(1));if(!device)return null;const enrolled=await read(db.from('connect_enrollments').select('student_id').eq('student_id',device.student_id).eq('class_id',b.classId).is('left_at',null));if(!enrolled)return null;const active=await read(db.from('connect_students').select('id').eq('id',device.student_id).is('archived_at',null));return active?device.student_id:null};
  if(b.action==='teacher-pedagogical'||b.action==='student-pedagogical'){
   const result=await pedagogicalRead({db,body:b,managed,identity});
   return result.data?answer({ok:true,...result.data}):deny(result.error,result.status);
  }
  // Isolated mixed application. No change to existing game RPCs or XP scales.
  if(b.appKey===mixed){
   // Authorizations are isolated from Multiplication simple and from the
   // independent multiplier/table-aid policies of this application.
   if(b.action==='teacher-operations-get'||b.action==='teacher-operations-set'){
    if(!await managed())return deny('forbidden',403);
    if(b.action==='teacher-operations-get'){
     const r=await db.from('connect_mixed_operation_locks').select('scope_key,operations').eq('class_id',b.classId).limit(260);
     return r.error?deny('db_error',500):answer({ok:true,locks:r.data??[]});
    }
    const student=b.studentId??null;
    if(student!==null){
     if(!valid(student))return deny('invalid_student');
     const member=await read(db.from('connect_enrollments').select('student_id').eq('class_id',b.classId).eq('student_id',student).is('left_at',null));
     if(!member)return deny('not_enrolled',403);
    }
    const values=b.operations;
    if(values!==null&&(!Array.isArray(values)||!values.length||values.length>3||new Set(values).size!==values.length||values.some((op:any)=>!['add','sub','mul'].includes(op))))
     return deny('invalid_operations');
    const r=values===null
     ?await db.from('connect_mixed_operation_locks').delete().eq('class_id',b.classId).eq('scope_key',student??'class')
     :await db.from('connect_mixed_operation_locks').upsert({class_id:b.classId,scope_key:student??'class',operations:values,updated_at:new Date().toISOString()},{onConflict:'class_id,scope_key'});
    return r.error?deny('db_error',500):answer({ok:true});
   }
   if(b.action==='teacher-table-aid-get'||b.action==='teacher-table-aid-set'){
    if(!await managed())return deny('forbidden',403);
    if(b.action==='teacher-table-aid-get'){
     const r=await db.from('connect_mixed_table_aid').select('scope_key,allowed').eq('class_id',b.classId).limit(260);
     return r.error?deny('db_error',500):answer({ok:true,locks:r.data??[]});
    }
    const student=b.studentId??null;
    if(student!==null){
     if(!valid(student))return deny('invalid_student');
     const row=await read(db.from('connect_enrollments').select('student_id').eq('class_id',b.classId).eq('student_id',student).is('left_at',null));
     if(!row)return deny('not_enrolled',403);
    }
    if(b.allowed!==null&&typeof b.allowed!=='boolean')return deny('invalid_table_aid');
    const scope=student??'class',r=b.allowed===null
      ?await db.from('connect_mixed_table_aid').delete().eq('class_id',b.classId).eq('scope_key',scope)
      :await db.from('connect_mixed_table_aid').upsert({class_id:b.classId,scope_key:scope,allowed:b.allowed,updated_at:new Date().toISOString()},{onConflict:'class_id,scope_key'});
    return r.error?deny('db_error',500):answer({ok:true});
   }
   if(b.action==='teacher-multipliers-get'||b.action==='teacher-multipliers-set'){
    if(!await managed())return deny('forbidden',403);
    if(b.action==='teacher-multipliers-get'){
     const r=await db.from('connect_mixed_multiplier_locks').select('scope_key,multipliers').eq('class_id',b.classId).limit(260);
     return r.error?deny('db_error',500):answer({ok:true,locks:r.data??[]});
    }
    const student=b.studentId??null;
    if(student!==null){if(!valid(student))return deny('invalid_student');
     const member=await read(db.from('connect_enrollments').select('student_id').eq('class_id',b.classId).eq('student_id',student).is('left_at',null));
     if(!member)return deny('not_enrolled',403);}
    const values=b.multipliers;
    if(values!==null&&(!Array.isArray(values)||!values.length||values.length>8||new Set(values).size!==values.length||values.some((v:any)=>!int(v,2,9))))return deny('invalid_multipliers');
    const r=values===null?await db.from('connect_mixed_multiplier_locks').delete().eq('class_id',b.classId).eq('scope_key',student??'class'):
     await db.from('connect_mixed_multiplier_locks').upsert({class_id:b.classId,scope_key:student??'class',multipliers:values,updated_at:new Date().toISOString()},{onConflict:'class_id,scope_key'});
    return r.error?deny('db_error',500):answer({ok:true});
   }
   if(['student-load','student-xp','game-start','game-record','game-record-v2'].includes(b.action)){
    const row=await read(db.from('connect_apps').select('enabled').eq('app_key',mixed));
    if(!row?.enabled)return deny('app_disabled',403);
    const studentId=await identity();if(!studentId)return deny('forbidden',403);
    // Bind offline proofs to the actual pupil, including device reassignment with the SAME JWT.
    if((b.action!=='student-load'||b.expectedStudentId!=null)&&(!valid(b.expectedStudentId)||b.expectedStudentId!==studentId))return deny('identity_binding_conflict',409);
    if(b.action==='student-load'||b.action==='game-start'){
     // Class visibility governs new pupil starts, not a finish authorized
     // before the teacher hid the app. TEST and authenticated teacher preview
     // keep their existing role-based access.
     if(b.action==='game-start'&&user.is_anonymous&&b.classId.toLowerCase()!==SCHOOL_TEST_CLASS){
      const entry=await read(db.from('connect_hub_preset_entries').select('visible').eq('preset_slug',schoolPreset(b.classId)).eq('app_key',mixed));
      if(entry?.visible!==true)return deny('app_hidden_for_class',403);
     }
     const current=await read(db.from('connect_states').select('revision,state_data,reset_epoch').eq('student_id',studentId).eq('app_key',mixed));
     const [locks,aids,opLocks]=await Promise.all([
       db.from('connect_mixed_multiplier_locks').select('scope_key,multipliers,updated_at').eq('class_id',b.classId).in('scope_key',['class',studentId]).limit(2),
       db.from('connect_mixed_table_aid').select('scope_key,allowed').eq('class_id',b.classId).in('scope_key',['class',studentId]).limit(2),
        db.from('connect_mixed_operation_locks').select('scope_key,operations,updated_at').eq('class_id',b.classId).in('scope_key',['class',studentId]).limit(2)
     ]);
     if(locks.error||aids.error||opLocks.error)return deny('db_error',500);
     const configured=(locks.data??[]).find((x:any)=>x.scope_key===studentId)??(locks.data??[]).find((x:any)=>x.scope_key==='class')??null;
     const multiplierLock=configured?.multipliers??null;
     const multiplierLockVersion=configured?.updated_at??null;
     const tableAidAllowed=(aids.data??[]).find((x:any)=>x.scope_key===studentId)?.allowed??(aids.data??[]).find((x:any)=>x.scope_key==='class')?.allowed??true;
      const configuredOps=(opLocks.data??[]).find((x:any)=>x.scope_key===studentId)??(opLocks.data??[]).find((x:any)=>x.scope_key==='class')??null;
      const operationLock=configuredOps?.operations??null;
      const operationLockVersion=configuredOps?.updated_at??null;
     if(b.action==='game-start'){
      const revision=current?.revision??0,resetEpoch=current?.reset_epoch??0;
      const ops=b.operationsSelectedAtStart;
       const pool=b.multipliersSelectedAtStart;
       const withPool=pool!==undefined;
       if(withPool&&(!Array.isArray(pool)||!pool.length||pool.length>8||new Set(pool).size!==pool.length||pool.some((v:any)=>!int(v,2,9))))
        return deny('invalid_start');
       if((Array.isArray(operationLock)&&!operationLock.every((op:string)=>Array.isArray(ops)&&ops.includes(op)))
        ||(withPool&&Array.isArray(multiplierLock)&&!multiplierLock.every((n:number)=>pool.includes(n))))
        return deny('start_permissions_required',403);
      if(!['training','classic','sudden','hard','three-lives','hard-three-lives'].includes(b.mode)||!int(b.level,1,3)
       ||(b.mode==='classic'?![4,10,20].includes(b.total):b.total!==null)
       ||!Array.isArray(ops)||!ops.length||ops.length>3||new Set(ops).size!==ops.length||ops.some((op:any)=>!['add','sub','mul'].includes(op))
       ||!int(b.expectedRevision,0,1e9)||!int(b.expectedResetEpoch,0,1e9)
       ||typeof b.expectedTableAidAllowed!=='boolean'
       ||(b.expectedMultiplierLockVersion!==null&&typeof b.expectedMultiplierLockVersion!=='string')
       ||(b.expectedOperationLockVersion!==undefined&&b.expectedOperationLockVersion!==null&&typeof b.expectedOperationLockVersion!=='string'))return deny('invalid_start');
      if(b.expectedRevision!==revision||b.expectedResetEpoch!==resetEpoch)return deny('start_parcours_changed',409);
      if(b.expectedMultiplierLockVersion!==multiplierLockVersion||b.expectedTableAidAllowed!==tableAidAllowed
       ||(b.expectedOperationLockVersion!==undefined&&b.expectedOperationLockVersion!==operationLockVersion))return deny('start_permissions_changed',409);
      let eventId=null;
      if(b.mode!=='training'){
       eventId=crypto.randomUUID();
       const gameConfig={mode:b.mode,level:b.level,total:b.total,operationsSelectedAtStart:[...ops].sort(),...(withPool?{multipliersSelectedAtStart:[...pool].sort((a:number,b:number)=>a-b)}:{})};
       const saved=await db.from('connect_school_start_tickets').insert({event_id:eventId,student_id:studentId,class_id:b.classId,auth_user_id:user.id,app_key:mixed,reset_epoch:resetEpoch,game_config:gameConfig});
       if(saved.error)return deny('start_ticket_unavailable',503);
      }
      return answer({ok:true,eventId,revision,resetEpoch,multiplierLock,multiplierLockVersion,operationLock,operationLockVersion,tableAidAllowed,storageSubject:studentId});
     }
     const {data:permanent,error:trophyError}=await db.rpc('connect_trophy_rewards_v1',{p_student:studentId,p_app:mixed});
      if(trophyError)return deny('trophies_unavailable',503);
      const state=permanent?{...(current?.state_data??{}),rewards:permanent}:current?.state_data??null;
      return answer({ok:true,revision:current?.revision??0,resetEpoch:current?.reset_epoch??0,state,multiplierLock,multiplierLockVersion,operationLock,operationLockVersion,tableAidAllowed,storageSubject:studentId});
    }
    if(b.action==='student-xp'){
     const r=await db.rpc('connect_mixed_xp_read_v1',{p_student:studentId,p_app:mixed,p_include_milestones:true});
     return r.error?deny('xp_unavailable',503):answer({ok:true,...r.data});
    }
    // SQL revalidates every bound and journal entry, then commits state + XP atomically.
    if(b.schemaVersion!==1||b.points!==0||!valid(b.eventId)||!int(b.expectedRevision,0,1e9)||!int(b.expectedResetEpoch,0,1e9)
     ||!['classic','sudden','hard','three-lives','hard-three-lives'].includes(b.mode)||!int(b.level,1,3)||!int(b.score,0,1000)
     ||(b.mode==='classic'?(![4,10,20].includes(b.total)||b.score>b.total):b.total!==null)
     ||typeof b.aidUsed!=='boolean'||typeof b.masterMode!=='boolean'
     ||!Array.isArray(b.operationsSelectedAtStart)||!Array.isArray(b.operationsCompleted)||!Array.isArray(b.firstTry)
     ||b.operationsSelectedAtStart.length>3
      ||(b.multipliersSelectedAtStart!==undefined&&(!Array.isArray(b.multipliersSelectedAtStart)
       ||b.multipliersSelectedAtStart.length<1||b.multipliersSelectedAtStart.length>8
       ||new Set(b.multipliersSelectedAtStart).size!==b.multipliersSelectedAtStart.length
       ||b.multipliersSelectedAtStart.some((n:any)=>!int(n,2,9))))
      ||b.operationsCompleted.length>1000||b.firstTry.length!==b.operationsCompleted.length)return deny('invalid_result');
    if(b.action==='game-record'&&!mixedLegacyOpen()){
     // A pre-ticket result already committed by the atomic recorder can still
     // recover its idempotent ACK; this never admits an unseen browser journal.
     const receipt=await read(db.from('connect_mixed_receipts').select('event_id')
      .eq('event_id',b.eventId).eq('student_id',studentId).eq('reset_epoch',b.expectedResetEpoch));
     if(!receipt)return deny('start_ticket_required',403);
    }
    if(b.action==='game-record-v2'){
     const ticket=await read(db.from('connect_school_start_tickets').select('event_id,game_config,reset_epoch')
      .eq('event_id',b.eventId).eq('student_id',studentId).eq('class_id',b.classId).eq('auth_user_id',user.id).eq('app_key',mixed));
     const cfg=ticket?.game_config;
     if(!ticket||ticket.reset_epoch!==b.expectedResetEpoch||cfg?.mode!==b.mode||cfg?.level!==b.level||cfg?.total!==b.total
      ||JSON.stringify(cfg?.operationsSelectedAtStart)!==JSON.stringify([...b.operationsSelectedAtStart].sort())
       ||(cfg?.multipliersSelectedAtStart!==undefined
        &&JSON.stringify(cfg.multipliersSelectedAtStart)!==JSON.stringify([...(b.multipliersSelectedAtStart??[])].sort((a:number,b:number)=>a-b)))
       ||(cfg?.multipliersSelectedAtStart===undefined&&b.multipliersSelectedAtStart!==undefined))
      return deny('start_ticket_invalid',403);
    }
    let rewards=null;try{rewards=normalizeRewards(b.rewards)}catch{return deny('invalid_rewards')}
    const {data,error}=await db.rpc(b.action==='game-record-v2'?'connect_mixed_record_pedagogical_v1':'connect_mixed_record_v1',{
     p_student:studentId,p_event:b.eventId,p_expected_revision:b.expectedRevision,p_reset_epoch:b.expectedResetEpoch,
     p_mode:b.mode,p_level:b.level,p_score:b.score,p_total:b.total,p_rewards:rewards,
     p_selected:b.operationsSelectedAtStart,p_completed:b.operationsCompleted,p_first:b.firstTry,p_aid:b.aidUsed,p_master:b.masterMode,...(b.action==='game-record-v2'?{p_pedagogical:b.pedagogical??null}:{})
    });
    if(error){if(['revision_conflict','stale_reset_epoch'].includes(error.message))return deny(error.message,409);
     return ['invalid_result','invalid_proof'].includes(error.message)?deny(error.message):deny('atomic_save_unavailable',503)}
    return data?.ok===true?answer(data):deny('invalid_atomic_ack',503);
   }
   if(b.action==='teacher-parcours-restart'){
    if(!await managed()||typeof b.repeatXp!=='boolean'||!['student','class'].includes(b.scope)||b.scope==='student'&&!valid(b.studentId))return deny('forbidden',403);
    const args:any={p_teacher:user.id,p_class:b.classId,p_app:mixed,p_repeat_xp:b.repeatXp};
    if(b.scope==='student')args.p_student=b.studentId;
    const r=await db.rpc(b.scope==='class'?'connect_mixed_restart_class_v1':'connect_mixed_restart_one_v1',args);
    return r.error?deny('restart_failed',409):answer({ok:true,...r.data});
   }
   if(b.action==='teacher-parcours-history'){
    if(!await managed()||!valid(b.studentId))return deny('forbidden',403);
    const member=await read(db.from('connect_enrollments').select('student_id').eq('student_id',b.studentId).eq('class_id',b.classId).is('left_at',null));
    if(!member)return deny('forbidden',403);
    const [current,history]=await Promise.all([
     db.from('connect_parcours_current').select('parcours_number,repeat_xp,started_at').eq('student_id',b.studentId).eq('app_key',mixed).maybeSingle(),
     db.from('connect_parcours_history').select('parcours_number,ended_at,repeat_xp,state_data,archived_xp').eq('student_id',b.studentId).eq('app_key',mixed).order('parcours_number',{ascending:false}).limit(12)]);
    if(current.error||history.error)return deny('db_error',500);
    return answer({ok:true,current:current.data??{parcours_number:1,repeat_xp:false},history:history.data??[]});
   }
   if(!['teacher-summary','teacher-detail','teacher-overview','teacher-export','teacher-app-matrix-get','teacher-app-matrix-save','teacher-catalog-global-get','teacher-catalog-global-save'].includes(b.action))return deny('forbidden',403);
  }
  const refreshXp=async(studentId:string,appKey:string)=>{
   if(!xpAppAllowed(appKey))return null;
   const result=await db.rpc('connect_xp_sync_v2',{p_student:studentId,p_app:appKey,p_force:false});
   if(result.error){console.error('xp_credit_error',result.error.code);throw Error('xp_sync_failed')}
   return result.data;
  };
  // Tableau GLOBAL historique : une seule interface pour quatre espaces indépendants.
  if(b.action==='teacher-app-matrix-get'||b.action==='teacher-app-matrix-save'){
   if(!await managed())return deny('forbidden',403);
   // Historical keys are storage aliases, not a restriction on eligible classes.
   const permissionRows=await db.from('connect_class_permissions').select('class_id').eq('teacher_id',user.id).eq('can_manage',true);
   if(permissionRows.error)throw Error('db_error');
   const ids=(permissionRows.data||[]).map(p=>p.class_id).filter(id=>id!=='4bf3400d-a315-4ea4-a2f3-afaca24dc9b9');
   const classes=ids.length?await db.from('connect_classes').select('id,name').in('id',ids):{data:[],error:null};
   if(classes.error)throw Error('db_error');
   const spaces=(classes.data||[]).map(c=>({classId:c.id,slug:schoolPreset(c.id),label:c.name}))
    .sort((a,b)=>{const old=Object.values(legacy);const rank=(slug:string)=>old.includes(slug)?old.indexOf(slug):old.length;return rank(a.slug)-rank(b.slug)||a.label.localeCompare(b.label,'fr')});
   const slugs=spaces.map(s=>s.slug);
   if(b.action==='teacher-app-matrix-get'){
    const [apps,entries]=await Promise.all([
     db.from('connect_apps').select('app_key,title,launch_url,image_url,enabled,display_order').order('display_order'),
     slugs.length?db.from('connect_hub_preset_entries').select('preset_slug,app_key,section,display_order,visible,featured').in('preset_slug',slugs):Promise.resolve({data:[],error:null})
    ]);
    if(apps.error||entries.error)throw Error('db_error');
    return answer({ok:true,apps:apps.data||[],entries:entries.data||[],spaces});
   }
   const changes=b.changes;
   const sections=['objectif','calculs_ecrits','depassement','revision','outil','jeux'];
   if(!Array.isArray(changes)||changes.length!==1)return deny('invalid_changes');
   const row=changes[0];
   if(!row||!slugs.includes(row.slug)||typeof row.appKey!=='string'||!/^[-a-z0-9]{1,80}$/.test(row.appKey)||
     !sections.includes(row.section)||typeof row.visible!=='boolean'||typeof row.featured!=='boolean'||!int(row.order,0,100000))return deny('invalid_changes');
   const existing=await read(db.from('connect_apps').select('app_key').eq('app_key',row.appKey));
   if(!existing)return deny('unknown_app');
   const space=spaces.find(s=>s.slug===row.slug);
   if(!space)return deny('forbidden',403);
   // Create only this class's missing configuration; never replace existing settings.
   const preset=await db.from('connect_hub_presets').upsert({slug:space.slug,label:space.label.slice(0,80)},{onConflict:'slug',ignoreDuplicates:true});
   if(preset.error)throw Error('db_error');
   const {error}=await db.from('connect_hub_preset_entries').upsert({
    preset_slug:row.slug,app_key:row.appKey,visible:row.visible,featured:row.featured,
    section:row.section,display_order:row.order
   },{onConflict:'preset_slug,app_key'});
   if(error)throw Error('db_error');
   return answer({ok:true});
  }
  // Gestion GLOBALE du catalogue, réservée aux enseignants autorisés.
  if(b.action==='teacher-catalog-global-get'||b.action==='teacher-catalog-global-save'){
   if(!await managed())return deny('forbidden',403);
   if(b.action==='teacher-catalog-global-get'){
    const {data,error}=await db.from('connect_apps').select('app_key,title,launch_url,image_url,enabled,featured,hub_section,display_order').order('display_order');
    if(error)throw Error('db_error');
    return answer({ok:true,apps:data||[]});
   }
   const changes=b.changes;
   const sections=['objectif','calculs_ecrits','depassement','revision','outil','jeux'];
   if(!Array.isArray(changes)||changes.length<1||changes.length>60)return deny('invalid_changes');
   const unique=new Set();
   for(const item of changes){
    if(!item||typeof item.appKey!=='string'||!/^[-a-z0-9]{1,80}$/.test(item.appKey)||unique.has(item.appKey)||
      typeof item.enabled!=='boolean'||typeof item.featured!=='boolean'||
      !sections.includes(item.section)||!int(item.order,0,100000))return deny('invalid_change');
    unique.add(item.appKey);
   }
   const {data:existing,error:readError}=await db.from('connect_apps').select('app_key').in('app_key',[...unique]);
   if(readError)throw Error('db_error');
   if(existing?.length!==unique.size)return deny('unknown_app');
   for(const item of changes){
    const {error:writeError}=await db.from('connect_apps').update({enabled:item.enabled,featured:item.featured,hub_section:item.section,display_order:item.order}).eq('app_key',item.appKey);
    if(writeError){console.error('catalog_save_error',writeError.code);throw Error('db_error')}
   }
   return answer({ok:true});
  }
  // Aide visuelle des tables : permissions par classe ou élève, sans
  // dépendance à un résultat existant. Les élèves n'ont aucun droit d'écriture.
  if(b.action==='teacher-table-aid-get'||b.action==='teacher-table-aid-set'){
   if(!await managed()||b.appKey!=='multiplication-ecrite-simple')return deny('forbidden',403);
   if(b.action==='teacher-table-aid-get'){
    const {data,error}=await db.from('connect_multiplier_table_aid').select('scope_key,allowed').eq('class_id',b.classId).limit(260);
    return error?deny('db_error',500):answer({ok:true,locks:data||[]});
   }
   const student=b.studentId??null;
   if(student!==null){
    if(!valid(student))return deny('invalid_student');
    const enrolled=await read(db.from('connect_enrollments').select('student_id').eq('class_id',b.classId).eq('student_id',student).is('left_at',null));
    if(!enrolled)return deny('not_enrolled',403);
   }
   if(b.allowed!==null&&typeof b.allowed!=='boolean')return deny('invalid_table_aid');
   const scope=student??'class';
   const result=b.allowed===null
    ?await db.from('connect_multiplier_table_aid').delete().eq('class_id',b.classId).eq('scope_key',scope)
    :await db.from('connect_multiplier_table_aid').upsert({class_id:b.classId,scope_key:scope,allowed:b.allowed},{onConflict:'class_id,scope_key'});
   return result.error?deny('db_error',500):answer({ok:true});
  }
  // Multiplicateurs : une lecture au lancement, pas de polling pendant les calculs.
  if(b.action==='teacher-multipliers-get'||b.action==='teacher-multipliers-set'){
   if(!await managed())return deny('forbidden',403);
   if(b.action==='teacher-multipliers-get'){
    const {data,error}=await db.from('connect_multiplier_locks').select('scope_key,multipliers').eq('class_id',b.classId).limit(260);
    if(error)throw Error('db_error');
    return answer({ok:true,locks:data||[]});
   }
   const student=b.studentId==null?null:b.studentId;
   if(student!==null){
    if(!valid(student))return deny('invalid_student');
    const enrolled=await read(db.from('connect_enrollments').select('student_id').eq('class_id',b.classId).eq('student_id',student).is('left_at',null));
    if(!enrolled)return deny('not_enrolled',403);
   }
   const scope=student||'class';
   if(b.multipliers===null){
    const {error}=await db.from('connect_multiplier_locks').delete().eq('class_id',b.classId).eq('scope_key',scope);
    if(error)throw Error('db_error');
   }else{
    const values=b.multipliers;
    if(!Array.isArray(values)||values.length<1||values.length>8||new Set(values).size!==values.length||values.some((v:any)=>!Number.isInteger(v)||v<2||v>9))return deny('invalid_multipliers');
    const {error}=await db.from('connect_multiplier_locks').upsert({class_id:b.classId,scope_key:scope,multipliers:values.slice().sort((a:number,z:number)=>a-z),updated_at:new Date().toISOString()});
    if(error)throw Error('db_error');
   }
   return answer({ok:true});
  }
  // Parcours de révision : opération réservée au professeur, jamais au JWT élève.
  if(b.action==='teacher-parcours-restart'){
   if(!await managed()||(![app,mul,sub].includes(b.appKey)&&!(ADD_MULTI_SERVER_READY&&b.appKey===addMulti))||typeof b.repeatXp!=='boolean'
      ||!['student','class'].includes(b.scope))return deny('forbidden',403);
   if(b.scope==='student'&&!valid(b.studentId))return deny('invalid_student');
   const name=b.scope==='class'?'connect_parcours_restart_class':'connect_parcours_restart_one';
   const args:any={p_teacher:user.id,p_class:b.classId,p_app:b.appKey,p_repeat_xp:b.repeatXp};
   if(b.scope==='student')args.p_student=b.studentId;
   const result=await db.rpc(name,args);
   if(result.error){console.error('parcours_restart',result.error.code);return deny('restart_failed',409)}
   return answer({ok:true,...result.data});
  }
  if(b.action==='teacher-parcours-history'){
   if(!await managed()||(![app,mul,sub].includes(b.appKey)&&!(ADD_MULTI_SERVER_READY&&b.appKey===addMulti))||!valid(b.studentId))return deny('forbidden',403);
   const member=await read(db.from('connect_enrollments').select('student_id').eq('student_id',b.studentId).eq('class_id',b.classId).is('left_at',null));
   if(!member)return deny('forbidden',403);
   const [current,history]=await Promise.all([
     db.from('connect_parcours_current').select('parcours_number,repeat_xp,started_at').eq('student_id',b.studentId).eq('app_key',b.appKey).maybeSingle(),
     db.from('connect_parcours_history').select('parcours_number,ended_at,repeat_xp,state_data,archived_xp').eq('student_id',b.studentId).eq('app_key',b.appKey).order('parcours_number',{ascending:false}).limit(12)
   ]);
   if(current.error||history.error)return deny('db_error',500);
   return answer({ok:true,current:current.data||{parcours_number:1,repeat_xp:false},history:history.data||[]});
  }
  // Restauration de secours : fusion des acquis, sans nouvelles tables ni RPC.
  if(b.action==='teacher-restore-preview'||b.action==='teacher-restore-apply'){
    if(!await managed()||!valid(b.studentId)||(![app,mul,sub].includes(b.appKey)&&!(ADD_MULTI_SERVER_READY&&b.appKey===addMulti)))return deny('forbidden',403);
    if(!['mathas-connect-class-backup-v1','mathas-connect-class-backup-v2','mathas-connect-class-backup-v3','mathas-connect-class-backup-v4'].includes(b.backupFormat))return deny('invalid_backup_format');
    if(b.backupProjectRef!=null&&b.backupProjectRef!=='awmhpfofacaglewammxt')return deny('wrong_project',403);
    if(!int(b.backupRevision,0,1000000000)||!int(b.backupResetEpoch,0,1000000000))return deny('invalid_backup');
    const member=await read(db.from('connect_enrollments').select('id').eq('student_id',b.studentId).eq('class_id',b.classId).is('left_at',null));
    if(!member||!await read(db.from('connect_students').select('id').eq('id',b.studentId).is('archived_at',null)))return deny('student_not_active',403);
    const record=await read(db.from('connect_states').select('revision,reset_epoch,state_data').eq('student_id',b.studentId).eq('app_key',b.appKey));
    const rev=record?.revision??0,epoch=record?.reset_epoch??0;
    if(record&&b.backupResetEpoch>epoch)return deny('backup_newer_epoch',409);
    const different=!!record&&b.backupResetEpoch!==epoch;
    if(different&&b.recoverPastReset!==true)return deny('previous_reset_requires_confirmation',409);
    const {before,after}=restorePreviewState(record?.state_data||{},b.backupState);
    // Une sauvegarde V4 restaure aussi les étapes XP indépendantes des records effacés.
    const backupKeys:any[]=b.backupFormat==='mathas-connect-class-backup-v4'?b.backupMilestones:[];
    if(!Array.isArray(backupKeys)||backupKeys.length>100||backupKeys.some((x:any)=>!x||x.appKey!==b.appKey||typeof x.key!=='string'||! /^(classic:[123]:(4:perfect|10:(pass|bonus)|20:(pass|bonus))|sudden:[123]:(5|10)|hard:[123]:(3|7))$/.test(x.key)))return deny('invalid_backup_milestones');
    const uniqueKeys=[...new Set(backupKeys.map((x:any)=>x.key))].sort();
    const existing=await db.from('connect_xp_milestones').select('milestone_key').eq('student_id',b.studentId).eq('app_key',b.appKey);
    if(existing.error)throw Error('db_error');
    const currentKeys=new Set(existing.data.map((x:any)=>x.milestone_key));
    const missingKeys=uniqueKeys.filter((k:string)=>!currentKeys.has(k));
    const stateChanged=JSON.stringify(before)!==JSON.stringify(after);
    const changed=stateChanged||missingKeys.length>0;
    // Liaison de la confirmation à la prévisualisation exacte, sans table supplémentaire.
    const digestInput=JSON.stringify([b.classId,b.studentId,b.appKey,rev,epoch,b.backupRevision,b.backupResetEpoch,different,after,uniqueKeys,[...currentKeys].sort()]);
    const digest=Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(digestInput)))).map(v=>v.toString(16).padStart(2,'0')).join('');
    const info={ok:true,changed,studentId:b.studentId,appKey:b.appKey,currentRevision:rev,currentResetEpoch:epoch,
      recoveringPastReset:different,previewDigest:digest,stateChanged,restoringXpMilestones:missingKeys.length,before:restoreSummary(before),after:restoreSummary(after)};
    if(b.action==='teacher-restore-preview')return answer(info);
    // Une sauvegarde privée préalable est impérative. Le clic navigateur ne prouve
    // pas le stockage du fichier : le professeur doit vérifier lui-même sa copie.
    if(!b.confirmed||b.confirmationPhrase!=='RESTAURER'||b.safetyBackupExported!==true)return deny('confirmation_required',403);
    if(!int(b.expectedRevision,0,1000000000)||!int(b.expectedResetEpoch,0,1000000000))return deny('invalid_revision');
    if(rev!==b.expectedRevision||epoch!==b.expectedResetEpoch)return deny('revision_conflict',409);
    if(typeof b.previewDigest!=='string'||b.previewDigest!==digest)return deny('preview_changed',409);
    if(!changed){const xp=await refreshXp(b.studentId,b.appKey);return answer({...info,unchanged:true,...(xp?{xp}:{} )});}
    const payload={state_data:after,schema_version:1,updated_at:new Date().toISOString(),revision:rev+1};
    if(stateChanged&&record){
      const update=await db.from('connect_states').update(payload)
        .eq('student_id',b.studentId).eq('app_key',b.appKey).eq('revision',rev).eq('reset_epoch',epoch)
        .select('revision').maybeSingle();
      if(update.error)throw Error('db_error');
      if(!update.data)return deny('revision_conflict',409);
    }else if(stateChanged){
      const created=await db.from('connect_states')
        .insert({...payload,student_id:b.studentId,app_key:b.appKey,reset_epoch:epoch})
        .select('revision').single();
      if(created.error)return deny(created.error.code==='23505'?'revision_conflict':'db_error',created.error.code==='23505'?409:500);
    }
    if(missingKeys.length){
      const rows=missingKeys.map((key:string)=>({student_id:b.studentId,app_key:b.appKey,milestone_key:key,evidence:{source:'teacher-backup-v4',restored:true}}));
      const added=await db.from('connect_xp_milestones').upsert(rows,{onConflict:'student_id,app_key,milestone_key',ignoreDuplicates:true});
      if(added.error)return deny('milestone_restore_failed_after_state_write',500);
    }
    const xp=await refreshXp(b.studentId,b.appKey);
    return answer({...info,restored:true,revision:stateChanged?rev+1:rev,...(xp?{xp}:{} )});
  }
  if(b.action==='teacher-export'){
   // Sauvegarde privée, seulement pour l'enseignant gestionnaire de cette classe.
   if(!await managed())return deny('forbidden',403);
   const people=await db.from('connect_enrollments').select('student_id,joined_at,left_at').eq('class_id',b.classId).limit(250);
   if(people.error)throw Error('db_error');
   const ids=[...new Set(people.data.map((p:any)=>p.student_id))];
   const [profiles,states]=await Promise.all([
    ids.length?db.from('connect_students').select('id,display_name,public_alias,archived_at,avatar_kind,avatar_value,avatar_color,projection_opt_in').in('id',ids):Promise.resolve({data:[],error:null}),
    ids.length?db.from('connect_states').select('student_id,app_key,revision,reset_epoch,state_data').in('student_id',ids):Promise.resolve({data:[],error:null})
   ]);
   if(profiles.error||states.error)throw Error('db_error');
   const [credits,levels]=await Promise.all([
    ids.length?db.from('connect_xp_credits').select('student_id,app_key,xp_credited,evidence,ruleset_version,updated_at').in('student_id',ids):Promise.resolve({data:[],error:null}),
    ids.length?db.from('connect_level_profiles').select('student_id,highest_level_reached,level_ruleset_version,updated_at').in('student_id',ids):Promise.resolve({data:[],error:null})
   ]);
   if(credits.error||levels.error)throw Error('db_error');
   const milestones=ids.length?await db.from('connect_xp_milestones').select('student_id,app_key,milestone_key,achieved_at,evidence').in('student_id',ids).limit(10000):{data:[],error:null};
   if(milestones.error)throw Error('db_error');
   // Sauvegarde privée : archives et XP des parcours antérieurs également exportés.
   const [parcours,history,bonus]=await Promise.all([
    ids.length?db.from('connect_parcours_current').select('student_id,app_key,parcours_number,repeat_xp,started_at').in('student_id',ids).limit(250):Promise.resolve({data:[],error:null}),
    ids.length?db.from('connect_parcours_history').select('student_id,app_key,parcours_number,class_id,ended_at,repeat_xp,state_data,archived_xp').eq('class_id',b.classId).in('student_id',ids).limit(3000):Promise.resolve({data:[],error:null}),
    ids.length?db.from('connect_parcours_xp_bonus').select('student_id,app_key,parcours_number,milestone_key,points,achieved_at').in('student_id',ids).limit(8000):Promise.resolve({data:[],error:null})
   ]);
   if(parcours.error||history.error||bonus.error)throw Error('db_error');
   return answer({ok:true,format:'mathas-connect-class-backup-v4',projectRef:'awmhpfofacaglewammxt',exportedAt:new Date().toISOString(),classId:b.classId,
    students:profiles.data.map((p:any)=>({id:p.id,displayName:p.display_name,publicAlias:p.public_alias,archivedAt:p.archived_at,avatar:{kind:p.avatar_kind,value:p.avatar_value,color:p.avatar_color},projectionOptIn:p.projection_opt_in,
     xpMilestones:milestones.data.filter((x:any)=>x.student_id===p.id).map((x:any)=>({appKey:x.app_key,key:x.milestone_key,achievedAt:x.achieved_at,evidence:x.evidence})),
     xpCredits:credits.data.filter((x:any)=>x.student_id===p.id).map((x:any)=>({appKey:x.app_key,xpCredited:x.xp_credited,evidence:x.evidence,rulesetVersion:x.ruleset_version,updatedAt:x.updated_at})),
     levelProfile:levels.data.find((x:any)=>x.student_id===p.id)||null,
     parcoursCurrent:parcours.data.filter((x:any)=>x.student_id===p.id),
     parcoursHistory:history.data.filter((x:any)=>x.student_id===p.id),
     parcoursXpBonus:bonus.data.filter((x:any)=>x.student_id===p.id),
     enrollments:people.data.filter((e:any)=>e.student_id===p.id),
     apps:states.data.filter((state:any)=>state.student_id===p.id).map((state:any)=>({appKey:state.app_key,revision:state.revision,resetEpoch:state.reset_epoch,state:state.state_data}))}))
   });
  }
  if(b.action==='teacher-overview'){
   if(!await managed())return deny('forbidden',403);
   const en=await db.from('connect_enrollments').select('student_id').eq('class_id',b.classId).is('left_at',null).limit(250);
   if(en.error)throw Error('db_error');
   const ids=[...new Set(en.data.map((x:any)=>x.student_id))];
   if(!ids.length)return answer({ok:true,students:[]});
   const [names,states]=await Promise.all([
    db.from('connect_students').select('id,display_name').in('id',ids).is('archived_at',null),
    db.from('connect_states').select('student_id,app_key,state_data').in('student_id',ids)
   ]);
   if(names.error||states.error)throw Error('db_error');
   const byStudent=new Map<string,any[]>();
   for(const row of states.data){
    let apps=byStudent.get(row.student_id);if(!apps){apps=[];byStudent.set(row.student_id,apps)}
    const state=row.state_data||{};
    apps.push({appKey:row.app_key,state:{recent:Array.isArray(state.recent)?state.recent.slice(0,3).map((r:any)=>({at:r.at,score:r.score,total:r.total})):[],
     bestPoints:state.bestPoints??null,todayBest:state.todayBest??null,classic:state.classic??null,sudden:state.sudden??null,suddenMethods:state.suddenMethods??null,hard:state.hard??null,hardThree:state.hardThree??null}});
   }
   return answer({ok:true,students:names.data.map((p:any)=>({id:p.id,displayName:p.display_name,apps:byStudent.get(p.id)||[]}))});
  }
  if(b.action==='teacher-summary'){
   if(!selected||!await managed())return deny('forbidden',403);
   const en=await db.from('connect_enrollments').select('student_id').eq('class_id',b.classId).is('left_at',null).limit(100);
   if(en.error)throw Error('db');const ids=[...new Set(en.data.map(x=>x.student_id))];
   if(!ids.length)return answer({ok:true,students:[]});
   const [names,states]=await Promise.all([db.from('connect_students').select('id,display_name').in('id',ids).is('archived_at',null),db.from('connect_states').select('student_id,state_data').eq('app_key',selected).in('student_id',ids)]);
   if(names.error||states.error)throw Error('db');
   const map=new Map(states.data.map(x=>[x.student_id,x.state_data]));
   return answer({ok:true,students:names.data.map(x=>{const s:any=map.get(x.id)||{};return {id:x.id,name:x.display_name,recent:(s.recent||[]).slice(0,3),bestPoints:s.bestPoints??null,todayBest:s.todayBest?.day===belgianDay()?s.todayBest.points:null}}).sort((a,b)=>a.name.localeCompare(b.name,'fr'))});
  }
  if(b.action==='teacher-detail'){
   if(!selected||!await managed()||!valid(b.studentId))return deny('forbidden',403);
   const enrolled=await read(db.from('connect_enrollments').select('id').eq('student_id',b.studentId).eq('class_id',b.classId).is('left_at',null));if(!enrolled||!await read(db.from('connect_students').select('id').eq('id',b.studentId).is('archived_at',null)))return deny('forbidden',403);
   const [name,state]=await Promise.all([read(db.from('connect_students').select('display_name').eq('id',b.studentId)),read(db.from('connect_states').select('revision,state_data').eq('student_id',b.studentId).eq('app_key',selected))]);
   let mixedXp=null;
   if(selected===mixed){const r=await db.rpc('connect_mixed_xp_read_v1',{p_student:b.studentId,p_app:mixed,p_include_milestones:false});if(r.error||!r.data)return deny('xp_unavailable',503);mixedXp=r.data;}
   return answer({ok:true,studentId:b.studentId,name:name?.display_name||'Élève',state:state?.state_data||null,revision:state?.revision??0,...(mixedXp?{xp:mixedXp}:{})});
  }
  if(b.action==='student-xp'){
   if(!xpAppAllowed(b.appKey))return deny('forbidden',403);
   const studentId=await identity();if(!studentId)return deny('forbidden',403);
   const {data:summary,error:xpError}=await db.rpc('connect_xp_read_v2',{p_student:studentId,p_app:b.appKey,p_include_milestones:true});
   if(xpError||!summary)return deny('xp_unavailable',503);
   return answer({ok:true,appXp:summary.appXp,total:summary.total,level:summary.level,next:summary.next,milestones:summary.milestones,currentMilestones:summary.currentMilestones,parcours:summary.parcours,repeatXp:summary.repeatXp,max:summary.max});
  }
  if(b.action==='student-load'||b.action==='student-save'||b.action==='lab-record'||b.action==='game-record'||b.action==='game-reset'){
   if(!selected||(b.action==='lab-record'&&selected!==lab)||(b.action==='game-record'&&selected!==app&&selected!==mul&&selected!==sub&&selected!==addMulti))return deny('forbidden',403);
   // L'application reste interdite tant que le catalogue ne l'active pas explicitement.
   if(selected===addMulti){
    if(!ADD_MULTI_SERVER_READY)return deny('integration_not_ready',403);
    const row=await read(db.from('connect_apps').select('enabled').eq('app_key',addMulti));
    if(!row?.enabled)return deny('app_disabled',403);
   }
   const studentId=await identity();if(!studentId)return deny('forbidden',403);
   const current=await read(db.from('connect_states').select('revision,state_data,reset_epoch').eq('student_id',studentId).eq('app_key',selected));
   if(b.action==='student-load'){
    let multiplierLock=null;
    let multiplierLockVersion=null;
    let tableAidAllowed=true;
    if(selected===mul){
     const {data,error}=await db.from('connect_multiplier_locks').select('scope_key,multipliers,updated_at').eq('class_id',b.classId).in('scope_key',['class',studentId]).limit(2);
     if(error)throw Error('db_error');
     const activeMultiplierRule=(data||[]).find((r:any)=>r.scope_key===studentId)??(data||[]).find((r:any)=>r.scope_key==='class')??null;
     multiplierLock=activeMultiplierRule?.multipliers??null;
     multiplierLockVersion=activeMultiplierRule?.updated_at??null;
     const {data:tableSettings,error:aidError}=await db.from('connect_multiplier_table_aid')
      .select('scope_key,allowed').eq('class_id',b.classId).in('scope_key',['class',studentId]).limit(2);
     if(aidError)return deny('db_error',500);
     tableAidAllowed=(tableSettings||[]).find((r:any)=>r.scope_key===studentId)?.allowed
       ??(tableSettings||[]).find((r:any)=>r.scope_key==='class')?.allowed??true;
    }
    const {data:permanent,error:trophyError}=await db.rpc('connect_trophy_rewards_v1',{p_student:studentId,p_app:selected});
     if(trophyError)return deny('trophies_unavailable',503);
     // In the two certified written additions, "no achievement rows" is
     // authoritative zero awards. A DB RPC error still fails closed above.
     // Do not use a possibly stale local state_data.rewards as evidence.
     const awards=permanent??(
      (selected===app||selected===addMulti)?EMPTY_SCHOOL_ADDITION_TROPHIES:null);
     const state=awards?{...(current?.state_data??{}),rewards:awards}:current?.state_data||null;
     return answer({ok:true,revision:current?.revision??0,resetEpoch:current?.reset_epoch??0,state,storageSubject:studentId,...(selected===mul?{multiplierLock,multiplierLockVersion,tableAidAllowed}:{})});
   }
   // Les jeux réels restent en lecture seule. Écriture exclusivement pour le laboratoire.
   if(b.action==='game-reset')return deny('teacher_only',403);
   if(b.action==='student-save')return deny('write_not_enabled',403);
   if(selected===addMulti&&b.points!==0)return deny('invalid_points');
   if(!valid(b.eventId)||!int(b.expectedRevision,0,1000000000)||!int(b.expectedResetEpoch,0,1000000000)||!['classic','sudden','hard','hard-challenge'].includes(b.mode)
     ||!int(b.level,1,3)||!int(b.score,0,100000)||!int(b.points,0,10000000)
     ||(b.mode==='classic'?(![4,10,20].includes(b.total)||b.score>b.total):b.mode==='hard-challenge'?(b.total!==5||b.score>5||b.points!==0):b.total!=null))
      return deny('invalid_result');
   if(selected===addMulti&&b.action==='game-record'){
     // Never write state separately from XP. A single PostgreSQL RPC performs
     // event CAS, native-record update, XP credit and idempotent acknowledgement.
     // Still unreachable while ADD_MULTI_SERVER_READY=false.
     if(!valid(b.eventId)||!int(b.expectedRevision,0,1000000000)
       ||!int(b.expectedResetEpoch,0,1000000000)||b.points!==0
       ||!['classic','sudden','hard','hard-challenge'].includes(b.mode)
       ||!int(b.level,1,3)||!int(b.score,0,100000)
       ||(b.mode==='classic'?(![4,10,20].includes(b.total)||b.score>b.total)
         :b.mode==='hard-challenge'?(b.total!==5||b.score>5):b.total!=null))
       return deny('invalid_result');
     // Reuse the V3 reward schema of all other apps, but save inside the
     // same SQL transaction as the result and official XP (never separate).
     let rewards=null;
     try{rewards=normalizeRewards(b.rewards)}catch{return deny('invalid_rewards')}
     const {data:atomic,error:atomicError}=await db.rpc('connect_addition_multiple_record_v1',{
       p_student:studentId,p_event:b.eventId,p_expected_revision:b.expectedRevision,
       p_reset_epoch:b.expectedResetEpoch,p_mode:b.mode,p_level:b.level,
       p_score:b.score,p_total:b.total??null,p_rewards:rewards
     });
     if(atomicError){
       if(['revision_conflict','stale_reset_epoch'].includes(atomicError.message))
         return deny(atomicError.message,409);
       if(['invalid_result','invalid_rewards'].includes(atomicError.message))return deny(atomicError.message);
       console.error('addition_multiple_atomic_failed',atomicError.code);
       return deny('atomic_save_unavailable',503);
     }
     if(!atomic||atomic.ok!==true)return deny('invalid_atomic_ack',503);
     return answer(atomic);
   }
   const rev=current?.revision??0;
   if((current?.reset_epoch??0)!==b.expectedResetEpoch)return deny('stale_reset_epoch',409);
   const prior=validate(current?.state_data||{});
   if(prior.ids.includes(b.eventId)){const xp=await refreshXp(studentId,selected);return answer({ok:true,revision:rev,resetEpoch:current?.reset_epoch??0,state:prior,duplicate:true,...(xp?{xp}:{})});}
   if(rev!==b.expectedRevision)return deny('revision_conflict',409);
   const next=structuredClone(prior),i=b.level-1,when=new Date().toISOString();
   next.ids=[b.eventId,...next.ids].slice(0,50);
   next.recent=[{eventId:b.eventId,mode:b.mode,level:b.level,score:b.score,total:b.total??null,points:b.points,at:when,...(selected===sub&&b.mode==='sudden'?{method:b.method}:{})},...next.recent].slice(0,3);
   if(b.mode==='classic'){
      next.classic[i][b.total]=Math.max(next.classic[i][b.total]??0,b.score);
      if(b.total>=10&&b.score*5>=b.total*4){
         next.progress['sudden'+b.level]=true;
         if(b.level===1)next.progress.level2=true;
         if(b.level===2)next.progress.level3=true;
      }
      if(b.total>=10&&b.score===b.total)next.progress['perfect'+b.level]=true;
      if(next.progress.perfect1&&next.progress.perfect2&&next.progress.perfect3)next.progress.hard=true;
   }else if(b.mode==='hard-challenge')next.hardThree[i]=Math.max(next.hardThree[i]??0,b.score);
   else if(b.mode==='sudden'&&selected===sub){if(!['addBottom','takeTop'].includes(b.method))return deny('invalid_method');next.suddenMethods[b.method][i]=Math.max(next.suddenMethods[b.method][i]??0,b.score);next.sudden[i]=Math.max(next.sudden[i]??0,b.score)}
    else next[b.mode][i]=Math.max(next[b.mode][i]??0,b.score);
   if(b.action==='game-record'&&b.rewards!=null){
     const received=normalizeRewards(b.rewards);
     next.rewards=mergeRewards(next.rewards,received);
   }
   if(b.mode!=='hard-challenge'){
     next.bestPoints=Math.max(next.bestPoints??0,b.points);
     next.topThree=[...next.topThree,b.points].sort((a:number,b:number)=>b-a).slice(0,3);
     const today=belgianDay();
     next.todayBest={day:today,points:Math.max(next.todayBest?.day===today?next.todayBest.points:0,b.points)};
   }
   const payload={state_data:next,schema_version:1,updated_at:when};
   if(current){
      const update=await db.from('connect_states').update({...payload,revision:rev+1})
        .eq('student_id',studentId).eq('app_key',selected).eq('revision',rev).eq('reset_epoch',b.expectedResetEpoch).select('revision').maybeSingle();
      if(update.error)throw Error('db_error');
      if(!update.data)return deny('revision_conflict',409);
      const xp=await refreshXp(studentId,selected);
      return answer({ok:true,revision:update.data.revision,resetEpoch:b.expectedResetEpoch,state:next,...(xp?{xp}:{} )});
   }
   const created=await db.from('connect_states').insert({...payload,student_id:studentId,app_key:selected,revision:1}).select('revision').single();
   if(created.error)return deny(created.error.code==='23505'?'revision_conflict':'db_error',created.error.code==='23505'?409:500);
   const xp=await refreshXp(studentId,selected);
   return answer({ok:true,revision:created.data.revision,resetEpoch:b.expectedResetEpoch,state:next,...(xp?{xp}:{} )});
  }
  return deny('unknown_action',404);
 }catch{return deny('server_error',500)}
});
