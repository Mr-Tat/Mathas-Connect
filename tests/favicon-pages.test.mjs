import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync,readdirSync,existsSync,statSync} from 'node:fs';
import {resolve,join,dirname,relative,sep} from 'node:path';
import {fileURLToPath} from 'node:url';

const root=resolve(fileURLToPath(new URL('..',import.meta.url)));
function pages(folder){
 const result=[];
 for(const entry of readdirSync(folder,{withFileTypes:true})){
  if(entry.name==='.git'||entry.name==='node_modules')continue;
  const path=join(folder,entry.name);
  if(entry.isDirectory())result.push(...pages(path));
  else if(entry.isFile()&&entry.name.endsWith('.html'))result.push(path);
 }
 return result;
}
function attribute(tag,name){
 const attrs=Array.from(tag.matchAll(/\b([a-z][\w-]*)\s*=\s*(["'])(.*?)\2/gi));
 return attrs.find(match=>match[1].toLowerCase()===name)?.[3]||null;
}

// Exception visuelle approuvée : seules les deux jambes peuvent perdre 4 unités en bas.
function miniMShort(full){return full.replace('M8 8h4v20H8z M24 8h4v20h-4z','M8 8h4v16H8z M24 8h4v16h-4z');}
function miniMValid(mark,full){return typeof full==='string'&&(mark===full||mark===miniMShort(full));}
test('Chaque page HTML Connect et chaque sous-jeu ont un favicon local valide',()=>{
 const html=pages(root);
 assert.ok(html.length>=42,'Le contrôle doit inclure les jeux et maquettes, pas seulement les pages racines');
 for(const file of html){
  const source=readFileSync(file,'utf8');
  const links=Array.from(source.matchAll(/<link\b[^>]*>/gi),match=>match[0]);
  const icons=links.filter(tag=>/^(?:shortcut\s+)?icon$/i.test(attribute(tag,'rel')||''));
  const name=relative(root,file);
  assert.ok(icons.length>0,name+' : favicon manquant');
  const href=attribute(icons[0],'href');
  assert.ok(href,name+' : favicon sans chemin');
  assert.ok(!/^(?:https?:)?\/\//i.test(href),name+' : utiliser une ressource locale stable');
  const resolved=resolve(dirname(file),decodeURIComponent(href.split(/[?#]/)[0]));
  assert.ok(resolved.startsWith(root+sep),name+' : chemin favicon hors du dépôt');
  assert.ok(existsSync(resolved)&&statSync(resolved).isFile(),name+' : fichier favicon introuvable : '+href);
 }
});


test('Les lanceurs scolaires ont des favicons dédiés et le HUB garde son M',()=>{
 const expected={"hub.html":"hub","index.html":"hub","connexion.html":"hub","prof.html":"hub","projection.html":"hub","projection-v2.html":"hub","apps/addition-plusieurs/index.html":"addition-multiple","apps/multiplication-simple/index.html":"multiplication","apps/soustraction-simple/index.html":"soustraction","apps/calculs-melanges/index.html":"melange","apps/GRAN-abaque-m-1/index.html":"abaque","apps/GRAN-abaque-m-1/professeur.html":"abaque","apps/abaque-longueurs/index.html":"abaque","apps/abaque-longueurs/professeur.html":"abaque","apps/objective-record/eleve.html":"addition-simple","apps/objective-record/engines/addition-simple/index.html":"addition-simple"};
 for(const [path,key] of Object.entries(expected)){
  const html=readFileSync(join(root,path),'utf8');
  const tag=Array.from(html.matchAll(/<link\b[^>]*>/gi),m=>m[0]).find(tag=>attribute(tag,'rel')==='icon');
  assert.ok(tag,path);
  assert.ok(attribute(tag,'href').split(/[?#]/)[0].endsWith('favicon-'+key+(key==='hub'?'.png':'.svg')),path);
 }
 const shared=readFileSync(join(root,'apps/objective-record/eleve.html'),'utf8');
 for(const key of ['addition-simple','addition-multiple','multiplication','soustraction','melange'])assert.ok(shared.includes("'"+key+"':'"+key+"'"),key);
 const middle=readFileSync(join(root,'apps/DIV-Milieu-de-segment-1/index.html'),'utf8');
 assert.ok(middle.includes('./favicon.svg'));
});


test('Le favicon HUB angulaire possède la transparence PNG et une source vectorielle',()=>{
 const png=readFileSync(join(root,'assets/brand/favicon-hub.png'));
 assert.equal(png.readUInt32BE(16),64);assert.equal(png.readUInt32BE(20),64);
 assert.ok(png.includes(Buffer.from('tRNS')),'palette alpha PNG absente');
 const svg=readFileSync(join(root,'assets/brand/mathas-m-hub-hd.svg'),'utf8');
 assert.ok(svg.includes('viewBox="0 0 256 256"')&&svg.includes('#080458'));
 for(const path of ['hub.html','index.html','connexion.html','prof.html','projection.html','projection-v2.html'])assert.ok(readFileSync(join(root,path),'utf8').includes('favicon-hub.png?v=20261204-transparent'),path);
});


test('Quatre calculs écrits : palettes cohérentes, chiffres supprimés, mini M commun',()=>{
 const expected={
   'addition-simple':['#0B1935','#76C4FF'],
   'addition-multiple':['#0B1935','#76C4FF'],
   'multiplication':['#0B3335','#2DD4BF'],
   'soustraction':['#10271D','#F2BD62']
 };
 const marks=[];
 for(const [key,[fond,accent]] of Object.entries(expected)){
  const svg=readFileSync(join(root,'assets/brand','favicon-'+key+'.svg'),'utf8');
  assert.ok(svg.includes('viewBox="0 0 64 64"'),key);
  assert.ok(svg.includes('rx="13" fill="'+fond+'"'),key+' : fond incorrect');
  assert.ok(svg.includes('<g fill="'+accent+'">'),key+' : accent incorrect');
  assert.ok(!/<text\b/i.test(svg),key+' : aucun chiffre ni texte à taille miniature');
  assert.ok(svg.includes('<rect x="8" y="48" width="48" height="4"/>'),key+' : barre du calcul posé');
  const mark=svg.match(/<path id="mathas-mini-m-mark"[^>]*\/>/)?.[0];
  assert.ok(mark&&mark.includes('fill="#42B0D4"'),key+' : signature Math’as');
  assert.ok(!mark.includes('stroke='),key+' : aucun contour du M');
  marks.push(mark);
 }
 assert.equal(new Set(marks).size,1,'Même mini M à l’identique sur les quatre calculs écrits');
 const abaque=readFileSync(join(root,'assets/brand/favicon-abaque.svg'),'utf8');
 assert.ok(abaque.includes(marks[0]),'Même mini M que sur l’Abaque');
 for(const key of ['addition-simple','addition-multiple']){
  const svg=readFileSync(join(root,'assets/brand','favicon-'+key+'.svg'),'utf8');
  assert.ok(svg.includes('M16 24h4v8h8v4'),key+' : + visible');
 }
 const multi=readFileSync(join(root,'assets/brand/favicon-addition-multiple.svg'),'utf8');
 const simple=readFileSync(join(root,'assets/brand/favicon-addition-simple.svg'),'utf8');
 assert.ok(multi.includes('<rect x="36" y="12"')&&multi.includes('<rect x="36" y="24"')&&multi.includes('<rect x="36" y="36"'),'Addition multiple : trois rangées');
 assert.ok(simple.includes('<rect x="36" y="20"')&&simple.includes('<rect x="36" y="32"'),'Addition simple : deux rangées');
 assert.ok(!simple.includes('<rect x="36" y="12"'),'Distinction des deux additions');
 for(const key of Object.keys(expected)){
  const svg=readFileSync(join(root,'assets/brand','favicon-'+key+'.svg'),'utf8');
  assert.ok(svg.includes('<rect x="36" y="56" width="8" height="4"/>'),'Résultat schématique entièrement dans le cadre');
 }
 assert.ok(readFileSync(join(root,'assets/brand/favicon-multiplication.svg'),'utf8').includes('M12 28l4-4 8 8 8-8'),'Multiplication : signe ×');
 assert.ok(readFileSync(join(root,'assets/brand/favicon-soustraction.svg'),'utf8').includes('<rect x="8" y="36" width="20" height="4"/>'),'Soustraction : signe − descendu de 1 px à 16');
 const version='?v=20261205-calculs-colors-v1';
 for(const [page,key] of [
   ['apps/addition-plusieurs/index.html','addition-multiple'],
   ['apps/multiplication-simple/index.html','multiplication'],
   ['apps/soustraction-simple/index.html','soustraction'],
   ['apps/objective-record/engines/addition-simple/index.html','addition-simple']
 ]){
  const expectedVersion=['multiplication','soustraction'].includes(key)?'?v=20261205-calculs-fine-align-v2':version;
  assert.ok(readFileSync(join(root,page),'utf8').includes('favicon-'+key+'.svg'+expectedVersion),page+' : cache favicon non renouvelé');
 }
 const shared=readFileSync(join(root,'apps/objective-record/eleve.html'),'utf8');
 assert.ok(shared.includes('favicon-addition-simple.svg'+version),'Favicon initial de la page partagée');
 assert.ok(shared.includes("['addition-simple','addition-multiple','multiplication','soustraction'].includes(iconName)"),'Sélection dynamique des quatre calculs');
 assert.ok(shared.includes("iconName==='multiplication'||iconName==='soustraction'?'20261205-calculs-fine-align-v2':'20261205-calculs-colors-v1'"),'Cache mis à jour pour les deux corrections optiques');
 assert.ok(shared.includes(version),'Lanceur partagé avec cache renouvelé');
 assert.ok(readFileSync(join(root,'hub.html'),'utf8').includes('favicon-hub.png?v=20261204-transparent'),'HUB inchangé');
});
test('Le bleu du mini M dérive des couleurs du grand logo Math’as',()=>{
 const full=readFileSync(join(root,'assets/brand/mathas-m-hub-hd.svg'),'utf8');
 const colors=[...full.matchAll(/<path fill="(#[0-9a-f]{6})"/gi)].slice(0,2).map(x=>x[1]);
 assert.deepEqual(colors.map(x=>x.toLowerCase()),['#00f4f9','#080458']);
 const mid='#'+[1,3,5].map(i=>Math.round((parseInt(colors[0].slice(i,i+2),16)+parseInt(colors[1].slice(i,i+2),16))/2).toString(16).padStart(2,'0')).join('');
 assert.equal(mid,'#047ca9','Point de départ : milieu RVB du grand logo');
 for(const p of ['assets/brand/favicon-addition-multiple.svg','assets/brand/favicon-abaque.svg']){
  const icon=readFileSync(join(root,p),'utf8');
  assert.match(icon,/id="mathas-mini-m-mark"[^>]*fill="#42B0D4"/);
  assert.doesNotMatch(icon,/<path id="mathas-mini-m-mark"[^>]*\bstroke=/,'Sans contour sombre');
 }
});

test('Mini M des deux pilotes : même chemin, même bleu éclairci et aucun trait sombre',()=>{
 const svgs=['favicon-addition-multiple.svg','favicon-abaque.svg'].map(name=>readFileSync(join(root,'assets/brand',name),'utf8'));
 const marks=svgs.map(svg=>svg.match(/<path id="mathas-mini-m-mark"[^>]*\/>/)?.[0]);
 assert.ok(marks[0]&&marks[1],'M vectoriel présent');
 assert.ok(miniMValid(marks[1],marks[0]),'M de référence ou exception inférieure limitée sur Abaque');
 for(const mark of marks){
  assert.match(mark,/fill="#42B0D4"/);
  assert.doesNotMatch(mark,/\bstroke=/,'Aucun trait autour du M');
 }
});

test('Mini M : trait d’un pixel à 16 px, même dessin dans les deux jeux',()=>{
 const list=['assets/brand/favicon-addition-multiple.svg','assets/brand/favicon-abaque.svg']
   .map(p=>readFileSync(join(root,p),'utf8'));
 const marks=list.map(s=>s.match(/<path id="mathas-mini-m-mark"[^>]*\/>/)?.[0]);
 assert.ok(marks[0]&&marks[1]);
 assert.ok(miniMValid(marks[1],marks[0]));
 assert.match(marks[0],/M8 8h4v20H8z M24 8h4v20h-4z/);
 assert.match(marks[0],/M12 12h4v4h-4z M20 12h4v4h-4z M16 16h4v4h-4z/);
 assert.doesNotMatch(marks[0],/\bstroke=/);
 // viewBox 64 unités : une maille de 4 unités = 1 px à 16x16, 2 px à 32x32.
 for(const s of list)assert.match(s,/viewBox="0 0 64 64"/);
});

test('Micro-ajustements du calcul écrit : un seul chiffre multiplicateur, × à gauche et − plus bas',()=>{
 const multi=readFileSync(join(root,'assets/brand/favicon-multiplication.svg'),'utf8');
 const sous=readFileSync(join(root,'assets/brand/favicon-soustraction.svg'),'utf8');
 assert.match(multi,/<path d="M12 28l4-4 8 8 8-8 4 4-8 8 8 8-4 4-8-8-8 8-4-4 8-8z" transform="translate\(-4 0\)"\/>/,'× reculé de 4 unités SVG = 1 px à 16');
 assert.ok(multi.includes('<rect x="36" y="20" width="8" height="8"/>')&&multi.includes('<rect x="48" y="20" width="8" height="8"/>'),'Multiplicande à deux chiffres');
 assert.ok(!multi.includes('<rect x="36" y="32" width="8" height="8"/>'),'Aucun second chiffre pour le multiplicateur');
 assert.ok(multi.includes('<rect x="48" y="32" width="8" height="8"/>'),'Un seul chiffre multiplicateur, aligné en unités');
 assert.ok(multi.includes('<rect x="36" y="56" width="8" height="4"/>')&&multi.includes('<rect x="48" y="56" width="8" height="4"/>'),'Résultat posé inchangé');
 assert.ok(sous.includes('<rect x="8" y="36" width="20" height="4"/>'),'Signe moins abaissé de 4 unités');
 assert.ok(!sous.includes('<rect x="8" y="32" width="20" height="4"/>'),'Ancien − absent');
 const tag=svg=>svg.match(/<path id="mathas-mini-m-mark"[^>]*\/>/)?.[0];
 const abaque=readFileSync(join(root,'assets/brand/favicon-abaque.svg'),'utf8');
 assert.equal(tag(multi),tag(sous),'M identique sur les deux calculs');
 assert.ok(miniMValid(tag(abaque),tag(multi)),'M de référence ou exception inférieure limitée sur Abaque');
 for(const svg of [multi,sous]){
   assert.match(svg,/viewBox="0 0 64 64"/);
   assert.doesNotMatch(svg,/<text\b/,'Aucun chiffre littéral');
 }
});

test('Charte des trois derniers favicons internes : palette réelle et mini M strictement commun',()=>{
 const mini=readFileSync(join(root,'assets/brand/favicon-addition-simple.svg'),'utf8')
  .match(/<path id="mathas-mini-m-mark"[^>]*\/>/)?.[0];
 assert.ok(mini,'Référence du mini M absente');
 const specs=[
  ['assets/brand/favicon-melange.svg','#111820',['#78D4D9','#E6BD7F','#BCA7DC'],'M13 39l4-4'],
  ['assets/brand/favicon-abaque.svg','#152334',['#86D8D2','#F3A441'],'M12 52Q30 62 52 50'],
  ['apps/DIV-Milieu-de-segment-1/favicon.svg','#38304E',['#F2EAE0','#9BCBA4','#F2CB75'],'M8 34H56']
 ];
 for(const [path,bg,accents,signature] of specs){
  const svg=readFileSync(join(root,path),'utf8');
  assert.match(svg,/viewBox="0 0 64 64"/,path);
  assert.ok(svg.includes('rx="13" fill="'+bg+'"'),path+' : fond');
  for(const color of accents)assert.ok(svg.includes(color),path+' : accent '+color);
  assert.ok(svg.includes(signature),path+' : pictogramme principal modifié ou effacé');
  assert.doesNotMatch(svg,/<text\b/i,path+' : texte ou microchiffres non autorisés');
  const stamp=svg.match(/<path id="mathas-mini-m-mark"[^>]*\/>/)?.[0];
  assert.ok(path.endsWith('favicon-melange.svg')?stamp===mini:miniMValid(stamp,mini),path+' : mini M commun (Mélange complet obligatoire)');
  assert.doesNotMatch(stamp,/\bstroke=/,path+' : contour interdit');
 }
 const melange=readFileSync(join(root,'assets/brand/favicon-melange.svg'),'utf8');
 assert.ok(melange.includes('<path d="M43 7h4v8h8v4h-8v8h-4v-8h-8v-4h8z" fill="#78D4D9"/>'),'Mélange : + de 5 × 5 px à 16, centre et épaisseur conservés');
 assert.ok(melange.includes('x="37" y="44" width="16" height="4"'),'Mélange : signe moins');
 assert.match(melange,/<path d="M13 39l4-4 7 7 7-7 4 4-7 7 7 7-4 4-7-7-7 7-4-4 7-7z" transform="translate\(-4 0\)" fill="#BCA7DC"\/>/,'Mélange : × reculé exactement de 1 px à 16');
 assert.ok(melange.includes('<rect x="8" y="59" width="48" height="3" fill="#D9E7EC"/>'),'Mélange : barre unique du calcul posé');
 assert.ok(!melange.includes('M43 9h4v6h6v4h-6v6h-4v-6h-6v-4h6z'),'Mélange : ancien + de 4 × 4 absent');
 assert.equal([...melange.matchAll(/<(?:path|rect)\b/g)].length,6,'Mélange : exactement M, +, ×, − et fond/barre');
 assert.doesNotMatch(melange,/\bstroke=/,'Mélange : aucun trait violet sous le −');
 assert.doesNotMatch(melange,/M39 46h14M39 53h14/,'Mélange : anciens traits effacés');
 assert.ok(melange.includes('x="37" y="44" width="16" height="4"'),'Mélange : − centré sur le × (y=46)');

 const abaque=readFileSync(join(root,'assets/brand/favicon-abaque.svg'),'utf8');
 assert.match(abaque,/M24 25v21M40 25v21M8 35h48/,'Tableau et colonnes conservés');
 assert.match(abaque,/M12 52Q30 62 52 50M42 50h10v9/,'Flèche de conversion conservée');
 const milieu=readFileSync(join(root,'apps/DIV-Milieu-de-segment-1/favicon.svg'),'utf8');
 assert.match(milieu,/<circle cx="32" cy="34" r="5" fill="#9BCBA4"/,'Marqueur du milieu');
 assert.match(milieu,/M19 48v4M32 48v6M45 48v4/,'Règle de moitié');
 for(const [path,needle] of [
  ['apps/calculs-melanges/index.html','favicon-melange.svg?v=20261205-melange-2x2-v4'],
  ['apps/DIV-Milieu-de-segment-1/index.html','favicon.svg?v=20261205-charte-favicons-restants-v1'],
  ['apps/GRAN-abaque-m-1/index.html','favicon-abaque.svg?v=20261205-charte-favicons-restants-v1'],
  ['apps/GRAN-abaque-m-1/professeur.html','favicon-abaque.svg?v=20261205-charte-favicons-restants-v1'],
  ['apps/abaque-longueurs/index.html','favicon-abaque.svg?v=20261205-charte-favicons-restants-v1'],
  ['apps/abaque-longueurs/professeur.html','favicon-abaque.svg?v=20261205-charte-favicons-restants-v1']
 ]){
  assert.ok(readFileSync(join(root,path),'utf8').includes(needle),path+' : cache non renouvelé');
 }
 const shared=readFileSync(join(root,'apps/objective-record/eleve.html'),'utf8');
 assert.ok(shared.includes("iconName==='melange'?'?v=20261205-melange-2x2-v4'"),'Mélange depuis lanceur partagé, cache renouvelé');
 for(const p of ['hub.html','index.html','projection.html'])
  assert.match(readFileSync(join(root,p),'utf8'),/favicon-hub.png\?v=20261204-transparent/,'HUB conservé');
});

test('Règle future : chaque favicon SVG interne porte le même mini M, sans chiffres',()=>{
 const brand=join(root,'assets/brand');
 const brandIcons=readdirSync(brand).filter(name=>/^favicon-[\w-]+\.svg$/.test(name))
  .map(name=>join(brand,name));
 const games=join(root,'apps');
 const nativeIcons=readdirSync(games,{withFileTypes:true})
  .filter(e=>e.isDirectory())
  .map(e=>join(games,e.name,'favicon.svg'))
  .filter(path=>existsSync(path));
 const list=[...brandIcons,...nativeIcons];
 assert.ok(list.length>=7,'Contrôle généralisé à toutes les applications internes');
 const ref=readFileSync(join(brand,'favicon-addition-simple.svg'),'utf8')
  .match(/<path id="mathas-mini-m-mark"[^>]*\/>/)?.[0];
 assert.ok(ref,'Mini M Math’as de référence absent');
 assert.match(ref,/fill="#42B0D4"/);
 for(const path of list){
  const s=readFileSync(path,'utf8');
  assert.match(s,/viewBox="0 0 64 64"/,path);
  assert.match(s,/<rect width="64" height="64" rx="13" fill="#[0-9a-fA-F]{6}"/,path+' : fond structuré');
  assert.doesNotMatch(s,/<text\b/i,path+' : aucun chiffre ou microtexte');
  const m=s.match(/<path id="mathas-mini-m-mark"[^>]*\/>/)?.[0];
  assert.ok(miniMValid(m,ref),path+' : modèle complet ou seule variante inférieure tolérée');
  assert.doesNotMatch(m,/\bstroke=/,path+' : pas de contour autour du M');
 }
});


test('Exception mini M : seul le raccourcissement inférieur de 4 unités est permis',()=>{
 const full='<path id="mathas-mini-m-mark" d="M8 8h4v20H8z M24 8h4v20h-4z M12 12h4v4h-4z M20 12h4v4h-4z M16 16h4v4h-4z" fill="#42B0D4"/>';
 const short=miniMShort(full);
 assert.notEqual(short,full);
 assert.ok(miniMValid(full,full));assert.ok(miniMValid(short,full));
 assert.ok(!miniMValid(short.replace('v16','v12'),full));
 assert.ok(!miniMValid(short.replace('#42B0D4','#FFFFFF'),full));
 assert.ok(!miniMValid(short.replace('M8 8','M8 4'),full));
});
