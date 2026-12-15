import {APP_TITLES,normalizeEvidence,deduplicate,summarize,classSummary,indicator,records} from '../../../pedagogical-results-model.mjs';
const dateRE=/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(?:\.\d{1,3})?Z$/;
const uuid=/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
const appAllowed=v=>typeof v==='string'&&Object.hasOwn(APP_TITLES,v);
const optionalFilter=v=>v==null||typeof v==='string'&&v.length>0&&v.length<=80;
const dateValid=v=>v==null||typeof v==='string'&&dateRE.test(v)&&Number.isFinite(Date.parse(v));
const toRow=r=>normalizeEvidence({eventId:r.event_id,studentId:r.student_id,classId:r.class_id,
 appKey:r.app_key,activity:r.activity,level:r.level,mode:r.mode,at:r.at,planned:r.planned,
 attempted:r.attempted,correct:r.correct,score:r.score,points:r.points,success:r.success,failed:r.failed});
const range=500,maximum=10000;
const fields='event_id,student_id,class_id,app_key,activity,level,mode,at,planned,attempted,correct,score,points,success,failed';
const distinct=(rows,k)=>[...new Set(rows.map(r=>r[k]))].sort();
export async function pedagogicalRead({db,body,managed,identity}){
 const teacher=body.action==='teacher-pedagogical';
 if(!teacher&&body.action!=='student-pedagogical')return {status:400,error:'invalid_action'};
 if(!uuid.test(body.classId)||teacher&&!appAllowed(body.appKey)||!teacher&&body.appKey!=null&&!appAllowed(body.appKey)
  ||!dateValid(body.from)||!dateValid(body.to)||body.from&&body.to&&body.from>=body.to||
  !['activity','level','mode'].every(k=>optionalFilter(body[k])))return {status:400,error:'invalid_filter'};
 let people;
 if(teacher){
  if(!await managed())return {status:403,error:'forbidden'};
  const membership=await db.from('connect_enrollments').select('student_id').eq('class_id',body.classId).is('left_at',null).limit(1001);
  if(membership.error||membership.data.length>1000)return {status:503,error:'pedagogical_unavailable'};
  const ids=[...new Set(membership.data.map(m=>m.student_id))];
  if(ids.length){
   const names=await db.from('connect_students').select('id,display_name').in('id',ids).is('archived_at',null).limit(1000);
   if(names.error)return {status:503,error:'pedagogical_unavailable'};
   people=names.data.map(p=>({id:p.id,name:p.display_name}));
  }else people=[];
 }else{
  const id=await identity();if(!id)return {status:403,error:'forbidden'};
  people=[{id}];
 }
 if(!people.length)return {status:200,data:{students:[],options:{activity:[],level:[],mode:[]},classSummary:classSummary([])}};
 const ids=new Set(people.map(p=>p.id)),raw=[];
 // Never read another class or identity in the pupil endpoint, including when a forged studentId is supplied.
 for(let offset=0;offset<=maximum;offset+=range){
  let q=db.from('connect_pedagogical_results_v1').select(fields).eq('class_id',body.classId);
  if(!teacher)q=q.eq('student_id',people[0].id);
  if(body.appKey)q=q.eq('app_key',body.appKey);
  if(body.from)q=q.gte('at',body.from);
  if(body.to)q=q.lt('at',body.to);
  const page=await q.order('at',{ascending:false}).order('event_id').order('student_id').order('app_key').range(offset,offset+range-1);
  if(page.error)return {status:503,error:'pedagogical_unavailable'};
  raw.push(...page.data.filter(x=>ids.has(x.student_id)).map(toRow));
  if(page.data.length<range)break;
  if(offset>=maximum-range)return {status:422,error:'pedagogical_period_too_large'};
 }
 const rows=deduplicate(raw);
 const selected=rows.filter(r=>['activity','level','mode'].every(k=>body[k]==null||r[k]===body[k]));
 const options={activity:distinct(rows,'activity'),level:distinct(rows,'level'),mode:distinct(rows,'mode')};
 const report=(rs)=>({summary:summarize(rs),...records(rs)});
 if(!teacher){
  const apps=Object.keys(APP_TITLES).filter(k=>!body.appKey||body.appKey===k).map(appKey=>({appKey,...report(selected.filter(r=>r.appKey===appKey))}));
  // Own results only; no class mean, names, or pedagogical labels.
  return {status:200,data:{apps,options}};
 }
 const byId=new Map(people.map(p=>[p.id,[]]));
 for(const r of selected)byId.get(r.studentId)?.push(r);
 const students=people.map(p=>{const s=report(byId.get(p.id));return {...p,...s,indicator:indicator(s.summary)};});
 students.sort((a,b)=>a.name.localeCompare(b.name,'fr'));
 return {status:200,data:{students,options,classSummary:classSummary(students.map(s=>s.summary))}};
}
