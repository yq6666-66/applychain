import {test,expect} from '@playwright/test'
import AxeBuilder from '@axe-core/playwright'
test('T08 T10 T16 actual demo diff, language, local isolation and screenshot',async({page})=>{
 await page.goto('/');await page.getByRole('button',{name:'体验演示'}).click();await expect(page.getByText('演练数据 · 固定时钟')).toBeVisible();await expect(page.getByText('公告变更（需处理）')).toBeVisible();await page.screenshot({path:'docs/qa/dashboard-desktop.png',fullPage:true})
 await page.getByRole('button',{name:'查看差异'}).click();await expect(page.getByText('该公告', {exact:false})).toHaveCount(0)
 await expect(page.getByText('2027-01-27 16:00 CST')).toBeVisible();await page.screenshot({path:'docs/qa/diff-desktop.png',fullPage:true})
 await page.getByLabel('我已核对原文中的时间、条件和适用范围').check();await page.getByRole('button',{name:'确认规则并应用'}).click();await expect(page.getByRole('heading',{name:'公告版本',level:1})).toBeVisible()
 await page.getByRole('button',{name:'今日任务'}).click();await expect(page.getByText('公告变更（需处理）')).toHaveCount(0);await expect(page.getByText('2027-01-26 16:00 CST').first()).toBeVisible()
 await page.getByRole('button',{name:'EN',exact:true}).click();await expect(page.getByRole('heading',{name:'Application dashboard'})).toBeVisible()
 await page.getByRole('button',{name:'Exit demo'}).click();await expect(page.getByRole('button',{name:'Try demo'})).toBeVisible();await expect(page.getByText('No records. Import a notice or try the demo.').first()).toBeVisible()
})
test('T01 T04 actual public text import, user confirmation, state and persistence',async({page})=>{
 await page.goto('/');await page.getByRole('button',{name:'导入公告'}).first().click();await page.getByLabel('标题',{exact:true}).fill('合成测试');await page.getByLabel('公告原文',{exact:true}).fill('报名：2027年1月21日09:00至2027年1月25日16:00。\n打印准考证：另行通知。');await page.getByRole('button',{name:'保存未评审草稿'}).click();await expect(page.getByRole('heading',{name:'查看差异'})).toBeVisible()
 await page.getByLabel('我已核对原文中的时间、条件和适用范围').check();await page.getByRole('button',{name:'确认规则并应用'}).click();await expect(page.getByRole('heading',{name:'公告版本',level:1})).toBeVisible()
 await page.reload();await expect(page.getByText('报名',{exact:true}).first()).toBeVisible();await page.getByRole('button',{name:'备份与设置'}).click();const download=page.waitForEvent('download');await page.getByRole('button',{name:'下载完整 JSON 备份'}).click();expect((await download).suggestedFilename()).toContain('ApplyChain-local.json')
})
test('T13 T29 actual offline reopen, mobile overflow and axe',async({page,context})=>{
 await page.goto('/');await page.getByRole('button',{name:'体验演示'}).click();await expect(page.getByText('离线缓存就绪')).toBeVisible({timeout:15000});await expect(page.getByText('公告变更（需处理）')).toBeVisible()
 await page.setViewportSize({width:390,height:844});await page.screenshot({path:'docs/qa/dashboard-mobile.png',fullPage:true});expect(await page.evaluate(()=>document.documentElement.scrollWidth<=window.innerWidth)).toBe(true)
 const results=await new AxeBuilder({page}).analyze(); console.log(JSON.stringify(results.violations.map(v=>({id:v.id,nodes:v.nodes.map(n=>({target:n.target,summary:n.failureSummary}))}))));expect(results.violations.filter(v=>['serious','critical'].includes(v.impact??'')).map(v=>v.id)).toEqual([])
 await context.setOffline(true);await page.reload();await expect(page.getByRole('heading',{name:'报考仪表盘'})).toBeVisible();await page.getByRole('button',{name:'体验演示'}).click();await expect(page.getByText('公告变更（需处理）')).toBeVisible()
})
test('T14 T27 T30 backup restore and no external request during synthetic workflow',async({page})=>{
 const external:string[]=[]; page.on('request',r=>{if(!r.url().startsWith('http://127.0.0.1:4173')&&!r.url().startsWith('blob:')&&!r.url().startsWith('data:'))external.push(r.url())})
 await page.goto('/');await page.getByRole('button',{name:'体验演示'}).click();await expect(page.getByText('公告变更（需处理）')).toBeVisible()
 await page.getByRole('button',{name:'备份与设置'}).click();const wait=page.waitForEvent('download');await page.getByRole('button',{name:'下载完整 JSON 备份'}).click();const file=await wait;const path=await file.path();expect(path).toBeTruthy()
 await page.locator('input[type=file]').setInputFiles(path!);await expect(page.getByRole('heading',{name:'恢复预览'})).toBeVisible()
 await page.getByLabel('我确认覆盖当前模式资料，已备份现有记录').check();await page.locator('button').filter({hasText:'选择 JSON 恢复'}).click();await expect(page.getByText('已保存到当前设备')).toBeVisible()
 await page.getByRole('button',{name:'今日任务'}).click();await expect(page.getByText('公告变更（需处理）')).toBeVisible();expect(external).toEqual([])
})
