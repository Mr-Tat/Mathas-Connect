import {APP_TITLES,HELP_LABELS} from './pedagogical-results-model.mjs';
const el=(tag,text,cls)=>{const n=document.createElement(tag);if(text!=null)n.textContent=text;if(cls)n.className=cls;return n};
const pct=n=>n==null?'—':Math.round(n*100)+' %';
const labels={...HELP_LABELS,error:'Réponse incorrecte'};
const colors={none:'#16834b',abaque:'#e9b93c',virgule:'#e78836','abaque+virgule':'#7955af',manip:'#e9b93c',decomp:'#e78836','decomp+manip':'#7955af',table:'#e9b93c',ruler:'#e78836','ruler+hint':'#7955af',hint:'#e78836','table+hint':'#7955af','assisted-unknown':'#c6a346',unknown:'#87919a',error:'#c94a45'};
const order=['none','abaque','manip','table','ruler','ruler+hint','hint','virgule','decomp','abaque+virgule','decomp+manip','table+hint','assisted-unknown','unknown','error'];
const modes={classic:'Classique',one:'1 page',three:'3 pages',five:'5 pages',sudden:'Mort subite',lives:'3 vies','three-lives':'3 vies',hard:'HARD','hard-three-lives':'HARD · 3 vies',build:'Construction',moves:'Déplacements'};
const activities={conversions:'Conversions',construction:'Construction',deplacements:'Déplacements','calcul-pose':'Calcul posé',even:'Moitié de nombres pairs',mix:'Pairs et impairs',gi2:'Milieu entier',g3:'Milieu décimal',decimal2:'Moitié décimale',decimal3:'Moitié décimale'};
const ops={add:'Addition',sub:'Soustraction',mul:'Multiplication'};
function fieldLabel(key,value){
 if(key==='mode')return modes[value]||value;
 if(key==='activity')return activities[value]||value.split('+').map(v=>ops[v]||v).join(' + ');
 if(key==='level')return /^\d+$/.test(value)?'Niveau '+value:({native:'Niveau de l’activité',classic:'Entiers',decimal:'Décimaux'}[value]||value);
 return value;
}
const descriptor=r=>[fieldLabel('activity',r.activity),fieldLabel('level',r.level),fieldLabel('mode',r.mode),r.planned!=null?r.planned+' questions':null].filter(Boolean).join(' · ');
const date=r=>Number.isFinite(Date.parse(r.at))?new Date(r.at).toLocaleString('fr-BE',{day:'2-digit',month:'2-digit',hour:'2-digit',minute:'2-digit',timeZone:'Europe/Brussels'}):'—';
const resultText=r=>r? r.correct+'/'+r.attempted+' réussies'+(r.points!=null?' · '+r.points+' pts':''):'—';
function bar(summary,pupil=false){
 const p=summary.proportions||{},root=el('div',null,'pedag-bar');
 if(!Object.values(p).some(Boolean)){root.classList.add('pedag-empty');root.textContent='Pas encore de données';return root}
 const values=pupil?{none:p.none||0,'assisted-unknown':Object.entries(p).filter(([k])=>!['none','error','unknown'].includes(k)).reduce((s,[,v])=>s+v,0),unknown:p.unknown||0,error:p.error||0}:p;
 for(const key of order){
  const v=values[key];if(!v)continue;
  const item=el('span');item.style.flexGrow=String(v);item.style.background=colors[key];item.title=(pupil&&key==='assisted-unknown'?'Avec aide':labels[key])+': '+pct(v);root.append(item);
 }
 root.setAttribute('role','img');root.setAttribute('aria-label',Object.entries(values).filter(([,v])=>v).map(([k,v])=>(pupil&&k==='assisted-unknown'?'Avec aide':labels[k])+': '+pct(v)).join(', '));
 return root;
}
function legend(summary,pupil=false){
 const wrap=el('div',null,'pedag-legend');
 const p=summary.proportions||{};
 const entries=pupil?[['none','Je réussis seul'],['assisted-unknown','Je réussis avec de l’aide'],['error','Je dois encore m’entraîner'],...(p.unknown?[['unknown','Autonomie non connue']]:[])]:order.filter(k=>p[k]).map(k=>[k,labels[k]]);
 for(const [k,v] of entries){const item=el('span');const sw=el('i');sw.style.background=colors[k];item.append(sw,document.createTextNode(v));wrap.append(item)}
 return wrap;
}
function metrics(summary,pupil=false){
 const row=el('div',null,'pedag-metrics');
 row.append(el('strong',pct(summary.successRate)+' de réussite'),el('span',summary.autonomyRate==null?(summary.knownAloneRate!=null?'Au moins '+pct(summary.knownAloneRate)+' seul · historique incomplet':'Autonomie non connue'):pct(summary.autonomyRate)+' sans aide'));
 if(summary.attempted!=null)row.append(el('small',summary.attempted+' questions réalisées'));
 if(pupil&&summary.attempted===0)row.textContent='Pas encore d’exercice enregistré.';
 return row;
}
function details(report,pupil=false){
 const root=el('div',null,'pedag-detail');
 if(!report.summary.attempted){root.append(el('p','Pas encore de données pour ce périmètre.'));return root}
 const s=report.summary;root.append(el('h3','Répartition des réponses'));
 for(const k of order.filter(k=>k!=='error'&&s.success[k]))root.append(el('div',labels[k]+' : '+s.success[k]));
 root.append(el('div','Incorrectes : '+s.incorrect));
 for(const k of order.filter(k=>k!=='error'&&k!=='none'&&s.failed[k]))root.append(el('small','Erreurs · '+labels[k]+' : '+s.failed[k]));
 root.append(el('h3',pupil?'Mes meilleurs résultats':'Meilleurs résultats par format'));
 for(const g of report.groups){
  const item=el('div',null,'pedag-record');item.append(el('strong',descriptor(g.reference)),el('div','Meilleur : '+resultText(g.best)),el('div','Meilleur exercice sans aide : '+resultText(g.bestAlone)));root.append(item);
 }
 root.append(el('h3','Cinq derniers exercices'));
 for(const r of report.recent){
  const item=el('div',null,'pedag-record');item.append(el('strong',resultText(r)),el('small',date(r)+' · '+descriptor(r)));
  const p={};for(const [k,v] of Object.entries(r.success))p[k]=v/r.attempted;p.error=(r.attempted-r.correct)/r.attempted;
  item.append(bar({proportions:p},pupil),legend({proportions:p},pupil));root.append(item);
 }
 return root;
}

