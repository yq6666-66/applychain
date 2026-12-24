import {describe,it,expect} from 'vitest'
import 'fake-indexeddb/auto'
import {emptyDB,activeRules,assertDB,unknownDate,dateValid,instant,tri,readiness,changeReview,isDone,id} from '../src/domain/model'
import {addNotice,confirmNotice,discardNotice,diff,newAttempt,record,saveDraft} from '../src/domain/workflow'
import {datesIn,extract} from '../src/domain/extract'
import {baseText,makeDemo,supplementText,demoClock} from '../src/domain/demo'
import {calendar,csv,escapeCSV,escapeICS,fold,makeBackup,parseBackup} from '../src/services/export'
import {loadDB,saveDB} from '../src/services/storage'
const input={title:'fixture',kind:'civil' as const,url:'https://example.invalid/base',text:baseText,scope:'A',noticeKind:'base' as const}
const first=async()=>{const x=await addNotice(emptyDB(),input,demoClock);return {db:confirmNotice(x.db,x.noticeId,x.db.notices[0].candidates,'A',demoClock),nid:x.noticeId}}
describe('input and time',()=>{
 it('T01-a accepts text/source and extracts references',async()=>{const n=await addNotice(emptyDB(),input);expect(n.db.notices[0].candidates.length).toBeGreaterThanOrEqual(4);expect(n.db.notices[0].candidates.every(c=>baseText.includes(c.evidence))).toBe(true)})
 it('T01-b rejects empty input and javascript URL',async()=>{await expect(addNotice(emptyDB(),{...input,text:''})).rejects.toThrow();await expect(addNotice(emptyDB(),{...input,url:'javascript:alert(1)'})).rejects.toThrow()})
 it('T02-a same content and source deduplicates in same exam',async()=>{const a=await first(),n=await addNotice(a.db,{...input,examId:a.db.exams[0].id});expect(n.db.notices).toHaveLength(1)})
 it('T02-b changed notice stays draft and active rules unchanged',async()=>{const a=await first(),n=await addNotice(a.db,{...input,examId:a.db.exams[0].id,text:supplementText,noticeKind:'amendment'});expect(n.db.notices.at(-1)?.status).toBe('draft');expect(n.db.rules).toEqual(a.db.rules)})
 it('T03-a explicit dates',()=>expect(datesIn('2027年1月20日09:00至2027年1月25日16:00').map(d=>d.value)).toEqual(['2027-01-20T09:00','2027-01-25T16:00']))
 it('T03-b omitted year and invalid day unknown',()=>{expect(datesIn('1月25日16:00')[0].precision).toBe('unknown');expect(datesIn('2027年2月30日12:00')[0].precision).toBe('unknown')})
 it('T04-a date-only precision',()=>{const d=datesIn('2027年1月25日')[0];expect(d.precision).toBe('date');expect(instant(d)).toBeNull()})
 it('T04-b unknown does not export',async()=>{const {db}=await first();expect(calendar(db).text).not.toContain('打印准考证')})
 it('T05-a candidate not active before confirmation',async()=>{const x=await addNotice(emptyDB(),input);expect(x.db.rules).toHaveLength(0)})
 it('T05-b discarded draft and unknown scope blocked',async()=>{const x=await addNotice(emptyDB(),input);expect(discardNotice(x.db,x.noticeId).notices[0].status).toBe('discarded');expect(()=>confirmNotice(x.db,x.noticeId,x.db.notices[0].candidates,'?')).toThrow('SCOPE_UNKNOWN')})
 it('T06-b missing dependency/cycle rejected',async()=>{const x=await first();const d=structuredClone(x.db);d.rules[0].requires=['missing'];expect(()=>assertDB(d)).toThrow('DEPENDENCY_MISSING');d.rules[0].requires=[d.rules[0].id];expect(()=>assertDB(d)).toThrow('DEPENDENCY_CYCLE')})
 it('T11-a exact boundary not presented ready',async()=>{const {db}=await first(),r=db.rules.find(r=>r.stage==='apply')!;expect(readiness(db,db.attempts[0],r,new Date('2027-01-25T15:59:00+08:00'))).toBe('ready');expect(readiness(db,db.attempts[0],r,new Date('2027-01-25T16:00:00+08:00'))).toBe('unknown');expect(readiness(db,db.attempts[0],r,new Date('2027-01-25T16:00:01+08:00'))).toBe('expired')})
 it('T11-b Beijing instant',()=>expect(new Date(instant(datesIn('2027年1月25日16:00')[0])!).toISOString()).toBe('2027-01-25T08:00:00.000Z'))
 it('T15-a risky URL rejected',async()=>{await expect(addNotice(emptyDB(),{...input,url:'https://example.invalid/?token=x'})).rejects.toThrow()})
 it('T15-b CSV dangerous prefixes',()=>expect(escapeCSV(' =1+2')).toBe('"\' =1+2"'))
 it('T21-a tri-state',()=>{expect(tri('and',['true','unknown'])).toBe('unknown');expect(tri('or',['false','unknown'])).toBe('unknown');expect(tri('not',['unknown'])).toBe('unknown');expect(tri('and',['false','unknown'])).toBe('false')})
 it('T25-a open-only printing',()=>{const c=extract('打印准考证：2027年1月13日09:00起。','n','*')[0];expect(c.start.precision).toBe('exact');expect(c.end.precision).toBe('unknown')})
 it('T25-b tentative month unknown',()=>expect(extract('面试拟安排于2027年2月下旬，另行通知。','n','*')[0].event.precision).toBe('unknown'))
})
describe('revisions and events',()=>{
 it('T06-a prerequisites block pending payment',async()=>{const d=await makeDemo(),a=d.attempts[0],r=d.rules.find(r=>r.stage==='pay'&&r.scope==='A岗')!;const n=d.notices.at(-1)!;const s=discardNotice(d,n.id);expect(readiness(s,a,r,demoClock())).toBe('blocked')})
 it('T07-a submitted different from done',async()=>{let {db}=await first();const r=db.rules[0];db=record(db,db.attempts[0].id,r.id,'submitted','');expect(isDone(db.events[0].status)).toBe(false)})
 it('T07-b new attempt does not inherit',async()=>{let {db}=await first();db=record(db,db.attempts[0].id,db.rules[0].id,'done','');db=newAttempt(db,db.exams[0].id,'new','A',db.attempts[0].id);expect(db.events.filter(e=>e.attemptId===db.attempts.at(-1)?.id)).toHaveLength(0)})
 it('T08-a payment diff update and retain old rule',async()=>{const d=await makeDemo(),n=d.notices.at(-1)!,dd=diff(d,n);expect(dd.some(x=>x.kind==='update'&&x.candidate.stage==='pay')).toBe(true);const s=confirmNotice(d,n.id,n.candidates,'A岗',demoClock);const rules=s.rules.filter(r=>r.stage==='pay'&&r.scope==='A岗');expect(rules).toHaveLength(2);expect(rules.find(r=>r.active)?.end.value).toBe('2027-01-26T16:00')})
 it('T08-b new confirmation and B unaffected',async()=>{const d=await makeDemo(),n=d.notices.at(-1)!,s=confirmNotice(d,n.id,n.candidates,'A岗',demoClock);expect(activeRules(s,s.exams[0].id,'A岗').some(r=>r.stage==='confirm')).toBe(true);expect(activeRules(s,s.exams[0].id,'B岗')).toEqual(activeRules(d,d.exams[0].id,'B岗'))})
 it('T09-a not mentioned print unchanged',async()=>{const d=await makeDemo(),n=d.notices.at(-1)!,s=confirmNotice(d,n.id,n.candidates,'A岗');expect(s.rules.find(r=>r.stage==='print'&&r.scope==='A岗')).toEqual(d.rules.find(r=>r.stage==='print'&&r.scope==='A岗'))})
 it('T09-b explicit cancellation retains inactive record',async()=>{const {db}=await first();const old=db.rules.find(r=>r.stage==='print')!,x=await addNotice(db,{...input,examId:db.exams[0].id,text:'取消打印准考证。',noticeKind:'amendment'});const n=x.db.notices.at(-1)!;let s=confirmNotice(x.db,n.id,[{...n.candidates[0],targetId:old.id,operation:'cancel'}],'A');expect(s.rules.find(r=>r.id===old.id)?.active).toBe(false)})
 it('T10-a incompatible target scope rejected',async()=>{const d=await makeDemo(),n=d.notices.at(-1)!,b=d.rules.find(r=>r.scope==='B岗'&&r.stage==='pay')!;expect(()=>confirmNotice(d,n.id,[{...n.candidates[0],targetId:b.id}],'A岗')).toThrow('CONFLICTING_RULE')})
 it('T10-b overlay only A affected',async()=>{const d=await makeDemo();const a=d.attempts[0],b=d.attempts[1];expect(changeReview(d,a,d.rules.find(r=>r.stage==='pay'&&r.scope==='A岗')!)).toBe(true);expect(changeReview(d,b,d.rules.find(r=>r.stage==='pay'&&r.scope==='B岗')!)).toBe(false)})
 it('T17-a pending old pay deadline excluded from A export',async()=>{const d=await makeDemo(),a=d.attempts[0];expect(calendar(d,demoClock(),a.id).text).not.toContain('20270127T080000Z')})
 it('T18-a same text across exams isolated',async()=>{const a=await first(),b=await addNotice(a.db,input);expect(b.db.exams).toHaveLength(2);expect(b.db.notices).toHaveLength(2)})
 it('T19-a preserve paid event through amendment and review',async()=>{let d=await makeDemo();const n=d.notices.at(-1)!,a=d.attempts[0],r=d.rules.find(r=>r.stage==='pay'&&r.scope==='A岗')!;d=record(d,a.id,r.id,'paid','synthetic');d=confirmNotice(d,n.id,n.candidates,'A岗');expect(d.events.at(-1)?.status).toBe('paid');const nr=d.rules.find(x=>x.id===r.id&&x.active)!;expect(changeReview(d,a,nr)).toBe(true);d=record(d,a.id,r.id,'paid','',true);expect(changeReview(d,a,nr)).toBe(false)})
})
describe('storage and exports',()=>{
 it('T12-a valid ICS stable UID + UTC',async()=>{const {db}=await first();const s=calendar(db);expect(s.text).toContain('DTSTART:20270121T010000Z');expect(s.text).toContain('UID:');expect(s.text).toContain('END:VCALENDAR')})
 it('T12-b revision changes UID same',async()=>{let d=await makeDemo();const n=d.notices.at(-1)!;const old=discardNotice(d,n.id);const pay=old.rules.find(r=>r.scope==='A岗'&&r.stage==='pay')!;const a=d.attempts[0];const uid=a.id+'-'+pay.id+'-deadline@applychain.local';expect(calendar(old,demoClock(),a.id).text.replaceAll('\r\n ','')).toContain(uid);d=confirmNotice(d,n.id,n.candidates,'A岗');expect(calendar(d,demoClock(),a.id).text.replaceAll('\r\n ','')).toContain(uid)})
 it('T13-b stale storage revision rejected',async()=>{const current=await loadDB('local');const saved=await saveDB('local',current.revision,emptyDB());expect(saved.revision).toBe(current.revision+1);await expect(saveDB('local',current.revision,emptyDB())).rejects.toThrow('STALE_REVISION')})
 it('T14-a backup roundtrip exact',async()=>{const d=await makeDemo();expect(await parseBackup(await makeBackup(d))).toEqual(d)})
 it('T14-b invalid backup rejected',async()=>{await expect(parseBackup('{"schema":2}')).rejects.toThrow();const b=JSON.parse(await makeBackup(emptyDB()));b.payload+=' ';await expect(parseBackup(JSON.stringify(b))).rejects.toThrow('BACKUP_CHECKSUM')})
 it('T20-b date-only export without midnight',async()=>{const x=await addNotice(emptyDB(),{...input,text:'报名截止2027年1月25日。'});const n=x.db.notices[0],d=confirmNotice(x.db,n.id,n.candidates,'A');expect(calendar(d).text).toContain('DTSTART;VALUE=DATE:20270125');expect(calendar(d).text).not.toContain('20270125T')})
 it('T28-a fold bytes/escape',()=>{const s=fold('SUMMARY:'+'中'.repeat(60));expect(s.split('\r\n').every(x=>new TextEncoder().encode(x).length<=75)).toBe(true);expect(escapeICS('a\nb;c,d')).toBe('a\\nb\\;c\\,d')})
 it('T28-b CSV no notes and safe formulas',async()=>{const {db}=await first();const d=record(db,db.attempts[0].id,db.rules[0].id,'done','NOT_EXPORT');expect(csv(d)).not.toContain('NOT_EXPORT')})
 it('T16-b independent IndexedDB mode',async()=>{const a=await loadDB('demo'),b=await loadDB('local');await saveDB('demo',a.revision,await makeDemo());expect(await loadDB('local')).toEqual(b)})
})
import {setCondition} from '../src/domain/workflow'
describe('conservative condition and amendment regression',()=>{
 it('T21-b self-check not official passed',async()=>{const d=await makeDemo(),n=d.notices.at(-1)!,a=d.attempts[0];let next=discardNotice(d,n.id);const r=next.rules.find(r=>r.scope==='A岗'&&r.stage==='pay')!;next=setCondition(next,a.id,r.id,'true');expect(next.events.filter(e=>e.ruleId===r.id)).toHaveLength(0);expect(readiness(next,a,r,demoClock())).toBe('blocked')})
 it('T17-b preserve omitted fields and their source',async()=>{const d=await makeDemo(),n=d.notices.at(-1)!,old=d.rules.find(r=>r.stage==='pay'&&r.scope==='A岗')!;const next=confirmNotice(d,n.id,n.candidates,'A岗');const nr=next.rules.find(r=>r.id===old.id&&r.active)!;expect(nr.condition).toBe(old.condition);expect(nr.fieldSources?.condition.sourceId).toBe(old.sourceId);expect(nr.end.value).toBe('2027-01-26T16:00')})
 it('T24 no old fee event inherited even if no extra payment, new fee required or unknown',async()=>{let {db}=await first();const old=db.attempts[0],r=db.rules.find(r=>r.stage==='pay')!;db=record(db,old.id,r.id,'paid','synthetic');for(const policy of ['无需再次缴费','需要再次缴费','缴费要求待核']){db=newAttempt(db,db.exams[0].id,policy,'A',old.id);const a=db.attempts.at(-1)!;expect(db.events.filter(e=>e.attemptId===a.id)).toHaveLength(0);expect(readiness(db,a,r,demoClock())).not.toBe('done')}})
})

