import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
const read=path=>readFileSync(new URL('../'+path,import.meta.url),'utf8');

test('Toutes opens a distinct professor HUB',()=>{
 const index=read('index.html'),hub=read('hub.html'),js=read('hub.js');
 assert.match(index,/id="teacher-all" href="\.\/hub\.html\?toutes=1/);
 assert.match(hub,/q\.get\('toutes'\)==='1'/);
 assert.match(js,/const allMode=/);
 assert.match(js,/if\(allMode\)/);
});
test('Tests is first, and cards are not duplicated in ordinary sections',()=>{
 const hub=read('hub.js');
 assert.match(hub,/apps\.filter\(a=>\(a\.all_section\|\|a\.hub_section\)!=='test'\)/);
 assert.match(hub,/apps\.filter\(a=>a\.all_section==='test'\)/);
 assert.match(hub,/groups\.unshift\(section\('tests'/);
 assert.match(hub,/classList\.remove\('collapsed'\)/);
});
test('catalogue Toutes requires authorized professor and has independent order',()=>{
 const edge=read('supabase/functions/connect-lab-catalog/index.ts');
 const verify=edge.indexOf("if(error||!user||user.is_anonymous)");
 const action=edge.indexOf("if(body.action==='all')");
 assert.ok(verify>=0&&action>verify);
 assert.match(edge,/\.eq\('can_manage',true\)/);
 assert.match(edge,/connect_hub_all_settings/);
 assert.match(edge,/all_order/);
});
test('the laboratory preserves demos but no longer displays another online catalog',()=>{
 const html=read('laboratoire.html');
 assert.doesNotMatch(html,/id="record-previews"/);
 assert.match(html,/id="apps"[^>]*hidden/);
 assert.match(html,/Ouvrir Tests dans le HUB Toutes/);
});
test('all-order storage is private and independent of school catalogues',()=>{
 const migration=read('supabase/migrations/20261105093000_connect_hub_toutes_settings.sql');
 assert.match(migration,/enable row level security/);
 assert.match(migration,/revoke all.*anon, authenticated/);
 assert.doesNotMatch(migration,/\bdelete\s+from\s+.*(?:connect_students|connect_xp)/i);
});

test('page Toutes uses its own section selector, independent of classes',()=>{
 const js=read('app.js'),html=read('index.html'),edge=read('supabase/functions/connect-lab-catalog/index.ts');
 const migration=read('supabase/migrations/20261106090000_hub_all_independent_sections.sql');
 assert.match(html,/<th>Partout<\/th><th>Section Toutes<\/th><th>Ordre<\/th>/);
 assert.match(js,/const ALL_SECTIONS=\[\['test'/);
 assert.match(js,/Section Toutes — /);
 assert.match(edge,/ALL_SECTIONS/);
 assert.match(edge,/all_section:/);
 assert.match(migration,/ADD COLUMN IF NOT EXISTS section/);
});

test('Abaque officiel : Toutes TEST et profils scolaires avec droits serveur',()=>{
 const hub=read('hub.js'),api=read('supabase/functions/connect-api/index.ts');
 const controls=read('apps/GRAN-abaque-m-1/connect/hub-all-controls.mjs');
 const panel=read('hub-toutes-auth.mjs');
 assert.match(hub,/playingAsTeacher&&connectedGameKeys\.has\(app\.app_key\)/);
 assert.match(hub,/target\.origin===location\.origin\|\|app\.app_key==='abaque-longueurs'/);
 assert.match(api,/abaqueSetting==null/);
 assert.match(api,/const query=includeAbaque/);
 assert.match(api,/abaqueCanOpen=abaqueProject/);
 assert.match(api,/from\('connect_abaque_classes'\)/);
 assert.match(controls,/teacher-pilot-approve/);
 assert.match(controls,/fictiveConfirmed:true/);
 assert.match(controls,/teacher-pilot-status/);
 assert.match(controls,/checkbox\.checked/);
 assert.match(panel,/if\(isTeacherMode\)/);
 assert.match(panel,/mountAbaqueAllHubControls/);
 assert.doesNotMatch(hub,/connect_hub_preset_entries/);
});

test('Catalogue référence élève vérifié, sans délégation du rôle professeur',()=>{
 const edge=read('supabase/functions/connect-lab-catalog/index.ts'),hub=read('hub.js'),app=read('app.js');
 const pupil=edge.slice(edge.indexOf("if(body.action==='reference-all')"),edge.indexOf("if(error||!user||user.is_anonymous)"));
 for(const term of ['connect_devices','approved','connect_students','archived_at','connect_enrollments','TEST_CLASS','left_at','allCatalogue'])assert.ok(pupil.includes(term),term);
 assert.match(hub,/action='reference-all'/);
 assert.match(hub,/toutesReturn=1/);
 assert.match(app,/cls===labTestClass&&params.get\('toutesReturn'\)==='1'/);
});
