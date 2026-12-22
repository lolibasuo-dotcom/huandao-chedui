import {chromium} from 'playwright-core'
import {pathToFileURL} from 'node:url'
import {resolve} from 'node:path'
import fs from 'node:fs'
import assert from 'node:assert/strict'
const {levels,rules}=JSON.parse(fs.readFileSync('config/game.json','utf8'))
const browser=await chromium.launch({channel:'chrome',headless:true,args:['--enable-unsafe-swiftshader']})
try{
 const p=await browser.newPage({viewport:{width:896,height:560}})
 const errors=[]
 p.on('pageerror',e=>errors.push(e.message))
 p.setDefaultTimeout(8000)
 const click=sel=>p.locator(sel).first().click()
 const openLevel=async id=>{
   await click('#selectLevel')
   await click('[data-level="'+id+'"]')
   assert.equal(await p.textContent('#level'),'第 '+id+' 关')
 }
 await p.goto(process.env.GAME_URL||pathToFileURL(resolve('docs/index.html')).href)
 for(const {id,ringLimit} of levels){
   await openLevel(id)
   await click('#demo')
   await click('#speed')
   assert.equal(await p.textContent('#speed'),'演示 ×4')
   await p.waitForSelector('#dialogTitle',{timeout:155000})
   assert.equal(await p.textContent('#dialogTitle'),'演示完成')
   assert.equal(await p.textContent('#count'),'0/'+(ringLimit??rules.ringLimit))
   assert.equal(await p.textContent('#remaining'),'剩 0 辆')
   assert.equal(await p.locator('#locks button:visible').count(),0)
   const progress=await p.textContent('#progress')
   const [done,total]=progress.split(' / ')
   assert.equal(done,total.split(' ')[0])
   await click('#returnHome')
   assert.equal(await p.textContent('#completed'),'0 / 10')
   assert.equal(await p.textContent('#bank'),'200')
   assert.deepEqual(errors,[])
   console.log('Chrome demo passed',id,progress)
 }
}finally{await browser.close()}
