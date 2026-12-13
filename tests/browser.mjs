import { chromium } from 'playwright';
import { resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import assert from 'node:assert/strict';

const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH,args:['--enable-unsafe-swiftshader']});
try {
  const page=await browser.newPage({offline:true,hasTouch:true,viewport:{width:960,height:600}});
  const errors=[];
  page.on('pageerror',e=>errors.push(e.message));
  page.on('console',m=>{if(m.type()==='error')errors.push(m.text());});
  await page.goto(pathToFileURL(resolve('dist/Astra-Interlagos.html')).href);
  await page.waitForSelector('#loading',{state:'hidden',timeout:60000});
  const capture=async name=>{
    await page.waitForTimeout(600);
    if(process.env.CAPTURES)await page.screenshot({path:resolve(process.env.CAPTURES,name+'.jpg'),quality:90});
  };
  await page.keyboard.press('c');
  await capture('cockpit');
  await page.click('#pause');
  await page.click('#view-model');
  await page.setViewportSize({width:390,height:844});
  for(const part of ['bonnet','bumper','head','tail']){
    const selector='[data-part="'+part+'"]';
    await page.tap(selector);
    await page.waitForSelector(selector+'[aria-pressed=true]');
    await capture(part);
  }
  await page.tap('#studio-back');
  await page.tap('#resume');
  assert.deepEqual(errors,[]);
  console.log('Cockpit e inspeção por toque OK');
} finally {
  await browser.close();
}
