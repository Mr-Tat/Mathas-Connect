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

test('Mini M sans pastille : contraste commun et lanceurs versionnés',()=>{
 const paths=['assets/brand/favicon-addition-multiple.svg','assets/brand/favicon-abaque.svg'];
 const icons=paths.map(p=>readFileSync(join(root,p),'utf8'));
 const mark=s=>s.match(/<path id="mathas-mini-m-mark"[^>]*\/>/)?.[0];
 assert.ok(mark(icons[0]),'M vectoriel manquant');
 assert.equal(mark(icons[0]),mark(icons[1]),'Le M doit être strictement identique sur les deux applications');
 for(const icon of icons){
   assert.match(icon,/viewBox="0 0 64 64"/);
   assert.match(icon,/#42B0D4/,'M bleu clair commun éclairci');
   assert.doesNotMatch(icon,/<path id="mathas-mini-m-mark"[^>]*\bstroke=/,'Le mini M ne doit pas avoir de contour');
   assert.doesNotMatch(icon,/#f8fbff/,'Aucune pastille blanche');
   assert.match(icon,/rect x="3" y="3" width="33" height="29"/,'Fond local fondu dans le pictogramme');
 }
 assert.ok(icons[0].includes('fill="#23784d"/>')&&icons[1].includes('fill="#167b82"/>'),'Fond du M identique au fond original de chaque jeu');
 assert.match(icons[0],/font-family="monospace"/,'Calcul posé original conservé');
 assert.match(icons[0],/>49<\/text>/,'Résultat du calcul conservé');
 assert.match(icons[1],/M12 50Q29 62 52 47/,'Flèche de conversion originale conservée');
 assert.match(icons[1],/M24 8v35M40 8v35M7 20h50/,'Tableau original conservé');
 for(const p of ['apps/addition-plusieurs/index.html','apps/GRAN-abaque-m-1/index.html','apps/GRAN-abaque-m-1/professeur.html','apps/abaque-longueurs/index.html','apps/abaque-longueurs/professeur.html']){
   assert.ok(readFileSync(join(root,p),'utf8').includes('svg?v=20261205-mini-m-light-no-stroke-v4'),p+' : favicon non versionné');
 }
 const shared=readFileSync(join(root,'apps/objective-record/eleve.html'),'utf8');
 assert.ok(shared.includes("iconName==='addition-multiple'?'?v=20261205-mini-m-light-no-stroke-v4'"),'Lanceur partagé non versionné');
 const hub=readFileSync(join(root,'hub.html'),'utf8');
 assert.ok(hub.includes('favicon-hub.png?v=20261204-transparent'),'HUB inchangé');
});

test('Le bleu du mini M est fixé au milieu des couleurs du logo Math’as',()=>{
 const full=readFileSync(join(root,'assets/brand/mathas-m-hub-hd.svg'),'utf8');
 const colors=[...full.matchAll(/<path fill="(#[0-9a-f]{6})"/gi)].slice(0,2).map(x=>x[1]);
 assert.deepEqual(colors.map(x=>x.toLowerCase()),['#00f4f9','#080458']);
 const mid='#'+[1,3,5].map(i=>Math.round((parseInt(colors[0].slice(i,i+2),16)+parseInt(colors[1].slice(i,i+2),16))/2).toString(16).padStart(2,'0')).join('');
 assert.equal(mid,'#047ca9','Point de départ : milieu RVB du grand logo');
 for(const p of ['assets/brand/favicon-addition-multiple.svg','assets/brand/favicon-abaque.svg']){
  const icon=readFileSync(join(root,p),'utf8');
  assert.match(icon,/id="mathas-mini-m-mark"[^>]*fill="#42B0D4"/);
  assert.doesNotMatch(icon,/<path id="mathas-mini-m-mark"[^>]*\\bstroke=/,'Sans contour sombre');
 }
});

test('Mini M des deux pilotes : même chemin, même bleu éclairci et aucun trait sombre',()=>{
 const svgs=['favicon-addition-multiple.svg','favicon-abaque.svg'].map(name=>readFileSync(join(root,'assets/brand',name),'utf8'));
 const marks=svgs.map(svg=>svg.match(/<path id="mathas-mini-m-mark"[^>]*\/>/)?.[0]);
 assert.ok(marks[0]&&marks[1],'M vectoriel présent');
 assert.equal(marks[0],marks[1],'M identique sur tous les pilotes');
 for(const mark of marks){
  assert.match(mark,/fill="#42B0D4"/);
  assert.doesNotMatch(mark,/\bstroke=/,'Aucun trait autour du M');
 }
});
