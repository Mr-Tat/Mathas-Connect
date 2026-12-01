// Barème validé le 01/12/2026. Un jalon déjà payé reste définitivement acquis.
export const LEVEL_XP=Object.freeze(Object.fromEntries(Object.entries({even:[4,3,3],odd:[4,3,3],mix:[4,3,3],gi1:[8,4],gi2:[10,6],decimal1:[2,2],decimal2:[4,2],decimal3:[6,4],g1:[8,4],g2:[10,6],g3:[16,8]}).map(([k,v])=>[k,Object.freeze(v)])));
export const THRESHOLDS=Object.freeze([5,10,20]);
const RECORD_XP=Object.freeze({integers:Object.freeze([10,10,20]),decimals:Object.freeze([15,15,30])});
export const milestones=k=>LEVEL_XP[k].map((v,i,a)=>[k+':'+(i===a.length-1?'perfect':'pass'+(i+1)),v]);
export const recordMilestones=f=>THRESHOLDS.map((t,i)=>[f+':record:'+t,RECORD_XP[f][i]]);
export const RIGHTS=Object.freeze(Object.fromEntries([...Object.keys(LEVEL_XP).flatMap(milestones),...Object.keys(RECORD_XP).flatMap(recordMilestones)]));
export const XP_MAX=Object.values(RIGHTS).reduce((a,b)=>a+b,0);
const LEGACY=Object.freeze(Object.fromEntries([...['even','odd','mix'].flatMap(k=>[[k+':pass1',8],[k+':pass2',6],[k+':perfect',6]]),...Object.keys(RECORD_XP).flatMap(f=>THRESHOLDS.map(t=>[f+':record:'+t,f==='integers'?16:24]))]));
export const acquired=(rights,key)=>(rights[key]||0)>0;
export function validFirstPathRights(rights){
 return rights!==null&&typeof rights==='object'&&!Array.isArray(rights)&&Object.entries(rights).every(([k,v])=>Object.hasOwn(RIGHTS,k)&&Number.isSafeInteger(v)&&(v===0||v===RIGHTS[k]||v===LEGACY[k]));
}
export function firstPathMax(rights){
 // No retroactive adjustment, including when a previously paid milestone increases.
 return Object.entries(RIGHTS).reduce((sum,[key,max])=>sum+(acquired(rights,key)?rights[key]:max),0);
}
