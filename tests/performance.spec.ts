import {test,expect} from '@playwright/test'
import {writeFileSync} from 'node:fs'
test('actual browser 30 exams / 300 tasks, 20 dashboard navigation samples',async({page})=>{
 await page.goto('/');await expect(page.getByText('暂无记录，先导入一份公告或体验演示').first()).toBeVisible()
 const seeded=await page.evaluate(async()=>{
  const exams=[],attempts=[],notices=[],rules=[];const text='合成性能测试条款：日期不明确，等待进一步公告。';const hash=Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(text))),x=>x.toString(16).padStart(2,'0')).join('');const at='2027-01-24T04:00:00.000Z',date={precision:'unknown',value:'',raw:'待通知',zone:'Asia/Shanghai'};
  for(let i=0;i<30;i++){const e='exam'+i,n='notice'+i;exams.push({id:e,title:'合成测试 '+i,kind:'civil',archived:false});attempts.push({id:'attempt'+i,examId:e,label:'合成岗 '+i,scope:'A',archived:false});notices.push({id:n,examId:e,title:'合成 '+i,url:'',text,hash,scope:'A',kind:'base',status:'confirmed',capturedAt:at,candidates:[],baseVersion:0});for(let j=0;j<10;j++)rules.push({id:'r'+i+'-'+j,stage:'other',label:'合成事项 '+j,start:date,end:date,event:date,requires:[],condition:'',eligibility:false,evidence:text,sourceId:n,scope:'A',operation:'upsert',revision:1,active:true,confirmedAt:at})}
  const db={schema:1,revision:1,exams,attempts,notices,rules,events:[],checks:[]};
  return await new Promise<number>((res,rej)=>{const req=indexedDB.open('applychain-v1-local',1);req.onsuccess=()=>{const x=req.result,tx=x.transaction('state','readwrite');tx.objectStore('state').put(db,'root');tx.oncomplete=()=>{x.close();res(rules.length)};tx.onerror=()=>rej(tx.error)};req.onerror=()=>rej(req.error)})
 })
 expect(seeded).toBe(300);await page.reload();await expect(page.getByText('今日行动 (300)')).toBeVisible()
 const times:number[]=[];for(let j=0;j<20;j++){await page.getByRole('button',{name:'我的报考'}).click();await expect(page.getByRole('heading',{name:'我的报考',level:1})).toBeVisible();const start=performance.now();await page.getByRole('button',{name:'今日任务'}).click();await expect(page.getByText('今日行动 (300)')).toBeVisible();times.push(performance.now()-start)}
 const sorted=[...times].sort((a,b)=>a-b);const result={scope:'browser click to visible dashboard (automation included, warm view)',exams:30,tasks:300,samples:times.map(x=>Number(x.toFixed(2))),medianMs:Number(((sorted[9]+sorted[10])/2).toFixed(2)),p95Ms:Number(sorted[Math.ceil(.95*sorted.length)-1].toFixed(2)),maxMs:Number(sorted.at(-1)!.toFixed(2))};console.log(result);writeFileSync('docs/qa/performance.json',JSON.stringify(result,null,2))
})
