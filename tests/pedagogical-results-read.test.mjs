import test from 'node:test';
import assert from 'node:assert/strict';
import {pedagogicalRead} from '../supabase/functions/connect-results/pedagogical-read.mjs';
const classId='4bf3400d-a315-4ea4-a2f3-afaca24dc9b9',appKey='abaque-longueurs';
const event=(id,student,cls=classId)=>({event_id:id,student_id:student,class_id:cls,app_key:appKey,activity:'conversions',level:'classic',mode:'one',at:'2026-12-15T08:00:00Z',planned:4,attempted:4,correct:3,score:3,points:9,success:{none:2,abaque:1},failed:{none:1}});
const tables={connect_enrollments:[{student_id:'a',class_id:classId,left_at:null},{student_id:'b',class_id:classId,left_at:null},{student_id:'archived',class_id:classId,left_at:null}],
 connect_students:[{id:'a',display_name:'Alice',archived_at:null},{id:'b',display_name:'Béatrice',archived_at:null},{id:'archived',display_name:'Archive',archived_at:'2026-12-01'}],
 connect_pedagogical_results_v1:[event('a1','a'),event('b1','b'),event('c1','a','other'),event('x1','archived')]};
function dbFixture(){
 const queries=[];
 return {queries,from(table){
  let rows=[...tables[table]],q={};
  queries.push({table,filters:[]});const log=queries.at(-1);
  q.select=()=>q;q.eq=(k,v)=>{log.filters.push([k,v]);rows=rows.filter(r=>r[k]===v);return q};
  q.is=q.eq;q.in=(k,v)=>{rows=rows.filter(r=>v.includes(r[k]));return q};
  q.order=()=>q;q.limit=n=>{rows=rows.slice(0,n);return q};
  q.range=(a,b)=>{rows=rows.slice(a,b+1);return q};
  q.gte=(k,v)=>{rows=rows.filter(r=>r[k]>=v);return q};
  q.lt=(k,v)=>{rows=rows.filter(r=>r[k]<v);return q};
  q.then=resolve=>resolve({data:rows,error:null});return q;
 }};
}
test('professeur interdit sans droit de gestion, aucune requête de données',async()=>{
 const db=dbFixture(),r=await pedagogicalRead({db,body:{action:'teacher-pedagogical',classId,appKey},managed:async()=>false,identity:async()=>null});
 assert.equal(r.status,403);assert.equal(db.queries.length,0);
});
test('élève: identité serveur, autre élève et autre classe non accessibles',async()=>{
 const db=dbFixture(),r=await pedagogicalRead({db,body:{action:'student-pedagogical',classId,appKey,studentId:'b'},managed:async()=>false,identity:async()=>'a'});
 assert.equal(r.status,200);assert.equal(r.data.apps[0].summary.attempted,4);
 assert.equal(r.data.apps[0].last.studentId,'a');assert.ok(!('students' in r.data));assert.ok(!('classSummary' in r.data));
 assert.deepEqual(db.queries[0].filters,[['class_id',classId],['student_id','a'],['app_key',appKey]]);
});
test('identité élève révoquée: aucune requête de données',async()=>{
 const db=dbFixture(),r=await pedagogicalRead({db,body:{action:'student-pedagogical',classId,appKey},managed:async()=>false,identity:async()=>null});
 assert.equal(r.status,403);assert.equal(db.queries.length,0);
});
test('professeur: élèves actifs de sa classe, moyenne non pondérée',async()=>{
 const db=dbFixture(),r=await pedagogicalRead({db,body:{action:'teacher-pedagogical',classId,appKey},managed:async()=>true,identity:async()=>null});
 assert.equal(r.status,200);assert.equal(r.data.students.length,2);
 assert.equal(r.data.classSummary.students,2);assert.equal(r.data.classSummary.successRate,.75);
 assert.equal(r.data.students[0].summary.attempted,4);
});
test('filtres et absence de données',async()=>{
 const db=dbFixture(),r=await pedagogicalRead({db,body:{action:'teacher-pedagogical',classId,appKey,mode:'sudden'},managed:async()=>true,identity:async()=>null});
 assert.equal(r.data.students.length,2);assert.equal(r.data.classSummary.students,0);
 assert.equal(r.data.classSummary.successRate,null);assert.deepEqual(r.data.options.mode,['one']);
});