/** Convention d'affichage individuel : réussite d'autonomie inconnue en vert,
 * sans modifier les compteurs d'origine ni les preuves d'autonomie. */
export function individualProportions(summary){
 const p=summary?.proportions||{};
 return {none:(p.none||0)+(p.unknown||0),'assisted-unknown':Object.entries(p).filter(([k])=>!['none','unknown','error'].includes(k)).reduce((s,[,v])=>s+v,0),error:p.error||0};
}
export function compactActivity(r){
 const a=String(r.activity??''),l=String(r.level??''),m=String(r.mode??'');
 const activity=a&&a!=='native'&&a!=='classic'?(/^\d+$/.test(a)?'Act. '+a:fieldLabel('activity',a)):'';
 const level=l&&l!=='native'?( /^\d+$/.test(l)?'Niv. '+l:fieldLabel('level',l)):'';
 const mode=m&&m!=='classic'?(m==='hard-challenge'?'HARD 5':fieldLabel('mode',m)):'';
 return [...new Set([activity,level,mode].filter(Boolean))].join(' · ')||'Activité';
}
export function individualRecent(report,state){
 const recent=report?.recent||[],old=Array.isArray(state?.recent)?state.recent:[];
 // Les anciens records restent consultables ; garder la source la plus récente,
 // sans additionner deux historiques qui peuvent représenter les mêmes parties.
 const timestamp=r=>Date.parse(r?.at||'')||0;
 const native=old.length&&(!recent.length||timestamp(old[0])>timestamp(recent[0]));
 return (native?old:recent).slice(0,3).map(r=>({
  score:native?String(r.score??'—')+(r.total!=null?'/'+r.total:''):
   String(r.correct)+'/'+String(r.attempted),
  activity:compactActivity(r),at:r.at
 }));
}
const writtenApps=new Set(['addition-ecrite-simple','addition-ecrite-multiple','soustraction-ecrite-simple','multiplication-ecrite-simple','melange-calculs-ecrits']);
export const hasLegacyRecords=key=>writtenApps.has(key);
function legacyDetails(state,appKey){
 const root=el('div',null,'pedag-legacy');
 if(!state)return root;
 const scores=el('div',null,'pedag-metrics');
 const today=new Intl.DateTimeFormat('sv-SE',{timeZone:'Europe/Brussels',year:'numeric',month:'2-digit',day:'2-digit'}).format(new Date());
 scores.append(el('strong','Jour : '+(state.todayBest?.day===today&&state.todayBest.points!=null?state.todayBest.points+' pts':'—')),el('strong','Record : '+(state.bestPoints!=null?state.bestPoints+' pts':'—')));
 root.append(el('h4','Records du parcours actuel · toutes dates'),scores);
 if(!hasLegacyRecords(appKey))return root;
 const sub=appKey==='soustraction-ecrite-simple',mix=appKey==='melange-calculs-ecrits';
 const scroll=el('div',null,'pedag-table-scroll'),table=el('table',null,'result-table pedag-record-table'),head=el('thead'),header=el('tr');
 for(const label of ['Niveau','/4','/10','/20','Mort subite',...(sub?['Mort subite · Compensation','Mort subite · Emprunt direct']:[]),'HARD',...(mix?[]:['HARD 5 calculs'])]){const th=el('th',label);th.scope='col';header.append(th)}
 head.append(header);table.append(head);
 const body=el('tbody');
 for(let i=0;i<3;i++){
  const row=el('tr'),name=el('th','Niveau '+(i+1));name.scope='row';row.append(name);
  for(const x of [...[4,10,20].map(n=>state.classic?.[i]?.[n]==null?'—':state.classic[i][n]+'/'+n),state.sudden?.[i]??'—',...(sub?['addBottom','takeTop'].map(m=>state.suddenMethods?.[m]?.[i]??'—'):[]),state.hard?.[i]??'—',...(mix?[]:[state.hardThree?.[i]==null?'—':state.hardThree[i]+'/5'])])row.append(el('td',String(x)));
  body.append(row);
 }
 table.append(body);scroll.append(table);root.append(scroll);return root;
}
function individualBar(summary){
 const proportions=individualProportions(summary),root=bar({proportions},true);
 if(!Object.values(proportions).some(Boolean))return root;
 const names=['Seul ou aide non renseignée','Avec aide','Incorrect'];
 const keys=['none','assisted-unknown','error'];
 let i=0;
 for(const k of keys){const v=proportions[k];if(!v)continue;const segment=root.children[i++];segment.title=names[keys.indexOf(k)]+' : '+pct(v);if(k==='assisted-unknown'){segment.style.background='#eab308';segment.style.color='#302500'}if(v>=.12)segment.textContent=pct(v)}
 root.setAttribute('aria-label',keys.map((k,j)=>names[j]+' : '+pct(proportions[k])).join(', '));
 return root;
}
export function individualLegend(){
 const wrap=el('div',null,'pedag-legend pedag-summary-legend');
 for(const [k,name] of [['none','Seul*'],['assisted-unknown','Avec aide'],['error','Raté']]){
  const item=el('span'),sw=el('i');sw.style.background=k==='assisted-unknown'?'#eab308':colors[k];item.append(sw,document.createTextNode(name));wrap.append(item);
 }
 return wrap;
}
// Un record de zéro est un résultat ; les cases nulles et les réglages seuls ne le sont pas.
export function hasNativeResults(state){
 if(!state)return false;
 const hasNumber=value=>typeof value==='number'&&Number.isFinite(value)||!!value&&typeof value==='object'&&Object.values(value).some(hasNumber);
 return !!(state.recent?.length||hasNumber(state.bestPoints)||hasNumber(state.todayBest?.points)||
  ['classic','sudden','threeLives','suddenMethods','hard','hardThree','hardThreeLives','topThree'].some(k=>hasNumber(state[k])));
}
export function renderIndividualCard({appKey,title,report=null,state,loadReport,loadState,pupil=false,initiallyOpen=false,useLegacyRecent=true}){
 const section=el('section',null,'pedag-card pedag-individual-card'),overview=el('div',null,'pedag-individual-overview');
 const heading=el('div',null,'pedag-individual-heading'),emptyLabel=el('small','Aucun résultat','pedag-empty-label');
 heading.append(el('h3',title||APP_TITLES[appKey]||appKey),emptyLabel);section.append(heading,overview);
 const fold=el('details',null,'pedag-individual-fold'),summary=el('summary','Voir les détails'),body=el('div',null,'pedag-individual-detail');
 fold.append(summary,body);section.append(fold);
 let reportStatus=loadReport?'loading':'ready',stateStatus=loadState?'idle':'ready';
 function drawOverview(){
  overview.replaceChildren();
  const hasPedag=!!(report?.summary?.attempted||report?.recent?.length);
  const empty=reportStatus==='ready'&&stateStatus==='ready'&&!hasPedag&&!hasNativeResults(state);
  section.setAttribute('data-empty',String(empty));
  emptyLabel.hidden=!empty;overview.hidden=empty;fold.hidden=empty;
  if(empty){fold.open=false;return}
  if(report?.summary?.attempted){
   overview.append(individualBar(report.summary),el('small',report.summary.attempted+' questions réalisées · '+pct(report.summary.successRate)+' de réussite'));
  }else overview.append(el('small',reportStatus==='loading'?'Lecture des résultats…':reportStatus==='error'?'Répartition momentanément indisponible.':stateStatus==='loading'?'Vérification des anciens records…':stateStatus==='error'?'Anciens records momentanément indisponibles.':useLegacyRecent?'Pas encore de données pédagogiques.':'Aucun résultat pédagogique sur cette période.'));
  const recent=individualRecent(report,useLegacyRecent?state:null);
  if(!recent.length)return;
  overview.append(el('span','3 derniers résultats','pedag-recent-title'));
  const grid=el('div',null,'pedag-recent-grid');
  for(const r of recent){const item=el('div',null,'pedag-recent-item');item.append(el('strong',r.score),el('span',r.activity),el('small',date(r)));grid.append(item)}
  overview.append(grid);
 }
 function drawDetail(){
  body.replaceChildren();
  if(fold.hidden)return;
  if(state)body.append(legacyDetails(state,appKey));
  else if(stateStatus==='loading')body.append(el('p','Lecture des anciens records…'));
  else if(stateStatus==='error')body.append(el('p','Anciens records momentanément indisponibles.'));
  if(report)body.append(details(report,pupil));
  else if(!state)body.append(el('p','Aucun autre détail disponible.'));
 }
 async function readState(){
  if(stateStatus!=='idle')return;
  stateStatus='loading';drawOverview();drawDetail();
  try{state=await loadState();stateStatus='ready'}catch{stateStatus='error'}
  if(section.isConnected){drawOverview();drawDetail()}
 }
 // Les anciens records ne sont lus automatiquement que pour confirmer une carte vide.
 // Pour les cartes renseignées, conserver le chargement à la demande.
 function checkEmpty(){
  if(section.isConnected&&reportStatus==='ready'&&!report?.summary?.attempted&&!report?.recent?.length&&stateStatus==='idle')void readState();
 }
 fold.addEventListener('toggle',()=>{summary.textContent=fold.open?'Masquer les détails':'Voir les détails';if(fold.open&&!fold.hidden)void readState()});
 drawOverview();drawDetail();
 if(initiallyOpen&&!fold.hidden)fold.open=true;
 if(loadReport)Promise.resolve().then(loadReport).then(value=>{report=value;reportStatus='ready';if(section.isConnected){drawOverview();drawDetail();checkEmpty()}}).catch(()=>{reportStatus='error';if(section.isConnected)drawOverview()});
 else Promise.resolve().then(checkEmpty);
 return section;
}
export function individualConvention(){
 return el('p','* Réussites sans aide déclarée, y compris si l’autonomie n’est pas renseignée. Les détails conservent la distinction. Les questions non réalisées ne sont pas comptées.','pedag-convention');
}

