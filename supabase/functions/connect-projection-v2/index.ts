import {createClient} from 'npm:@supabase/supabase-js@2.95.0';
import {buildProjectionExploits,EXPLOIT_WINDOW_HOURS} from './exploits.mjs';
import {summarizeCompletedGames} from './percentages.mjs';
import {brusselsDaySearchWindow,summarizeDailyPublishedScores,publishedScoreKey} from './daily-scores.mjs';

// Teacher-only Projection V2 API. Every read and write checks verified JWT,
// teacher status, and class-specific management permissions.
// Password is checked by Supabase Auth, never persisted or logged.
const url=Deno.env.get('SUPABASE_URL')!;
const anon=Deno.env.get('SUPABASE_ANON_KEY')!;
const secret=Deno.env.get('SUPABASE_'+'SERVICE_ROLE_KEY')!;
const db=createClient(url,secret,{auth:{persistSession:false,autoRefreshToken:false}});
const headers={'content-type':'application/json','cache-control':'no-store','access-control-allow-origin':'*',
 'access-control-allow-headers':'authorization,apikey,content-type','access-control-allow-methods':'POST,OPTIONS'};
const respond=(body:object,status=200)=>new Response(JSON.stringify(body),{status,headers});
const deny=(code:string,status=400)=>respond({ok:false,error:code},status);
const uuid=(s:unknown)=>typeof s==='string'&&/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(s);
const keys=['addition-ecrite-simple','multiplication-ecrite-simple','soustraction-ecrite-simple',
 'addition-ecrite-multiple','melange-calculs-ecrits','abaque-longueurs','milieu-segment'];
const percentageKeys=keys.filter(k=>!['abaque-longueurs','milieu-segment'].includes(k));
const allowKey=(k:unknown)=>typeof k==='string'&&keys.includes(k);
const distinct=(x:string[])=>[...new Set(x)];
const classOptions=(o:any)=>o&&typeof o==='object'&&!Array.isArray(o)&&
 Array.isArray(o.scoreApps)&&o.scoreApps.length<=keys.length&&o.scoreApps.every(allowKey)&&
 Array.isArray(o.percentageApps)&&o.percentageApps.length<=percentageKeys.length&&o.percentageApps.every((k:unknown)=>typeof k==='string'&&percentageKeys.includes(k))&&
 Array.isArray(o.comparisons)&&o.comparisons.length<=4&&o.comparisons.every(uuid)&&
 (o.comparisonDisplay===undefined||(Array.isArray(o.comparisonDisplay)&&o.comparisonDisplay.length<=4&&
   o.comparisonDisplay.every((v:any)=>v&&uuid(v.classId)&&typeof v.score==='boolean'&&
     typeof v.percentage==='boolean'&&(v.score||v.percentage))))&&
 Number.isInteger(o.rotationSeconds)&&o.rotationSeconds>=30&&o.rotationSeconds<=180;

async function records(query:any){
 const {data,error}=await query;
 if(error)throw Error('database_read');
 return data??[];
}
async function ownClasses(teacherId:string,ids:string[]){
 if(!ids.length||ids.length>5||ids.some(id=>!uuid(id)))return false;
 const allowed=await records(db.from('connect_class_permissions').select('class_id')
  .eq('teacher_id',teacherId).eq('can_manage',true).in('class_id',ids).limit(10));
 return ids.every(id=>allowed.some((p:any)=>p.class_id===id));
}
async function checkPassword(email:string,password:string,teacherId:string){
 // No side effects on the professor's browser session: ephemeral Auth client.
 const ephemeral=createClient(url,anon,{auth:{persistSession:false,autoRefreshToken:false}});
 const {data,error}=await ephemeral.auth.signInWithPassword({email,password});
 return !error&&data.user?.id===teacherId&&data.user?.is_anonymous!==true;
}

