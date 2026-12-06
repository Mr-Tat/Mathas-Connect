import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
const read=p=>readFileSync(new URL('../'+p,import.meta.url),'utf8');
test('Autorisations propose Mélange avec configuration par classe et élève',()=>{
 const page=read('index.html'),admin=read('app.js'),edge=read('supabase/functions/connect-results/index.ts');
 assert.match(page,/<option value="melange-calculs-ecrits">Calculs écrits mélangés<\/option>/);
 assert.match(admin,/const classId=cls\.value,appKey=\$\('auth-app'\)\.value/);
 assert.match(admin,/resultCall\(action,\{classId,appKey:\$\('auth-app'\)\.value/);
 assert.match(admin,/\$\('auth-app'\)\.onchange/);
 assert.match(edge,/connect_mixed_multiplier_locks.*select\('scope_key,multipliers,updated_at'\)/s);
 assert.match(edge,/connect_mixed_table_aid/);
});
test('Mélange applique les tables de départ et conserve les ajouts des élèves',()=>{
 const engine=read('apps/calculs-melanges/game-original.html');
 const host=read('apps/calculs-melanges/index.html');
 const bridge=read('apps/calculs-melanges/native-bridge.js');
 assert.match(engine,/teacherMultiplierVersion/);
 assert.match(engine,/s\.teacherMultiplierVersion===teacherMultiplierVersion&&m\.length/);
 assert.match(engine,/teacherMultiplierVersion:appliedTeacherMultiplierVersion/);
 assert.match(engine,/teacher-required/);
 assert.match(host,/multiplierLockVersion=loaded\.multiplierLockVersion/);
 assert.match(host,/data-multiplier-lock-version/);
 assert.match(bridge,/__mathasMixedMultiplierVersion/);
});
test('Mélange respecte le refus d’afficher les tables, sans interdire la réglette',()=>{
 const engine=read('apps/calculs-melanges/game-original.html');
 const bridge=read('apps/calculs-melanges/native-bridge.js');
 const host=read('apps/calculs-melanges/index.html');
 const sql=read('supabase/migrations/20261106083300_mixed_teacher_multiplier_and_table_aid_scope.sql');
 assert.match(engine,/name!=='tables'\|\|window\.__mathasMixedTeacherAllowTables!==false/);
 assert.match(bridge,/__mathasMixedTeacherAllowTables/);
 assert.match(host,/data-table-aid-allowed/);
 assert.match(sql,/ENABLE ROW LEVEL SECURITY/);
 assert.match(sql,/REVOKE ALL/);
});

test('Mélange sépare opérations et multiplicateurs et conserve leurs versions indépendantes',()=>{
 const page=read('index.html'),admin=read('app.js'),host=read('apps/calculs-melanges/index.html');
 const bridge=read('apps/calculs-melanges/native-bridge.js'),game=read('apps/calculs-melanges/game-original.html');
 const edge=read('supabase/functions/connect-results/index.ts');
 const migration=read('supabase/migrations/20261205131500_mixed_operation_locks_hard_selection.sql');
 assert.match(page,/id="auth-operations-block"/);
 assert.match(page,/id="auth-operations-save"/);
 assert.match(admin,/teacher-operations-get/);
 assert.match(admin,/teacher-operations-set/);
 assert.match(admin,/appKey==='melange-calculs-ecrits'/);
 assert.match(host,/expectedOperationLockVersion/);
 assert.match(host,/multipliersSelectedAtStart/);
 assert.match(bridge,/__mathasMixedOperationLock/);
 assert.match(bridge,/selected:\[\.\.\.s\.ops\]/);
 assert.match(game,/teacherOperationVersion/);
 assert.match(game,/minimumOperations\.includes\(op\)\)return/);
 assert.match(game,/chosenOp\(hardSession\.ops\)/);
 assert.match(game,/hardSession\?\.multipliers/);
 assert.match(game,/settings\.ops=minimumOperations\.length/);
 assert.match(edge,/connect_mixed_operation_locks/);
 assert.match(edge,/expectedOperationLockVersion/);
 assert.match(edge,/multipliersSelectedAtStart/);
 assert.match(migration,/ENABLE ROW LEVEL SECURITY/);
 assert.match(migration,/REVOKE ALL ON TABLE public\.connect_mixed_operation_locks FROM PUBLIC, anon, authenticated/);
 assert.doesNotMatch(migration,/jsonb_array_length\(p_selected\)<>3/);
 assert.match(migration,/v_new_flag:=NOT p_master AND jsonb_array_length\(p_selected\)=3/);
 assert.match(game,/points\.fullOperations&&points\.sudden&&points\.hard/);
});

test('Lanceur officiel : chaque ancre des adaptations existe dans le vrai moteur après ajout des autorisations',()=>{
 const host=read('apps/calculs-melanges/index.html');
 const game=read('apps/calculs-melanges/game-original.html');
 const needles=[...host.matchAll(/replaceStart\('([^']*)'/g)].map(x=>x[1]);
 assert.ok(needles.length>=5);
 for(const needle of needles)assert.ok(game.includes(needle),'Ancre native non trouvée : '+needle);
 assert.match(game,/hardSession=\{level,mode,score:0,completed:0,mistakes:0,max:HARD\[level\],ops:/);
 assert.match(host,/hardSession=\{level,mode,score:0,completed:0,mistakes:0,max:HARD\[level\],ops:/);
});

test('Or Tout débloqué : aucune promotion depuis un record ambigu ou des niveaux avec opérations réduites',()=>{
 const game=read('apps/calculs-melanges/game-original.html');
 const sql=read('supabase/migrations/20261205140500_mixed_gold_full_operations_proof.sql');
 assert.match(game,/certifiedBest\?\.fullOperations===true/);
 assert.match(game,/const fullClassic=\[0,1,2\]\.every\(level=>\[4,10,20\]\.some/);
 assert.match(game,/const fullHard=trophies\.hardAwards\?\.bronze\?\.\[0\]===true/);
 assert.match(game,/if\(allModesUnlocked\(t\)\)t\.unlockedGold=true/);
 assert.match(game,/if\(before\.unlockedGold\|\|!allModesUnlocked\(before\)\)return/);
 for(const level of [0,1,2])assert.match(sql,new RegExp('mastery,4,'+level));
 assert.match(sql,/hardAwards,bronze,0/);
 assert.match(sql,/hardAwards,bronze,1/);
 assert.match(sql,/coalesce\(\(v_next#>>'\{rewards,unlockedGold\}'\)::boolean,false\)/);
});

test('Laboratoire JWT fictif : migration et modules réels chargés, ticket strict après échéance de compatibilité',()=>{
 const setup=read('tests/local/calculs-melanges-prepare.mjs');
 const runner=read('tests/local/run-calculs-melanges-auth.sh');
 const edge=read('supabase/functions/connect-results/index.ts');
 assert.match(runner,/20261205131500_mixed_operation_locks_hard_selection\.sql/);
 assert.match(runner,/20261205140500_mixed_gold_full_operations_proof\.sql/);
 assert.match(runner,/tests\/postgres\/calculs-melanges-teacher-player\.sql/);
 assert.match(read('tests/postgres/calculs-melanges-teacher-player.sql'),/connect_teacher_player_free_v1/);
 assert.match(setup,/missing_milieu_relative_import/);
 assert.match(setup,/xp-rights\.mjs/);
 assert.match(setup,/CONNECT_MIXED_LEGACY_UNTIL=2026-12-01T00:00:00Z/);
 assert.match(edge,/MIXED_LEGACY_RELEASE_UNTIL='2026-12-08T12:00:00Z'/);
});
