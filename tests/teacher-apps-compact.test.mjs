import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {execFileSync} from 'node:child_process';
const read=p=>readFileSync(new URL('../'+p,import.meta.url),'utf8');
test('teacher matrix has ten columns and one order control',()=>{const html=read('index.html').split('id="teacher-apps"')[1].split('id="teacher-authorizations"')[0];assert.equal((html.match(/<th>/g)||[]).length,10);assert.doesNotMatch(html,/<th>Ordre Toutes/);assert.match(html,/colspan="10"/);});
test('order explicitly saves both scopes and preserves category',()=>{const js=read('app.js');execFileSync(process.execPath,['--check','--input-type=module'],{input:js});assert.match(js,/save\(APP_SPACES.map\(\(\[slug\]\)=>change\(slug,app,\{order:num\}\)\)/);assert.match(js,/saveAll\(app,num,allSettings.get\(app.app_key\)\?\.section/);assert.match(js,/if\(!allConfig\)\{order.disabled=true/);assert.doesNotMatch(js,/Ordre Toutes —/);});
test('desktop matrix allows viewport sticky header; narrow screens scroll',()=>{const css=read('style.css');assert.match(css,/@media \(min-width:1024px\)\{\s*#teacher-apps \.teacher-app-scroll\{overflow:visible/);assert.match(css,/#teacher-apps \.teacher-app-table thead th\{position:sticky;top:0/);assert.match(css,/@media \(max-width:1023px\)\{#teacher-apps \.teacher-app-scroll\{max-height:76vh;overflow:auto/);});
