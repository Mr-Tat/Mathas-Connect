// Modèle commun, sans DOM ni réseau. Les aides sont des catégories EXCLUSIVES.
export const APP_TITLES=Object.freeze({
 'addition-ecrite-simple':'Addition simple','addition-ecrite-multiple':'Addition multiple',
 'soustraction-ecrite-simple':'Soustraction','multiplication-ecrite-simple':'Multiplication simple',
 'melange-calculs-ecrits':'Calculs mélangés','abaque-longueurs':'Abaque','milieu-segment':'La moitié / Milieu'
});
export const NONE='none', UNKNOWN='unknown', UNSPECIFIED='assisted-unknown';
export const HELP_LABELS=Object.freeze({none:'Sans aide',unknown:'Autonomie inconnue',
 'assisted-unknown':'Avec aide (type inconnu)',abaque:'Abaque',virgule:'Virgule',
 'abaque+virgule':'Abaque et virgule',manip:'Manipulation',decomp:'Décomposition',
 'decomp+manip':'Décomposition et manipulation',table:'Table de multiplication',ruler:'Réglette','ruler+hint':'Réglette et indice',hint:'Indice','table+hint':'Tables et indice'});
const count=n=>Number.isSafeInteger(n)&&n>=0;
const totalOf=o=>Object.values(o).reduce((a,b)=>a+b,0);
function counters(o){
 if(!o||typeof o!=='object'||Array.isArray(o))throw Error('invalid_counters');
 const result=Object.create(null);
 for(const [k,v] of Object.entries(o)){
  if(!Object.hasOwn(HELP_LABELS,k)||!count(v))throw Error('invalid_counter');
  if(v)result[k]=v;
 }
 if(!count(totalOf(result)))throw Error('invalid_total');
 return result;
}
export function normalizeEvidence(row){
 if(!row||!Object.hasOwn(APP_TITLES,row.appKey)||typeof row.eventId!=='string'||!row.eventId||
  typeof row.studentId!=='string'||!row.studentId||typeof row.classId!=='string'||!row.classId||
  typeof row.activity!=='string'||typeof row.level!=='string'||typeof row.mode!=='string'||
  !Number.isFinite(Date.parse(row.at))||!count(row.attempted)||row.attempted===0||
  !count(row.correct)||row.correct>row.attempted||!count(row.score)||
  !(row.points===null||count(row.points))||!(row.planned===null||count(row.planned)&&row.planned>=row.attempted))
  throw Error('invalid_evidence');
 const success=counters(row.success),failed=counters(row.failed);
 if(totalOf(success)!==row.correct||totalOf(failed)!==row.attempted-row.correct)throw Error('inconsistent_evidence');
 return {...row,success,failed};
}
export function summarize(rows){
 let attempted=0,correct=0;const success=Object.create(null),failed=Object.create(null);
 for(const row of rows){
  const r=normalizeEvidence(row);attempted+=r.attempted;correct+=r.correct;
  for(const [k,v] of Object.entries(r.success))success[k]=(success[k]||0)+v;
  for(const [k,v] of Object.entries(r.failed))failed[k]=(failed[k]||0)+v;
 }
 if(!count(attempted)||!count(correct))throw Error('invalid_total');
 const unknown=success[UNKNOWN]||0,alone=success[NONE]||0,assisted=correct-alone-unknown;
 const proportions=Object.fromEntries(Object.entries(success).map(([k,v])=>[k,v/attempted]));
 if(attempted)proportions.error=(attempted-correct)/attempted;
 return {attempted,correct,incorrect:attempted-correct,alone,assisted,unknown,success,failed,
  successRate:attempted?correct/attempted:null,autonomyRate:attempted&&!unknown?alone/attempted:null,
  knownAloneRate:attempted?alone/attempted:null,proportions};
}
// Une voix par élève ayant répondu, quelle que soit sa quantité d'exercices.
export function classSummary(individuals){
 const valid=individuals.filter(x=>x.attempted>0),n=valid.length;
 const proportions=Object.create(null);
 for(const x of valid)for(const [k,v] of Object.entries(x.proportions))proportions[k]=(proportions[k]||0)+v/n;
 return {students:n,enrolled:individuals.length,proportions,
  successRate:n?valid.reduce((s,x)=>s+x.successRate,0)/n:null,
  autonomyRate:n&&valid.every(x=>x.autonomyRate!==null)?valid.reduce((s,x)=>s+x.autonomyRate,0)/n:null,
  knownAloneRate:n?valid.reduce((s,x)=>s+x.knownAloneRate,0)/n:null};
}
// Seuils indicatifs, jamais une étiquette personnelle. L'historique inconnu ne vaut pas sans aide.
export function indicator(s){
 if(s.attempted<20)return 'Données insuffisantes';
 if(s.successRate<0.6)return 'À accompagner';
 if(s.unknown)return 'Autonomie à préciser';
 if(s.successRate>=0.9&&s.autonomyRate>=0.8)return 'Très bonne maîtrise';
 if(s.successRate>=0.75&&s.assisted/s.correct>=0.25)return 'Réussite avec aide';
 if(s.successRate>=0.75)return 'Bonne maîtrise';
 return 'À accompagner';
}
// Comparaison uniquement à app, activité, niveau, mode et format identiques.
export function comparableKey(r){return JSON.stringify([r.appKey,r.activity,r.level,r.mode,r.planned??'record']);}
export function deduplicate(rows){
 const seen=new Map();
 for(const input of rows){
  const r=normalizeEvidence(input),key=JSON.stringify([r.classId,r.studentId,r.appKey,r.eventId]);
  if(seen.has(key)){
   const old=seen.get(key);
   if(JSON.stringify(old)!==JSON.stringify(r))throw Error('event_collision');
  }else seen.set(key,r);
 }
 return [...seen.values()];
}
export function records(rows){
 const recent=deduplicate(rows).sort((a,b)=>Date.parse(b.at)-Date.parse(a.at)||a.eventId.localeCompare(b.eventId));
 const groups=new Map();
 for(const r of recent){
  const k=comparableKey(r);if(!groups.has(k))groups.set(k,[]);groups.get(k).push(r);
 }
 const scoreOrder=(a,b)=>b.score-a.score||(b.points??0)-(a.points??0)||Date.parse(b.at)-Date.parse(a.at);
 return {last:recent[0]??null,recent:recent.slice(0,5),groups:[...groups.values()].map(g=>({
  reference:g[0],best:[...g].sort(scoreOrder)[0],
  bestAlone:g.filter(r=>!r.success[UNKNOWN]&&!r.success[UNSPECIFIED]&&Object.keys(r.success).every(k=>k===NONE)&&Object.keys(r.failed).every(k=>k===NONE)).sort(scoreOrder)[0]??null
 }))};
}
