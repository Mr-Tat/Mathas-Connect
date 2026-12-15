import {APP_KEY,judgeCompletion,judgePedagogicalSummary} from '../../../apps/GRAN-abaque-m-1/connect/completion-contract.mjs';
export const PILOT_CLASS='4bf3400d-a315-4ea4-a2f3-afaca24dc9b9';
const uuid=/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
const integer=value=>Number.isSafeInteger(value)&&value>=0;
const headers={'content-type':'application/json; charset=utf-8','cache-control':'no-store','access-control-allow-origin':'*','access-control-allow-headers':'authorization,apikey,content-type,x-client-info','access-control-allow-methods':'POST,OPTIONS'};
const reply=(data,status=200)=>new Response(JSON.stringify(data),{status,headers});
const deny=(code,status=400)=>reply({ok:false,error:code},status);
const knownErrors=new Set(['pilot_class_required','approved_identity_required','identity_binding_conflict','app_disabled','invalid_result','stale_reset_epoch','revision_conflict','xp_cap','professor_required','not_enrolled','activity_locked','event_id_reused','fictive_profile_required','app_class_not_open','fictive_confirmation_required','teacher_player_required','teacher_authorization_required']);
async function readBody(request){
 const reader=request.body?.getReader();if(!reader)throw Error('invalid_json');
 const chunks=[];let size=0;
 try{
  for(;;){const {done,value}=await reader.read();if(done)break;size+=value.byteLength;if(size>2000000){await reader.cancel();throw Error('payload_too_large');}chunks.push(value);}
 }finally{reader.releaseLock();}
 const bytes=new Uint8Array(size);let offset=0;for(const chunk of chunks){bytes.set(chunk,offset);offset+=chunk.length;}
 try{return JSON.parse(new TextDecoder('utf-8',{fatal:true}).decode(bytes));}catch{throw Error('invalid_json');}
}
export function createAbaqueHandler({auth,db,access='closed',pedagogical=false}){
 return async function handle(request){
  if(request.method==='OPTIONS')return new Response('',{headers});
  if(request.method!=='POST')return deny('method_not_allowed',405);
  // A browser flag/URL/storage cannot enable a production write.
  if(!['pilot','open'].includes(access))return deny('integration_closed',403);
  const token=request.headers.get('authorization')?.match(/^Bearer (\S+)$/i)?.[1];
  if(!token)return deny('authentication_required',401);
  let body;
  try{body=await readBody(request);}catch(error){return deny(error.message,error.message==='payload_too_large'?413:400);}
  if(!body||body.appKey!==APP_KEY||!uuid.test(body.classId)||
   !['load','record','teacher-summary','teacher-reset','teacher-pilot-status','teacher-pilot-approve','teacher-activity-get','teacher-activity-set','teacher-mode-get','teacher-mode-set','teacher-parcours-restart'].includes(body.action))return deny('invalid_request');
  if(access==='pilot'&&body.classId!==PILOT_CLASS)return deny('app_class_not_open',403);
  try{
   const verified=await auth.auth.getUser(token),user=verified.data?.user;
   if(verified.error||!user||!uuid.test(user.id)||typeof user.is_anonymous!=='boolean')return deny('authentication_required',401);
   const teacher=!user.is_anonymous;
   const args={p_actor:user.id,p_class:body.classId};
   let routine;
   if(body.action==='load'){
    if(body.expectedStudentId!=null&&!uuid.test(body.expectedStudentId))return deny('invalid_request');
    routine='connect_abaque_load_v1';args.p_teacher=teacher;args.p_expected=body.expectedStudentId??null;
   }else if(body.action==='record'){
    if(!uuid.test(body.expectedStudentId)||!integer(body.revision)||!integer(body.resetEpoch))return deny('invalid_request');
    if(body.event?.expectedResetEpoch!==body.resetEpoch)return deny('stale_reset_epoch',409);
    let result;try{result=judgeCompletion(body.event);}catch{return deny('invalid_completion');}
    routine='connect_abaque_record_v1';Object.assign(args,{p_teacher:teacher,p_student:body.expectedStudentId,
     p_event:result.eventId,p_revision:body.revision,p_epoch:body.resetEpoch,p_result:result});
    if(pedagogical){routine='connect_abaque_record_pedagogical_v1';try{args.p_pedagogical=judgePedagogicalSummary(body.event);}catch{return deny('invalid_completion')}}
   }else{
    if(!teacher)return deny('professor_required',403);
    if(body.action==='teacher-mode-get'||body.action==='teacher-mode-set'){
     if(body.action==='teacher-mode-get')routine='connect_abaque_class_mode_get_v1';
     else{
      if(!['stage1_only','through_2','all_open','mastery_80','all_open_decimal'].includes(body.mode))return deny('invalid_request');
      if(body.decimalAllowed!==undefined){
       if(typeof body.decimalAllowed!=='boolean'||(body.decimalAllowed&&!['all_open','mastery_80','all_open_decimal'].includes(body.mode)))return deny('invalid_request');
       routine='connect_abaque_class_mode_set_v2';args.p_decimal=body.decimalAllowed;
      }else{
       if(body.mode==='all_open_decimal')return deny('invalid_request');
       routine='connect_abaque_class_mode_set_v1';
      }
      args.p_mode=body.mode;
     }
    }else if(body.action==='teacher-activity-get'||body.action==='teacher-activity-set'){
     if(body.action==='teacher-activity-get')routine='connect_abaque_class_gates_get_v1';
     else{
      if(![2,3].includes(body.activity)||typeof body.allowed!=='boolean')return deny('invalid_request');
      routine='connect_abaque_class_gates_set_v1';args.p_activity=body.activity;args.p_allowed=body.allowed;
     }
    }else if(body.action==='teacher-pilot-status'||body.action==='teacher-pilot-approve'){
     if(body.classId!==PILOT_CLASS)return deny('pilot_class_required',403);
     routine='connect_abaque_pilot_status_v1';
     if(body.action==='teacher-pilot-approve'){
      if(body.fictiveConfirmed!==true||!Array.isArray(body.studentIds)||body.studentIds.length>100||
       !body.studentIds.every(id=>uuid.test(id))||typeof body.includeTeacher!=='boolean'||(!body.studentIds.length&&!body.includeTeacher))return deny('invalid_request');
      routine='connect_abaque_pilot_approve_v1';Object.assign(args,{p_students:body.studentIds,p_include_teacher:body.includeTeacher,p_confirmed:true});
     }
    }else if(body.action==='teacher-parcours-restart'){
     if(body.confirmed!==true||!['student','class'].includes(body.scope)||!['all','activity3'].includes(body.part)||!Array.isArray(body.students)||body.students.length<1||body.students.length>200||(body.scope==='student'&&body.students.length!==1)||body.students.some(s=>!s||!uuid.test(s.studentId)||!integer(s.resetEpoch))||new Set(body.students.map(s=>s.studentId)).size!==body.students.length)return deny('invalid_request');
     if(body.repeatXp!==undefined&&typeof body.repeatXp!=='boolean')return deny('invalid_request');
     routine=body.repeatXp===undefined?'connect_abaque_restart_scope_v1':'connect_abaque_restart_scope_v2';if(body.repeatXp!==undefined)args.p_repeat=body.repeatXp;Object.assign(args,{p_scope:body.scope,p_part:body.part,p_students:body.students.map(s=>({studentId:s.studentId,resetEpoch:s.resetEpoch}))});
    }else if(body.action==='teacher-summary')routine='connect_abaque_teacher_v1';
    else{
     if(!uuid.test(body.studentId)||!integer(body.resetEpoch)||body.repeatXp===true)return deny('invalid_request');
     routine='connect_abaque_restart_v1';args.p_student=body.studentId;args.p_epoch=body.resetEpoch;
    }
   }
   const {data,error}=await db.rpc(routine,args);
   if(error){
    const code=knownErrors.has(error.message)?error.message:'db_error';
    const status=['revision_conflict','stale_reset_epoch','identity_binding_conflict','event_id_reused'].includes(code)?409:
     ['pilot_class_required','approved_identity_required','app_disabled','professor_required','not_enrolled','activity_locked','fictive_profile_required','app_class_not_open','teacher_authorization_required'].includes(code)?403:code==='db_error'?503:400;
    return deny(code,status);
   }
   if(!data||data.ok!==true)return deny('db_error',503);
   // The additive SQL snapshot keeps xp.max=204 for pre-V6 clients.
   // Only the explicit V2 consumer receives the combined maximum.
   const modern=body.clientSchema===2||[6,8].includes(body.event?.version);
   let responseData=data;
   if(['load','record'].includes(body.action)&&data.xp?.baseMax===368){
    if(modern)responseData={...data,xp:{...data.xp,max:368}};
    else responseData={...data,
     activityAccess:{...data.activityAccess,unlockMode:data.activityAccess.unlockMode==='all_open_decimal'?'all_open':data.activityAccess.unlockMode,decimalAllowed:false},
     trophies:data.trophies.filter(k=>!k.startsWith('abaque:decimal:'))};
   }
   if(!modern&&body.action==='teacher-mode-get'&&data.mode==='all_open_decimal')responseData={...data,mode:'all_open',decimalAllowed:false};
   return reply({...responseData,authSubject:user.id,classId:body.classId,status:'approved'});
  }catch{return deny('service_unavailable',503);}
 };
}