Deno.serve(async(req:Request)=>{
 if(req.method==='OPTIONS')return new Response('',{headers});
 if(req.method!=='POST')return deny('method',405);
 const token=req.headers.get('authorization')?.match(/^Bearer (\S+)$/i)?.[1];
 if(!token)return deny('auth',401);
 const client=createClient(url,anon,{auth:{persistSession:false,autoRefreshToken:false}});
 const {data:{user},error}=await client.auth.getUser(token);
 if(error||!user)return deny('auth',401);
 const raw=await req.text();
 if(raw.length>15000)return deny('too_large',413);
 let b:any;try{b=JSON.parse(raw)}catch{return deny('json',400)}
 if(!b||typeof b!=='object'||Array.isArray(b)||!uuid(b.classId))return deny('class',400);
 try{
  // Pupil score publication is a separate, explicit opt-in. A stored
  // game result or general projection enrollment never implies submission.
  if(b.action==='student-share-score'||b.action==='student-score-history'){
   // La moitié uses its own certified, class-bound consent endpoint; never the generic fallback.
   if(b.appKey==='milieu-segment')return deny('use_milieu_certified_endpoint',400);
   if(!allowKey(b.appKey)||(b.action==='student-share-score'&&!uuid(b.eventId)))
    return deny('invalid_score_event',400);
   let studentId:string|null=null;
   if(user.is_anonymous){
    const approved=await records(db.from('connect_devices').select('student_id')
      .eq('auth_user_id',user.id).eq('state','approved').limit(1));
    studentId=approved[0]?.student_id??null;
   }else{
    const player=await records(db.from('connect_teacher_players').select('student_id')
      .eq('teacher_id',user.id).limit(1));
    studentId=player[0]?.student_id??null;
    if(!await ownClasses(user.id,[b.classId]))studentId=null;
   }
   if(!studentId)return deny('player_not_approved',403);
   // A loaded Mixed iframe must not read or share a newly reassigned pupil's score.
   // Older clients remain compatible; new Mixed clients bind both projection calls.
   if(b.appKey==='melange-calculs-ecrits'&&b.expectedStudentId!==undefined&&(!uuid(b.expectedStudentId)||studentId!==b.expectedStudentId))return deny('identity_changed',409);
   const active=await records(db.from('connect_students').select('id')
      .eq('id',studentId).is('archived_at',null).limit(1));
   if(!active.length)return deny('player_not_active',403);
   if(user.is_anonymous){
    const member=await records(db.from('connect_enrollments').select('id')
      .eq('student_id',studentId).eq('class_id',b.classId).is('left_at',null).limit(1));
    if(!member.length)return deny('wrong_class',403);
   }
   // Deux additions scolaires : historique privé du joueur et records officiels,
   // indépendamment du mode Classique / 3 vies / Mort subite / HARD.
   const addition=['addition-ecrite-simple','addition-ecrite-multiple'].includes(b.appKey);
   const multiplication=b.appKey==='multiplication-ecrite-simple';
   const subtraction=b.appKey==='soustraction-ecrite-simple';
   const mixed=b.appKey==='melange-calculs-ecrits';
   const abaque=b.appKey==='abaque-longueurs';
   const certified=addition||multiplication||subtraction||mixed||abaque;
   if(abaque&&b.abaqueRoute!==undefined&&!['classic','decimal'].includes(b.abaqueRoute))return deny('invalid_route',400);
   if(b.action==='student-score-history'){
    if(!certified)return deny('unsupported_score_history',400);
    const {data,error}=await db.rpc(abaque?(b.abaqueRoute==='decimal'?'connect_projection_abaque_summary_v2':'connect_projection_abaque_summary_v1')
     :mixed?'connect_projection_mixed_verified_summary_v1'
     :multiplication?'connect_projection_mul_verified_summary_v1'
     :subtraction?'connect_projection_sub_verified_summary_v1'
     :'connect_projection_addition_score_summary_v1',{
     p_student:studentId,p_class:b.classId,p_app:b.appKey,...(abaque&&b.abaqueRoute==='decimal'?{p_route:'decimal'}:{})
    });
    if(error||data?.ok!==true)throw Error('score_summary_unavailable');
    return respond(data);
   }
   if(certified){
    // Multiplication n'accepte QUE des événements issus de preuves consommées.
    // Le verrou sur l'élève et la comparaison des points sont atomiques en SQL.
    // Un ancien score, un score égal ou un événement non prouvé ne passent jamais.
    const {data,error}=await db.rpc(abaque?'connect_projection_abaque_share_v1'
     :mixed?'connect_projection_mixed_share_improved_v1'
     :multiplication?'connect_projection_mul_share_improved_v1'
     :subtraction?'connect_projection_sub_share_improved_v1'
     :'connect_projection_share_improved_addition_v1',{
     p_student:studentId,p_class:b.classId,p_app:b.appKey,p_event:b.eventId
    });
    if(error)throw Error('score_share_unavailable');
    if(data?.ok!==true){
     const reason=['not_improved','score_reset','event_not_found'].includes(data?.error)
      ?data.error:'invalid_score_event';
     return deny(reason,reason==='event_not_found'?404:409);
    }
    return respond(data);
   }
   // Les trois autres jeux conservent leur circuit existant.
   const {error:insertError}=await db.from('connect_projection_score_consents')
     .upsert({student_id:studentId,class_id:b.classId,app_key:b.appKey,event_id:b.eventId},
       {onConflict:'student_id,app_key,event_id',ignoreDuplicates:true});
   if(insertError)throw Error('consent_write');
   return respond({ok:true,consentRecorded:true});
  }
  if(user.is_anonymous)return deny('teacher_only',403);
  const [teacher,principal]=await Promise.all([
   records(db.from('connect_teachers').select('auth_user_id').eq('auth_user_id',user.id).limit(1)),
   ownClasses(user.id,[b.classId])
  ]);
  if(!teacher.length||!principal)return deny('forbidden',403);
  if(b.action==='teacher-load'){
   if(b.abaqueRoute!==undefined&&!['classic','decimal'].includes(b.abaqueRoute))return deny('invalid_route',400);
   const abaqueRoute=b.abaqueRoute==='decimal'?'decimal':'classic';
   const matchingAbaqueRoute=(e:any)=>e.app_key!=='abaque-longueurs'||(String(e.game_mode||'').startsWith('decimal:')===(abaqueRoute==='decimal'));
   const comparisons=Array.isArray(b.comparisons)?b.comparisons:[];
   if(comparisons.length>4||comparisons.some((id:any)=>!uuid(id)))return deny('comparisons',400);
   const classIds=distinct([b.classId,...comparisons]);
   if(!await ownClasses(user.id,classIds))return deny('forbidden',403);
   const [classRows,memberRows,periodRows,settingsRows,teacherPlayerRows]=await Promise.all([
    records(db.from('connect_classes').select('id,name').in('id',classIds).limit(8)),
    records(db.from('connect_enrollments').select('student_id,class_id').in('class_id',classIds).is('left_at',null).limit(250)),
    records(db.from('connect_projection_score_periods').select('class_id,app_key,score_since').in('class_id',classIds).limit(100)),
    records(db.from('connect_projection_settings').select('class_id,options').in('class_id',classIds).limit(8)),
    records(db.from('connect_teacher_players').select('student_id').eq('teacher_id',user.id).limit(1))
   ]);
   const memberIds=distinct(memberRows.map((m:any)=>m.student_id));
   const [profiles,badges]=await Promise.all([
    memberIds.length?records(db.from('connect_students')
     .select('id,display_name,public_alias,projection_opt_in,avatar_kind,avatar_value,avatar_color,archived_at')
     .in('id',memberIds).is('archived_at',null).limit(250)):Promise.resolve([]),
    memberIds.length?db.rpc('connect_projection_player_badges_v1',{p_students:memberIds}).then((x:any)=>{
     if(x.error)throw Error('badges_unavailable');return x.data??[];
    }):Promise.resolve([])
   ]);
   const profileMap=new Map(profiles.map((p:any)=>[p.id,p]));
   const badgeMap=new Map(badges.map((p:any)=>[p.student_id,p]));
   const teacherId=teacherPlayerRows[0]?.student_id??null;
   const bestByClass=new Map();
   await Promise.all(classIds.map(async id=>{
    const {data,error}=await db.rpc(abaqueRoute==='decimal'?'connect_projection_best_scores_v2':'connect_projection_best_scores_v1',{p_class:id,...(abaqueRoute==='decimal'?{p_abaque_route:abaqueRoute}:{})});
    if(error)throw Error('best_scores_unavailable');
    bestByClass.set(id,data??[]);
   }));
   // Independent daily board: only explicit, matching publication consents.
   // Never derive a projected score from stored (but unpublished) class work.
   // The legacy best-score RPC, reset period and student-share-score action
   // remain completely unchanged and continue to power "Meilleur score".
   const dailyWindow=brusselsDaySearchWindow();
   let todayStatus='available';
   let dailyBest=new Map<string,number>();
   try{
    const dailyEvents:any[]=[];
    if(memberIds.length){
     const pageSize=800,maxPages=12;
     for(let page=0;page<maxPages;page++){
      const rows=await records(db.from('connect_projection_score_events')
       .select('student_id,class_id,app_key,event_id,game_mode,game_score,game_points,played_at,captured_at')
       .in('class_id',classIds).in('student_id',memberIds).in('app_key',keys)
       .gte('played_at',dailyWindow.start).lt('played_at',dailyWindow.end)
       .order('played_at',{ascending:false}).order('event_id',{ascending:false})
       .range(page*pageSize,(page+1)*pageSize-1));
      dailyEvents.push(...rows);
      if(rows.length<pageSize)break;
      if(page===maxPages-1)throw Error('daily_event_limit');
     }
    }
    const shared:any[]=[];
    const eventIds=distinct(dailyEvents.map(e=>e.event_id));
    for(let i=0;i<eventIds.length;i+=150){
     shared.push(...await records(db.from('connect_projection_score_consents')
      .select('student_id,class_id,app_key,event_id')
      .in('event_id',eventIds.slice(i,i+150)).in('class_id',classIds).limit(300)));
    }
    dailyBest=summarizeDailyPublishedScores({
     events:dailyEvents.filter(matchingAbaqueRoute),consents:shared,periods:periodRows,nowMs:Date.now()
    });
   }catch{
    // Never silently pass a partial or unverified list off as today's scores.
    // The historical board is still fully usable if this secondary query fails.
    todayStatus='unavailable';
   }
   // Exact counts of attempted/correct exercises from COMPLETE Classique games
   // only. Never infer incomplete sessions from unplayed question totals.
   // SQL accepts class IDs but is executable solely by service_role; teacher
   // ownership for all compared classes has been checked above.
   let completedRows:any[]|null=null;
   try{
    const {data:rows,error}=await db.rpc('connect_projection_completed_attempt_counts_v1',
     {p_classes:classIds});
    if(!error&&Array.isArray(rows))completedRows=rows;
   }catch{/* Percentage failure must not prevent scores or exploits. */}
   const selectedPct=settingsRows.find((row:any)=>row.class_id===b.classId)?.options?.percentageApps;
   const globalPercentApps=Array.isArray(selectedPct)?selectedPct.filter(k=>percentageKeys.includes(k)):percentageKeys;
   const showTeacher=b.showTeacher===true;
   const classes=classRows.filter((row:any)=>classIds.includes(row.id)).map((row:any)=>{
    const members=memberRows.filter((m:any)=>m.class_id===row.id).map((m:any)=>m.student_id);
    const best=bestByClass.get(row.id)??[];
    const membersSet=new Set(members);
    const totals=keys.map(appKey=>({appKey,
     bestSum:best.filter((x:any)=>x.app_key===appKey&&membersSet.has(x.student_id))
      .reduce((sum:number,x:any)=>sum+Math.max(0,Number(x.best_score)||0),0),
     todaySum:best.filter((x:any)=>x.app_key===appKey&&membersSet.has(x.student_id))
      .reduce((sum:number,x:any)=>sum+
       Math.max(0,dailyBest.get(publishedScoreKey(row.id,x.student_id,appKey))??0),0)}));
    const students=members.map((id:string)=>{
     const p:any=profileMap.get(id);
     if(!p)return null;
     const approvedScore=best.some((x:any)=>x.student_id===id);
     if(!(p.projection_opt_in===true||approvedScore||(showTeacher&&id===teacherId)))return null;
     if(id===teacherId&&!showTeacher)return null;
     const bd:any=badgeMap.get(id);
     // Only approved public display aliases, never private last names of non-opted students.
     const name=String(p.public_alias||p.display_name||'Élève').slice(0,80);
     return {id,name,level:bd?.level??null,trophies:bd?.trophies??0,
      // Same consent filter as the name and scores: no avatar for an
      // unapproved pupil, archived profile or excluded teacher player.
      avatar:{kind:p.avatar_kind||'letter',value:p.avatar_value||null,color:p.avatar_color||'transparent'},
      isTeacher:id===teacherId,scores:best.filter((x:any)=>x.student_id===id&&membersSet.has(id))
       .map((x:any)=>({appKey:x.app_key,bestScore:x.best_score,at:x.best_event_at,
        todayScore:dailyBest.get(publishedScoreKey(row.id,id,x.app_key))??null}))};
    }).filter(Boolean);
    const percentages=completedRows===null?null:summarizeCompletedGames(completedRows,
     {classId:row.id,appKeys:keys,globalKeys:globalPercentApps});
    return {classId:row.id,name:row.name,students,enrolled:members.length,totals,
     scorePeriods:periodRows.filter((p:any)=>p.class_id===row.id).map((p:any)=>({appKey:p.app_key,since:p.score_since})),
     options:settingsRows.find((p:any)=>p.class_id===row.id)?.options??null,
     percentages,percentageStatus:percentages?'completed_games_only':'exercise_telemetry_not_yet_available'};
   });
   // Recent, server-confirmed exploits of the primary class, published only
   // under names allowed for that app. Failures cannot block the leaderboard.
   let exploits:any[]=[];
   let exploitsStatus='available';
   const primaryMembers=distinct(memberRows.filter((m:any)=>m.class_id===b.classId)
     .map((m:any)=>m.student_id));
   if(primaryMembers.length){
    try{
     const since=new Date(Date.now()-EXPLOIT_WINDOW_HOURS*3600000).toISOString();
     const [trophies,scoreEvents]=await Promise.all([
      records(db.from('connect_trophy_achievements')
       .select('student_id,app_key,trophy_key,achieved_at')
       .in('student_id',primaryMembers).in('app_key',keys)
       .gte('achieved_at',since).order('achieved_at',{ascending:false}).limit(120)),
      records(db.from('connect_projection_score_events')
       .select('student_id,class_id,app_key,event_id,game_mode,game_score,game_total,game_points,played_at,captured_at')
       .eq('class_id',b.classId).in('student_id',primaryMembers).in('app_key',keys)
       .gte('played_at',since).order('played_at',{ascending:false}).limit(140))
     ]);
     const consents=scoreEvents.length?await records(db.from('connect_projection_score_consents')
      .select('student_id,class_id,app_key,event_id')
      .eq('class_id',b.classId).in('event_id',distinct(scoreEvents.map((e:any)=>e.event_id)))
      .limit(140)):[];
     const roster=(classes.find((c:any)=>c.classId===b.classId)?.students||[])
      .map((s:any)=>({...s,projectionOptIn:(profileMap.get(s.id) as any)?.projection_opt_in===true}));
     exploits=buildProjectionExploits({classId:b.classId,roster,trophies:trophies.filter((t:any)=>t.app_key!=='abaque-longueurs'||(String(t.trophy_key).startsWith('abaque:decimal:')===(abaqueRoute==='decimal'))),
      scoreEvents:scoreEvents.filter(matchingAbaqueRoute),consents,scorePeriods:periodRows,nowMs:Date.now()});
    }catch{exploitsStatus='unavailable';}
   }
   return respond({ok:true,classes,appKeys:keys,exploits,exploitsStatus,abaqueRoute,
    todayDate:dailyWindow.day,todayStatus});
  }
  if(b.action==='teacher-save-options'){
   if(!classOptions(b.options))return deny('invalid_options',400);
   const opts=b.options;
   if(new Set(opts.scoreApps).size!==opts.scoreApps.length
      ||new Set(opts.percentageApps).size!==opts.percentageApps.length
      ||new Set(opts.comparisons).size!==opts.comparisons.length
      ||opts.comparisons.includes(b.classId))return deny('duplicate_options',400);
   const comparisonDisplay=(Array.isArray(opts.comparisonDisplay)?opts.comparisonDisplay:
     opts.comparisons.map((id:string)=>({classId:id,score:true,percentage:true})))
     .map((v:any)=>({classId:v.classId,score:v.score,percentage:v.percentage}));
   const selectedClasses=comparisonDisplay.map((v:any)=>v.classId);
   if(new Set(selectedClasses).size!==selectedClasses.length
      ||selectedClasses.some((id:string)=>id===b.classId)
      ||JSON.stringify([...selectedClasses].sort())!==JSON.stringify([...opts.comparisons].sort()))
       return deny('invalid_comparison_options',400);
   if(selectedClasses.length&&!await ownClasses(user.id,selectedClasses))return deny('forbidden',403);
   const options={scoreApps:opts.scoreApps,percentageApps:opts.percentageApps,
    comparisons:selectedClasses,comparisonDisplay,rotationSeconds:opts.rotationSeconds};
   const {error}=await db.from('connect_projection_settings').upsert({
    class_id:b.classId,options,updated_at:new Date().toISOString(),updated_by:user.id
   },{onConflict:'class_id'});
   if(error)throw Error('settings_write');
   return respond({ok:true,options});
  }
  if(b.action==='teacher-reset-score'){
   if(!allowKey(b.appKey)||typeof b.password!=='string'||b.password.length<1||b.password.length>160
      ||typeof user.email!=='string'||!user.email)return deny('invalid_reset',400);
   if(!await checkPassword(user.email,b.password,user.id))return deny('password_refused',403);
   const {data,error}=await db.rpc('connect_projection_reset_score_v1',{
    p_class:b.classId,p_app:b.appKey,p_teacher:user.id
   });
   if(error)throw Error('reset_failed');
   return respond({ok:true,classId:b.classId,appKey:b.appKey,scoreSince:data});
  }
  return deny('action',400);
 }catch{
  // Never log request payload: it may contain a professor password.
  return deny('temporarily_unavailable',503);
 }
});
