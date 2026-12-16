'use strict';
const { chromium } = require('playwright');
const path=require('node:path');
const assert=require('node:assert/strict');
const {pathToFileURL}=require('node:url');
const target=process.env.TEST_URL||pathToFileURL(path.join(__dirname,'index.html')).href;
const screenDir=process.env.SCREEN_DIR;
const outputs=[];
async function verify(page,name){
 const sizes=await page.evaluate(()=>{
  const buttons=[...document.querySelectorAll('button:not([hidden])')].filter(b=>b.getClientRects().length);
  const bad=buttons.filter(b=>{const r=b.getBoundingClientRect();return r.width<44||r.height<44}).map(b=>b.textContent.trim());
  return {overflow:document.documentElement.scrollWidth>innerWidth+1,buttonTargets:bad,headings:document.querySelectorAll('main h1').length};
 });
 assert.equal(sizes.overflow,false,name+': horizontal overflow');assert.deepEqual(sizes.buttonTargets,[],name+': undersized button');assert.equal(sizes.headings,1,name+': exactly one h1');
}
async function screenshot(page,name){if(screenDir)await page.screenshot({path:path.join(screenDir,name+'.png'),fullPage:true});}
async function complete(page,fn){
 for(let i=0;i<18;i++){
  await page.locator('.choice[data-v="'+fn(i)+'"]').click();
  if(i%4===0&&fn(i)!=='x')await page.locator('#importance').check();
  await page.locator('#next').click();
 }
}
(async()=>{
 const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH||undefined,headless:true,args:['--no-sandbox']});
 try{
 for(const [w,h] of [[320,568],[375,667],[390,844],[844,390],[768,1024],[1440,900]]){
  const page=await browser.newPage({viewport:{width:w,height:h},reducedMotion:'reduce'});
  const errors=[],remote=[];page.on('pageerror',e=>errors.push(e.message));page.on('request',r=>{if(r.url().startsWith('http')&&r.url()!==target)remote.push(r.url())});
  page.on('dialog',d=>d.accept());
  await page.goto(target);
  await verify(page,'home '+w);
  if(w===390||w===1440)await screenshot(page,'home-'+w);
  await page.locator('#together').click();await verify(page,'quiz '+w);
  assert.equal(await page.locator('#next').isDisabled(),true);
  if(w===390)await screenshot(page,'quiz-'+w);
  await page.locator('.choice[data-v="4"]').click();await page.locator('#importance').check();await page.locator('#next').click();await page.locator('#back').click();
  assert.equal(await page.locator('.choice[data-v="4"]').getAttribute('aria-pressed'),'true');assert.equal(await page.locator('#importance').isChecked(),true);
  await page.locator('.choice[data-v="x"]').click();assert.equal(await page.locator('#importance').isChecked(),false);assert.equal(await page.locator('#importance').isDisabled(),true);
  await complete(page,i=>i%5===0?'x':i%3===0?'0':'4');await verify(page,'handover '+w);
  assert.equal(await page.locator('.choice').count(),0);
  await page.locator('#go').click(); await complete(page,i=>i%5===0?'4':i%3===0?'0':'1');
  await verify(page,'results '+w);assert.equal(await page.locator('.result-card').count(),18);assert.equal(await page.locator('.result-card').filter({hasText:'内容は表示しません'}).count(),4);
  await page.locator('[data-filter="skip"]').click();assert.equal(await page.locator('.result-card').count(),4);
  assert.equal(await page.locator('.answer').count(),0);
  await page.locator('[data-filter="all"]').click();if(w===390)await screenshot(page,'results-'+w);
  await page.locator('#finish').click();assert.equal(await page.locator('#together').count(),1);
  await page.locator('#remote').click();await complete(page,i=>i%2===0?'3':'1');
  await verify(page,'exchange '+w);await page.locator('#showcode').click();assert.match(await page.locator('#mine').inputValue(),/^FN01-[0134x2]{36}$/);
  await page.locator('#consent').check();await page.locator('#theirs').fill('bad');await page.locator('#compare').click();assert.equal(await page.locator('#theirs').getAttribute('aria-invalid'),'true');
  await page.locator('#theirs').fill('FN01-'+'40'.repeat(18));assert.equal(await page.locator('#theirs').getAttribute('aria-invalid'),null);
  if(w===390)await screenshot(page,'exchange-'+w);
  await page.locator('#compare').click();assert.equal(await page.locator('.result-card').count(),18);
  await verify(page,'remote results '+w);await page.reload();assert.equal(await page.locator('#together').count(),1);
  assert.deepEqual(errors,[]);assert.deepEqual(remote,[]);
  outputs.push(w+'x'+h+': PASS (same device, code exchange, validation, responsive/touch, reset, no network/page errors)');await page.close();
 }
 // Keyboard/reduced motion and large text checks.
 const page=await browser.newPage({viewport:{width:375,height:667},reducedMotion:'reduce'});
 await page.goto(target);await page.keyboard.press('Tab');assert.equal(await page.locator('.skip-link').evaluate(el=>el===document.activeElement),true);
 await page.keyboard.press('Tab');assert.equal(await page.locator('#together').evaluate(el=>el===document.activeElement),true);await page.keyboard.press('Enter');
 assert.equal(await page.locator('main h1').evaluate(el=>el===document.activeElement),true);
 await page.keyboard.press('Tab');assert.equal(await page.locator('.choice').first().evaluate(el=>el===document.activeElement),true);await page.keyboard.press('Space');assert.equal(await page.locator('.choice').first().getAttribute('aria-pressed'),'true');
 await page.addStyleTag({content:'html {font-size:200% !important}'});await verify(page,'200% text scale quiz');
 assert.equal(await page.locator('.choice').first().evaluate(el=>getComputedStyle(el).transitionDuration),'0s');
 outputs.push('Keyboard navigation, focus, reduced motion, 200% text scaling: PASS');
 console.log(outputs.join('\n'));
 }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
