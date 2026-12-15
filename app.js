import {mountTeacherResults} from './pedagogical-results-ui.mjs';
import {installMilieuProfessor} from './milieu-professor.mjs?v=20261130-rejeu-xp-v1';
import {avatarGlyph,avatarColor} from './avatar-catalog.js';
import {attachResultsOverviewSticky} from './results-overview-sticky.mjs';
import {hubUrl} from './connect-context.js';
import {summarizeSavedAuthorizations} from './authorization-summary.mjs?v=20261109-v1';
import {listRecentProfiles,rememberRecentProfile,rememberRecentAvatar} from './recent-profiles.js?v=20261027avatars2';
import {beginJoinAvatar,useApprovedAvatar,clearJoinAvatarDraft} from './join-avatar.js?v=20261103-profile-rewards-v1';
import {createClient} from 'https://esm.sh/@supabase/supabase-js@2.95.0';
const url='https://awmhpfofacaglewammxt.supabase.co', key='sb_publishable_oI2Pyl3kXzmLkK-CBnw9Nw_66a4fZgM';
const params=new URLSearchParams(location.search);
const cls=params.get('class');
const teacherPortal=params.get('portail')==='prof'&&!cls;
// Prénom présélectionné depuis le laboratoire, pas un jeton ni une autorisation.
const labTestClass='4bf3400d-a315-4ea4-a2f3-afaca24dc9b9';
const testFirst=(params.get('testFirst')||'').trim();
const testInitial=(params.get('testInitial')||'').trim().toUpperCase();
const testIntent=!teacherPortal&&cls===labTestClass&&params.get('lab')==='1'&&/^[\p{L}][\p{L} '-]{0,39}$/u.test(testFirst)&&/^[\p{L}]$/u.test(testInitial)
 ? {first:testFirst,initial:testInitial,display:testFirst+'.'+testInitial}:null;
const normalizedProfileName=value=>String(value||'').normalize('NFC').toLocaleLowerCase('fr').replace(/[.\s]+/g,'');
// Administrateur : stockage séparé ; joueur : stockage historique préservé.
const sb=createClient(url,key,{auth:{
 persistSession:true,autoRefreshToken:true,detectSessionInUrl:false,
 ...(teacherPortal?{storageKey:'mathas-connect-professor-auth-v1'}:{})
}});
const $=id=>document.getElementById(id);
const hubLink=(cls===labTestClass&&params.get('lab')==='1'&&params.get('toutesReturn')==='1')?hubUrl(cls,'Toutes')+'&toutes=1':hubUrl();
// Les sections restent dans le DOM pour les événements, mais sont inaccessibles
// via show() et invisibles dans le parcours élève. Aucun lien élève vers Professeur.
if(!teacherPortal){document.getElementById('teacher-entry').hidden=true;}

const CLASS_SPACES={
 observation:{id:'8fe170fa-9e8f-4e80-885a-b0ba68026f64',name:'Observation'},
 phase1:{id:'71f5f4a5-3f25-4ec7-ac29-c33d2e6b395e',name:'Phase 1'},
 phase2:{id:'1b021ed9-4846-4203-9c7b-4b5fa8d7adab',name:'Phase 2 A'},
 phase2b:{id:'0d8ba828-59cc-468b-a4b8-7b2a1af10b88',name:'Phase 2 B'},
 '2eco':{id:'a9195199-0a28-4e86-99ce-47b36dd6e646',name:'2 ECO'}
};
let currentTeacherSpace=null;
let teacherPlayerActive=false,testStudentASelected=false,testStudentClient=null;
const teacherPlayerKey=id=>'mathas.connect.teacher-player-enabled.v1:'+id;
const testStudentModeKey=id=>'mathas.connect.test-student-a-selected.v1:'+id;
// Sessions professeur et élève séparées par leur clé de stockage Supabase.
function getTestStudentClient(){
 if(!testStudentClient)testStudentClient=createClient(url,key,{auth:{
  persistSession:true,autoRefreshToken:true,detectSessionInUrl:false
 }});
 return testStudentClient;
}
async function approvedTestStudentA(){
 const {data:{session},error}=await getTestStudentClient().auth.getSession();
 if(error||!session?.access_token||!session.user?.is_anonymous)return false;
 try{
  const response=await fetch(url+'/functions/v1/connect-api',{method:'POST',cache:'no-store',
   headers:{apikey:key,authorization:'Bearer '+session.access_token,'content-type':'application/json'},
   body:JSON.stringify({action:'student-me',classId:labTestClass})});
  if(!response.ok)return false;
  const profile=await response.json();
  return profile.ok===true&&profile.status==='approved'&&profile.classId===labTestClass
   &&normalizedProfileName(profile.displayName)==='elevea';
 }catch{return false}
}
function testStudentADestination(approved){
 const target=new URL(approved?'./hub.html':'./index.html',location.href);
 if(approved){
  target.searchParams.set('toutes','1');
  target.searchParams.set('class',labTestClass);
  target.searchParams.set('name','Toutes');
 }else{
  // Préremplissage uniquement, sans créer ni approuver une session élève.
  target.searchParams.set('class',labTestClass);
  target.searchParams.set('name','Classe démo - TEST');
  target.searchParams.set('lab','1');
  target.searchParams.set('testFirst','Eleve');
  target.searchParams.set('testInitial','A');
  target.searchParams.set('toutesReturn','1');
 }
 return target.href;
}

let busy=false;
function show(v){if(!teacherPortal&&['teacher','login','welcome','checking'].includes(v)){location.replace(hubLink);return}if(teacherPortal&&!['teacher','login','checking'].includes(v))v='login';document.documentElement.classList.remove('prof-initial-loading');const loading=document.getElementById('prof-initial-loading');if(loading)loading.hidden=v!=='checking';document.querySelectorAll('[data-view]').forEach(e=>e.hidden=e.dataset.view!==v);msg('')}
function msg(s='',success=false){const e=$('message');e.textContent=s;e.hidden=!s;e.classList.toggle('ok',success)}
async function run(fn){if(busy)return;busy=true;try{await fn()}catch(e){msg(e.message||'Erreur')}finally{busy=false}}
async function ensureStudentSession(){
 const {data:{session},error}=await sb.auth.getSession();
 if(error)throw Error('Impossible de vérifier la connexion élève.');
 if(session?.access_token){
   if(!session.user?.is_anonymous){
     $('legacy-professor-session').hidden=false;
     throw Error('Ancienne connexion professeur détectée. Clique « Activer la connexion élève » pour utiliser une session élève indépendante.');
   }
   return session;
 }
 const created=await sb.auth.signInAnonymously();
 if(created.error){
   const reason=(created.error.code||'')+' '+(created.error.message||'');
   if(/anonymous_provider_disabled|anonymous sign.ins are disabled/i.test(reason)){
     throw Error('Connexion élève désactivée dans Supabase Connect. Vérifie Authentication → Providers → Anonymous Sign-Ins.');
   }
   throw Error('Connexion élève impossible. Vérifie la configuration Supabase et réessaie.');
 }
 const signed=created.data?.session||(await sb.auth.getSession()).data.session;
 if(!signed?.access_token)throw Error('Connexion élève non établie. Réessaie.');
 return signed;
}
async function call(action,data={}){const {data:{session}}=await sb.auth.getSession();if(!session)throw Error('Connexion requise');
 const r=await fetch(url+'/functions/v1/connect-api',{method:'POST',headers:{'content-type':'application/json','apikey':key,'authorization':'Bearer '+session.access_token},body:JSON.stringify({action,...data})});
 const v=await r.json().catch(()=>({}));if(!r.ok||!v.ok)throw Error(({forbidden:'Accès refusé',join_failed:'Demande impossible. Vérifie ton profil actuel ou demande au professeur',device_already_approved:'Cet appareil est déjà associé à un élève. Choisis le profil existant ou change de compte',decision_failed:'Demande déjà traitée ou expirée',auth_required:'Connexion expirée'})[v.error]||v.error||'Erreur réseau');return v}
async function teacher(){
 const r=await call('teacher-dashboard');
 const box=$('class-selector');
 box.replaceChildren(...(r.classes||[]).filter(c=>!c.name.includes('TEST')).map(c=>new Option(c.name,c.id)));
 const authBox=$('auth-class'),previousAuthClass=authBox.value;
 authBox.replaceChildren(...(r.classes||[]).map(c=>new Option(c.name,c.id)));
 authBox.value=[...authBox.options].some(o=>o.value===previousAuthClass)?previousAuthClass:box.value;
 $('year-selector').replaceChildren(...(r.years||[]).map(v=>new Option(v.label,v.id)));
 show('teacher');showTeacherTab('home');
 // Accueil GLOBAL : une seule requête pour toutes les classes.
 renderGlobalRequests(r);
 const currentTeacher=(await sb.auth.getSession()).data.session?.user;
 teacherPlayerActive=!!currentTeacher&&localStorage.getItem(teacherPlayerKey(currentTeacher.id))==='1';
 const storedStudentChoice=!!currentTeacher&&!teacherPlayerActive&&localStorage.getItem(testStudentModeKey(currentTeacher.id))==='1';
 testStudentASelected=storedStudentChoice;
 applyTeacherPlayerMode();
 if(storedStudentChoice&&!await approvedTestStudentA()){
  testStudentASelected=false;
  try{localStorage.removeItem(testStudentModeKey(currentTeacher.id))}catch{}
  applyTeacherPlayerMode();
 }
 // Le raccourci Master Mode mène à la classe concernée, après authentification.
 const linkedClass=params.get('profClass');
 if(teacherPortal&&linkedClass&&[...box.options].some(o=>o.value===linkedClass)){
  box.value=linkedClass;
  currentTeacherSpace=Object.keys(CLASS_SPACES).find(k=>CLASS_SPACES[k].id===linkedClass)||null;
  syncResultsClassPicker();showTeacherTab('results');
  await showResults().catch(e=>showResultMessage('Résultats indisponibles : '+e.message));
 }
}
function renderGlobalRequests(all){
 const requests=Array.isArray(all.requests)?all.requests:[];
 $('request-count').textContent=String(requests.length);
 const out=$('requests-list');out.replaceChildren();
 if(!requests.length){out.textContent='Aucune demande en attente dans tes classes.';return;}
 for(const req of requests){const card=document.createElement('div');card.className='request-card';const head=document.createElement('div');head.className='request-heading';const name=document.createElement('strong');name.textContent=req.first_name+'.'+req.last_initial+' · '+(all.classes.find(c=>c.id===req.class_id)?.name||'Classe');const code=document.createElement('span');code.className='request-code';code.textContent=req.verify_code;const person=document.createElement('div');person.className='request-person';person.append(name);head.append(person,code);card.append(head);const row=document.createElement('div');row.className='button-row';
 // Même prénom + initiale : présélection seulement si une seule fiche correspond.
 // Une correspondance de nom NE PROUVE PAS l'identité : le professeur valide toujours la demande et le code.
 const matches=Array.isArray(req.matches)?req.matches:[];
 if(matches.length){
   // Cette correspondance de NOM n'est pas une preuve d'identité :
   // la fiche et le code restent à vérifier manuellement avant approbation.
   const reconnect=document.createElement(matches.length===1?'button':'span');
   reconnect.className='request-reconnect-badge';
   reconnect.textContent='RECONNEXION';
   reconnect.title='Une fiche porte ce nom. Vérifie le code et l’identité de l’élève avant d’autoriser.';
   if(matches.length===1){
     reconnect.type='button';
     reconnect.title+=' Clique ici pour choisir une autre fiche si nécessaire.';
     reconnect.setAttribute('aria-expanded','false');
     reconnect.setAttribute('aria-label','RECONNEXION : modifier l’association à la fiche élève');
   }
   person.append(reconnect);
   const sel=document.createElement('select');sel.setAttribute('aria-label','Associer la demande à une fiche élève');sel.className='match-selector';
   const first=new Option(matches.length>1?'Plusieurs élèves homonymes : choisis la bonne fiche':'Créer une nouvelle fiche (autre élève)',matches.length>1?'':'__new__');
   if(matches.length>1){first.disabled=true;first.selected=true}
   sel.append(first,...matches.map(e=>new Option('Élève existant : '+e.display_name,e.id)));
   if(matches.length>1)sel.append(new Option('Créer une nouvelle fiche (autre élève)','__new__'));
   if(matches.length===1){
     sel.value=matches[0].id;
     // Conserver l'association choisie, mais masquer l'ancienne section redondante.
     // La pastille permet de rouvrir le choix en cas d'homonyme non reconnu.
     sel.hidden=true;
     reconnect.onclick=()=>{
       sel.hidden=!sel.hidden;
       reconnect.setAttribute('aria-expanded',String(!sel.hidden));
     };
   }
   card.append(sel);
   if(matches.length>1){
     const notice=document.createElement('p');notice.className='match-note';
     notice.textContent='Plusieurs fiches portent ce nom : choisis la bonne avant d’autoriser.';
     card.append(notice);
   }
 }
 for(const [label,approve] of [['Autoriser',true],['Refuser',false]]){
   const btn=document.createElement('button');btn.textContent=label;if(!approve)btn.className='danger';
   btn.onclick=()=>run(async()=>{
     const selected=card.querySelector('.match-selector')?.value;
     if(approve&&matches.length&&!selected)throw Error('Choisis la fiche élève correspondante.');
     if(approve&&matches.length&&selected==='__new__'
        &&!confirm('Une fiche de ce nom existe déjà. Créer une fiche différente malgré cette correspondance ?'))return;
     const existingStudentId=approve&&selected&&selected!=='__new__'?selected:undefined;
     await call('teacher-review-join',{requestId:req.id,approve,...(existingStudentId?{existingStudentId}:{})});
     await refreshGlobalRequests();
     const message=approve?(existingStudentId?'Appareil associé à la fiche élève existante':'Appareil autorisé : nouvelle fiche élève'):'Demande refusée';
     const notice=$('teacher-requests-feedback');if(notice){notice.textContent=message;notice.hidden=false}
     msg('')
   });
   row.append(btn)
 }
 card.append(row);out.append(card)}
}
async function refreshGlobalRequests(){
 const out=$('requests-list');
 try{
  const all=await call('teacher-dashboard');
  renderGlobalRequests(all);
 }catch(e){
  $('request-count').textContent='!';
  out.textContent='Impossible de récupérer les demandes. Vérifie ta session professeur puis clique sur « Actualiser les demandes ».';
  throw e;
 }
}
async function refresh(){
 // Réservé à la gestion des élèves et des appareils de la classe sélectionnée.
 const id=$('class-selector').value;
 if(!id){$('students-list').textContent='Aucun élève.';return;}
 const data=await call('teacher-dashboard',{classId:id});
 renderArchives(data,id);
 const s={students:data.students||[]},d={devices:data.devices||[]};
 const students=$('students-list');students.replaceChildren();
 if(!s.students.length){students.textContent='Aucun élève.';return}
 const devicesByStudent=new Map();
 for(const device of d.devices||[]){const arr=devicesByStudent.get(device.student_id)||[];arr.push(device);devicesByStudent.set(device.student_id,arr)}
 for(const e of s.students){
   const item=document.createElement('div');item.className='student-card';
   const name=document.createElement('strong');name.textContent=e.display_name;item.append(name);
   const devices=devicesByStudent.get(e.id)||[];
   if(!devices.length){const info=document.createElement('p');info.className='hint';info.textContent='Aucun appareil autorisé.';item.append(info)}
   devices.forEach((device,index)=>{
     const row=document.createElement('div');row.className='device-row';
     const info=document.createElement('span');info.textContent=(device.device_label||'Appareil non nommé '+(index+1))+' · '+(device.state==='approved'?'Autorisé':device.state==='revoked'?'Révoqué':'En attente');row.append(info);
     if(device.state==='approved'){
       const revoke=document.createElement('button');revoke.type='button';revoke.className='danger';revoke.textContent='Révoquer';
       revoke.setAttribute('aria-label','Révoquer l’appareil '+(index+1)+' de '+e.display_name);
       revoke.onclick=()=>{if(!confirm('Révoquer cet appareil de '+e.display_name+' ? Il perdra son accès Connect.'))return;
         run(async()=>{await call('teacher-device-decision',{classId:id,deviceId:device.id,decision:'revoked'});await refresh();msg('Appareil révoqué pour '+e.display_name,true)})};
       row.append(revoke);
     }
     item.append(row);
   });
   const archive=document.createElement('button');archive.type='button';archive.className='soft';archive.textContent='Archiver cet élève';archive.title='Désactiver le compte tout en conservant ses résultats';
   archive.onclick=()=>run(async()=>{
    if(!confirm('Archiver '+e.display_name+' dans TOUTES ses classes ? Tous ses appareils seront révoqués, mais ses résultats seront conservés.'))return;
    await call('teacher-manage-student',{classId:id,studentId:e.id,operation:'archive'});
    await refresh();msg('Élève archivé et résultats conservés.',true)
   });
   if(e.multiClass){
     const badge=document.createElement('p');badge.className='hint';badge.textContent='Compte partagé avec une autre classe : acquis et appareils communs.';item.append(badge);
     const detach=document.createElement('button');detach.type='button';detach.className='soft';detach.textContent='Retirer de cette classe uniquement';
     detach.onclick=()=>run(async()=>{
       if(!confirm('Retirer '+e.display_name+' de cette classe uniquement ? Son compte, ses acquis et ses autres classes restent inchangés.'))return;
       await call('teacher-detach-student-class',{classId:id,studentId:e.id,confirmed:true});
       await refresh();msg('Inscription retirée, compte conservé.',true)
     });
     item.append(detach);
   }
   item.append(archive);
   students.append(item);
 }
}
function renderArchives(data,classId){
 const list=$('archived-students-list');if(!list)return;
 const people=data.archivedStudents||[];$('archived-students-count').textContent=String(people.length);list.replaceChildren();
 if(!people.length){const empty=document.createElement('p');empty.className='hint';empty.textContent='Aucun élève archivé.';list.append(empty);return}
 for(const person of people){
  const item=document.createElement('div');item.className='student-card';
  const name=document.createElement('strong');name.textContent=person.display_name;
  const restore=document.createElement('button');restore.type='button';restore.className='soft';restore.textContent='Restaurer';
  restore.onclick=()=>run(async()=>{await call('teacher-manage-student',{classId,studentId:person.id,operation:'restore'});await refresh();msg('Fiche restaurée. Les appareils devront être réautorisés.',true)});
  const remove=document.createElement('button');remove.type='button';remove.className='danger';remove.textContent='Supprimer définitivement';
  remove.onclick=()=>run(async()=>{
   if(!confirm('SUPPRESSION IRRÉVERSIBLE de '+person.display_name+' et de tous ses résultats Connect ?'))return;
   const entered=prompt('Pour confirmer, recopie exactement le nom : '+person.display_name);
   if(entered!==person.display_name)return;
   const phrase=prompt('Dernière confirmation : écris SUPPRIMER DÉFINITIVEMENT');
   if(phrase!=='SUPPRIMER DÉFINITIVEMENT')return;
   const outcome=await call('teacher-manage-student',{classId,studentId:person.id,operation:'delete',confirmName:entered,confirmPhrase:phrase});
   await refresh();msg(outcome.accountCleanupPending?'Fiche et résultats supprimés, mais le nettoyage de certains identifiants techniques reste à vérifier.':'Fiche et résultats supprimés de Connect. Pense aussi à supprimer les anciennes sauvegardes téléchargées si nécessaire.',true)
  });
  const row=document.createElement('div');row.className='button-row';row.append(restore,remove);item.append(name,row);list.append(item);
 }
}
function renderRecentProfiles() {
  const known = listRecentProfiles(cls);
  const wrapper = $('recent-profiles'), list = $('recent-profiles-list');
  list.replaceChildren();
  // Si aucun ancien compte n'est enregistré : inscription classique.
  wrapper.hidden = known.length === 0;
  $('join-form').hidden = known.length > 0;
  for (const name of known) {
    const button = document.createElement('button');
    button.type = 'button';
    button.className = 'recent-profile';
    button.textContent = name;
    button.setAttribute('aria-label', 'Demander l’accès pour ' + name);
    button.onclick = () => run(async () => {
      // Nom mémorisé localement : envoi immédiat de la demande normale.
      // Le professeur doit TOUJOURS vérifier le code et autoriser l'appareil.
      const space = name.lastIndexOf(' ');
      const firstName = name.slice(0, space);
      const lastInitial = name.slice(space + 1);
      await requestStudentAccess(firstName, lastInitial);
    });
    list.append(button);
  }
  // L’élève contrôle et envoie lui-même sa demande de connexion habituelle.
  if(testIntent){
    wrapper.hidden=true;$('join-form').hidden=false;
    $('first-name').value=testIntent.first;
    $('last-initial').value=testIntent.initial;
    const info=$('lab-test-profile-hint');
    info.textContent='Profil de test sélectionné : '+testIntent.display+'. Si cet appareil n’est pas autorisé, envoie la demande puis approuve-la dans le laboratoire.';
    info.hidden=false;
  }
}
$('other-profile').onclick = () => {
  $('recent-profiles').hidden = true; $('join-form').hidden = false;
  $('first-name').value = ''; $('last-initial').value = ''; $('first-name').focus();
};
$('free-student-session').onclick=()=>run(async()=>{
  // Transition unique des anciens navigateurs où la session professeur
  // partageait le stockage du joueur. Ne rien révoquer sans consentement.
  if(!confirm('Une ancienne connexion professeur utilise encore cet espace. Pour connecter un élève sur ce navigateur, fermer cette ancienne session ? Les comptes, résultats et XP seront conservés. Tu pourras te reconnecter à la page professeur séparément.'))return;
  const {data:{session}}=await sb.auth.getSession();
  if(session?.user&&!session.user.is_anonymous){
    const {error}=await sb.auth.signOut({scope:'local'});
    if(error)throw error;
  }
  $('legacy-professor-session').hidden=true;
  await student();
});
async function student(){if(!cls){location.replace('./connexion.html');return}
 renderRecentProfiles();
 await ensureStudentSession();await status()}
let waitingTimer=null,waitingApproved=false,waitingBusy=false,existingProfileClass=null;

function waitAvatar(){
 const target=$('waiting-avatar-editor'),field=document.querySelector('.join-avatar-field');
 if(target&&field&&!target.contains(field))target.append(field);
}
function stopWaiting(){if(waitingTimer){clearTimeout(waitingTimer);waitingTimer=null}}
function startWaiting(){
 stopWaiting();waitAvatar();show('waiting');$('finish-avatar').hidden=!waitingApproved;
 $('waiting-actions').hidden=waitingApproved;
 $('waiting-expiry').hidden=waitingApproved;
 if(waitingApproved){$('waiting-status-note').textContent='✅ Demande acceptée ! Ton avatar est prêt : tu peux rejoindre le HUB. Les autres choix se débloquent en gagnant des niveaux.';return}
 $('waiting-status-note').textContent='En attente du professeur…';
 // Contrôle rare : une requête toutes les 15 secondes maximum, onglet visible.
 waitingTimer=setTimeout(async()=>{
  waitingTimer=null;
  if(document.hidden||document.querySelector('[data-view="waiting"]').hidden)return;
  if(waitingBusy)return;
  waitingBusy=true;
  try{await status(true)}catch{ /* le bouton Vérifier reste disponible */ }
  finally{waitingBusy=false}
  if(!waitingApproved&&!document.querySelector('[data-view="waiting"]').hidden)startWaiting();
 },15000);
}
document.addEventListener('visibilitychange',()=>{
 if(!document.hidden&&!waitingApproved&&!document.querySelector('[data-view="waiting"]').hidden&&!waitingTimer&&!waitingBusy)startWaiting();
});
async function status(silent=false){
 await ensureStudentSession();
 const {request:r}=await call('student-join-status',{classId:cls,awaitingApproval:waitingApproved||!document.querySelector('[data-view="waiting"]').hidden});
 if(!r||['cancelled','expired','rejected'].includes(r.state)){
  stopWaiting();waitingApproved=false;
  if(silent&&r?.state==='expired'){show('student-form');renderRecentProfiles();msg('Demande expirée après 15 minutes. Tu peux recommencer.');return}
  show('student-form');renderRecentProfiles();if(r?.state==='rejected')msg('Demande refusée. Tu peux refaire une demande, avec le même prénom ou un autre.');return
 }
 if(r.state==='already_approved'){
  rememberRecentProfile(cls,r.displayName);
  rememberRecentAvatar(r.classId,r.displayName,r.avatar);
  stopWaiting();existingProfileClass=r.classId;
  $('account-name').textContent=(r.displayName||'Élève').replace(/\.\s*(?=[\p{L}]$)/u,' ');
  $('account-avatar').textContent=avatarGlyph(r.avatar);
  $('account-avatar').style.background=avatarColor(r.avatar?.color);
  const wrongProfile=!!testIntent&&normalizedProfileName(r.displayName)!==normalizedProfileName(testIntent.display);
  $('continue-profile').hidden=wrongProfile;
  const notice=$('test-profile-switch-notice');
  notice.hidden=!wrongProfile;
  if(wrongProfile)notice.textContent='Ce navigateur est déjà connecté à un autre profil. Pour tester '+testIntent.display+', choisis « Utiliser un autre compte », puis demande l’autorisation du professeur. Les acquis existants ne sont pas supprimés.';
  show('account-choice');return
 }
 if(r.state==='approved'){
  waitingApproved=true;stopWaiting();
  try{localStorage.removeItem('mathas.connect.mode-libre.v1')}catch{}
  try{
   const profile=await call('student-me',{classId:cls});
   if(profile.status==='approved'){
    useApprovedAvatar(profile.avatar);
    rememberRecentProfile(cls,profile.displayName);
    rememberRecentAvatar(cls,profile.displayName,profile.avatar);
   }
  }catch(e){console.warn('Impossible de préselectionner l’avatar officiel : l’ancien choix reste conservé.',e)}
  startWaiting();return
 }
 if(r.state==='revoked'){stopWaiting();$('open-hub').hidden=true;$('result-title').textContent='Appareil révoqué';$('result-description').textContent='Adresse-toi au professeur.';show('approved');return}
 $('verification-code').textContent=r.verify_code||r.code||'••••';
 if(document.querySelector('[data-view="waiting"]').hidden)startWaiting();
}

$('home').onclick=()=>{if(teacherPortal)show('login');else location.assign(hubLink)};
if(teacherPortal&&$('teacher-entry'))$('teacher-entry').onclick=()=>show('login');
$('back-login').onclick=()=>{location.href=hubLink};
$('student-entry').onclick=()=>run(student);
$('login-form').onsubmit=e=>{e.preventDefault();run(async()=>{const r=await sb.auth.signInWithPassword({email:$('email').value.trim(),password:$('password').value});if(r.error)throw Error('Identifiants incorrects');$('password').value='';await teacher()})};
$('logout').onclick=()=>run(async()=>{
 const account=(await sb.auth.getSession()).data.session?.user;
 if(account)try{
  localStorage.removeItem(teacherPlayerKey(account.id));
  localStorage.removeItem(testStudentModeKey(account.id));
 }catch{}
 teacherPlayerActive=false;testStudentASelected=false;
 applyTeacherPlayerMode();
 await sb.auth.signOut();show('login');
});
$('open-hub').onclick=()=>{location.href=hubLink};
$('teacher-hub').onclick=()=>{location.href=hubLink};
$('add-year-form').onsubmit=e=>{e.preventDefault();run(async()=>{const label=$('new-year-label').value.trim(),startsOn=$('year-start').value,endsOn=$('year-end').value;if(endsOn<=startsOn)throw Error('La date de fin doit suivre la date de début');await call('teacher-create-year',{label,startsOn,endsOn});$('add-year-form').reset();await teacher();msg('Année scolaire ajoutée',true)})};
$('add-class-form').onsubmit=e=>{e.preventDefault();run(async()=>{const yearId=$('year-selector').value,name=$('new-class-name').value.trim();if(!yearId)throw Error('Ajoute d’abord une année scolaire.');const r=await call('teacher-create-class',{yearId,name});$('new-class-name').value='';await teacher();$('class-selector').value=r.class.id;await refresh();msg('Classe créée',true)})};
$('add-student-form').onsubmit=e=>{e.preventDefault();run(async()=>{const classId=$('class-selector').value,name=$('new-student-name').value.trim();await call('teacher-create-student',{classId,name});$('new-student-name').value='';await refresh();msg('Élève ajouté',true)})};
$('class-selector').onchange=()=>run(async()=>{syncResultsClassPicker();await refresh();await showResults().catch(e=>showResultMessage('Suivi indisponible : '+e.message))});
function syncResultsClassPicker(){
 const management=$('class-selector'),picker=$('results-class-selector');if(!picker)return;
 picker.replaceChildren(...[...management.options].map(o=>new Option(o.textContent,o.value)));
 picker.value=management.value;
 const name=management.selectedOptions[0]?.textContent||'Aucune classe';
 $('teacher-results-context').textContent='Résultats de '+name+' · classe sélectionnée';
}
$('results-class-selector').onchange=()=>run(async()=>{
 const id=$('results-class-selector').value;
 if(!id)return;
 $('class-selector').value=id;
 currentTeacherSpace=Object.keys(CLASS_SPACES).find(k=>CLASS_SPACES[k].id===id)||null;
 // Changer de classe invalide toute ancienne restauration prévisualisée.
 restoreDraft=null;restoreCheck=null;restoreHasSafety=false;
 $('results-restore-confirm').disabled=true;$('results-restore-panel').hidden=true;$('results-restore-file').value='';
 updateBackupReminder();
 syncResultsClassPicker();
 await refresh();await showResults();
});
$('refresh-teacher').onclick=()=>run(refresh);
$('requests-refresh')?.addEventListener('click',()=>run(refreshGlobalRequests));
// Rafraîchissement lent, seulement quand l'accueil professeur est ouvert et visible.
setInterval(()=>{if(!document.hidden&&teacherPortal&&!document.querySelector('[data-view="teacher"]').hidden&&!$('teacher-home').hidden&&!busy)run(refreshGlobalRequests)},45000);
$('copy-student-link').onclick=()=>run(async()=>{const box=$('class-selector');if(!box.value)throw Error('Aucune classe');await navigator.clipboard.writeText(hubUrl(box.value,box.selectedOptions[0]?.textContent||'Ma classe'));msg('Lien du HUB de classe copié',true)});
$('clear-form').onclick=()=>{$('first-name').value='';$('last-initial').value=''};
async function requestStudentAccess(firstName, lastInitial) {
 firstName=firstName.trim();lastInitial=lastInitial.trim().toUpperCase();
 if(!/^[\p{L}][\p{L} '-]{0,39}$/u.test(firstName)||!/^[\p{L}]$/u.test(lastInitial))
   throw Error('Vérifie le prénom et la lettre du nom');
 await ensureStudentSession();
 const {request}=await call('student-join',{classId:cls,firstName,lastInitial});
 beginJoinAvatar(firstName+' '+lastInitial);
 // Les valeurs restent disponibles pour mémoriser le profil après approbation.
 $('first-name').value=firstName;
 $('last-initial').value=lastInitial;
 $('verification-code').textContent=request.code;
 waitingApproved=false;startWaiting();
}
$('join-form').onsubmit=e=>{e.preventDefault();run(()=>requestStudentAccess($('first-name').value,$('last-initial').value))};
async function cancelStudentRequestAndReturn() {
 // Annulation serveur avant navigation : la demande disparaît du portail professeur.
 // En l'absence de demande, le retour au HUB est simplement une navigation.
 if(!document.querySelector('[data-view="waiting"]').hidden){
   await call('student-cancel-join',{classId:cls});
 }
 clearJoinAvatarDraft();stopWaiting();
 location.assign(hubLink);
}
$('cancel-student-form').onclick=()=>run(cancelStudentRequestAndReturn);
$('finish-avatar').onclick=()=>run(async()=>{
 if(!waitingApproved)return;
 // L'initiale est calculée côté serveur. Aucun avatar en attente
 // ne doit écraser cette personnalisation de départ.
 clearJoinAvatarDraft();
 rememberRecentProfile(cls,$('first-name').value.trim()+' '+$('last-initial').value.trim().toUpperCase());
 stopWaiting();location.href=hubLink;
});
$('continue-profile').onclick=()=>{if(existingProfileClass&&hubLink.includes('toutes=1')&&existingProfileClass===labTestClass)location.href=hubLink;else if(existingProfileClass===cls)location.href=hubLink;else if(existingProfileClass)location.href=hubUrl(existingProfileClass);else location.href=hubLink};
$('switch-profile').onclick=()=>run(async()=>{
 if(!confirm('Changer de profil sur cet appareil ? Les scores et XP restent sauvegardés. Le professeur devra autoriser de nouveau cet appareil si tu reviens à ce profil.'))return;
 await call('student-release');const {error}=await sb.auth.signOut({scope:'local'});if(error)throw error;
 existingProfileClass=null;waitingApproved=false;clearJoinAvatarDraft();location.reload()
});
$('check-status').onclick=()=>run(async()=>{if(!waitingApproved)await status()});
$('cancel-request').onclick=()=>run(async()=>{if(waitingApproved)return;await cancelStudentRequestAndReturn()});
$('result-home').onclick=()=>location.assign(hubLink);
$('reset-local').onclick=()=>run(async()=>{if(!confirm('Révoquer cet appareil et oublier ce profil ici ? Les résultats Connect restent enregistrés. Pour reprendre le compte, il faudra une nouvelle autorisation du professeur.'))return;await call('student-release');const {error}=await sb.auth.signOut({scope:'local'});if(error)throw error;location.href=hubLink});
if(!teacherPortal){if(cls){show('student-form');renderRecentProfiles();run(student)}else location.replace('./connexion.html')}
else {
  // Afficher l'accueil sans passage visible par le formulaire si la session est conservée.
  show('checking');
  run(async()=>{
    try{
      const {data:{session},error}=await sb.auth.getSession();
      if(error)throw error;
      if(session&&!session.user?.is_anonymous)await teacher();
      else show('login');
    }catch(e){
      show('login');
      msg('Vérification automatique indisponible. Connecte-toi si nécessaire.');
      console.warn('Session professeur non vérifiée',e);
    }
  });
}
const resultsUrl=url+'/functions/v1/connect-results';
async function resultCall(action,data={}) {
 const {data:{session}}=await sb.auth.getSession();
 if(!session||session.user?.is_anonymous)throw Error('Compte professeur requis');
 const response=await fetch(resultsUrl,{method:'POST',headers:{apikey:key,authorization:'Bearer '+session.access_token,'content-type':'application/json'},body:JSON.stringify({action,classId:$('class-selector').value,appKey:$('results-app').value,...data})});
 const result=await response.json().catch(()=>({}));
 if(!response.ok||!result.ok)throw Error(result.error||'Résultats indisponibles');
 return result;
}
// Rappel hebdomadaire local, sans requête ni stockage serveur.
const backupKey=classId=>'mathas-connect-last-export-v1:'+classId;
function updateBackupReminder(){
 const element=$('results-backup-reminder');if(!element)return;
 const cls=$('class-selector').value;
 if(!cls){element.textContent='Sélectionne une classe pour les sauvegardes.';return}
 let last=null;try{last=localStorage.getItem(backupKey(cls))}catch{}
 const days=last?Math.floor((Date.now()-Date.parse(last))/86400000):Infinity;
 element.textContent=Number.isFinite(days)&&days<7
  ?'Dernier téléchargement demandé depuis ce navigateur il y a '+Math.max(0,days)+' jour(s). Prochain rappel dans '+(7-Math.max(0,days))+' jour(s).'
  :'Sauvegarde hebdomadaire conseillée : télécharge une copie privée de cette classe. Le rappel est propre à ce navigateur.';
}
$('class-selector').addEventListener('change',updateBackupReminder);
updateBackupReminder();
$('results-backup').addEventListener('click',()=>run(async()=>{
 const cls=$('class-selector').value;
 if(!cls)throw Error('Choisis une classe avant de télécharger.');
 if(!confirm('Exporter une copie PRIVÉE des noms et résultats des élèves de cette classe ?\\n\\nConserve ce fichier dans un endroit protégé, jamais sur un GitHub public.'))return;
 const backup=await resultCall('teacher-export');
 if(!['mathas-connect-class-backup-v1','mathas-connect-class-backup-v2','mathas-connect-class-backup-v3','mathas-connect-class-backup-v4'].includes(backup.format))throw Error('Format de sauvegarde inconnu.');
 const contents=JSON.stringify(backup,null,2);
 const blob=new Blob([contents],{type:'application/json;charset=utf-8'});
 const url=URL.createObjectURL(blob);
 const link=document.createElement('a');link.href=url;link.download='mathas-connect-sauvegarde-'+cls+'-'+new Date().toISOString().replace(/[:.]/g,'-')+'.json';
 document.body.appendChild(link);link.click();link.remove();
 try{localStorage.setItem(backupKey(cls),new Date().toISOString())}catch{}
 updateBackupReminder();
 setTimeout(()=>URL.revokeObjectURL(url),1500);
 msg('Téléchargement demandé : vérifie que le fichier existe et conserve-le hors de GitHub.',true);
}));
// Import sécurisé et facultatif : uniquement les comptes déjà présents dans la classe.
let restoreDraft=null,restoreCheck=null,restoreHasSafety=false;
// Un changement de classe invalide toute prévisualisation précédente.
$('class-selector').addEventListener('change',()=>{restoreDraft=null;restoreCheck=null;restoreHasSafety=false;$('results-restore-confirm').disabled=true;$('results-restore-panel').hidden=true;$('results-restore-file').value='';});
$('results-restore-file').addEventListener('change',async event=>{
 restoreDraft=null;restoreCheck=null;restoreHasSafety=false;$('results-restore-confirm').disabled=true;
 const file=event.target.files?.[0];if(!file)return;
 if(file.size>1000000){msg('Fichier trop volumineux (maximum 1 Mo).');return}
 try{
  const doc=JSON.parse(await file.text());
  if(!['mathas-connect-class-backup-v1','mathas-connect-class-backup-v2','mathas-connect-class-backup-v3','mathas-connect-class-backup-v4'].includes(doc.format))throw Error('Format JSON de sauvegarde inconnu');
  if(doc.projectRef&&doc.projectRef!=='awmhpfofacaglewammxt')throw Error('Sauvegarde provenant d’un autre projet');
  if(doc.classId!==$('class-selector').value)throw Error('Sélectionne la classe correspondant à cette sauvegarde');
  if(!Array.isArray(doc.students)||doc.students.length>250)throw Error('Liste d’élèves invalide');
  restoreDraft=doc;
  const choices=[];
  for(const student of doc.students){
   if(!student||typeof student.id!=='string'||!Array.isArray(student.apps))continue;
   for(const app of student.apps)if(['addition-ecrite-simple','multiplication-ecrite-simple','soustraction-ecrite-simple'].includes(app.appKey)&&app.state&&Number.isInteger(app.revision)&&Number.isInteger(app.resetEpoch))
     choices.push({student,app});
  }
  if(!choices.length)throw Error("Aucun résultat d'application Connect à restaurer dans ce fichier");
  window.__restoreOptions=choices;
  const menu=$('results-restore-select');menu.replaceChildren();
  choices.forEach((o,i)=>{const option=document.createElement('option');option.value=String(i);option.textContent=o.student.displayName+' · '+(o.app.appKey==='addition-ecrite-simple'?'Addition':o.app.appKey==='soustraction-ecrite-simple'?'Soustraction':'Multiplication')+' écrite (sauvegarde rev. '+o.app.revision+')';menu.appendChild(option)});
  $('results-restore-panel').hidden=false;$('results-restore-summary').textContent='Fichier chargé. Choisis un élève et clique « Prévisualiser ». Aucune donnée modifiée.';
 }catch(err){msg(err.message||'Fichier illisible')}
});
$('results-restore-preview').addEventListener('click',()=>run(async()=>{
 const o=window.__restoreOptions?.[Number($('results-restore-select').value)];if(!o)throw Error('Choisis un élève');
 restoreCheck=null;restoreHasSafety=false;$('results-restore-confirm').disabled=true;
 async function preview(recoverPastReset){
  return resultCall('teacher-restore-preview',{studentId:o.student.id,appKey:o.app.appKey,backupFormat:restoreDraft.format,backupProjectRef:restoreDraft.projectRef,
   backupRevision:o.app.revision,backupResetEpoch:o.app.resetEpoch,backupState:o.app.state,backupMilestones:restoreDraft.format==='mathas-connect-class-backup-v4'?(o.student.xpMilestones||[]).filter(x=>x.appKey===o.app.appKey):[],recoverPastReset});
 }
 let v;
 try{v=await preview(false)}
 catch(e){
  if(e.message!=='previous_reset_requires_confirmation')throw e;
  if(!confirm('ATTENTION : cette sauvegarde est antérieure à une remise à zéro volontaire de ce compte.\\n\\nRestaurer les anciens records pourrait annuler cet effacement. Souhaites-tu uniquement PRÉVISUALISER cette possibilité ?'))return;
  v=await preview(true);
 }
 restoreCheck={choice:o,data:v};
 // Prévisualisation liée à l'élève, à la sauvegarde et à l'état courant.
 // Ne jamais autoriser l'application d'une autre sélection sans nouvelle prévisualisation.
 $('results-restore-summary').textContent='AVANT : '+JSON.stringify(v.before)+'\\n\\nAPRÈS : '+JSON.stringify(v.after)+'\\n\\n'+(v.recoveringPastReset?'⚠ Ancienne remise à zéro : réintroduction de records possible.':'Fusion sans remplacement des meilleurs records récents.')+'\nJalons XP à récupérer : '+(v.restoringXpMilestones||0)+(v.changed?'':' Aucune différence : rien à restaurer.');
 $('results-restore-confirm').disabled=!v.changed;
}));
$('results-restore-confirm').addEventListener('click',()=>run(async()=>{
 if(!restoreCheck||!restoreCheck.data.changed)throw Error('Prévisualisation nécessaire');
 const {choice:o,data:v}=restoreCheck;
 if(!confirm('Opération sensible : une sauvegarde de sécurité ACTUELLE doit être téléchargée avant la restauration. Continuer ?'))return;
 const safety=await resultCall('teacher-export');
 if(!['mathas-connect-class-backup-v1','mathas-connect-class-backup-v2','mathas-connect-class-backup-v3','mathas-connect-class-backup-v4'].includes(safety.format))throw Error('Export de sécurité indisponible');
 const blob=new Blob([JSON.stringify(safety,null,2)],{type:'application/json'});
 const link=document.createElement('a'),uri=URL.createObjectURL(blob);
 link.href=uri;link.download='mathas-AVANT-restauration-'+new Date().toISOString().replaceAll(':','-')+'.json';document.body.append(link);link.click();link.remove();setTimeout(()=>URL.revokeObjectURL(uri),10000);
 if(!confirm('Vérifie maintenant que le fichier « AVANT-restauration » a bien été téléchargé et conservé en lieu sûr.\\n\\nConfirmer la restauration de '+o.student.displayName+' ?'))return;
 const phrase=prompt('Dernière confirmation : écris RESTAURER en majuscules');
 if(phrase!=='RESTAURER')return;
 const out=await resultCall('teacher-restore-apply',{studentId:o.student.id,appKey:o.app.appKey,
  backupFormat:restoreDraft.format,backupProjectRef:restoreDraft.projectRef,
  backupRevision:o.app.revision,backupResetEpoch:o.app.resetEpoch,backupState:o.app.state,
  backupMilestones:restoreDraft.format==='mathas-connect-class-backup-v4'?(o.student.xpMilestones||[]).filter(x=>x.appKey===o.app.appKey):[],
  recoverPastReset:v.recoveringPastReset,expectedRevision:v.currentRevision,expectedResetEpoch:v.currentResetEpoch,previewDigest:v.previewDigest,
  confirmed:true,confirmationPhrase:'RESTAURER',safetyBackupExported:true});
 $('results-restore-summary').textContent='Restauration enregistrée pour '+o.student.displayName+'. Révision : '+out.revision+'. Relire les résultats professeur.';
 restoreCheck=null;$('results-restore-confirm').disabled=true;
 await showResults();
}));
$('results-restore-select').addEventListener('change',()=>{restoreCheck=null;$('results-restore-confirm').disabled=true;$('results-restore-summary').textContent='Sélection modifiée : prévisualise cet élève avant toute restauration.'});
const showResultMessage=t=>$('results-message').textContent=t;
const dateBE=()=>new Intl.DateTimeFormat('sv-SE',{timeZone:'Europe/Brussels',year:'numeric',month:'2-digit',day:'2-digit'}).format(new Date());
const points=n=>n==null?'—':String(n)+' pts';
function recentLabel(r){
 const mode={classic:'Classique',sudden:'Mort subite',hard:'HARD'}[r.mode]||r.mode;
 return mode+' N'+r.level+' : '+r.score+(r.total!=null?'/'+r.total:'');
}

const formatRecentTime=at=>{
 const date=new Date(at||'');
 return Number.isNaN(date.getTime())?'—':new Intl.DateTimeFormat('fr-BE',{timeZone:'Europe/Brussels',day:'2-digit',month:'2-digit',hour:'2-digit',minute:'2-digit'}).format(date);
};
function makeOverviewCell(state){
 const cell=document.createElement('div');
 if(!state){cell.className='results-no-data';cell.textContent='Aucun résultat';return cell}
 cell.className='results-overview-cell';
 const history=document.createElement('div');history.className='results-last';
 const title=document.createElement('span');title.className='results-last-title';title.textContent='3 derniers';history.append(title);
 for(let i=0;i<3;i++){
  const r=state.recent?.[i],line=document.createElement('div');line.className='results-recent-line';
  if(!r)line.textContent='—';
  else{
   const score=document.createElement('span');score.textContent=String(r.score??'—')+(r.total!=null?'/'+r.total:'')+' · ';
   const time=document.createElement('time');time.dateTime=r.at||'';time.textContent=formatRecentTime(r.at);
   line.append(score,time);
  }
  history.append(line);
 }
 const scores=document.createElement('div');scores.className='results-score-values';
 for(const [label,value] of [['Jour',state.todayBest?.day===dateBE()?state.todayBest.points:null],['Record',state.bestPoints]]){
  const t=document.createElement('span');t.className='results-score-label';t.textContent=label;
  const p=document.createElement('span');p.className='results-score-value';p.textContent=points(value);
  scores.append(t,p);
 }
 cell.append(history,scores);return cell;
}
// Addition multiple reste invisible au professeur jusqu'à recette Connect validée.
const ADD_MULTI_TEACHER_READY=true;
const MIXED_TEACHER_READY=true;
const mixedAllowed=appKey=>MIXED_TEACHER_READY&&appKey==='melange-calculs-ecrits';
const mixedTeacherMeta={app_key:'melange-calculs-ecrits',title:'Calculs écrits mélangés',display_order:60,image_url:'./assets/miniatures/melange-calculs-ecrits.webp'};
const additionMultipleAllowed=appKey=>ADD_MULTI_TEACHER_READY&&appKey==='addition-ecrite-multiple';
const multiTeacherMeta={app_key:'addition-ecrite-multiple',title:'Addition de plusieurs nombres',
 display_order:40,image_url:'./assets/miniatures/addition-ecrite-multiple.webp?v=20261030-officiel'};
let detachResultsOverviewSticky=()=>{};
async function showOverview(){
 detachResultsOverviewSticky();
 const [catalogRes,exported]=await Promise.all([fetch('./hub-catalog.json'),resultCall('teacher-overview')]);
 if(!catalogRes.ok)throw Error('Catalogue indisponible');
 const {apps=[]}=await catalogRes.json();
 const people=(exported.students||[]).sort((a,b)=>a.displayName.localeCompare(b.displayName,'fr'));
 const last=app=>Math.max(0,...people.map(p=>Date.parse(p.apps?.find(a=>a.appKey===app.app_key)?.state?.recent?.[0]?.at||0)||0));
 const ordered=[...apps,...(ADD_MULTI_TEACHER_READY?[multiTeacherMeta]:[]),...(MIXED_TEACHER_READY?[mixedTeacherMeta]:[])].sort((a,b)=>last(b)-last(a)||a.display_order-b.display_order);
 const container=$('results-list');container.replaceChildren();
 if(!people.length){showResultMessage('Aucun élève dans cette classe.');return}
 const scroll=document.createElement('div');scroll.className='results-overview-scroll';
 const table=document.createElement('table');table.className='results-overview-table';
 const tr=document.createElement('tr'),name=document.createElement('th');name.textContent='Élève';tr.append(name);
 for(const app of ordered){
  const th=document.createElement('th'),wrap=document.createElement('div');wrap.className='results-app-heading';
  if(app.image_url){const img=document.createElement('img');img.src=app.image_url;img.alt='';wrap.append(img)}
  const label=document.createElement('span');label.textContent=app.title;wrap.append(label);th.append(wrap);tr.append(th);
 }
 const thead=document.createElement('thead');thead.append(tr);table.append(thead);
 const body=document.createElement('tbody');
 for(const person of people){
  const row=document.createElement('tr'),n=document.createElement('td'),btn=document.createElement('button');
  btn.type='button';btn.className='results-student-link';btn.textContent=person.displayName;btn.title='Voir toutes les applications de cet élève';
  btn.onclick=()=>showOverviewDetail(person,ordered);
  n.append(btn);row.append(n);
  for(const app of ordered){
   const td=document.createElement('td'),open=document.createElement('button');
   open.type='button';open.className='results-app-cell-button';
   open.setAttribute('aria-label','Voir les résultats de '+person.displayName+' dans '+app.title);
   open.title='Voir les résultats détaillés de '+person.displayName+' · '+app.title;
   open.append(makeOverviewCell(person.apps?.find(x=>x.appKey===app.app_key)?.state));
   open.onclick=()=>showOverviewDetail(person,[app],true);
   td.append(open);row.append(td);
  }
  body.append(row);
 }
 table.append(body);scroll.append(table);container.append(scroll);
 detachResultsOverviewSticky=attachResultsOverviewSticky(scroll,table);
 showResultMessage(people.length+' élèves · '+ordered.length+' applications');
}
function showOverviewDetail(person,apps,focusedApp=false){
 detachResultsOverviewSticky();
 $('results-student-name').textContent=person.displayName+(focusedApp&&apps[0]?' · '+apps[0].title:' · Toutes les applications');
 $('results-back').textContent='← Retour au tableau récapitulatif';
 $('results-list').hidden=true;$('results-detail').hidden=false;
 const target=$('results-student-content');target.replaceChildren();
 for(const app of apps){
  const section=document.createElement('section');section.className='results-detail-block';
  const heading=document.createElement('h3');heading.textContent=app.title;section.append(heading);
  const state=person.apps?.find(x=>x.appKey===app.app_key)?.state;
  const isSubtraction=app.app_key==='soustraction-ecrite-simple';
  section.append(makeOverviewCell(state));
  if(state&&(['addition-ecrite-simple','multiplication-ecrite-simple','soustraction-ecrite-simple'].includes(app.app_key)||additionMultipleAllowed(app.app_key)||mixedAllowed(app.app_key))){
   const table=document.createElement('table');table.className='result-table';
   const header=document.createElement('tr');
   for(const label of ['Niveau','/4','/10','/20','Mort subite',...(isSubtraction?['Mort subite · Compensation','Mort subite · Emprunt direct']:[]),'HARD',...(mixedAllowed(app.app_key)?[]:['HARD 5 calculs'])]){const th=document.createElement('th');th.textContent=label;header.append(th)}
   table.append(header);
   for(let i=0;i<3;i++){
    const row=document.createElement('tr');
    for(const x of ['Niveau '+(i+1),...[4,10,20].map(c=>state.classic?.[i]?.[c]==null?'—':state.classic[i][c]+'/'+c),state.sudden?.[i]??'—',...(isSubtraction?['addBottom','takeTop'].map(m=>state.suddenMethods?.[m]?.[i]??'—'):[]),state.hard?.[i]??'—',...(mixedAllowed(app.app_key)?[]:[state.hardThree?.[i]==null?'—':state.hardThree[i]+'/5'])]){
     const td=document.createElement('td');td.textContent=String(x);row.append(td);
    }
    table.append(row);
   }
   section.append(table);
  }
  target.append(section);
  // Le reboot appartient à l'application sélectionnée, jamais à la fiche globale.
  if(focusedApp&&(['addition-ecrite-simple','multiplication-ecrite-simple','soustraction-ecrite-simple'].includes(app.app_key)||additionMultipleAllowed(app.app_key)||mixedAllowed(app.app_key)))
   addParcoursControls(section,person.id,person.displayName,app.app_key,app.title);
 }
}
// Vue additive, ancienne interface et réglages intégralement conservés.
let pedagogicalMode=false,pedagogicalApp='addition-ecrite-simple',detachPedagogical=()=>{};
$('results-pedagogical-toggle').onclick=()=>run(async()=>{
 pedagogicalMode=!pedagogicalMode;
 await showResults();
});
async function showResults(){
 detachPedagogical();detachPedagogical=()=>{};
 $('results-pedagogical-toggle').setAttribute('aria-pressed',String(pedagogicalMode));
 $('results-pedagogical-toggle').textContent=pedagogicalMode?'← Ancienne vue / sauvegardes / records':'Résultats pédagogiques (candidat)';
 $('results-section').hidden=pedagogicalMode;
 $('pedagogical-results-section').hidden=!pedagogicalMode;
 if(pedagogicalMode){
  syncResultsClassPicker();const classId=$('class-selector').value;if(!classId)return;
  detachPedagogical=mountTeacherResults($('pedagogical-results-section'),{initialApp:pedagogicalApp,onApp:k=>{pedagogicalApp=k},load:q=>resultCall('teacher-pedagogical',{...q,classId})});
  return;
 }
 return showLegacyResults();
}
async function showLegacyResults(){
 if(MIXED_TEACHER_READY&&!$('results-app').querySelector('option[value="melange-calculs-ecrits"]'))$('results-app').add(new Option(mixedTeacherMeta.title,mixedTeacherMeta.app_key));
 if(ADD_MULTI_TEACHER_READY){
  const menu=$('results-app');
  if(!menu.querySelector('option[value="addition-ecrite-multiple"]'))
   menu.add(new Option(multiTeacherMeta.title,multiTeacherMeta.app_key));
 }
 $('results-class-restart').hidden=true;
 syncResultsClassPicker();
 const id=$('class-selector').value;if(!id){showResultMessage('Aucune classe.');return}
 $('results-detail').hidden=true;$('results-list').hidden=false;
 const lockRoot=$('results-multiplier-class-lock');if(lockRoot){lockRoot.hidden=$('results-app').value!=='multiplication-ecrite-simple'&&!mixedAllowed($('results-app').value);if(!lockRoot.hidden){lockRoot.replaceChildren();multiplierLockPanel(lockRoot,null,$('results-app').value)}}
 showResultMessage('Lecture des résultats…');
 if($('results-app').value==='__summary__')return showOverview();
 const v=await resultCall('teacher-summary');
 const list=$('results-list');list.replaceChildren();
 for(const student of v.students){
   const item=document.createElement('button');item.type='button';item.className='student-card result-person';
   const title=document.createElement('strong');title.textContent=student.name;
   const info=document.createElement('span');info.className='result-mini';
   const today=student.todayBest;
   info.textContent='Record '+points(student.bestPoints)+' · Aujourd’hui '+points(today)+' · '+(student.recent?.length?student.recent.map(recentLabel).join(' ; '):'Aucun exercice terminé');
   item.append(title,info);
   item.onclick=()=>run(async()=>{const detail=await resultCall('teacher-detail',{studentId:student.id});showDetail(detail)});
   list.append(item);
 }
 showResultMessage(v.students.length?v.students.length+' élèves · données enregistrées uniquement dans Connect':'Aucun élève dans cette classe.');
}
function showDetail(v){
 $('results-student-name').textContent=v.name;
 $('results-list').hidden=true;$('results-detail').hidden=false;
 const s=v.state||{},div=$('results-student-content');div.replaceChildren();
 const table=document.createElement('table');table.className='result-table';
 const head=document.createElement('tr');
 for(const text of ['Niveau','/4','/10','/20','Mort subite','HARD',...(mixedAllowed($('results-app').value)?[]:['HARD 5 calculs'])]){const th=document.createElement('th');th.textContent=text;head.append(th)}table.append(head);
 for(let i=0;i<3;i++){const tr=document.createElement('tr');const vals=['Niveau '+(i+1),...[4,10,20].map(c=>s.classic?.[i]?.[c]==null?'—':s.classic[i][c]+'/'+c),s.sudden?.[i]??'—',s.hard?.[i]??'—',...(mixedAllowed($('results-app').value)?[]:[s.hardThree?.[i]==null?'—':s.hardThree[i]+'/5'])];for(const text of vals){const td=document.createElement('td');td.textContent=text;tr.append(td)}table.append(tr)}
 div.append(table);
 if(s.hard?.some(x=>x!=null)){const hard=document.createElement('p');hard.textContent='HARD : '+[1,2,3].map(i=>'H'+i+' '+(s.hard[i-1]??'—')).join(' · ');div.append(hard)}
 const summary=document.createElement('p');summary.textContent='Record absolu : '+points(s.bestPoints)+' · Aujourd’hui : '+points(s.todayBest?.day===dateBE()?s.todayBest.points:null);div.append(summary);
 const last=document.createElement('p');last.textContent='Derniers exercices : '+(s.recent?.length?s.recent.map(recentLabel).join(' ; '):'aucun');div.append(last);
 if(v.studentId&&(['addition-ecrite-simple','multiplication-ecrite-simple','soustraction-ecrite-simple'].includes($('results-app').value)||additionMultipleAllowed($('results-app').value)||mixedAllowed($('results-app').value)))addParcoursControls(div,v.studentId,v.name,$('results-app').value,$('results-app').selectedOptions[0]?.textContent||'Application',v.xp);
}

function openParcoursDialog({scope,studentId=null,studentName='',count=null,appKey='addition-ecrite-simple',appName='Addition écrite simple',classId=$('class-selector').value,className=$('class-selector').selectedOptions[0]?.textContent||'Classe',fromAuth=false}){
 const name=scope==='class'?className:studentName;
 const dialog=document.createElement('dialog');dialog.className='parcours-dialog';
 const form=document.createElement('form');const title=document.createElement('h2');title.textContent='Recommencer le parcours';
 const description=document.createElement('p');
 description.textContent=appName+' · '+name+(scope==='class'?' · toute la classe ('+count+' élèves)':'')+'. Les anciens résultats sont archivés et les XP restent acquis. Pour un élève inscrit dans plusieurs classes, le nouveau parcours est commun à toutes ses classes.';
 const xpLabel=document.createElement('label');xpLabel.className='parcours-xp-choice';const xp=document.createElement('input');xp.type='checkbox';xp.checked=true;
 const xpText=document.createElement('span');xpText.textContent='Permettre de regagner des XP au cours du nouveau parcours (en plus des acquis)';xpLabel.append(xp,xpText);
 const checkLabel=document.createElement('label');checkLabel.textContent='Pour confirmer, recopie exactement : '+name;
 const check=document.createElement('input');check.required=true;check.autocomplete='off';checkLabel.append(check);
 const feedback=document.createElement('p');feedback.setAttribute('role','alert');
 const buttons=document.createElement('div');buttons.className='button-row';
 const back=document.createElement('button');back.type='button';back.className='soft';back.textContent='Annuler';back.onclick=()=>dialog.close();
 const go=document.createElement('button');go.type='submit';go.className='danger';go.textContent='Confirmer le nouveau parcours';
 buttons.append(back,go);form.append(title,description,xpLabel,checkLabel,feedback,buttons);dialog.append(form);document.body.append(dialog);
 dialog.addEventListener('close',()=>dialog.remove(),{once:true});
 form.onsubmit=async e=>{
  e.preventDefault();
  if(check.value.trim()!==name){feedback.textContent='Le nom de confirmation ne correspond pas.';return}
  go.disabled=true;back.disabled=true;feedback.textContent='Enregistrement du nouveau parcours…';
  try{
   const outcome=await resultCall('teacher-parcours-restart',{scope,studentId,repeatXp:xp.checked,appKey,classId});
   dialog.close();
   msg(scope==='class'?'Nouveau parcours ouvert pour '+outcome.count+' élèves.':'Nouveau parcours ouvert pour '+studentName+'.',true);
   if(fromAuth){authSay('✓ Nouveau parcours enregistré.');void loadAuthorizations(studentId);}else await showResults();
  }catch(e){feedback.textContent='Opération non confirmée : '+(e.message||'Erreur');go.disabled=false;back.disabled=false}
 };
 dialog.showModal();check.focus();
}
// Gestion légère des multiplicateurs : un appel à l'ouverture et un à l'enregistrement.
function mixedMultiplierLockPanel(container,studentId=null,appKey='multiplication-ecrite-simple'){
 const details=document.createElement('details');details.className='management';
 const summary=document.createElement('summary');summary.textContent='🔒 Tables obligatoires de multiplication';
 const description=document.createElement('p');description.className='hint';description.textContent='Ces tables sont obligatoires : l’élève ne peut pas les retirer, mais peut ajouter les autres.';
 const scopeLabel=document.createElement('label');scopeLabel.textContent='Appliquer le verrouillage';
 const scope=document.createElement('select');scope.setAttribute('aria-label','Portée du verrouillage');
 scope.add(new Option('Pour cet élève','student'));scope.add(new Option('Pour toute la classe','class'));
 if(!studentId)scope.remove(0);
 scopeLabel.append(scope);
 const area=document.createElement('div');area.className='multiplier-lock-choices';
 const checks=new Map();
 for(let n=2;n<=9;n++){const label=document.createElement('label');const cb=document.createElement('input');cb.type='checkbox';cb.value=String(n);checks.set(n,cb);label.append(cb,document.createTextNode(' '+n));area.append(label)}
 const actions=document.createElement('div');actions.className='multiplier-lock-actions';
 const save=document.createElement('button');save.type='button';save.className='soft';save.textContent='Verrouiller les tables choisies';
 const unlock=document.createElement('button');unlock.type='button';unlock.className='soft';unlock.textContent='Retirer le verrouillage';
 const feedback=document.createElement('p');feedback.className='hint';feedback.setAttribute('role','status');
 actions.append(save,unlock);details.append(summary,description,scopeLabel,area,actions,feedback);container.append(details);
 let locks=[];
 function refreshChoice(){
  const selectedScope=scope.value==='student'?studentId:'class';
  const found=locks.find(x=>x.scope_key===selectedScope);
  const inherited=selectedScope!=='class'?locks.find(x=>x.scope_key==='class'):null;
  const chosen=found?.multipliers||inherited?.multipliers||[];
  checks.forEach((cb,n)=>cb.checked=chosen.includes(n));
  feedback.textContent=found?'Verrouillage actif ('+(selectedScope==='class'?'classe':'élève')+')':inherited?'Tables obligatoires héritées de la classe':'Aucun verrouillage actif';
 }
 async function load(){
  feedback.textContent='Lecture du réglage…';
  try{const r=await resultCall('teacher-multipliers-get',{appKey});locks=r.locks||[];refreshChoice()}
  catch(e){feedback.textContent='Impossible de charger : '+e.message}
 }
 details.addEventListener('toggle',()=>{if(details.open)load()});
 scope.onchange=refreshChoice;
 async function update(values){
  save.disabled=unlock.disabled=scope.disabled=true;feedback.textContent='Enregistrement…';
  try{
   await resultCall('teacher-multipliers-set',{appKey,studentId:scope.value==='student'?studentId:null,multipliers:values});
   await load();feedback.textContent=values?'Tables obligatoires enregistrées. L’élève peut en ajouter. Application au prochain lancement.':'Verrouillage retiré. Application au prochain lancement.';
  }catch(e){feedback.textContent='Échec : '+e.message}
  finally{save.disabled=unlock.disabled=scope.disabled=false}
 }
 save.onclick=()=>{const selected=[...checks].filter(([,cb])=>cb.checked).map(([n])=>n);if(!selected.length){feedback.textContent='Choisis au moins une table obligatoire.';return}update(selected)};
 unlock.onclick=()=>update(null);
}

// Résultats reste une consultation : les permissions se gèrent toujours
// dans le même écran indépendant, même si aucune partie n'a été jouée.
function multiplierLockPanel(container,studentId=null,appKey='multiplication-ecrite-simple'){
 const link=document.createElement('button');link.type='button';link.className='soft';
 link.textContent='⚙ Autorisations de multiplication';
 link.onclick=()=>{
  const cls=$('class-selector').value;
  if(cls)$('auth-class').value=cls;
  $('auth-app').value=appKey;
  $('auth-scope').value=studentId?'student':'class';
  showTeacherTab('authorizations',studentId);
 };
 container.append(link);
}
function addParcoursControls(container,studentId,name,appKey,appName,xpSnapshot=null){
 // Chaque application Connect pourra brancher ici son propre parcours.
 if(!studentId||!(['addition-ecrite-simple','multiplication-ecrite-simple','soustraction-ecrite-simple'].includes(appKey)||additionMultipleAllowed(appKey)||mixedAllowed(appKey)))return;
 if(mixedAllowed(appKey)){
  const xpLine=document.createElement('p');xpLine.className='mixed-xp';xpLine.textContent='Lecture des XP Mélange…';container.append(xpLine);
  const show=xp=>{if(xpLine.isConnected)xpLine.textContent=Number.isSafeInteger(xp?.appXp)?'XP Mélange : '+xp.appXp+' XP · acquis conservés':'XP Mélange indisponibles';};
  if(xpSnapshot)show(xpSnapshot);else resultCall('teacher-detail',{studentId,appKey}).then(r=>show(r.xp)).catch(()=>{if(xpLine.isConnected)xpLine.textContent='Lecture des XP Mélange indisponible';});
 }
 const panel=document.createElement('section');panel.className='parcours-student-actions';
 const title=document.createElement('strong');title.textContent='Parcours de cet élève';
 const summary=document.createElement('div');summary.textContent='Chargement des anciens parcours…';
 const reset=document.createElement('button');reset.type='button';reset.className='results-restart-button';reset.textContent='⚙ Nouvelle progression · Autorisations';
 reset.onclick=()=>{ $('auth-class').value=$('class-selector').value;$('auth-app').value=appKey;$('auth-scope').value='student';showTeacherTab('authorizations',studentId); };
 panel.append(title,summary,reset);container.append(panel);if(appKey==='multiplication-ecrite-simple'||mixedAllowed(appKey))multiplierLockPanel(container,studentId,appKey);
 resultCall('teacher-parcours-history',{studentId,appKey}).then(r=>{
  if(!summary.isConnected)return;
  summary.replaceChildren();
  const current=document.createElement('p');current.textContent='Parcours '+(r.current?.parcours_number||1)+(r.current?.repeat_xp?' · XP à regagner activés':' · XP historiques protégés');
  summary.append(current);
  const history=r.history||[];
  if(history.length){
   const details=document.createElement('details');
   const label=document.createElement('summary');label.textContent='Anciens parcours ('+history.length+')';details.append(label);
   for(const row of history){
    const p=document.createElement('p');p.textContent='Parcours '+row.parcours_number+' · record '+(row.state_data?.bestPoints??'—')+' pts · XP cumulés : '+row.archived_xp;
    details.append(p)
   }
   summary.append(details)
  }
 }).catch(()=>{if(summary.isConnected)summary.textContent='Historique indisponible.'});
}
$('results-class-restart').onclick=()=>run(async()=>{
 const students=await resultCall('teacher-overview');
 openParcoursDialog({scope:'class',count:students.students?.length||0,appKey:$('results-app').value,appName:$('results-app').selectedOptions[0]?.textContent||'Application'});
});

$('results-refresh').onclick=()=>run(showResults);
$('results-app').onchange=()=>run(showResults);
$('results-back').onclick=()=>{$('results-detail').hidden=true;$('results-list').hidden=false;
 const scroll=$('results-list').querySelector('.results-overview-scroll');
 if(scroll)detachResultsOverviewSticky=attachResultsOverviewSticky(scroll,scroll.querySelector('table'));
};

/* B1 : navigation visuelle professeur (sans changer les API éprouvées). */

const authMultipliers=new Map();
for(let n=2;n<=9;n++){
 const label=document.createElement('label'),input=document.createElement('input');
 input.type='checkbox';input.value=String(n);
 authMultipliers.set(n,input);
 label.append(input,document.createTextNode(' '+n));
 $('auth-multipliers').append(label);
}
const authOperations=new Map();
for(const [op,title] of [['add','Addition (+)'],['sub','Soustraction (−)'],['mul','Multiplication (×)']]){
 const label=document.createElement('label'),input=document.createElement('input');
 input.type='checkbox';input.value=op;authOperations.set(op,input);
 label.append(input,document.createTextNode(' '+title));$('auth-operations').append(label);
}
// Authorization classes are populated from the authenticated teacher dashboard.
let authLocks=[],authAid=[],authOperationLocks=[],authLoadSequence=0,authSettingsLoaded=false,authRoster=[];
const authRestartApps=new Set(['addition-ecrite-simple','addition-ecrite-multiple','multiplication-ecrite-simple','soustraction-ecrite-simple','melange-calculs-ecrits']);
const authTableApps=new Set(['multiplication-ecrite-simple','melange-calculs-ecrits']);
const authSay=(message)=>{$('auth-feedback').textContent=message};
const authSelected=()=>$('auth-scope').value==='student' ? $('auth-student').value : 'class';
function authRender(){
 const scope=authSelected(),student=scope!=='class';
 $('auth-restart').disabled=!authSettingsLoaded||(student&&!scope);
 $('auth-student-wrap').hidden=$('auth-scope').value!=='student';
 const configured=authLocks.find(x=>x.scope_key===scope);
 const inherited=authLocks.find(x=>x.scope_key==='class');
 const active=configured??(student?inherited:null);
 const values=active?.multipliers??[];
 for(const [n,box] of authMultipliers)box.checked=values.includes(n);
 if($('auth-app').value==='melange-calculs-ecrits'){
  const own=authOperationLocks.find(x=>x.scope_key===scope);
  const fromClass=authOperationLocks.find(x=>x.scope_key==='class');
  const required=(own??(student?fromClass:null))?.operations??[];
  for(const [op,box] of authOperations)box.checked=required.includes(op);
  $('auth-operations-inheritance').textContent=own
   ?'Réglage spécifique '+(student?'de cet élève':'de cette classe')+' · les autres opérations restent libres.'
   :student&&fromClass?'Réglage hérité de la classe. Enregistrer créera une exception pour cet élève.'
   :'Aucune opération imposée. L’élève en sélectionne au moins une.';
 }
 $('auth-inheritance').textContent=configured
  ?'Réglage spécifique '+(student?'de cet élève':'de cette classe')+'. L’élève peut ajouter des multiplicateurs.'
  :student&&inherited?'Réglage hérité de la classe. Enregistrer créera une exception pour cet élève.'
  :'Aucun multiplicateur imposé. L’élève peut choisir les tables de 2 à 9.';
 const aid=authAid.find(x=>x.scope_key===scope)??(student?authAid.find(x=>x.scope_key==='class'):null);
 document.querySelectorAll('input[name="auth-aid"]').forEach(input=>{input.checked=input.value===(aid?.allowed===false?'deny':'allow')});
 $('auth-aid-clear').hidden=!student&&!authAid.some(x=>x.scope_key==='class');
 const saved=$('auth-saved-summary');
 if(saved){
  saved.hidden=!authSettingsLoaded||(student&&!scope);
  if(!saved.hidden)saved.textContent='✓ Enregistré : '+summarizeSavedAuthorizations({
   multipliers:authLocks,aids:authAid,operations:authOperationLocks,appKey:$('auth-app').value,studentId:student?scope:null
  });
 }
}
function authSwitchView(){
 const appKey=$('auth-app').value,isAbaque=appKey==='abaque-longueurs';
 $('auth-calculation-settings').hidden=!authTableApps.has(appKey);
 if($('auth-operations-block'))$('auth-operations-block').hidden=appKey!=='melange-calculs-ecrits';
 $('auth-progression-settings').hidden=!authRestartApps.has(appKey);
 $('auth-restart').disabled=true;
 $('abaque-class-gates').hidden=!isAbaque;
 $('abaque-restart-settings').hidden=!isAbaque;
 $('auth-scope-wrap').hidden=isAbaque;
 $('auth-student-wrap').hidden=isAbaque||$('auth-scope').value!=='student';
 $('auth-description').textContent=isAbaque
  ?'Abaque des longueurs : choisis un mode de déblocage pour toute la classe. Le défi des 80 % peut être réactivé à tout moment sans effacer les résultats ni les récompenses.'
  :'Prépare les réglages même avant le premier résultat. La classe définit les valeurs générales ; une exception pour un élève les remplace. Les résultats et les XP restent indépendants.';
 return isAbaque;
}
async function loadAuthorizations(requestedStudent=null){
 const seq=++authLoadSequence;
 authSettingsLoaded=false;authRoster=[];$('auth-restart').disabled=true;
 $('auth-saved-summary').hidden=true;
 const cls=$('auth-class');if(!cls.value&&!requestedStudent)cls.value=$('class-selector').value;
 if(!cls.value){authSay('Sélectionne une classe autorisée.');return false;}
 // The Abaque uses class-wide rights only: do not call the multiplication RPCs.
 const isMilieu=$('auth-app').value==='milieu-segment';$('milieu-authorizations').hidden=!isMilieu;$('milieu-results').hidden=true;
 if(isMilieu){authSwitchView();$('auth-scope-wrap').hidden=true;$('auth-student-wrap').hidden=true;++abaqueModeSequence;abaqueModeEnabled(false);authSay('La moitié · résultats officiels et nouvelles progressions.');return false;}
 if(authSwitchView()){void abaqueModeLoad();return false;}
 ++abaqueModeSequence;abaqueModeEnabled(false);
 authSay('Chargement des autorisations…');
 $('auth-student').replaceChildren();
 try{
  const classId=cls.value,appKey=$('auth-app').value;
  const [dashboard,locks,aid,operations]=await Promise.all([
   call('teacher-dashboard',{classId}),
   authTableApps.has(appKey)?resultCall('teacher-multipliers-get',{classId,appKey}):Promise.resolve({locks:[]}),
   authTableApps.has(appKey)?resultCall('teacher-table-aid-get',{classId,appKey}):Promise.resolve({locks:[]}),
    appKey==='melange-calculs-ecrits'?resultCall('teacher-operations-get',{classId,appKey}):Promise.resolve({locks:[]})
  ]);
  if(seq!==authLoadSequence||cls.value!==classId||$('auth-app').value!==appKey)return false;
  authLocks=locks.locks||[];authAid=aid.locks||[];authOperationLocks=operations.locks||[];
  authSettingsLoaded=true;
  const students=(dashboard.students||[]).slice().sort((a,b)=>String(a.display_name).localeCompare(String(b.display_name),'fr'));
  authRoster=students;
  for(const student of students)$('auth-student').add(new Option(student.display_name,student.id));
  if(requestedStudent)$('auth-student').value=students.some(s=>s.id===requestedStudent)?requestedStudent:'';
  if($('auth-scope').value==='student'&&!$('auth-student').value){
   // Never silently change an individual-pupil reset into a whole-class reset.
   // The teacher must explicitly select the class scope if that is intended.
   authSay('L’élève demandé est absent ou non sélectionné. Vérifie la classe et choisis explicitement un élève.');
  }else authSay('Réglages chargés · application aux nouvelles parties.');
  authRender();
  return true;
 }catch(error){
  if(seq!==authLoadSequence)return false;
  authSettingsLoaded=false;
  $('auth-saved-summary').hidden=true;
  authSay('Impossible de charger les autorisations : '+error.message);
  return false;
 }
}
$('auth-class').onchange=()=>void loadAuthorizations();
$('auth-app').onchange=()=>void loadAuthorizations();
$('auth-scope').onchange=()=>authRender();
$('auth-student').onchange=()=>authRender();
$('auth-restart').onclick=()=>{const appKey=$('auth-app').value,classId=$('auth-class').value,scope=$('auth-scope').value,studentId=scope==='student'?$('auth-student').value:null,student=authRoster.find(s=>s.id===studentId);if(!authSettingsLoaded||!authRestartApps.has(appKey)||!classId||(scope==='student'&&!student))return;openParcoursDialog({scope,studentId,studentName:student?.display_name||'',count:authRoster.length,appKey,appName:$('auth-app').selectedOptions[0]?.textContent,classId,className:$('auth-class').selectedOptions[0]?.textContent,fromAuth:true});};
async function authSave(action,data){
 if(!authTableApps.has($('auth-app').value))return;
 const scope=authSelected(),classId=$('auth-class').value;
 if($('auth-scope').value==='student'&&!scope){authSay('Sélectionne un élève.');return}
 const buttons=[...document.querySelectorAll('#teacher-authorizations .authorization-actions button')];
 buttons.forEach(b=>b.disabled=true);authSay('Enregistrement…');
 try{
  await resultCall(action,{classId,appKey:$('auth-app').value,
    studentId:scope==='class'?null:scope,...data});
  const confirmed=await loadAuthorizations(scope==='class'?null:scope);
  authSay(confirmed?'Enregistré.':'Enregistrement envoyé, mais vérification des réglages indisponible.');
 }catch(error){authSay('Échec de l’enregistrement : '+error.message)}
 finally{buttons.forEach(b=>b.disabled=false)}
}
$('auth-operations-save').onclick=()=>{
 if($('auth-app').value!=='melange-calculs-ecrits')return;
 const operations=[...authOperations].filter(([,box])=>box.checked).map(([op])=>op);
 if(!operations.length){authSay('Coche au moins une opération, ou choisis « Supprimer ce réglage ».');return}
 void authSave('teacher-operations-set',{operations});
};
$('auth-operations-clear').onclick=()=>void authSave('teacher-operations-set',{operations:null});
$('auth-multipliers-save').onclick=()=>{
 const vals=[...authMultipliers].filter(([,v])=>v.checked).map(([n])=>n);
 if(!vals.length){authSay('Coche au moins une table, ou choisis « Supprimer ce réglage ».');return}
 void authSave('teacher-multipliers-set',{multipliers:vals});
};
$('auth-multipliers-clear').onclick=()=>void authSave('teacher-multipliers-set',{multipliers:null});
$('auth-aid-save').onclick=()=>{
 const allow=document.querySelector('input[name="auth-aid"]:checked')?.value!=='deny';
 void authSave('teacher-table-aid-set',{allowed:allow});
};
$('auth-aid-clear').onclick=()=>void authSave('teacher-table-aid-set',{allowed:null});

// The Abaque uses one exclusive per-class teaching mode, independent of multiplication.
let abaqueModeBusy=false,abaqueModeSequence=0,abaqueCommittedMode=null,abaqueCommittedDecimal=false,abaqueDecimalSupported=false;
const abaqueModeClass=$('auth-class');
const abaqueModeInputs=[...document.querySelectorAll('input[name="abaque-unlock-mode"]')];
const abaqueModeStatus=$('abaque-class-gates-status');
const abaqueModeValues=['stage1_only','through_2','all_open','mastery_80','all_open_decimal'];
const abaqueDecimalInput=$('abaque-decimal-allowed');
const abaqueModeEnabled=value=>{
 abaqueModeInputs.forEach(input=>{input.disabled=!value||input.value==='all_open_decimal'&&!abaqueDecimalSupported;});
 if(abaqueDecimalInput)abaqueDecimalInput.disabled=!value||!abaqueDecimalSupported||!['mastery_80','all_open'].includes(abaqueCommittedMode);
};
function abaqueModePaint(mode,decimal=false){
 abaqueModeInputs.forEach(input=>{input.checked=input.value===mode;});
 if(abaqueDecimalInput)abaqueDecimalInput.checked=mode==='all_open_decimal'||decimal;
}
async function abaqueTeacherRequest(action,classId,extra={}){
 const {data:{session}}=await sb.auth.getSession();
 if(!session?.access_token||session.user?.is_anonymous!==false)throw Error('Connexion professeur requise.');
 const response=await fetch(url+'/functions/v1/connect-abaque',{method:'POST',cache:'no-store',
  headers:{apikey:key,authorization:'Bearer '+session.access_token,'content-type':'application/json'},
  body:JSON.stringify({appKey:'abaque-longueurs',classId,action,clientSchema:2,...extra})});
 const value=await response.json().catch(()=>null);
 if(!response.ok||value?.ok!==true)throw Error(value?.error||'Mode de déblocage indisponible.');
 if(value.authSubject!==session.user.id||value.classId!==classId||(['teacher-summary','teacher-parcours-restart'].includes(action)&&value.appKey!=null&&value.appKey!=='abaque-longueurs'))throw Error('Réponse invalide ou session modifiée.');
 return value;
}
async function abaqueModeRequest(action,classId,extra={}){
 const value=await abaqueTeacherRequest(action,classId,extra);
 if(!abaqueModeValues.includes(value.mode))throw Error('Réponse invalide : mode inconnu.');
 return value;
}
async function abaqueModeLoad(){
 if($('auth-app').value!=='abaque-longueurs')return;
 const classId=abaqueModeClass.value,sequence=++abaqueModeSequence;
 abaqueCommittedMode=null;abaqueCommittedDecimal=false;abaqueDecimalSupported=false;abaqueModePaint(null);abaqueModeEnabled(false);
 if(!classId){abaqueModeStatus.textContent='Choisis une classe.';return;}
 abaqueModeStatus.textContent='Lecture du mode de déblocage…';
 try{
  const data=await abaqueModeRequest('teacher-mode-get',classId);
  if(sequence!==abaqueModeSequence||abaqueModeClass.value!==classId||$('auth-app').value!=='abaque-longueurs')return;
  abaqueDecimalSupported=typeof data.decimalAllowed==='boolean';abaqueCommittedMode=data.mode;abaqueCommittedDecimal=data.decimalAllowed===true;abaqueModePaint(data.mode,abaqueCommittedDecimal);abaqueModeEnabled(true);
  abaqueModeStatus.textContent='✓ Mode enregistré sur Supabase. Les élèves peuvent actualiser leurs autorisations depuis le jeu.';
 }catch(error){
  if(sequence!==abaqueModeSequence)return;
  abaqueModeStatus.textContent='Lecture impossible : '+error.message;
 }
}
async function abaqueModeSave(mode,decimal=mode==='all_open_decimal'||(['mastery_80','all_open'].includes(mode)&&abaqueCommittedMode!=='all_open_decimal'&&abaqueDecimalInput?.checked===true)){
 if(abaqueModeBusy||$('auth-app').value!=='abaque-longueurs'||!abaqueModeValues.includes(mode))return;
 const classId=abaqueModeClass.value,sequence=++abaqueModeSequence,previous=abaqueCommittedMode,previousDecimal=abaqueCommittedDecimal;
 abaqueModeBusy=true;abaqueModeEnabled(false);abaqueModeClass.disabled=true;$('auth-app').disabled=true;
 abaqueModeStatus.textContent='Enregistrement…';
 try{
  const data=await abaqueModeRequest('teacher-mode-set',classId,abaqueDecimalSupported?{mode,decimalAllowed:decimal}:{mode});
  if(sequence!==abaqueModeSequence||classId!==abaqueModeClass.value)return;
  abaqueCommittedMode=data.mode;abaqueCommittedDecimal=data.decimalAllowed===true;abaqueModePaint(data.mode,abaqueCommittedDecimal);
  abaqueModeStatus.textContent='✓ '+$('auth-class').selectedOptions[0]?.textContent+' : mode enregistré sur Supabase.';
 }catch(error){
  abaqueModePaint(previous,previousDecimal);
  abaqueModeStatus.textContent='Enregistrement refusé : '+error.message;
 }finally{
  abaqueModeBusy=false;abaqueModeClass.disabled=false;$('auth-app').disabled=false;
  if(sequence===abaqueModeSequence&&abaqueCommittedMode)abaqueModeEnabled(true);
 }
}
abaqueModeInputs.forEach(input=>input.onchange=()=>{if(input.checked)void abaqueModeSave(input.value);});
if(abaqueDecimalInput)abaqueDecimalInput.onchange=()=>{if(!abaqueDecimalInput.disabled)void abaqueModeSave(abaqueCommittedMode,abaqueDecimalInput.checked);};


// Nouvelle progression Abaque : lecture du roster seulement sur action explicite.
// La liste prévisualisée et les epochs sont transmis sans recalcul après confirmation.
let abaqueRestartBusy=false;
const abaqueRestartButton=$('abaque-restart-open');
async function openAbaqueRestart(){
 if(abaqueRestartBusy||$('auth-app').value!=='abaque-longueurs')return;
 const classId=$('auth-class').value,className=$('auth-class').selectedOptions[0]?.textContent||'Classe',seq=authLoadSequence;
 if(!classId)return;
 abaqueRestartBusy=true;abaqueRestartButton.disabled=true;
 try{
  const summary=await abaqueTeacherRequest('teacher-summary',classId);
  if(seq!==authLoadSequence||$('auth-class').value!==classId||$('auth-app').value!=='abaque-longueurs')return;
  if(!Array.isArray(summary.students))throw Error('Liste des élèves invalide.');
  const roster=summary.students.map(s=>({studentId:s.studentId,displayName:s.displayName,resetEpoch:s.result?.resetEpoch}));
  if(!roster.length){authSay('Aucun élève autorisé à l’Abaque dans cette classe.');return}
  if(roster.some(s=>typeof s.studentId!=='string'||typeof s.displayName!=='string'||!Number.isSafeInteger(s.resetEpoch)||s.resetEpoch<0)||new Set(roster.map(s=>s.studentId)).size!==roster.length)throw Error('Liste des élèves invalide.');
  const dialog=document.createElement('dialog');dialog.className='parcours-dialog';
  const form=document.createElement('form');const title=document.createElement('h2');title.textContent='Nouvelle progression · Abaque';
  const description=document.createElement('p');description.textContent='Classe : '+className+'. Les XP et trophées permanents restent acquis. Les anciens résultats concernés sont archivés ; les défis se reverrouillent. Un compte partagé redémarre aussi dans ses autres classes.';
  const makeSelect=(label,options)=>{const wrap=document.createElement('label');wrap.textContent=label;const select=document.createElement('select');for(const [text,value] of options)select.add(new Option(text,value));wrap.append(select);return {wrap,select}};
  const scope=makeSelect('Pour',[['Un élève','student'],['Toute la classe','class']]);
  const pupil=makeSelect('Élève',roster.map(s=>[s.displayName,s.studentId]));
  const part=makeSelect('Parcours à recommencer',[['Activité 3 uniquement','activity3'],['Application entière','all']]);
  const explanation=document.createElement('p');explanation.className='hint';
  const replayLabel=document.createElement('label'),replay=document.createElement('input');replay.type='checkbox';replay.checked=true;replayLabel.append(replay,' Permettre de regagner les XP des activités recommencées');
  const checkLabel=document.createElement('label'),checkText=document.createElement('span'),check=document.createElement('input');check.required=true;check.autocomplete='off';checkLabel.append(checkText,check);
  const feedback=document.createElement('p');feedback.setAttribute('role','alert');
  const buttons=document.createElement('div');buttons.className='button-row';
  const cancel=document.createElement('button');cancel.type='button';cancel.className='soft';cancel.textContent='Annuler';cancel.onclick=()=>dialog.close();
  const go=document.createElement('button');go.type='submit';go.className='danger';go.textContent='Confirmer la nouvelle progression';
  const selected=()=>scope.select.value==='class'?roster:roster.filter(s=>s.studentId===pupil.select.value);
  const targetName=()=>scope.select.value==='class'?className:selected()[0]?.displayName||'';
  const refresh=()=>{pupil.wrap.hidden=scope.select.value==='class';check.value='';checkText.textContent='Pour confirmer, recopie exactement : '+targetName();explanation.textContent=(part.select.value==='activity3'?'Activités 1 et 2 conservées. Les conversions et défis doivent être recommencés.':'Les trois activités et les défis doivent être recommencés.')+' Les XP historiques restent acquis.'+(scope.select.value==='class'?' '+roster.length+' élèves concernés.':'')};
  scope.select.onchange=refresh;pupil.select.onchange=refresh;part.select.onchange=refresh;refresh();
  buttons.append(cancel,go);form.append(title,description,scope.wrap,pupil.wrap,part.wrap,replayLabel,explanation,checkLabel,feedback,buttons);dialog.append(form);document.body.append(dialog);
  let submitting=false;
  dialog.addEventListener('cancel',e=>{if(submitting)e.preventDefault()});
  dialog.addEventListener('close',()=>{dialog.remove();abaqueRestartBusy=false;abaqueRestartButton.disabled=false},{once:true});
  form.onsubmit=async e=>{
   e.preventDefault();if(submitting)return;
   const targets=selected(),name=targetName(),selectedScope=scope.select.value,selectedPart=part.select.value;
   if(!targets.length||!name||check.value.trim()!==name){feedback.textContent='Le nom de confirmation ne correspond pas.';return}
   if(seq!==authLoadSequence||$('auth-app').value!=='abaque-longueurs'||$('auth-class').value!==classId){feedback.textContent='La classe a changé : ferme et recharge la liste.';return}
   submitting=true;for(const node of [scope.select,pupil.select,part.select,replay,check,cancel,go])node.disabled=true;
   feedback.textContent='Enregistrement de la nouvelle progression…';
   try{
    const result=await abaqueTeacherRequest('teacher-parcours-restart',classId,{confirmed:true,scope:selectedScope,part:selectedPart,repeatXp:replay.checked,students:targets.map(({studentId,resetEpoch})=>({studentId,resetEpoch}))});
    if(result.count!==targets.length||result.part!==selectedPart||result.repeatXp!==replay.checked)throw Error('Accusé serveur inattendu.');
    dialog.close();authSay('✓ Nouvelle progression enregistrée · '+result.count+' élève(s).');
   }catch(error){
    feedback.textContent='Opération non confirmée : '+error.message+'. Ferme et recharge la liste avant de réessayer.';
    cancel.disabled=false;submitting=false;
   }
  };
  dialog.showModal();check.focus();
 }catch(error){authSay('Impossible de préparer la nouvelle progression : '+error.message)}
 finally{if(!document.querySelector('dialog.parcours-dialog[open]')){abaqueRestartBusy=false;abaqueRestartButton.disabled=false}}
}
abaqueRestartButton.onclick=()=>void openAbaqueRestart();

const teacherTabs=['home','apps','authorizations','results','management'];
installMilieuProfessor({sb,url,key});
function showTeacherTab(tab,requestedStudent=null){
 const selected=teacherTabs.includes(tab)?tab:'home';
 if(selected!=='results')detachResultsOverviewSticky();
 for(const t of teacherTabs){
  const node=document.getElementById('teacher-'+t);
  if(node)node.hidden=t!==selected;
 }
 if(selected==='apps')loadTeacherAppPreview();
 if(selected==='authorizations')void loadAuthorizations(requestedStudent);
 if(selected==='management'&&!busy)run(refresh);
 if(selected==='home'&&!busy)run(refreshGlobalRequests);
 if(selected==='results' && !currentTeacherSpace)run(showResults);
 window.scrollTo({top:0,behavior:'instant'});
}
document.querySelectorAll('[data-teacher-tab]').forEach(b=>b.addEventListener('click',()=>showTeacherTab(b.dataset.teacherTab)));
document.querySelectorAll('[data-results]').forEach(b=>b.addEventListener('click',()=>{
 const label=CLASS_SPACES[b.dataset.results]?.name; if(!label)return; currentTeacherSpace=b.dataset.results; $('class-selector').value=CLASS_SPACES[currentTeacherSpace].id;
 syncResultsClassPicker();
 showTeacherTab('results'); refresh().then(showResults).catch(e=>msg(e.message));
}));
function applyTeacherPlayerMode(){
 const btn=$('teacher-player-connect'),studentBtn=$('teacher-student-connect');
 if(btn)btn.hidden=teacherPlayerActive;
 if(studentBtn)studentBtn.hidden=testStudentASelected&&!teacherPlayerActive;
 document.querySelectorAll('.teacher-space-main[data-space]').forEach(link=>{
  const target=new URL(link.href);
  if(teacherPlayerActive)target.searchParams.set('joueur','prof');
  else target.searchParams.delete('joueur');
  link.href=target.href;
 });
}
$('teacher-student-connect').onclick=()=>run(async()=>{
 const owner=(await sb.auth.getSession()).data.session?.user;
 if(!owner||owner.is_anonymous)throw Error('Session professeur requise.');
 const approved=await approvedTestStudentA();
 try{
  localStorage.removeItem(teacherPlayerKey(owner.id));
  localStorage.setItem(testStudentModeKey(owner.id),'1');
 }catch{throw Error('Impossible d’enregistrer le choix du profil de test.')}
 teacherPlayerActive=false;testStudentASelected=approved;
 applyTeacherPlayerMode();
 location.assign(testStudentADestination(approved));
});
$('teacher-player-connect').onclick=()=>run(async()=>{
 const classroom=$('class-selector').value;
 if(!classroom)throw Error('Aucune classe professeur disponible.');
 // Le serveur vérifie la session professeur et sa fiche joueur, sans créer de compte.
 const player=await call('teacher-player',{classId:classroom});
 if(player.status!=='approved'||player.displayName!=='Monsieur T')
  throw Error('Le profil Monsieur T n’est pas disponible pour ce compte professeur.');
 const owner=(await sb.auth.getSession()).data.session?.user;
 if(!owner||owner.is_anonymous)throw Error('Session professeur requise.');
 try{
  localStorage.setItem(teacherPlayerKey(owner.id),'1');
  localStorage.removeItem(testStudentModeKey(owner.id));
 }catch{
  throw Error('Impossible d’enregistrer la connexion joueur sur cet appareil.');
 }
 teacherPlayerActive=true;testStudentASelected=false;
 applyTeacherPlayerMode();
 alert('Connecté à Monsieur T');
});
document.querySelectorAll('[data-space]').forEach(a=>{
 const space=CLASS_SPACES[a.dataset.space];
 if(!space)return;
 const u=new URL(a.href);
 u.searchParams.set('class',space.id);
 u.searchParams.set('name',space.name);
 a.href=u.href;
});
document.querySelectorAll('.teacher-space .teacher-space-small[href]').forEach(a=>{
 const slug=new URL(a.href).searchParams.get('space');
 const space=CLASS_SPACES[slug];
 if(space){const u=new URL(a.href);u.searchParams.set('class',space.id);u.searchParams.set('name',space.name);a.href=u.href}
});
const APP_SECTIONS=[['objectif','Objectif'],['calculs_ecrits','Calculs écrits'],['depassement','Dépassement'],['revision','Révision'],['outil','Outils'],['jeux','Jeux']];
const ALL_SECTIONS=[['test','🧪 Tests'],...APP_SECTIONS];

async function loadTeacherAppPreview(){
 const body=$('teacher-app-tbody');if(!body)return;
 body.replaceChildren();
 const loading=document.createElement('tr'),loadingCell=document.createElement('td');loadingCell.colSpan=body.closest('table')?.querySelector('thead tr')?.children.length||10;loadingCell.textContent='Chargement du tableau GLOBAL…';loading.append(loadingCell);body.append(loading);
 try{
  const data=await resultCall('teacher-app-matrix-get');
  if(!Array.isArray(data.spaces))throw Error('Catalogue des classes indisponible');
  const APP_SPACES=data.spaces.map(s=>[s.slug,s.label]);
  const header=body.closest('table')?.querySelector('thead tr');
  if(header){
   const first=header.firstElementChild,last=[...header.children].slice(-4);
   const columns=APP_SPACES.map(([slug,label])=>{
    const th=document.createElement('th'),button=document.createElement('button');
    button.type='button';button.dataset.matrixClearDay=slug;button.className='teacher-matrix-clear';button.textContent='Vider « Du jour »';
    th.append(document.createTextNode(label+' '),button);return th;
   });
   header.replaceChildren(first,...columns,...last);
   const scroll=body.closest('.teacher-app-scroll');
   if(scroll){scroll.classList.toggle('teacher-app-scroll-dynamic',APP_SPACES.length!==5);scroll.style.setProperty('--teacher-app-min-width',Math.max(900,600+APP_SPACES.length*150)+'px');}
  }
  loadingCell.colSpan=APP_SPACES.length+5;
  const entries=new Map((data.entries||[]).map(e=>[e.preset_slug+'|'+e.app_key,e]));
  const {data:{session:allSession}}=await sb.auth.getSession();
  let allSettings=new Map();
  if(allSession?.access_token){
    try{
      const response=await fetch(url+'/functions/v1/connect-lab-catalog',{method:'POST',headers:{apikey:key,authorization:'Bearer '+allSession.access_token,'content-type':'application/json'},body:JSON.stringify({action:'all',classId:labTestClass})});
      if(response.ok){const all=await response.json();if(all.ok&&Array.isArray(all.apps))allSettings=new Map(all.apps.map(a=>[a.app_key,a]));}
    }catch{}
  }
  const saveAll=async(app,allOrder,section,controls=[])=>{
    if(saving)return false;
    if(!allSession?.access_token){info('Connexion professeur requise pour le classement Toutes.',true);return false}
    saving=true;controls.forEach(c=>c.disabled=true);
    try{
      const response=await fetch(url+'/functions/v1/connect-lab-catalog',{method:'POST',headers:{apikey:key,authorization:'Bearer '+allSession.access_token,'content-type':'application/json'},body:JSON.stringify({action:'set-all',classId:labTestClass,appKey:app.app_key,allOrder,section})});
      const saved=await response.json();if(!response.ok||!saved.ok)throw Error(saved.error||'Enregistrement impossible');
      allSettings.set(app.app_key,{...allSettings.get(app.app_key),all_order:allOrder,section,stage:section==='test'?'test':'published'});
      info('✓ Paramètres du HUB Toutes enregistrés');return true;
    }catch(error){info('HUB Toutes : '+error.message,true);return false}
    finally{saving=false;controls.forEach(c=>c.disabled=false)}
  };
  const commonOrder=app=>{const values=APP_SPACES.map(([slug])=>entries.get(slug+'|'+app.app_key)?.display_order).filter(Number.isFinite);return values.length&&values.every(v=>v===values[0])?values[0]:(app.display_order??0)};
  const apps=(data.apps||[]).filter(a=>a.app_key!=='connect-lab').sort((a,b)=>commonOrder(a)-commonOrder(b)||a.title.localeCompare(b.title,'fr'));
  const images={'addition-ecrite-simple':'./assets/miniatures/addition-ecrite-simple.webp','multiplication-ecrite-simple':'./assets/miniatures/multiplication-ecrite-simple.webp','soustraction-ecrite-simple':'./assets/miniatures/soustraction-ecrite-simple.webp'};
  const feedback=$('teacher-app-feedback');
  const info=(text,error=false)=>{if(feedback){feedback.textContent=text;feedback.classList.toggle('error',error)}};
  let saving=false;
  const current=(slug,app)=>entries.get(slug+'|'+app.app_key)||{visible:false,featured:false,section:APP_SECTIONS.some(([id])=>id===app.hub_section)?app.hub_section:'calculs_ecrits',display_order:app.display_order??0};
  const change=(slug,app,extra={})=>{const e=current(slug,app);return {slug,appKey:app.app_key,visible:!!e.visible,featured:!!e.featured,section:e.section||'calculs_ecrits',order:Number(e.display_order??app.display_order??0),...extra}};
  async function save(changes,controls=[]){
   if(saving)return false;saving=true;controls.forEach(c=>c.disabled=true);info('Enregistrement…');
   try{
    for(const item of changes){await resultCall('teacher-app-matrix-save',{changes:[item]});const k=item.slug+'|'+item.appKey;entries.set(k,{...entries.get(k),preset_slug:item.slug,app_key:item.appKey,visible:item.visible,featured:item.featured,section:item.section,display_order:item.order})}
    for(const c of changes){const k=c.slug+'|'+c.appKey;entries.set(k,{...entries.get(k),preset_slug:c.slug,app_key:c.appKey,visible:c.visible,featured:c.featured,section:c.section,display_order:c.order})}
    info('✓ Réglages enregistrés');return true;
   }catch(e){info('Échec de l’enregistrement : '+e.message,true);return false}
   finally{saving=false;controls.forEach(c=>c.disabled=false)}
  }
  body.replaceChildren();
  for(const [index,app] of apps.entries()){
   const tr=document.createElement('tr');tr.className='teacher-matrix-row';tr.dataset.order=String(commonOrder(app));tr.dataset.title=app.title;
   const identity=document.createElement('td'),link=document.createElement('a');identity.className='teacher-app-identity';link.className='teacher-matrix-app-link';link.target='_blank';link.rel='noopener noreferrer';
   const href=app.launch_url||app.url;if(href)link.href=href;else link.classList.add('no-link');
   // Le lien du tableau Applications doit transmettre la classe et le profil
   // Monsieur T pour les jeux Connect, indépendamment de leur visibilité dans les HUB.
   if((app.app_key==='soustraction-ecrite-simple'||app.app_key==='addition-ecrite-multiple'||mixedAllowed(app.app_key))&&href){
    link.title='Tester '+app.title+' avec le profil Monsieur T (compte professeur)';
    link.onclick=event=>{
     if(!teacherPlayerActive){event.preventDefault();info('Clique d’abord sur « Jouer avec Monsieur T » pour tester '+app.title+'.',true);return}
     const currentClass=$('class-selector')?.value;
     if(!currentClass){event.preventDefault();info('Sélectionne d’abord une classe pour tester Soustraction.',true);return}
     const target=new URL(href,location.href);
     target.searchParams.set('class',currentClass);
     target.searchParams.set('joueur','prof');
     link.href=target.href;
    };
   }
   const img=document.createElement('img');img.loading='lazy';img.alt='';img.src=app.image_url||images[app.app_key]||'./assets/brand/favicon.png';
   img.onerror=()=>{img.onerror=null;img.src=images[app.app_key]||'./assets/brand/favicon.png'};
   const name=document.createElement('strong');name.textContent=app.title;link.append(img,name);identity.append(link);tr.append(identity);
   const controls=[];
   for(const [slug,label] of APP_SPACES){
    const td=document.createElement('td'),wrap=document.createElement('div');td.className='teacher-matrix-class-cell';wrap.className='teacher-matrix-controls';
    function addCheck(field,caption){
     const control=document.createElement('label'),input=document.createElement('input'),captionEl=document.createElement('span');
     control.className='teacher-matrix-check';input.type='checkbox';input.checked=!!current(slug,app)[field];
     input.setAttribute('aria-label',caption+' — '+label+' — '+app.title);captionEl.textContent=caption;control.append(input,captionEl);wrap.append(control);
     input.onchange=async()=>{const previous=!input.checked;if(!await save([change(slug,app,{[field]:input.checked})],[input]))input.checked=previous};
     return input;
    }
    const visible=addCheck('visible','Visible'),featured=addCheck('featured','Du jour');
    const section=document.createElement('select');section.className='teacher-matrix-select';section.setAttribute('aria-label','Catégorie — '+label+' — '+app.title);
    for(const [key,title] of APP_SECTIONS)section.add(new Option(title,key));
    section.value=current(slug,app).section||'calculs_ecrits';
    section.onchange=async()=>{const previous=current(slug,app).section||'calculs_ecrits';if(!await save([change(slug,app,{section:section.value})],[section]))section.value=previous};
    wrap.append(section);td.append(wrap);tr.append(td);controls.push({slug,visible,featured,section});
   }
   const all=document.createElement('td');all.className='teacher-matrix-everywhere';
   const bulk=(caption,value)=>{const btn=document.createElement('button');btn.type='button';btn.className='teacher-matrix-action'+(value?'':' subdued');btn.textContent=caption;
    btn.onclick=async()=>{const changes=controls.map(c=>change(c.slug,app,{visible:value}));if(await save(changes,[...all.querySelectorAll('button')]))controls.forEach(c=>c.visible.checked=value)};all.append(btn)};
   bulk('Visible partout',true);bulk('Cacher partout',false);tr.append(all);
   const allConfig=allSettings.get(app.app_key);
   const orderCell=document.createElement('td');orderCell.className='teacher-matrix-order';
   const order=document.createElement('input');order.type='number';order.min='0';order.max='100000';order.value=String(commonOrder(app));order.setAttribute('aria-label','Ordre global — '+app.title);
   const ok=document.createElement('button');ok.type='button';ok.textContent='OK';ok.className='teacher-matrix-order-ok';
   const applyOrder=async()=>{const num=Number(order.value);if(!Number.isInteger(num)||num<0||num>100000){info('Ordre incorrect : entier entre 0 et 100000',true);return}
    if(saving||!allConfig)return;
    if(!await save(APP_SPACES.map(([slug])=>change(slug,app,{order:num})),[order,ok])){info('Ordre des classes : enregistrement incomplet, réessaie.',true);return}
    app.display_order=num;tr.dataset.order=String(num);sortRows();
    if(!await saveAll(app,num,allSettings.get(app.app_key)?.section||allConfig.section||'calculs_ecrits',[order,ok])){info('Ordre des classes enregistré, mais pas celui de Toutes. Réessaie.',true);return}
    order.classList.remove('dirty');ok.classList.remove('dirty');info('✓ Ordre enregistré pour les classes et Toutes');
   };
   order.oninput=()=>{order.classList.add('dirty');ok.classList.add('dirty')};order.onkeydown=e=>{if(e.key==='Enter'){e.preventDefault();applyOrder()}};ok.onclick=applyOrder;
   orderCell.append(order,ok);tr.append(orderCell);
   if(!allConfig){order.disabled=true;ok.disabled=true;orderCell.title='Classement Toutes indisponible : recharge le tableau.'}
   else if(Number(allConfig.all_order)!==commonOrder(app)){orderCell.title='Ordres existants différents : OK appliquera cette valeur aux classes et à Toutes.'}
   // La page Toutes possède sa propre catégorie, indépendante des cinq classes.
   const allSectionCell=document.createElement('td');
   allSectionCell.className='teacher-matrix-all-section';
   const allSection=document.createElement('select');
   allSection.className='teacher-matrix-select';
   allSection.setAttribute('aria-label','Section Toutes — '+app.title);
   for(const [key,title] of ALL_SECTIONS)allSection.add(new Option(title,key));
   allSection.value=allConfig?.section|| (allConfig?.stage==='test'?'test':app.hub_section||'calculs_ecrits');
   allSection.disabled=!allConfig;
   allSection.onchange=async()=>{
    if(!allConfig)return;
    const previous=allSettings.get(app.app_key)?.section||allConfig.section||app.hub_section||'calculs_ecrits';
    if(!await saveAll(app,Number(allSettings.get(app.app_key)?.all_order??allConfig.all_order),allSection.value,[allSection]))allSection.value=previous;
   };
   allSectionCell.append(allSection);
   tr.insertBefore(allSectionCell,orderCell);
   const position=document.createElement('td');position.className='teacher-matrix-position';position.textContent=String(index+1);tr.append(position);body.append(tr);
  }
  function sortRows(){const rows=[...body.querySelectorAll('tr.teacher-matrix-row')];rows.sort((a,b)=>Number(a.dataset.order)-Number(b.dataset.order)||a.dataset.title.localeCompare(b.dataset.title,'fr'));rows.forEach((row,index)=>{row.lastElementChild.textContent=String(index+1);body.append(row)})}
  document.querySelectorAll('[data-matrix-clear-day]').forEach(btn=>{btn.onclick=async()=>{
   const slug=btn.dataset.matrixClearDay,affected=apps.filter(app=>current(slug,app).featured);
   if(!affected.length){info('Aucune sélection « Du jour » à retirer');return}
   if(!confirm('Retirer '+affected.length+' sélection(s) « Du jour » de cette colonne ?'))return;
   if(await save(affected.map(app=>change(slug,app,{featured:false})),[btn]))loadTeacherAppPreview();
  }});
  if(!apps.length){const tr=document.createElement('tr'),td=document.createElement('td');td.colSpan=APP_SPACES.length+5;td.textContent='Aucune application à afficher.';tr.append(td);body.append(tr)}
 }catch(e){body.replaceChildren();const tr=document.createElement('tr'),td=document.createElement('td');td.colSpan=body.closest('table')?.querySelector('thead tr')?.children.length||10;td.textContent='Impossible de charger : '+e.message;tr.append(td);body.append(tr)}
}
