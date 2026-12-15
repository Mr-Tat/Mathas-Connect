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
const date=r=>new Date(r.at).toLocaleString('fr-BE',{dateStyle:'short',timeStyle:'short'});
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
function select(label,entries,value){
 const wrap=el('label',label,'pedag-select'),input=el('select');
 for(const [v,t] of entries){const o=el('option',t);o.value=v;input.append(o)}
 input.value=value;wrap.append(input);return {wrap,input};
}
function dayStart(now=new Date()){
 const parts=new Intl.DateTimeFormat('en-CA',{timeZone:'Europe/Brussels',year:'numeric',month:'2-digit',day:'2-digit'}).formatToParts(now);
 const n=k=>Number(parts.find(p=>p.type===k).value);
 const midnight=Date.UTC(n('year'),n('month')-1,n('day'));
 const local=new Intl.DateTimeFormat('en-GB',{timeZone:'Europe/Brussels',hour:'2-digit',minute:'2-digit',hourCycle:'h23'}).formatToParts(new Date(midnight));
 const offset=Number(local.find(p=>p.type==='hour').value)*60+Number(local.find(p=>p.type==='minute').value);
 return new Date(midnight-offset*60000).toISOString();
}
function periodFrom(v){if(v==='all')return null;if(v==='today')return dayStart();return new Date(Date.now()-Number(v)*86400000).toISOString()}
export function mountTeacherResults(root,{load,initialApp='addition-ecrite-simple',onApp=()=>{}}){
 root.replaceChildren();
 const toolbar=el('div',null,'pedag-toolbar'),out=el('div',null,'pedag-output');
 const app=select('Application',Object.entries(APP_TITLES),initialApp);
 const period=select('Période',[['today','Aujourd’hui'],['7','7 jours'],['30','30 jours'],['all','Depuis le début']],'30');
 const activity=select('Activité',[['','Toutes']],'');
 const level=select('Niveau / difficulté',[['','Tous']],'');
 const mode=select('Mode',[['','Tous']],'');
 const sort=select('Tri',[['alpha','Alphabétique'],['success','Réussite'],['autonomy','Autonomie'],['difficulty','Difficultés']],'alpha');
 const refresh=el('button','Actualiser','soft');refresh.type='button';
 toolbar.append(app.wrap,period.wrap,activity.wrap,level.wrap,mode.wrap,sort.wrap,refresh);root.append(toolbar,out);
 let ticket=0,last=null;
 function render(){
  if(!last)return;out.replaceChildren();
  const c=last.classSummary,head=el('section',null,'pedag-card');
  head.append(el('h3','Vue de la classe'),el('p',c.students+' élèves avec données / '+c.enrolled+' inscrits'),bar(c),metrics(c),legend(c));out.append(head);
  const list=el('div',null,'pedag-list');
  const compare=(a,b)=>{if(sort.input.value==='alpha')return a.name.localeCompare(b.name,'fr');const k=sort.input.value==='autonomy'?'autonomyRate':'successRate',av=a.summary[k],bv=b.summary[k];if(av==null||bv==null)return av==null?(bv==null?a.name.localeCompare(b.name,'fr'):1):-1;return (sort.input.value==='difficulty'?av-bv:bv-av)||a.name.localeCompare(b.name,'fr')};
  for(const s of [...last.students].sort(compare)){
   const item=el('details',null,'pedag-card'),line=el('summary',null,'pedag-student');
   line.append(el('strong',s.name),el('small',s.indicator,'pedag-indicator'),bar(s.summary),metrics(s.summary));
   const group=s.groups.find(g=>s.last&&g.reference.eventId===s.last.eventId);
   line.append(el('small','Dernier : '+resultText(s.last)+(s.last?' · '+descriptor(s.last):'')),el('small','Meilleur (même format) : '+resultText(group?.best)));
   item.append(line,details(s));list.append(item);
  }
  out.append(list);
 }
 function setOptions(control,values,key){
  const old=control.input.value;control.input.replaceChildren();
  for(const v of ['',...values]){const o=el('option',v?fieldLabel(key,v):'Tous');o.value=v;control.input.append(o)}
  if(values.includes(old))control.input.value=old;
 }
 async function refreshNow(reset=false){
  if(reset){activity.input.value='';level.input.value='';mode.input.value=''}
  const mine=++ticket;last=null;out.replaceChildren(el('p','Lecture des résultats…'));refresh.disabled=true;
  const query={appKey:app.input.value,from:periodFrom(period.input.value),activity:activity.input.value||null,level:level.input.value||null,mode:mode.input.value||null};
  onApp(query.appKey);
  try{
   const data=await load(query);if(mine!==ticket||!root.isConnected)return;
   setOptions(activity,data.options.activity,'activity');setOptions(level,data.options.level,'level');setOptions(mode,data.options.mode,'mode');
   last=data;render();
  }catch(e){if(mine===ticket)out.replaceChildren(el('p',e.message==='pedagogical_period_too_large'?'Période trop longue. Choisis une période plus courte.':'Résultats pédagogiques momentanément indisponibles. L’ancienne vue reste accessible.'))}
  finally{if(mine===ticket)refresh.disabled=false}
 }
 app.input.onchange=()=>refreshNow(true);period.input.onchange=()=>refreshNow(true);
 for(const x of [activity,level,mode])x.input.onchange=()=>refreshNow();
 sort.input.onchange=render;refresh.onclick=()=>refreshNow();
 void refreshNow();
 return ()=>{ticket++;last=null;root.replaceChildren()};
}
export function renderStudentResults(root,data){
 root.replaceChildren(el('h3','Mes progrès'),el('p','Tes résultats privés, application par application.'));
 for(const report of data.apps){
  const card=el('details',null,'pedag-card'),line=el('summary',null,'pedag-student');
  line.append(el('strong',APP_TITLES[report.appKey]),bar(report.summary,true),metrics(report.summary,true),legend(report.summary,true));
  const group=report.groups.find(g=>report.last&&g.reference.eventId===report.last.eventId);
  line.append(el('small','Dernier : '+resultText(report.last)),el('small','Meilleur (même format) : '+resultText(group?.best)));
  card.append(line,details(report,true));root.append(card);
 }
}
