import {Stage, RuleInput,DateValue,unknownDate,dateValid} from './model'
export const names:Record<Stage,[string,string]>={apply:['报名','Registration'],audit:['资格审核','Review'],correct:['补正材料','Correction'],ordinaryChange:['普通改报','Ordinary reapply'],specialChange:['特殊改报','Special reapply'],pay:['缴费','Payment'],confirm:['笔试确认','Exam confirmation'],print:['打印准考证','Admission ticket'],exam:['考试','Exam'],review:['资格复审','Qualification review'],interview:['面试','Interview'],other:['自定义事项','Custom task']}
const words:[Stage,RegExp][]=[['specialChange',/取消.{0,25}改报|特殊改报/],['ordinaryChange',/改报|重新报名/],['confirm',/笔试确认|考试确认|确认参加/],['print',/准考证|打印/],['review',/资格复审/],['audit',/资格(初审|审查|审核)|审核/],['correct',/补正|补充材料/],['pay',/缴费|减免|免缴/],['interview',/面试/],['apply',/报名|报考/],['exam',/笔试|考试/]]
export function datesIn(text:string):DateValue[]{const out:DateValue[]=[]
 const re=/(?:(\d{4})[年\/.-])?(\d{1,2})[月\/.-](\d{1,2})(?:日)?(?:\s*(\d{1,2})[:：](\d{2}))?/g
 for(const m of text.matchAll(re)){const year=m[1]; const value=year?year+'-'+m[2].padStart(2,'0')+'-'+m[3].padStart(2,'0')+(m[4]?'T'+m[4].padStart(2,'0')+':'+m[5]:''):'';const d:DateValue={precision:!year?'unknown':m[4]?'exact':'date',value,raw:m[0],zone:'Asia/Shanghai'};out.push(dateValid(d)?d:unknownDate(m[0]))}return out}
export function extract(text:string,sourceId:string,scope:string):RuleInput[]{const lines=text.split(/[\n。；;]/).map(s=>s.trim()).filter(Boolean),out:RuleInput[]=[]
 for(const evidence of lines){const head=evidence.split(/[:：]/)[0];const stage=words.find(([_,re])=>re.test(head))?.[0]??words.find(([_,re])=>re.test(evidence))?.[0];if(!stage)continue;const ds=datesIn(evidence);let start=unknownDate(),end=unknownDate(),event=unknownDate()
 // Conservative: two endpoints only if explicit range; one only if explicit start/end/exam; otherwise manual.
 if(ds.length===2&&/至|到|—|~|～/.test(evidence)){start=ds[0];end=ds[1]}
 else if(ds.length===1){if(/截止|截至|前完成|之前|调整为/.test(evidence))end=ds[0];else if(/起|开始|开放/.test(evidence))start=ds[0];else if(['exam','interview'].includes(stage)&&!/拟|待通知|另行/.test(evidence))event=ds[0]}
 const uncertain=/另行通知|待通知|暂定|拟安排/.test(evidence);if(uncertain&&ds.length===0)event=unknownDate('待通知')
 const raw=out.find(r=>r.evidence===evidence&&r.stage===stage);if(raw)continue;
 out.push({stage,label:names[stage][0],start,end,event,requires:[],condition:/审核通过后|审核合格后|取消.{0,20}改报|未通过.{0,15}改报|免缴|减免|重新缴费/.test(evidence)?evidence:'',eligibility:false,evidence,sourceId,scope,operation:'upsert',draftKey:'draft:'+out.length})
 if(out.length===100)break
 }for(const c of out){if(c.stage==='pay'&&/审核通过后|审核合格后/.test(c.evidence)){const audit=out.filter(x=>x.stage==='audit');if(audit.length===1)c.requires=[audit[0].draftKey!] }if(c.stage==='confirm'&&/缴费后/.test(c.evidence)){const pay=out.filter(x=>x.stage==='pay');if(pay.length===1)c.requires=[pay[0].draftKey!]}}return out}
