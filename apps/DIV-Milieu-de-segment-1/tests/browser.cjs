/* Recette navigateur locale. npm install --no-save playwright
   npx playwright install chromium ; node tests/browser.cjs */
const {chromium}=require("playwright");
const {pathToFileURL}=require("node:url");
const path=require("node:path");
const assert=require("node:assert/strict");
const http=require("node:http"),fs=require("node:fs");
(async()=>{
 const browser=await chromium.launch({headless:true});
 try{
 const ctx=await browser.newContext({viewport:{width:1100,height:800},offline:true});
 const page=await ctx.newPage(), errors=[],net=[];
 page.on("pageerror",e=>errors.push(e.message));
 page.on("request",r=>{if(/^https?:/.test(r.url()))net.push(r.url())});
 page.on("dialog",d=>d.accept());
 const url=pathToFileURL(path.join(__dirname,"..","index.html")).href;
 await page.goto(url);assert.equal(await page.locator("#practice").count(),0,"pas de mode test en version élève");
 await page.goto(url);
 // DA : matériaux distincts, texture intégrée et lisibilité à toutes les tailles.
 assert.equal(await page.evaluate(()=>getComputedStyle(document.body).backgroundImage.includes("data:image/svg+xml")),true,"grain local du fond");
 const skins=await page.evaluate(()=>[".integers",".segments"].map(sel=>getComputedStyle(document.querySelector(sel)).backgroundImage));
 assert.equal(await page.locator(".decimals").count(),0,"décimaux absents de l’accueil classique");
 const normalBackground=await page.evaluate(()=>getComputedStyle(document.body).backgroundColor);
 await page.setViewportSize({width:390,height:480});
 await page.locator("#decimalRouteToggle").scrollIntoViewIfNeeded();
 assert.ok(await page.evaluate(()=>window.scrollY)>0,"départ en bas");
 assert.equal(await page.locator("#decimalRouteToggle").textContent(),"Nombres décimaux →");
 await page.locator("#decimalRouteToggle").click();
 await page.waitForFunction(()=>window.scrollY===0);
 assert.equal(await page.locator(".integers").count(),0);
 assert.equal(await page.locator('[data-start="decimal1"]').isDisabled(),true,"ouverture visuelle sans suppression du prérequis");
 assert.notEqual(await page.evaluate(()=>getComputedStyle(document.body).backgroundColor),normalBackground);
 skins.push(await page.locator(".decimals").evaluate(el=>getComputedStyle(el).backgroundImage));
 for(const width of [320,390,1100]){await page.setViewportSize({width,height:800});assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1),"menu décimal "+width)}
 await page.setViewportSize({width:390,height:480});
 await page.locator("#decimalRouteToggle").scrollIntoViewIfNeeded();
 assert.ok(await page.evaluate(()=>window.scrollY)>0,"retour depuis le bas");
 await page.locator("#decimalRouteToggle").click();
 await page.waitForFunction(()=>window.scrollY===0);
 await page.setViewportSize({width:1100,height:800});
 assert.equal(await page.locator(".decimals").count(),0);
 assert.equal(new Set(skins).size,3,"trame distincte par famille");
 assert.equal(await page.locator('[data-start="even"]').evaluate(el=>getComputedStyle(el).backgroundImage.includes("data:image/svg+xml")),true,"carte texturée");
 assert.equal(await page.locator('[data-start="even"] .activity-title').evaluate(el=>el.nextElementSibling.classList.contains("activity-example")),true);
 assert.equal(await page.locator('[data-start="gi1"] .mini-segment text').count(),3);
 for(const width of [320,390,768,1100]){await page.setViewportSize({width,height:800});assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1),true,"menu DA "+width)}
 await page.setViewportSize({width:1100,height:800});
 assert.equal(await page.locator(".guide-home-row .guide-entry").count(),1);assert.equal(await page.locator(".guide-home-actions").count(),0);assert.equal(await page.locator("#refreshProgress").count(),0);
 // Guide accessible avant tout exercice, hors progression.
 const guide=page.locator("dialog.half-guide");
 const guideBefore=await page.evaluate(()=>JSON.stringify({progress,storage:Object.entries(localStorage),run}));

 // Première génération déterministe pour la recette, puis vérification des extrêmes.
 await page.evaluate(()=>{window.guideRandomOriginal=Math.random;Math.random=()=>.51});
 await page.locator("#openHalfGuide").click();await guide.waitFor();
 await page.evaluate(()=>{Math.random=window.guideRandomOriginal});
 assert.equal(await guide.locator("#guideCalculation").innerText(),"12 : 2 = ?");
 assert.equal(await guide.locator(".guide-method-body:visible").count(),0);assert.deepEqual(await guide.locator(".guide-method-head h3").allTextContents(),["Table de 2","Partage en 2 tas","Addition de deux identiques"]);
 const method=i=>guide.locator('[data-guide-method="'+i+'"]');
 await method(0).check();
 assert.equal(await guide.locator(".guide-finger-state.raised").count(),0);
 const poses=()=>guide.locator(".guide-hand-pose").evaluateAll(els=>els.map(el=>Number(el.dataset.guidePose)));
 const foldedThumb="M36 101 Q39 89 51 92 C61 94 72 103 78 112 Q85 124 75 129 Q67 133 57 125 L45 119",foldedNail="M64 108 Q72 107 76 115 Q79 121 73 124 Q67 125 63 119 Z";
 for(const hand of await guide.locator(".guide-hand-pose").all()){const paths=hand.locator("path");assert.equal(await paths.nth(-2).getAttribute("d"),foldedThumb);assert.equal(await paths.nth(-1).getAttribute("d"),foldedNail);const box=await paths.nth(-2).evaluate(el=>({right:el.getBBox().x+el.getBBox().width}));assert.ok(box.right<85,"pouce replié moins couvrant");}
 assert.deepEqual(await poses(),[0,0]);
 for(let i=1;i<=10;i++){await guide.locator("#guideHands").click();assert.deepEqual(await poses(),[Math.min(5,i),Math.max(0,i-5)]);assert.equal(await guide.locator(".guide-finger-state.raised").count(),i);assert.equal(await guide.locator(".guide-hand-outline").count(),2);assert.equal(await guide.locator(".guide-hand-pose").nth(1).getAttribute("transform"),"translate(352 0) scale(-1 1)")}
 await guide.locator("#guideHands").click();assert.deepEqual(await poses(),[5,5]);
 for(let i=0;i<3;i++)await guide.locator("#guideMinus").click();
 assert.equal(await guide.locator(".guide-finger-state.raised").count(),7);
 assert.match(await guide.locator("#guideCount").innerText(),/14/);
 await guide.locator("#guideMinus").click();
 assert.equal(await guide.locator(".guide-method-feedback").count(),0);assert.equal(await guide.locator("#guideFeedback").innerText(),"");
 await guide.locator("#guideAnswer").fill("6");
 await method(1).check();
 assert.equal(await method(0).isChecked(),false);
 assert.equal(await guide.locator(".guide-method-body:visible").count(),1);
 assert.equal(await guide.locator(".cut-dot").count(),12);
 assert.equal(await guide.locator(".guide-cut.chosen").count(),0);
 await guide.locator('[data-guide-cut="4"]').click();assert.equal(await guide.locator("#guidePileCount").innerText(),"4 et 8");
 await guide.locator('[data-guide-cut="6"]').click();assert.equal(await guide.locator("#guidePileCount").innerText(),"6 et 6");
 await method(2).check();const slider=guide.locator("#guideTwins");
 assert.match(await guide.locator("#guideTwinSum").innerText(),/0\s*\+\s*0\s*=\s*\.\.\./);
 await slider.fill("8");assert.equal(await guide.locator("#guideTwinPiles .guide-dot").count(),16);
 await slider.fill("6");assert.equal(await guide.locator("#guideTwinPiles .guide-dot").count(),12);
 assert.equal(await guide.locator(".guide-method-feedback").count(),0);assert.equal(await guide.locator("#guideFeedback").innerText(),"");
 await method(0).check();assert.equal(await guide.locator(".guide-finger-state.raised").count(),6);
 await method(1).check();assert.equal(await guide.locator("#guidePileCount").innerText(),"6 et 6");
 await method(2).check();assert.equal(await slider.inputValue(),"6");
 assert.equal(await guide.locator("#guideAnswer").inputValue(),"6");
 await guide.locator("#guideValidate").click();assert.match(await guide.locator("#guideFeedback").innerText(),/Bravo/);
 await method(0).check();await guide.locator("#guideReset").click();assert.equal(await guide.locator(".guide-finger-state.raised").count(),0);
 assert.equal(await guide.locator("#guideAnswer").inputValue(),"6");
 const oddFill=async()=>assert.equal(await guide.locator(".guide-odd-count").evaluate(el=>getComputedStyle(el).fill),"rgb(116, 80, 30)");
 const twinColor=async active=>assert.equal(await guide.locator("#guideTwinTotal").evaluate(el=>getComputedStyle(el).color),active?"rgb(116, 80, 30)":"rgb(89, 63, 115)");
 for(const n of [1,11,19,2,20]){
   const targetOdd=Boolean(n%2),previous=Number((await guide.locator("#guideCalculation").innerText()).split(" ")[0]);
   const pool=Array.from({length:10},(_,i)=>targetOdd?2*i+1:2*i+2).filter(v=>v!==previous);
   await page.evaluate(v=>{Math.random=()=>v},(pool.indexOf(n)+.5)/pool.length);
   const modeRadio=guide.locator(targetOdd?"#guideOdd":"#guideEven");if(!await modeRadio.isChecked())await modeRadio.check();else await guide.locator("#guideNew").click();
   assert.equal(await guide.locator("#guideCalculation").innerText(),n+" : 2 = ?");
   assert.equal(await guide.locator("#guideAnswer").inputValue(),"");
   await method(0).check();assert.equal(await guide.locator(".guide-finger-state.raised").count(),0);
   for(let i=0;i<Math.floor(n/2);i++)await guide.locator("#guideHands").click();
   if(n%2){assert.equal(await guide.locator("#guideFingerToken").isVisible(),false);await guide.locator("#guideFingerUnit").click();assert.equal(await guide.locator("#guideFingerToken .token").innerText(),"1");assert.match(await guide.locator("#guideCount").innerText(),new RegExp("compté : "+n+"$"));assert.equal(await guide.locator(".guide-odd-count").textContent(),String(n));await oddFill();assert.equal(await guide.locator(".guide-even-last").count(),Number(n>1));if(n>1){assert.equal(await guide.locator(".guide-even-last").textContent(),String(n-1));assert.equal(await guide.locator(".guide-even-last").getAttribute("opacity"),"0.53")}await guide.locator("#guideHands").click();assert.equal(await guide.locator(".guide-odd-count").textContent(),String(n+2));await oddFill();await guide.locator("#guideMinus").click();assert.equal(await guide.locator(".guide-odd-count").textContent(),String(n));await oddFill();await guide.locator("#guideFingerUnit").click();assert.equal(await guide.locator("#guideFingerToken").isVisible(),false);assert.equal(await guide.locator(".guide-odd-count,.guide-even-last").count(),0);await guide.locator("#guideFingerUnit").click()}
 assert.equal(await guide.locator(".guide-method-feedback").count(),0);assert.equal(await guide.locator("#guideFeedback").innerText(),"");
   await method(1).check();assert.equal(await guide.locator(".guide-cut.chosen").count(),0);
   if(n%2){assert.equal(await guide.locator(".guide-cut-row .guide-dot").count(),n);const layout=await guide.locator(".guide-cut-row").evaluate(row=>{const dot=el=>{const r=el.getBoundingClientRect(),c=getComputedStyle(el);return {x:r.x+r.width/2,y:r.y+r.height/2,w:r.width,h:r.height,color:c.backgroundColor,border:c.border}};return {dots:[...row.querySelectorAll(".guide-dot")].map(dot),cuts:[...row.querySelectorAll(".guide-cut")].map(el=>el.getBoundingClientRect().x+el.getBoundingClientRect().width/2)}});for(let j=0;j<n;j++){const d=layout.dots[j];assert.ok(Math.abs(d.x-(layout.cuts[j]+layout.cuts[j+1])/2)<1,"boule centrée entre les coupes "+n);if(j>0){assert.ok(Math.abs(d.x-layout.dots[j-1].x-44)<1);assert.deepEqual({...d,x:0},{...layout.dots[j-1],x:0})}}await guide.locator("#guideLastBall").click();assert.equal(await guide.locator(".guide-cut.chosen").count(),0);assert.equal(await guide.locator("#guideLastBall .token").innerText(),"1");assert.equal(await guide.locator(".guide-cut-row .guide-dot").count(),n-1);await guide.locator("#guideLastBall").click();assert.equal(await guide.locator(".guide-cut-row .guide-dot").count(),n);await guide.locator("#guideLastBall").click()}
   await guide.locator('[data-guide-cut="'+Math.floor(n/2)+'"]').click();
   const extra=guide.locator("#guidePileExtra");assert.equal(await extra.isVisible(),Boolean(n%2));if(n%2){assert.equal(await extra.locator(".token").innerText(),"1");await guide.locator("#guideLastBall").click();assert.equal(await extra.isVisible(),false);await guide.locator("#guideLastBall").click();assert.equal(await extra.isVisible(),true)}
 assert.equal(await guide.locator(".guide-method-feedback").count(),0);assert.equal(await guide.locator("#guideFeedback").innerText(),"");
   await method(2).check();assert.equal(await slider.inputValue(),"0");
   if(n===1)await slider.fill("1");
   await slider.fill(String(Math.floor(n/2)));
 assert.equal(await guide.locator(".guide-method-feedback").count(),0);assert.equal(await guide.locator("#guideFeedback").innerText(),"");
   assert.equal(await guide.locator(".guide-split-note").count(),0);assert.equal(await guide.locator("#guideTwinSum .token").count(),0);assert.equal(await guide.locator("#guideTwinTotal").innerText(),"= ...");await twinColor(false);if(n%2){const unit=guide.locator("#guideTwinUnit");assert.equal(await unit.getAttribute("aria-pressed"),"false");assert.equal(await unit.locator(".guide-empty-token").count(),1);await unit.click();assert.equal(await unit.getAttribute("aria-pressed"),"true");assert.equal(await unit.locator(".token").innerText(),"1");assert.equal(await guide.locator("#guideTwinTotal").innerText(),"= ...");await twinColor(true);assert.equal(await guide.locator(".guide-split-note").count(),1);await slider.fill(String(Math.floor(n/2)+1));assert.equal(await guide.locator("#guideTwinTotal").innerText(),"= ...");await twinColor(true);await slider.fill(String(Math.floor(n/2)));await unit.click();assert.equal(await guide.locator("#guideTwinTotal").innerText(),"= ...");await twinColor(false);assert.equal(await guide.locator(".guide-split-note").count(),0);await unit.click()}else assert.equal(await guide.locator("#guideTwinUnit").count(),0);
   if(n%2){await method(0).check();assert.equal(await guide.locator("#guideFingerToken .token").innerText(),"1");await method(1).check();assert.equal(await guide.locator("#guideLastBall .token").innerText(),"1");assert.equal(await guide.locator("#guidePileCount").innerText(),Math.floor(n/2)+" et "+Math.floor(n/2));await method(2).check();assert.equal(await guide.locator("#guideTwinUnit").getAttribute("aria-pressed"),"true");assert.equal(await slider.inputValue(),String(Math.floor(n/2)));await twinColor(true)}
   if(n===19){
    const originalViewport=page.viewportSize();
    for(const [width,height] of [[800,600],[1024,600],[1024,768],[1366,768]]){
     await page.setViewportSize({width,height});
     for(let i=0;i<3;i++){
      await method(i).check();
      const layout=await guide.evaluate(d=>{
       d.scrollTop=0;const box=el=>el.getBoundingClientRect();
       const active=d.querySelector(".guide-method-body:not([hidden])"),bounds=box(active);
       const all=["#guideCalculation","#guideAnswer","#guideValidate",".guide-keypad"].map(sel=>box(d.querySelector(sel)));
       const choices=[...d.querySelectorAll(".guide-method-head")].map(box);
       return {visible:[bounds,...all,...choices].every(r=>r.top>=0&&r.bottom<=innerHeight+1&&r.width>0),left:choices.every(r=>r.right<=bounds.left+1),height:d.scrollHeight,client:d.clientHeight,overflow:d.scrollWidth>d.clientWidth+1};
      });
      assert.ok(layout.visible&&layout.left&&!layout.overflow,width+"x"+height+" méthode "+i+" "+JSON.stringify(layout));
     }
    }
    await page.setViewportSize(originalViewport);
   }
   assert.equal(await guide.locator("#guideAnswer").inputValue(),"");
   await guide.locator("#guideAnswer").fill(String(n/2).replace(".",","));await guide.locator("#guideValidate").click();assert.match(await guide.locator("#guideFeedback").innerText(),/Bravo/);
 }
 // Mixed mode deliberately enables the same unit tools on even and odd problems.
 const mixed=guide.locator("#guideMixed");
 const mixedNext=async target=>{const prev=Number((await guide.locator("#guideCalculation").innerText()).split(" ")[0]);const pool=Array.from({length:20},(_,i)=>i+1).filter(v=>v!==prev);await page.evaluate(v=>{Math.random=()=>v},(pool.indexOf(target)+.5)/pool.length);if(!await mixed.isChecked())await mixed.check();else await guide.locator("#guideNew").click();assert.equal(await guide.locator("#guideCalculation").innerText(),target+" : 2 = ?");assert.equal(await guide.locator("#guideCalcNote").innerText(),"");assert.equal(await guide.locator("#guideAnswer").inputValue(),"")};
 for(const n of [12,11,1,20]){
  await mixedNext(n);
  await method(0).check();assert.equal(await guide.locator("#guideFingerUnit").isVisible(),true);await guide.locator("#guideFingerUnit").click();assert.equal(await guide.locator(".guide-odd-count").textContent(),"1");await guide.locator("#guideHands").click();assert.equal(await guide.locator(".guide-odd-count").textContent(),"3");assert.equal(await guide.locator(".guide-even-last").getAttribute("opacity"),"0.53");assert.equal(await guide.locator(".guide-split-note").count(),1);
  await method(1).check();assert.equal(await guide.locator(".guide-cut-row .guide-dot").count(),n);await guide.locator('[data-guide-cut="'+n+'"]').click();await guide.locator("#guideLastBall").click();assert.equal(await guide.locator(".guide-cut-row .guide-dot").count(),n-1);assert.equal(await guide.locator("#guidePileCount").innerText(),(n-1)+" et 0");assert.equal(await guide.locator(".guide-split-note").count(),1);await guide.locator("#guideLastBall").click();assert.equal(await guide.locator(".guide-cut-row .guide-dot").count(),n);
  await method(2).check();await slider.fill(String(Math.floor(n/2)));await guide.locator("#guideTwinUnit").click();assert.equal(await guide.locator("#guideTwinTotal").innerText(),"= ...");assert.equal(await guide.locator(".guide-split-note").count(),1);
  await method(0).check();assert.equal(await guide.locator("#guideFingerUnit").getAttribute("aria-pressed"),"true");await guide.locator("#guideFingerUnit").click();assert.equal(await guide.locator(".guide-odd-count").count(),0);
  await guide.locator("#guideAnswer").fill(String(n/2+.5).replace(".",","));await guide.locator("#guideValidate").click();assert.match(await guide.locator("#guideFeedback").innerText(),/Réessaie/);
  await guide.locator("#guideAnswer").fill(String(n/2).replace(".",","));await guide.locator("#guideValidate").click();assert.match(await guide.locator("#guideFeedback").innerText(),/Bravo/);
  for(const width of [320,390,800]){await page.setViewportSize({width,height:800});assert.ok(await guide.evaluate(el=>el.scrollWidth<=el.clientWidth+1));assert.ok(await mixed.isVisible())}
  await page.setViewportSize({width:1100,height:800});
 }
 await guide.locator("#guideEven").check();assert.equal(await guide.locator("#guideFingerUnit").count(),0);assert.equal(await guide.locator("#guideCalcNote").innerText(),"");
 await page.evaluate(()=>{Math.random=window.guideRandomOriginal});
 await method(1).check();
 for(const width of [320,390,1100]){await page.setViewportSize({width,height:800});assert.equal(await guide.evaluate(el=>el.scrollWidth<=el.clientWidth+1),true,"guide sans débordement "+width);assert.ok((await guide.locator('[data-guide-cut="10"]').boundingBox()).width>=44)}
 const previousGuideCalculation=await guide.locator("#guideCalculation").innerText();await guide.locator("#closeHalfGuide").click();await guide.waitFor({state:"detached"});
 await page.locator("#openHalfGuide").click();assert.notEqual(await guide.locator("#guideCalculation").innerText(),previousGuideCalculation);await guide.locator("#closeHalfGuide").click();await guide.waitFor({state:"detached"});
 assert.equal(await page.evaluate(()=>JSON.stringify({progress,storage:Object.entries(localStorage),run})),guideBefore,"guide sans mutation");
 assert.equal(await page.locator('[data-start="odd"]').isDisabled(),true);
 await page.locator('[data-start="even"]').click();
 assert.equal(await page.locator('.pad [data-key="7"]').evaluate(el=>getComputedStyle(el).backgroundImage.includes("data:image/svg+xml")),true,"pavé texturé");
 assert.equal(await page.locator('input[data-field="answer"]').first().evaluate(el=>getComputedStyle(el).backgroundImage),"none","champ de réponse uni");
 assert.equal(await page.locator('input[data-i]:not([inputmode="none"])').count(),0);
 const size=await page.locator('[data-key="7"]').boundingBox();assert.ok(size.height>=60&&size.width>=60,"touches agrandies");
 const fields=page.locator('input[data-field="answer"]');
 const vals=await page.evaluate(()=>pageItems().map(q=>fmt(q.n/2)));
 await fields.first().focus();assert.equal(await page.locator("#padOK").innerText(),"Avancer");
 for(let i=0;i<5;i++){await fields.nth(i).fill(vals[i]);assert.equal(await page.locator("#padOK").innerText(),i===4?"Valider":"Avancer");await page.locator("#padOK").click();if(i<4){assert.equal(await fields.nth(i+1).evaluate(el=>document.activeElement===el),true);assert.equal(await page.evaluate(()=>run.q[0].attempts),0,"aucune validation anticipée")}}
 assert.equal(await page.locator("#padOK").innerText(),"Page suivante");assert.equal(await page.evaluate(()=>run.checked),true);await page.locator("#home").click();const draftBefore=await page.evaluate(()=>JSON.stringify(safeGet(draftKey())));await page.locator("#openHalfGuide").click();await guide.locator("#guideOdd").check();await guide.locator("#closeHalfGuide").click();await guide.waitFor({state:"detached"});assert.equal(await page.evaluate(()=>JSON.stringify(safeGet(draftKey()))),draftBefore,"brouillon intact");assert.equal(await page.locator("#resume").isVisible(),true);assert.equal(await page.locator(".guide-home-actions #resume").count(),1);assert.equal(await page.locator("#refreshProgress").count(),0);for(const width of [320,390,1100]){await page.setViewportSize({width,height:800});assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1));if(width===1100){const l=await page.locator("#openHalfGuide").boundingBox(),r=await page.locator(".guide-home-actions").boundingBox();assert.ok(Math.abs(l.height-r.height)<1&&Math.abs(l.y-r.y)<1)}}await page.locator("#discard").click();await page.locator('[data-start="even"]').click();
 for(let series=0;series<2;series++){
   if(series)await page.locator('[data-start="even"]').click();
   for(let p=0;p<2;p++){
     const answers=await page.evaluate(()=>pageItems().map(q=>fmt(q.n/2)));
     for(let i=0;i<5;i++)await page.locator('input[data-field="answer"]:not([readonly])').nth(i).fill(answers[i]);
     await page.locator("#ok").click();
     assert.equal(await page.locator("#ok").innerText(),p===1?"Terminer la série":"Page suivante →");
     assert.match(await page.locator(".page-praise").innerText(),/Bravo/);
     await page.locator("#ok").click();
   }
   assert.equal(await page.locator("#again").innerText(),series===0?"Faire la 2ᵉ série":"Passer à l’exercice suivant");
   await page.locator("#back").click();
   assert.equal(await page.locator('[data-start="even"] .series-dot.perfect').count(),series+1);
   if(series===0)assert.equal(await page.locator('[data-start="odd"]').isDisabled(),true);
 }
 assert.equal(await page.locator('[data-start="odd"]').isEnabled(),true);
 assert.equal(await page.evaluate(()=>progress.cups.even),true);assert.equal(await page.evaluate(()=>{const x=document.querySelector(".challenge"),y=x.querySelector(".tile");return Math.abs(y.getBoundingClientRect().width/x.getBoundingClientRect().width-.65)<.03}),true,"boutons centrés à 65%");
 await page.goto(url);await page.locator("#decimalRouteToggle").click();assert.equal(await page.locator('[data-start="g3"]').isDisabled(),true);
 assert.equal(await page.locator('[data-start="g3"]').evaluate(el=>getComputedStyle(el).opacity),'0.48');await page.locator("#decimalRouteToggle").click();assert.equal(await page.locator('[data-start="even"]').evaluate(el=>getComputedStyle(el).opacity),'1');
 const master=page.locator("#master"),dialog=page.locator("#masterDialog"),pw=page.locator("#masterPassword");
 assert.equal(await master.innerText(),"M");const masterBox=await master.boundingBox();assert.ok(masterBox.x<=15&&masterBox.y+masterBox.height>=785);
 assert.equal(await page.locator('[data-start="even"] .activity-title').evaluate(el=>el.nextElementSibling.classList.contains("activity-example")),true);
 await master.click();assert.equal(await pw.getAttribute("type"),"password");await pw.fill("incorrect");await pw.press("Enter");assert.equal(await page.locator("#masterError").isVisible(),true);assert.equal(await page.locator('[data-start="odd"]').isEnabled(),true);
 await page.locator("#masterCancel").click();assert.equal(await dialog.isVisible(),false);assert.equal(await pw.inputValue(),"");await master.click();await pw.fill("Thecakeisalie");await pw.press("Enter");assert.equal(await dialog.isVisible(),false);await page.locator("#decimalRouteToggle").click();assert.equal(await page.locator('[data-start="g3"]').isEnabled(),true);await page.locator("#decimalRouteToggle").click();
 await page.locator('[data-start="odd"]').click();
 assert.equal(await page.locator('[data-kind="manip"]').count(),0);
 const drag=page.locator('[data-drag="0"]'), b=await drag.boundingBox(), original=await drag.locator(".manip-original").innerText();
 await page.mouse.move(b.x+b.width/2,b.y+b.height/2);
 await page.mouse.down();await page.mouse.move(b.x+b.width/2,b.y+b.height/2+140,{steps:12});await page.mouse.up();
 assert.equal(await page.evaluate(()=>run.q[0].removed),1);
 assert.equal(await drag.locator('.manip-original').innerText(),original);
 assert.equal(await drag.locator('.manip-original').evaluate(el=>getComputedStyle(el).opacity),'0.55');
 assert.equal(await drag.locator('.manip-remainder').innerText(),String(Number(original)-1));
 assert.equal(await drag.isEnabled(),true,"annulation possible");
 assert.equal(await page.locator('.question').first().locator('.token').count(),1);
 assert.equal(await drag.evaluate(el=>parseFloat(getComputedStyle(el.querySelector('.manip-remainder')).fontSize)>parseFloat(getComputedStyle(el.querySelector('.manip-original')).fontSize)),true);
 for(let attempt=0;attempt<3;attempt++)await page.evaluate(()=>removeUnit(0,1));
 assert.equal(await page.evaluate(()=>run.q[0].removed),1);
 assert.equal(await page.locator('.question').first().locator('.token').count(),1);
 await drag.hover();await page.mouse.wheel(0,-120);
 await page.waitForFunction(()=>run.q[0].removed===0);
 assert.equal(await page.evaluate(()=>run.q[0].removed),0);
 assert.equal(await drag.isEnabled(),true);
 await page.locator("#home").click();await page.locator("#discard").click();
 await page.locator('[data-start="mix"]').click();
 const evenIndex=await page.evaluate(()=>pageItems().findIndex(q=>q.n%20===0));
 if(evenIndex>=0){const target=page.locator(`[data-drag="${evenIndex}"]`);await target.hover();await page.mouse.wheel(0,120);await page.waitForFunction(i=>run.q[i].removed===1,evenIndex);await target.hover();await page.mouse.wheel(0,-120);await page.waitForFunction(i=>run.q[i].removed===0,evenIndex);assert.equal(await page.evaluate(i=>run.q[i].clean,evenIndex),false)}
 await page.locator("#home").click();await page.locator("#discard").click();
 await page.locator("#decimalRouteToggle").click();
 for(const [id,pages] of [["decimal1",1],["decimal2",2],["decimal3",3]]){await page.locator('[data-start="'+id+'"]').click();assert.equal(await page.locator("#master").isVisible(),false);for(let i=0;i<pages;i++){assert.match(await page.locator(".top .muted").innerText(),new RegExp("Page "+(i+1)+" / "+pages));const answers=await page.evaluate(()=>pageItems().map(q=>fmt(q.n/2)));for(let j=0;j<5;j++)await page.locator('input[data-field="answer"]:not([readonly])').nth(j).fill(answers[j]);await page.locator("#ok").click();await page.locator("#ok").click();}assert.equal(await page.locator(".result b").innerText(),"100 %");await page.locator("#back").click();}assert.equal(await page.evaluate(()=>progress.cups.decimal??false),false,"Master sans coupe");
 await page.locator('[data-start="decimal2"]').click();
 await page.locator('[data-help="0"][data-kind="decomp"]').click();
 if(await page.locator('[data-drag="0"]').isEnabled()){await page.locator('[data-drag="0"]').hover();await page.mouse.wheel(0,120);await page.waitForFunction(()=>run.q[0].removed===1)}
 assert.equal(await page.locator('[data-i="0"][data-field="partA"]').count(),1);assert.equal(await page.locator('input[data-i]:not([inputmode="none"])').count(),0);
 await page.locator('[data-i="0"][data-field="partA"]').focus();await page.locator("#padOK").click();assert.equal(await page.locator('[data-i="0"][data-field="partB"]').evaluate(el=>document.activeElement===el),true);await page.keyboard.press("Enter");assert.equal(await page.locator('[data-i="0"][data-field="answer"]').evaluate(el=>document.activeElement===el),true);
 await page.locator("#padOK").click();assert.equal(await page.locator('[data-i="1"][data-field="answer"]').evaluate(el=>document.activeElement===el),true);
 for(const width of [390,320]){
   await page.setViewportSize({width,height:740});
   assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1),true,"débordement décimal "+width);assert.ok((await page.locator('[data-key="7"]').boundingBox()).height>=60);
 }
 await page.setViewportSize({width:1100,height:800});
 await page.locator("#home").click();await page.locator("#discard").click();
 for(const geometryId of ["gi2","g3"]){
 await page.locator("#decimalRouteToggle").click();
 await page.locator('[data-start="' + geometryId + '"]').click();
 assert.equal(await page.evaluate(()=>run.id==="gi2"?run.q.length===6&&run.q.every(q=>q.n%10===0):run.q.length===10&&run.q.every(q=>q.n%10!==0)),true);
 assert.equal(await page.locator("[data-geo-select]").count(),geometryId==="gi2"?6:5);
 assert.equal(await page.locator(".sheet-segment > g").evaluateAll(gs=>new Set(gs.map(g=>g.getAttribute("transform"))).size)>1,true);
 await page.locator("[data-geo-select=\"0\"]").press("Enter");
 const n=await page.evaluate(()=>current().n);
 async function pick(mm,place=true){
   const point=await page.locator("#rulerHit").evaluate((el,mm)=>{const p=el.ownerSVGElement.createSVGPoint();p.x=35+mm*4;p.y=82;const t=p.matrixTransform(el.getScreenCTM());return {x:t.x,y:t.y}},mm);
   await page.mouse.move(point.x,point.y);
   if(place)await page.locator('#lens [data-tick="'+mm+'"]').click();
 }
 await pick(n,false);
 const zoomGeometry=await page.evaluate(()=>{
   const lens=document.querySelector("#lens svg");
   const ticks=[...lens.querySelectorAll("[data-tick]")];
   const edgeCases=[0,1,15,99,185,199,200].map(center=>{
     const start=zoomStart(center);
     const markup=new DOMParser().parseFromString(lensSVG(center), "image/svg+xml");
     const cells=[...markup.querySelectorAll("[data-tick]")].map(el=>Number(el.getAttribute("data-tick")));
     return {center,start,cells};
   });
   return {viewBox:lens.getAttribute("viewBox"),ticks:ticks.map(el=>Number(el.getAttribute("data-tick"))),cellWidth:Number(ticks[0].getAttribute("width")),windowWidth:Number(document.querySelector("#lensWindow").getAttribute("width")),edgeCases};
 });
 assert.equal(zoomGeometry.viewBox,"0 0 330 96","cadre de loupe inchangé");
 assert.equal(zoomGeometry.ticks.length,31);
 assert.equal(zoomGeometry.ticks.at(-1)-zoomGeometry.ticks[0],30,"3 cm visibles");
 assert.ok(Math.abs(zoomGeometry.cellWidth*31-330)<1e-8);
 assert.equal(zoomGeometry.windowWidth,124,"cadre de sélection cohérent avec les 31 graduations");
 for(const {center,start,cells} of zoomGeometry.edgeCases){
   assert.equal(start,Math.max(0,Math.min(170,center-15)));
   assert.deepEqual(cells,Array.from({length:31},(_,i)=>start+i));
   assert.ok(cells.includes(center));
 }
 assert.equal(await page.locator(".zoom-endpoint").count(),1,"extrémité du segment visible dans la loupe");
 assert.equal(await page.locator(".segment-line").getAttribute("d"),"M35 58 H"+(35+n*4)+" M35 52 V64 M"+(35+n*4)+" 52 V64");
 assert.equal(await page.locator(".pencil-mark").count(),0,"aucun trait en mesure");
 assert.equal(await page.locator("#lens").evaluate(el=>getComputedStyle(el).borderTopColor),"rgb(119, 86, 164)");
 assert.equal(await page.locator("#lensWindow").getAttribute("stroke"),"#7756a4");
 assert.equal(await page.locator(".stepbar").count(),0);
 const measures=page.locator('input[data-field="measure"]');assert.equal(await measures.count(),2);assert.equal(await measures.first().getAttribute("inputmode"),"none");assert.equal(await measures.first().inputValue(),"");
 await measures.first().fill("99,1");assert.equal(await measures.last().inputValue(),"99,1");await measures.last().fill("88,2");assert.equal(await measures.first().inputValue(),"88,2");
 await page.locator('input[data-field="answer"]').fill("77");await page.locator("#ok").click();assert.equal(await page.evaluate(()=>current().first===null&&current().evidence.attempts.length===0),true);
 assert.equal(await page.locator(".geo-correction").count(),0);
 for(const width of [320,390,1100]){await page.setViewportSize({width,height:800});assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1),"placement direct "+width)}
 await pick(n/2);
 assert.equal(await page.locator(".pencil-mark.normal").count(),1);assert.equal(await page.locator(".pencil-mark.zoom").count(),1);
 assert.equal(await page.locator(".pencil-mark.normal line").getAttribute("x1"),String(35+n/2*4));
 assert.equal(await page.locator(".pencil-mark.normal line").getAttribute("stroke"),"#bc302b");
 assert.equal(await page.locator(".pencil-mark.zoom line").getAttribute("stroke-width"),"5");
 assert.equal(await page.locator(".zoom-segment-line").count(),1);
 assert.equal(await page.evaluate(()=>!current().done&&run.correct===0),true);
 await page.locator("#ok").click();
 assert.equal(await page.evaluate(()=>current().done&&run.correct===1),true);
 await page.locator("#ok").click();
 await page.reload();await page.locator("#master").click();await page.locator("#masterPassword").fill("Thecakeisalie");await page.locator("#masterPassword").press("Enter");await page.locator("#resume").click();
 assert.equal(await page.evaluate(()=>run.index===1),true);
 assert.equal(await page.evaluate(()=>run.id),geometryId);
 await page.locator("[data-geo-select=\"2\"]").press("Enter");assert.equal(await page.evaluate(()=>run.index===2),true);
 const chosen=await page.evaluate(()=>current().n);const pt=await page.locator("#rulerHit").evaluate((el,mm)=>{const p=el.ownerSVGElement.createSVGPoint();p.x=35+mm*4;p.y=82;const t=p.matrixTransform(el.getScreenCTM());return {x:t.x,y:t.y}},chosen);await page.mouse.click(pt.x,pt.y);assert.equal(await page.evaluate(()=>current().lensLocked&&!current().done),true);assert.equal(await page.locator(".pencil-mark.normal").count(),0);const locked=await page.evaluate(()=>current().lens);await page.mouse.move(pt.x+10,pt.y);assert.equal(await page.evaluate(()=>current().lens),locked);await page.mouse.click(pt.x,pt.y);assert.equal(await page.evaluate(()=>current().lensLocked),false);
 await pick(chosen);await page.locator("#ok").click();assert.equal(await page.locator(".geo-correction").count(),1);assert.equal(await page.locator(".geo-correction-mark").count(),2);assert.equal(await page.evaluate(()=>current().first===false&&!current().done),true);await pick(chosen/2);await page.locator("#ok").click();assert.equal(await page.evaluate(()=>current().done&&run.correct===1),true);
 await page.locator("#home").click();await page.locator("#discard").click();
 }
 await page.setViewportSize({width:320,height:740});
 assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1),true,"débordement menu");
 assert.deepEqual(errors,[]);assert.deepEqual(net,[]);
 await page.goto(url+"?requireConnect=1&test=1");assert.equal(await page.locator("[data-start]").count(),0);assert.equal(await page.locator("#practice").count(),0);assert.equal(await page.locator("#master").isVisible(),false);assert.equal(await page.locator("#freeLaunch").count(),0);await page.goto(url);await page.locator('[data-start="even"]').waitFor();
 const touch=await browser.newContext({viewport:{width:900,height:700},hasTouch:true,offline:true});
 try{const p=await touch.newPage();await p.goto(url);await p.setViewportSize({width:390,height:700});await p.evaluate(()=>{window.originalRandom=Math.random;Math.random=()=>.99});await p.locator("#openHalfGuide").tap();await p.evaluate(()=>{Math.random=window.originalRandom});assert.equal(await p.locator("#guideCalculation").innerText(),"20 : 2 = ?");await p.locator('[data-guide-method="0"]').tap();await p.locator("#guideHands").tap();await p.locator("#guideHands").tap();assert.equal(await p.locator(".guide-finger-state.raised").count(),2);await p.locator('[data-guide-method="1"]').tap();await p.locator('[data-guide-cut="10"]').tap();assert.equal(await p.locator("#guidePileCount").innerText(),"10 et 10");await p.locator('[data-guide-method="2"]').tap();const range=p.locator("#guideTwins");await range.scrollIntoViewIfNeeded();const box=await range.boundingBox();await range.tap({position:{x:Math.floor(box.width*.8),y:Math.floor(box.height/2)}});const twins=Number(await range.inputValue());assert.ok(twins>0&&twins<=10);assert.equal(await p.locator("#guideTwinPiles .guide-dot").count(),twins*2);await p.locator('[data-guide-method="0"]').tap();assert.equal(await p.locator(".guide-finger-state.raised").count(),2);await p.locator("#guideAnswer").tap();assert.equal(await p.locator("#guideAnswer").evaluate(el=>el.readOnly),true);await p.locator('[data-guide-key="1"]').tap();await p.locator('[data-guide-key="0"]').tap();await p.locator("#guideValidate").tap();assert.match(await p.locator("#guideFeedback").innerText(),/Bravo/);await p.evaluate(()=>{Math.random=()=>.51});await p.locator("#guideOdd").tap();await p.evaluate(()=>{Math.random=window.originalRandom});assert.equal(await p.locator("#guideCalculation").innerText(),"11 : 2 = ?");for(const width of [320,390]){await p.setViewportSize({width,height:700});await p.locator('[data-guide-method="0"]').check();await p.locator("#guideFingerUnit").tap();assert.equal(await p.locator(".guide-odd-count").textContent(),"1");await p.locator("#guideFingerUnit").tap();await p.locator('[data-guide-method="1"]').check();await p.locator('[data-guide-cut="10"]').tap();assert.equal(await p.locator("#guidePileCount").innerText(),"10 et 1");await p.locator("#guideLastBall").tap();assert.equal(await p.locator("#guidePileCount").innerText(),"10 et 0");assert.equal(await p.locator(".guide-cut.chosen").getAttribute("data-guide-cut"),"10");await p.locator("#guideLastBall").tap();assert.equal(await p.locator("#guidePileCount").innerText(),"10 et 1");await p.locator('[data-guide-method="2"]').check();await p.locator("#guideTwinUnit").tap();assert.equal(await p.locator("#guideTwinTotal").innerText(),"= ...");await p.locator("#guideTwinUnit").tap();assert.equal(await p.locator("#guideTwinTotal").innerText(),"= ...");assert.ok(await p.locator("dialog.half-guide").evaluate(el=>el.scrollWidth<=el.clientWidth+1))}await p.locator("#closeHalfGuide").tap();await p.locator("dialog.half-guide").waitFor({state:"detached"});await p.setViewportSize({width:900,height:700});await p.locator('[data-start="even"]').tap();const first=p.locator('input[data-field="answer"]').first();await first.tap();assert.equal(await first.getAttribute("inputmode"),"none");assert.equal(await first.evaluate(el=>document.activeElement===el&&el.readOnly),true);await p.locator('[data-key="7"]').tap();assert.equal(await first.inputValue(),"7");await p.keyboard.press("Backspace");await p.keyboard.type("8");assert.equal(await first.inputValue(),"8");await p.keyboard.press("ArrowLeft");await p.keyboard.press("Delete");assert.equal(await first.inputValue(),"");await p.keyboard.type("1.5");assert.equal(await first.inputValue(),"1,5");await p.locator("#padOK").tap();assert.equal(await p.locator('input[data-field="answer"]').nth(1).evaluate(el=>document.activeElement===el),true)}finally{await touch.close()}
 const server=http.createServer((req,res)=>{const file=new URL(req.url,"http://localhost").pathname.slice(1)||"index.html";if(!["index.html","sw.js","favicon.svg"].includes(file)){res.writeHead(404);res.end();return}res.setHeader("content-type",file==="sw.js"?"text/javascript":file==="favicon.svg"?"image/svg+xml":"text/html");res.end(fs.readFileSync(path.join(__dirname,"..",file)))});
 await new Promise((resolve,reject)=>{server.once("error",reject);server.listen(0,"127.0.0.1",resolve)});
 const web=await browser.newContext({viewport:{width:390,height:740}});
 try{const p=await web.newPage(),entry="http://127.0.0.1:"+server.address().port+"/index.html";await p.goto(entry);await p.evaluate(()=>navigator.serviceWorker.ready);await p.waitForFunction(()=>!!navigator.serviceWorker.controller);await web.setOffline(true);await p.goto(entry+"?hub=toutes");await p.locator("#openHalfGuide").click();await p.locator('[data-guide-method="0"]').check();await p.locator("#guideHands").click();assert.equal(await p.locator(".guide-finger-state.raised").count(),1);await p.locator("#closeHalfGuide").click();await p.locator("dialog.half-guide").waitFor({state:"detached"});await p.locator('[data-start="even"]').click();await p.locator('input[data-field="answer"]').first().fill("2");await p.reload();await p.locator("#resume").click();assert.equal(await p.locator('input[data-field="answer"]').first().inputValue(),"2");await p.locator("#home").click();assert.equal(await p.locator('[data-start="even"]').isVisible(),true)}finally{await web.close();await new Promise(resolve=>server.close(resolve))}
 // Actual browser routing for both fictive TEST roles, without a live login.
 const routeServer=http.createServer((req,res)=>{const u=new URL(req.url,"http://localhost");if(u.pathname==="/hub.html"){res.setHeader("content-type","text/html");res.end("<h1>HUB fictif</h1>");return}const name=u.pathname.split("/").pop()||"index.html";if(!["index.html","sw.js","favicon.svg"].includes(name)){res.writeHead(404);res.end();return}res.setHeader("content-type",name==="sw.js"?"text/javascript":name==="favicon.svg"?"image/svg+xml":"text/html");res.end(fs.readFileSync(path.join(__dirname,"..",name)))});
 await new Promise(resolve=>routeServer.listen(0,"127.0.0.1",resolve));
 const routeCtx=await browser.newContext({serviceWorkers:"block"});try{
  await routeCtx.route("https://esm.sh/**",r=>r.abort());
  const p=await routeCtx.newPage(),base="http://127.0.0.1:"+routeServer.address().port+"/apps/DIV-Milieu-de-segment-1/index.html",cls="4bf3400d-a315-4ea4-a2f3-afaca24dc9b9";
  p.on("dialog",d=>d.accept());
  for(const role of ["","&joueur=prof"]){
   await p.goto(base+"?hub=toutes&class="+cls+role);
   await p.getByRole("heading",{name:"Connexion Math’as Connect nécessaire"}).waitFor();
   assert.equal(await p.locator("[data-start]").count(),0,"ancienne URL Toutes exige automatiquement Connect");
   assert.equal(await p.locator("#freeLaunch").count(),0,"aucun repli libre après une connexion scolaire manquante");
   assert.equal(new URL(p.url()).searchParams.get("class"),cls);
   await p.locator("#hubReturn").click();await p.waitForURL("**/hub.html?**");
   const back=new URL(p.url());assert.equal(back.searchParams.get("class"),cls);assert.equal(back.searchParams.get("toutes"),"1");assert.equal(back.searchParams.get("joueur"),role?"prof":null);
  }
  await p.goto(base+"?hub=toutes&class=71f5f4a5-3f25-4ec7-ac29-c33d2e6b395e");
  assert.equal(await p.locator("#freeLaunch").count(),0);
 }finally{await routeCtx.close();await new Promise(resolve=>routeServer.close(resolve))}
 console.log("Chromium : cache web local, refus Connect non certifié, menu, deux séries, glisser, aides décimales, 320/390 px, loupe, mesure, milieu, reprise et accès hors ligne OK.");
 }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
