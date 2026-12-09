/* Minimal hooks around the preserved engine. No network and no XP calculation. */
(()=>{
 let sink=null,current=null,page=null,epoch=()=>null;
 function finish(completed){
  if(!current||current.sent||!current.tasks?.length&&['lives','sudden'].includes(current.kind))return;
  const master=window.MATHAS_PROGRESS.practice;
  if(!completed&&!['lives','sudden'].includes(current.kind)){current=null;return;}
  const event={...current,completed,master,...(!completed?{abandoned:true}:{})};
  delete event.sent;delete event.prefixSuccesses;current.sent=true;
  if(!master)sink?.(event);
 }
 window.MATHAS_ABAQUE_PROOF=Object.freeze({
  configure(callback,getEpoch){sink=callback;epoch=getEpoch;},
  start(kind){
   const conversion=['one','three','five','lives','sudden'].includes(kind);
   const decimal=window.MATHAS_PROGRESS.decimalRoute===true&&conversion;
   current=sink?{version:decimal?8:conversion?7:5,...(decimal?{route:'decimal'}:{}),eventId:crypto.randomUUID(),expectedResetEpoch:epoch(),kind,units:[],images:[],tasks:[],prefixSuccesses:0,sent:false}:null;
   page=null;
  },
  units(positions){if(current&&!current.units.length)current.units=['km','m','cm','mm'].map(unit=>({unit,placed:positions[unit]}));},
  images(items,positions){if(current){current.images=items.map(item=>({image:item.id,placed:positions[item.id]}));finish(true);}},
  moves(tasks,answers,done){
   if(current){current.tasks.push(...tasks.map(([from,to],i)=>({from,to,answer:answers[i]})));if(done)finish(true);}
  },
  first(series){
   if(current&&!page)page=series.map(task=>({from:task.from,to:task.to,source:task.source,answer:current.version===8?String(task.answer):Number(task.answer),manip:task.usedManip,units:task.usedUnits}));
  },
  page(series){
   if(!current||!page)return;
   for(let i=0;i<series.length;i++)if(current.kind!=='lives'&&current.kind!=='sudden'){
    // V7/V8 : seule l'aide au premier essai peut coûter des points ou des XP.
    if(['corrected','badFinal'].includes(series[i].status))page[i].correctedAnswer=current.version===8?String(series[i].answer):Number(series[i].answer);
   }
   if(current.kind==='lives'||current.kind==='sudden'){
    for(let i=0;i<series.length;i++){
     const good=series[i].status==='good';
     if(current.prefixSuccesses<10){current.tasks.push(page[i]);if(good)current.prefixSuccesses++;}
     else{
      current.tailAidSegments??=[{counts:[0,0,0,0],error:null}];
      const tail=current.tailAidSegments.at(-1),mask=Number(page[i].manip)+2*Number(page[i].units);
      if(good)tail.counts[mask]++;else{tail.error=mask;current.tailAidSegments.push({counts:[0,0,0,0],error:null});}
     }
    }
   }else current.tasks.push(...page);
   page=null;
  },
  complete(){finish(true);},
  cancel(){if(current)current.sent=true;},
  abandon(){finish(false);},
 });
 document.getElementById('homeBtn').addEventListener('click',()=>finish(false));
 window.addEventListener('pagehide',()=>finish(false));
})();