export const PERIODS=Object.freeze([['all','Depuis toujours'],['14','2 semaines'],['30','1 mois (30 j)'],['90','3 mois (90 j)']]);
export function periodFrom(value,now=Date.now()){
 if(value==='all')return null;
 if(!PERIODS.some(([v])=>v===value))throw Error('invalid_period');
 return new Date(now-Number(value)*86400000).toISOString();
}
export function periodControl(value,onChange){
 const label=el('label',null,'pedag-period'),select=el('select');
 label.append(el('span','Période'));
 for(const [v,t] of PERIODS){const option=el('option',t);option.value=v;select.append(option)}
 select.value=value;select.onchange=()=>onChange(select.value);label.append(select);return label;
}
// Vue globale directe : une ligne par élève, une colonne par application.
// Les proportions de classe restent calculées par application (pas de mélange des niveaux).
export function mountTeacherResults(root,{load,loadState=null}){
 root.replaceChildren();
 const out=el('div',null,'pedag-output');root.append(out);
 const apps=Object.entries(APP_TITLES);
 let ticket=0,reports=new Map(),period='all',from=null,selected=null;
 function reportFor(key,id){return reports.get(key)?.students.find(s=>s.id===id)||null}
 function cellSummary(cell,summary,failed=false,wholeClass=false){
  if(failed){cell.append(el('small','Indisponible'));return}
  if(!summary||!(wholeClass?summary.students:summary.attempted)){cell.append(el('small','—'));return}
  cell.append(individualBar(summary),el('small',pct(summary.successRate)+' de réussite'));
  if(wholeClass)cell.append(el('small',summary.students+' / '+summary.enrolled+' élèves'));
 }
 function changePeriod(value){period=value;void refreshNow()}
 function render(){
  if(selected){openIndividual(selected.id,selected.name);return}
  out.replaceChildren();
  const head=el('div',null,'pedag-class-heading'),refresh=el('button','Actualiser','soft');refresh.type='button';refresh.onclick=()=>void refreshNow();
  head.append(el('h3','Vue de la classe · Toutes les applications'),periodControl(period,changePeriod),refresh);out.append(head);
  out.append(individualConvention());
  out.append(individualLegend());
  const people=new Map();
  for(const data of reports.values())for(const s of data?.students||[])people.set(s.id,s.name);
  if(!people.size){out.append(el('p',reports.size&&[...reports.values()].some(Boolean)?'Aucun élève dans cette classe.':'Résultats momentanément indisponibles. L’ancienne vue reste accessible.'));return}
  const scroll=el('div',null,'pedag-class-scroll'),table=el('table',null,'pedag-class-table'),thead=el('thead'),titles=el('tr');
  const first=el('th','Élève');first.scope='col';titles.append(first);
  for(const [,title] of apps){const th=el('th',title);th.scope='col';titles.append(th)}
  thead.append(titles);table.append(thead);
  const body=el('tbody'),total=el('tr',null,'pedag-class-total'),totalLabel=el('th','Classe');totalLabel.scope='row';total.append(totalLabel);
  for(const [appKey] of apps){const td=el('td');cellSummary(td,reports.get(appKey)?.classSummary,!reports.get(appKey),true);total.append(td)}
  body.append(total);
  for(const [id,name] of [...people].sort((a,b)=>a[1].localeCompare(b[1],'fr'))){
   const row=el('tr'),th=el('th'),button=el('button',name,'pedag-student-link');button.type='button';button.title='Voir toutes les applications de cet élève';button.onclick=()=>openIndividual(id,name);th.scope='row';th.append(button);row.append(th);
   for(const [appKey] of apps){const td=el('td');cellSummary(td,reportFor(appKey,id)?.summary,!reports.get(appKey));row.append(td)}
   body.append(row);
  }
  table.append(body);scroll.append(table);out.append(scroll);
 }
 function openIndividual(id,name){
  selected={id,name};out.replaceChildren();
  const head=el('div',null,'pedag-class-heading'),back=el('button','← Retour à la classe','soft');back.type='button';back.onclick=()=>{selected=null;render()};
  head.append(back,periodControl(period,changePeriod));out.append(head,el('h3',name+' · Toutes les applications'),individualLegend(),individualConvention());
  for(const [appKey] of apps){
   const data=reports.get(appKey),rangeStart=from;
   out.append(renderIndividualCard({appKey,report:reportFor(appKey,id),
    loadReport:data?null:async()=>{const r=await load({appKey,from:rangeStart,activity:null,level:null,mode:null});return r.students.find(s=>s.id===id)||null},
    loadState:loadState&&hasLegacyRecords(appKey)?()=>loadState(id,appKey):null,useLegacyRecent:rangeStart===null
   }));
  }
 }
 async function refreshNow(){
  const mine=++ticket,rangeStart=periodFrom(period);from=rangeStart;out.replaceChildren(el('p','Lecture des résultats…'));
  const entries=await Promise.all(apps.map(async ([appKey])=>{
   try{return [appKey,await load({appKey,from:rangeStart,activity:null,level:null,mode:null})]}catch{return [appKey,null]}
  }));
  if(mine!==ticket||!root.isConnected)return;
  reports=new Map(entries);render();
 }
 void refreshNow();
 return ()=>{ticket++;reports.clear();root.replaceChildren()};
}
export function renderStudentResults(root,data,{loadState=null,loadPeriod=null,isCurrent=()=>true}={}){
 let period='all',ticket=0;
 const head=el('div',null,'pedag-class-heading'),content=el('div',null,'pedag-list');
 head.append(el('h3','Mes progrès'));
 if(loadPeriod)head.append(periodControl(period,async value=>{
  period=value;const mine=++ticket,from=periodFrom(value);
  content.replaceChildren(el('p','Lecture de mes progrès…'));
  try{const next=await loadPeriod(from);if(mine===ticket&&isCurrent()&&content.isConnected)draw(next)}
  catch{if(mine===ticket&&isCurrent()&&content.isConnected)content.replaceChildren(el('p','Résultats momentanément indisponibles. Change de période ou rouvre Mes progrès.'))}
 }));
 root.replaceChildren(head,el('p','Tes résultats privés, application par application.'),individualLegend(),individualConvention(),content);
 function draw(result){
  content.replaceChildren();
  for(const report of result.apps)content.append(renderIndividualCard({appKey:report.appKey,report,pupil:true,useLegacyRecent:period==='all',
   loadState:loadState&&hasLegacyRecords(report.appKey)?()=>loadState(report.appKey):null}));
 }
 draw(data);
}
