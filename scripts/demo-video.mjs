import {chromium} from 'playwright';import {mkdir,rename} from 'node:fs/promises';
const folder=process.env.DEMO_RECORDINGS||'docs/demo/recordings';const outfile=process.env.DEMO_OUTPUT||'docs/demo/demo.webm';await mkdir(folder,{recursive:true});
const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH||undefined,args:['--no-sandbox']});
const context=await browser.newContext({viewport:{width:1440,height:900},recordVideo:{dir:folder,size:{width:1440,height:900}}});
const page=await context.newPage();const wait=ms=>page.waitForTimeout(ms);
const target=(name)=>page.getByRole('button',{name,exact:true});
try{
 await page.goto('http://127.0.0.1:4173');await wait(7000);
 await target('体验演示').click();await page.getByText('公告变更（需处理）').waitFor();await wait(18000);
 await target('查看差异').click();await wait(21000);
 await page.getByText('新增候选',{exact:false}).count();await page.locator('.candidate').last().scrollIntoViewIfNeeded();await wait(15000);
 await page.getByLabel('我已核对原文中的时间、条件和适用范围').check();await wait(7000);
 await target('确认规则并应用').click();await page.getByRole('heading',{name:'公告版本',level:1}).waitFor();await wait(17000);
 await target('今日任务').click();await wait(15000);
 await page.getByLabel('报考尝试').selectOption({label:'B岗'});await wait(11000);
 await page.getByLabel('报考尝试').selectOption({label:'A岗'});await wait(10000);
 await target('日历').first().click();await wait(12000);
 const dl=page.waitForEvent('download');await target('导出 ICS').click();await (await dl).saveAs(folder+'/example.ics');await wait(7000);
 await target('备份与设置').click();await wait(8000);const b=page.waitForEvent('download');await target('下载完整 JSON 备份').click();await (await b).saveAs(folder+'/example.json');await wait(8000);
 await target('EN').click();await wait(7000);await target('Today').click();await wait(10000);
 await target('Exit demo').click();await wait(9000);
 // restore visible demo state, verify offline
 await target('Try demo').click();await wait(7000);
 await context.setOffline(true);await page.reload();await wait(7000);await target('Try demo').click();await wait(8000);
}finally{const video=page.video();await context.close();if(video){const path=await video.path();await rename(path,outfile)}await browser.close()}
