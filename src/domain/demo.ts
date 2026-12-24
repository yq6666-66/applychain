import {DB,RuleInput,DateValue,emptyDB,id,unknownDate,hashText,assertDB} from './model'
import {addNotice,confirmNotice,newAttempt,record,saveDraft} from './workflow'
export const demoClock=()=>new Date('2027-01-24T12:00:00+08:00')
export const baseText='报名：2027年1月21日09:00至2027年1月25日16:00。\n资格审核：报名提交后等待审核。\n缴费：审核通过后，截止2027年1月27日16:00。\n打印准考证：另行通知。'
export const supplementText='A岗缴费截止调整为2027年1月26日16:00。\n新增笔试确认：2027年1月28日09:00至2027年1月29日16:00。其他未提及事项保持不变。'
export async function makeDemo():Promise<DB>{
 let db=emptyDB();const a=await addNotice(db,{title:'2027 演示事业单位招聘',kind:'civil',url:'https://example.invalid/base',text:baseText,scope:'A岗',noticeKind:'base'},demoClock)
 db=a.db;let n=db.notices.find(n=>n.id===a.noticeId)!;db=confirmNotice(db,n.id,n.candidates,'A岗',demoClock)
 const exam=db.exams[0];const audit=db.rules.find(r=>r.stage==='audit')!,pay=db.rules.find(r=>r.stage==='pay')!,apply=db.rules.find(r=>r.stage==='apply')!
 // add required links to fixture's initial effective rules before any events; checked graph.
 pay.requires=[audit.id];audit.requires=[apply.id]
 db=assertDB(db);const aa=db.attempts[0];db=record(db,aa.id,apply.id,'done','演示：本人已提交',false,demoClock);db=record(db,aa.id,audit.id,'waiting','演示：等待审核',false,demoClock)
 const b=await addNotice(db,{examId:exam.id,title:'演示 B 岗初始公告',kind:'civil',url:'https://example.invalid/base-b',text:baseText,scope:'B岗',noticeKind:'base'},demoClock);db=confirmNotice(b.db,b.noticeId,b.db.notices.find(n=>n.id===b.noticeId)!.candidates,'B岗',demoClock);db=newAttempt(db,exam.id,'B岗','B岗');const bApply=db.rules.find(r=>r.scope==='B岗'&&r.stage==='apply')!,bAudit=db.rules.find(r=>r.scope==='B岗'&&r.stage==='audit')!,bPay=db.rules.find(r=>r.scope==='B岗'&&r.stage==='pay')!;bAudit.requires=[bApply.id];bPay.requires=[bAudit.id];db=assertDB(db)
 const c=await addNotice(db,{examId:exam.id,title:'演示补充公告 · A岗',kind:'civil',url:'https://example.invalid/correction',text:supplementText,scope:'A岗',noticeKind:'amendment'},demoClock);n=c.db.notices.find(n=>n.id===c.noticeId)!;
 const cand=n.candidates.map(r=>r.stage==='pay'?{...r,targetId:pay.id,requires:[audit.id]}:r.stage==='confirm'?{...r,requires:[pay.id]}:r)
 return saveDraft(c.db,n.id,cand,'A岗')
}
