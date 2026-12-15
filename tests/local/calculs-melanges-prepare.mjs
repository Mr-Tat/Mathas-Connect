// Generates ephemeral LOCAL credentials; never accepts hosted database credentials.
import {randomBytes,randomUUID,createHmac} from 'node:crypto';
import {writeFileSync,readFileSync,mkdirSync} from 'node:fs';
import path from 'node:path';
const [root,lab,api]=process.argv.slice(2);
if(!path.isAbsolute(root)||!path.isAbsolute(lab)||!/^http:\/\/127\.0\.0\.1:\d+$/.test(api))throw Error('local_paths_required');
const secret=randomBytes(32).toString('hex');
const sign=role=>{const h=Buffer.from(JSON.stringify({alg:'HS256',typ:'JWT'})).toString('base64url'),p=Buffer.from(JSON.stringify({role,iss:'supabase-local',iat:Math.floor(Date.now()/1000),exp:Math.floor(Date.now()/1000)+7200})).toString('base64url');return h+'.'+p+'.'+createHmac('sha256',secret).update(h+'.'+p).digest('base64url')};
const anon=sign('anon'),service=sign('service_role'),pilotClass=randomUUID();
const env=(name,value)=>writeFileSync(path.join(lab,name),value,{mode:0o600});
env('local.env',`API_URL=${api}\nANON_KEY=${anon}\nSERVICE_ROLE_KEY=${service}\nMATHAS_MIXED_PILOT_CLASS_ID=${pilotClass}\n`);
env('postgres.env',`POSTGRES_PASSWORD=${secret}\n`);
env('auth.env',`NO_PROXY=mathas-mixed-db,localhost,127.0.0.1\nno_proxy=mathas-mixed-db,localhost,127.0.0.1\nGOTRUE_API_HOST=0.0.0.0\nGOTRUE_API_PORT=9999\nAPI_EXTERNAL_URL=${api}\nGOTRUE_SITE_URL=http://127.0.0.1:8765\nGOTRUE_DB_DRIVER=postgres\nGOTRUE_DB_DATABASE_URL=postgres://postgres:${secret}@mathas-mixed-db:5432/postgres?search_path=auth\nGOTRUE_JWT_SECRET=${secret}\nGOTRUE_JWT_AUD=authenticated\nGOTRUE_JWT_ADMIN_ROLES=service_role\nGOTRUE_EXTERNAL_ANONYMOUS_USERS_ENABLED=true\nGOTRUE_DISABLE_SIGNUP=false\nGOTRUE_MAILER_AUTOCONFIRM=true\n`);
env('rest.env',`NO_PROXY=mathas-mixed-db,localhost,127.0.0.1\nPGRST_DB_URI=postgres://postgres:${secret}@mathas-mixed-db:5432/postgres\nPGRST_DB_SCHEMAS=public\nPGRST_DB_ANON_ROLE=anon\nPGRST_JWT_SECRET=${secret}\n`);
for(const name of ['results','api','projection-v2','catalog']){
 const dir=path.join(lab,name);mkdirSync(dir,{recursive:true});
 const original=readFileSync(path.join(root,'supabase/functions/connect-'+name+'/index.ts'),'utf8');
 if(name==='results'&&!original.includes('const MIXED_SERVER_READY=true;'))throw Error('expected_release_candidate_source');
 // Test the actual compiled release path. Only the SDK is bundled for the
 // network-isolated lab; no integration constant is changed here.
 let compiled=original.replace("from 'npm:@supabase/supabase-js@2.95.0'","from './sdk.mjs'")
  .replace("if(error)throw Error('db_error');return data",
   "if(error){console.error('LOCAL_READ_QUERY_FAILURE',error.code,error.message);throw Error('db_error')}return data");
 if(name==='projection-v2')compiled=compiled.replace("if(error)throw Error('database_read');","if(error){console.error('LOCAL_PROJECTION_FAILURE',error.code);throw Error('database_read');}").replace("if(error||data?.ok!==true)throw Error('score_summary_unavailable');","if(error||data?.ok!==true){console.error('LOCAL_PROJECTION_FAILURE','summary',error?.code,error?.message);throw Error('score_summary_unavailable');}").replace("if(error)throw Error('score_share_unavailable');","if(error){console.error('LOCAL_PROJECTION_FAILURE','share',error.code,error.message);throw Error('score_share_unavailable');}").replace(" }catch{\n  // Never log request payload", " }catch(e){\n  console.error('LOCAL_PROJECTION_FAILURE','caught',e instanceof Error?e.message:'unknown');\n  // Never log request payload");
 if(name==='catalog')compiled=compiled.replace("if(classError)return new Response", "if(classError)console.error('LOCAL_CATALOG_FAILURE','class',classError.code,classError.message);\n  if(classError)return new Response").replace("if(error)return new Response","if(error)console.error('LOCAL_CATALOG_FAILURE','join',error.code,error.message);\n if(error)return new Response");
 writeFileSync(path.join(dir,'index.ts'),compiled);
 // The new private results reader is imported by the real Edge; remap only
 // its root-relative model import inside this isolated /tmp bundle.
 if(name==='results'){
  const reader=readFileSync(path.join(root,'supabase/functions/connect-results/pedagogical-read.mjs'),'utf8');
  const modelPath="'../../../pedagogical-results-model.mjs'";
  if(!reader.includes(modelPath))throw Error('missing_pedagogical_model_import');
  writeFileSync(path.join(dir,'pedagogical-read.mjs'),reader.replace(modelPath,"'./pedagogical-results-model.mjs'"));
  writeFileSync(path.join(dir,'pedagogical-results-model.mjs'),readFileSync(path.join(root,'pedagogical-results-model.mjs'),'utf8'));
 }
 // Preserve relative modules of the real Edge entrypoint in the isolated lab.
 if(name==='api'){
  // The actual connect-api module imports the trusted milieu XP helper through
  // a repo-relative path; inside the disposable lab preserve its contents but
  // remap only the import location to this isolated sandbox.
  const source=readFileSync(path.join(root,'supabase/functions/connect-api/milieu-profile-progress.mjs'),'utf8');
  const required='../../../apps/DIV-Milieu-de-segment-1/connect/xp-rights.mjs';
  if(!source.includes(required))throw Error('missing_milieu_relative_import');
  writeFileSync(path.join(dir,'milieu-profile-progress.mjs'),source.replace(required,'./xp-rights.mjs'));
  writeFileSync(path.join(dir,'xp-rights.mjs'),readFileSync(path.join(root,'apps/DIV-Milieu-de-segment-1/connect/xp-rights.mjs')));
 }
 if(name==='projection-v2')for(const file of ['exploits.mjs','percentages.mjs','daily-scores.mjs'])writeFileSync(path.join(dir,file),readFileSync(path.join(root,'supabase/functions/connect-projection-v2',file)));
 env(name+'/edge.env',`SUPABASE_URL=http://mathas-mixed-kong:8000\nSUPABASE_ANON_KEY=${anon}\nSUPABASE_SERVICE_ROLE_KEY=${service}\nNO_PROXY=mathas-mixed-kong,localhost,127.0.0.1\n${name==='results'?'CONNECT_MIXED_LEGACY_UNTIL=2026-12-01T00:00:00Z\n':''}`);
}