it('backup mode boundary: demo cannot import into local',async()=>{const d=await makeDemo();await expect(parseBackup(await makeBackup(d,'demo'),'local')).rejects.toThrow('BACKUP_MODE_MISMATCH');expect(await parseBackup(await makeBackup(d,'demo'),'demo')).toEqual(d)})
it('T24 cancellation payment policies are distinct and do not inherit',async()=>{
 let {db}=await first();const original=db.attempts[0],pay=db.rules.find(r=>r.stage==='pay')!;db=record(db,original.id,pay.id,'paid','synthetic');
 for(const [scope,text,expected] of [['免追加','缴费：本次改报成功且原已缴费，无需再次缴费。','notRequired'],['独立重缴','缴费：改报成功后须在2027年1月26日14:00前重新缴费，原费用另行退回。','paid'],['未知','缴费要求另行通知。','unknown']] as const){
  const x=await addNotice(db,{...input,examId:db.exams[0].id,text,scope,noticeKind:'amendment'});const n=x.db.notices.at(-1)!;const c={...n.candidates[0],condition:n.text};db=confirmNotice(x.db,n.id,[c],scope);db=newAttempt(db,db.exams[0].id,scope,scope,original.id);const a=db.attempts.at(-1)!,r=activeRules(db,a.examId,scope)[0];
  expect(db.events.filter(e=>e.attemptId===a.id)).toHaveLength(0);expect(readiness(db,a,r,demoClock())).toBe('unknown')
  if(expected!=='unknown'){db=setCondition(db,a.id,r.id,'true');db=record(db,a.id,r.id,expected,'self-report');expect(readiness(db,a,r,demoClock())).toBe('done')}else expect(calendar(db,demoClock(),a.id).included).toBe(0)
 }
 expect(db.events.find(e=>e.attemptId===original.id)?.status).toBe('paid')
})
it('audit and payment states cannot be confused',async()=>{const {db}=await first(),a=db.attempts[0],audit=db.rules.find(r=>r.stage==='audit')!,pay=db.rules.find(r=>r.stage==='pay')!;
 expect(()=>record(db,a.id,audit.id,'paid','')).toThrow('INVALID_STAGE_STATUS');
 expect(()=>record(db,a.id,pay.id,'passed','')).toThrow('INVALID_STAGE_STATUS');
})
