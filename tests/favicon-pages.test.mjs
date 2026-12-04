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
