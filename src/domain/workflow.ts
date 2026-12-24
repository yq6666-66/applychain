import {DB,Notice,RuleInput,Rule,Attempt,Status,activeRules,assertDB,assertGraph,changeReview,currentEvent,dateValid,emptyDB,fail,hashText,id,instant,iso,isDone,allowedStatuses,validUrl} from './model'
import {extract} from './extract'
export type ImportInput={examId?:string;title:string;kind:'civil'|'postgrad'|'certificate'|'other';url:string;text:string;scope:string;noticeKind:'base'|'amendment'|'correction'}
export async function addNotice(d:DB,i:ImportInput,clock=()=>new Date()):Promise<{db:DB,noticeId:string}>{
 if(!i.title.trim()||!i.text.trim()||new TextEncoder().encode(i.text).length>1048576||!validUrl(i.url))fail('INVALID_INPUT')
 const next=structuredClone(d);let examId=i.examId
 if(!examId){examId=id();next.exams.push({id:examId,title:i.title.trim(),kind:i.kind,archived:false})}
 if(!next.exams.some(e=>e.id===examId))fail('EXAM_NOT_FOUND')
 const hash=await hashText(i.text);const found=next.notices.find(n=>n.examId===examId&&n.hash===hash&&n.url===i.url&&n.scope===i.scope&&n.kind===i.noticeKind&&n.status!=='discarded');if(found)return {db:d,noticeId:found.id}
 const nid=id();const n:Notice={id:nid,examId,title:i.title.trim(),url:i.url,text:i.text,hash,scope:i.scope,kind:i.noticeKind,status:'draft',capturedAt:iso(clock),candidates:extract(i.text,nid,i.scope),baseVersion:d.revision}
 next.notices.push(n);return {db:assertDB(next),noticeId:nid}
}
export function saveDraft(d:DB,nid:string,candidates:RuleInput[],scope:string):DB{const n=d.notices.find(n=>n.id===nid);if(!n||n.status!=='draft')fail('STALE_REVISION'); const next=structuredClone(d),row=next.notices.find(x=>x.id===nid)!;row.scope=scope;row.candidates=candidates.map(c=>({...c,sourceId:nid,scope}));return assertDB(next)}
export const semantic=(r:RuleInput)=>JSON.stringify([r.stage,r.label,r.start.precision,r.start.value,r.end.precision,r.end.value,r.event.precision,r.event.value,[...r.requires].sort(),r.condition,r.eligibility,r.scope])
function materialize(c:RuleInput,old?:Rule):{effective:RuleInput;fieldSources:NonNullable<Rule['fieldSources']>}{const effective={...c},fieldSources:NonNullable<Rule['fieldSources']>={};for(const k of ['start','end','event','condition','requires','eligibility'] as const){const missing=k==='start'||k==='end'||k==='event'?c[k].precision==='unknown'&&!c[k].raw:false;const preserve=!!old&&(missing||k==='condition'&&!c.condition||k==='requires'&&!c.requires.length||k==='eligibility'&&!c.eligibility);if(preserve){Object.assign(effective,{[k]:old![k]});fieldSources[k]=old!.fieldSources?.[k]??{sourceId:old!.sourceId,evidence:old!.evidence}}else fieldSources[k]={sourceId:c.sourceId,evidence:c.evidence}}return {effective,fieldSources}}
export type Diff={kind:'add'|'update'|'cancel'|'unchanged'|'conflict';candidate:RuleInput;old?:Rule;reason?:string}
export function diff(d:DB,n:Notice,candidates=n.candidates,scope=n.scope):Diff[]{
 const existing=activeRules(d,n.examId,scope)
 return candidates.map(c=>{const matches=c.targetId?existing.filter(r=>r.id===c.targetId):existing.filter(r=>r.stage===c.stage&&r.scope===scope&&r.label===c.label)
 const cross=c.targetId&&matches[0]?.scope!==scope
 if(scope==='?'||cross||matches.length>1||c.targetId&&!matches.length||c.operation==='cancel'&&!matches.length)return {kind:'conflict',candidate:c,reason:'SCOPE_OR_TARGET'}
 const old=matches[0];if(c.operation==='cancel')return {kind:'cancel',candidate:c,old};if(!old)return {kind:'add',candidate:c};return {kind:semantic(materialize(c,old).effective)===semantic(old)?'unchanged':'update',candidate:c,old}
 })
}
export function confirmNotice(d:DB,nid:string,candidates:RuleInput[],scope:string,clock=()=>new Date()):DB{
 const n=d.notices.find(n=>n.id===nid);if(!n||n.status!=='draft')fail('STALE_REVISION');if(scope==='?'||!scope.trim()||!candidates.length)fail('SCOPE_UNKNOWN')
 const entries=candidates.map(c=>({...c,scope,sourceId:nid}));for(const c of entries){if(!c.label.trim()||!c.evidence.trim()||!n.text.includes(c.evidence)||![c.start,c.end,c.event].every(dateValid))fail('REF_INVALID');const s=instant(c.start),e=instant(c.end);if(s!==null&&e!==null&&s>e||c.start.value&&c.end.value&&c.start.value.slice(0,10)>c.end.value.slice(0,10))fail('WINDOW_INVALID')}
 const delta=diff(d,n,entries,scope);if(delta.some(x=>x.kind==='conflict'))fail('CONFLICTING_RULE');const ids=delta.flatMap(x=>x.old?[x.old.id]:[]);if(new Set(ids).size!==ids.length)fail('DUPLICATE_TARGET')
 const next=structuredClone(d),row=next.notices.find(x=>x.id===nid)!;row.scope=scope;row.candidates=entries;row.status='confirmed'
 const draftIds=new Map<string,string>();for(const x of delta){if(x.candidate.draftKey)draftIds.set(x.candidate.draftKey,x.old?.id??id())}
 for(const x of delta){if(x.kind==='unchanged')continue
 if(x.old)next.rules.find(r=>r.id===x.old!.id&&r.active)!.active=false
 if(x.kind==='cancel')continue
 const {effective,fieldSources}=materialize(x.candidate,x.old);const r:Rule={...effective,fieldSources,id:x.old?.id??(x.candidate.draftKey?draftIds.get(x.candidate.draftKey)!:id()),revision:(x.old?.revision??0)+1,active:true,confirmedAt:iso(clock)}
 r.requires=r.requires.map(k=>draftIds.get(k)??k);delete r.targetId;delete r.draftKey; if(r.start.value&&r.end.value&&r.start.value.slice(0,10)>r.end.value.slice(0,10)||instant(r.start)!==null&&instant(r.end)!==null&&instant(r.start)!>instant(r.end)!)fail('WINDOW_INVALID'); next.rules.push(r)}
 if(!next.attempts.some(a=>a.examId===n.examId)){next.attempts.push({id:id(),examId:n.examId,label:scope==='*'?'默认报考':scope,scope:scope==='*'?'默认报考':scope,archived:false})}
 for(const a of next.attempts)assertGraph(activeRules(next,a.examId,a.scope))
 return assertDB(next)
}
export function discardNotice(d:DB,nid:string):DB{const n=d.notices.find(n=>n.id===nid);if(n?.status!=='draft')fail('STALE_REVISION');return assertDB({...d,notices:d.notices.map(x=>x.id===nid?{...x,status:'discarded'}:x)})}
export function newAttempt(d:DB,examId:string,label:string,scope:string,predecessor?:string):DB{if(!label.trim()||!scope.trim())fail('INVALID_INPUT');return assertDB({...d,attempts:[...d.attempts,{id:id(),examId,label:label.trim(),scope:scope.trim(),archived:false,predecessor}]})}
export function archiveAttempt(d:DB,a:Attempt):DB{return assertDB({...d,attempts:d.attempts.map(x=>x.id===a.id?{...x,archived:true}:x)})}
export function record(d:DB,attemptId:string,ruleId:string,status:Status,note:string,review=false,clock=()=>new Date()):DB{
 const a=d.attempts.find(a=>a.id===attemptId);if(!a||a.archived)fail('ATTEMPT_ARCHIVED');const r=activeRules(d,a.examId,a.scope).find(r=>r.id===ruleId);if(!r)fail('RULE_NOT_FOUND');if(!allowedStatuses(r).includes(status))fail('INVALID_STAGE_STATUS')
 const prev=currentEvent(d,a,r);if(review&&(!prev||prev.ruleRevision===r.revision||!isDone(prev.status)||status!==prev.status))fail('INVALID_REVIEW')
 if(note.length>200)fail('NOTE_TOO_LONG');return assertDB({...d,events:[...d.events,{id:id(),attemptId,ruleId,ruleRevision:r.revision,status,at:iso(clock),note,review}]})
}

export function setCondition(d:DB,attemptId:string,ruleId:string,value:'true'|'false'|'unknown',clock=()=>new Date()):DB{const a=d.attempts.find(x=>x.id===attemptId);if(!a||a.archived)fail('ATTEMPT_ARCHIVED');const r=activeRules(d,a.examId,a.scope).find(x=>x.id===ruleId);if(!r||(!r.condition&&!r.eligibility))fail('RULE_NOT_FOUND');return assertDB({...d,checks:[...d.checks,{attemptId,ruleId,ruleRevision:r.revision,value,at:iso(clock)}]})}
