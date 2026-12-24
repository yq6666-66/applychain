import { z } from 'zod'
export const STAGES=['apply','audit','correct','ordinaryChange','specialChange','pay','confirm','print','exam','review','interview','other'] as const
export const STATES=['notStarted','submitted','waiting','correction','passed','rejected','done','paid','exempt','notRequired','paymentFailed','cancelled','notApplicable'] as const
export const StageSchema=z.enum(STAGES), StateSchema=z.enum(STATES)
export type Stage=z.infer<typeof StageSchema>; export type Status=z.infer<typeof StateSchema>
export const dateSchema=z.object({precision:z.enum(['exact','date','unknown','approximate','relative']),value:z.string().max(100),raw:z.string().max(500),zone:z.literal('Asia/Shanghai')}).strict()
export type DateValue=z.infer<typeof dateSchema>
export const unknownDate=(raw=''):DateValue=>({precision:'unknown',value:'',raw,zone:'Asia/Shanghai'})
export const conditionSchema=z.object({id:z.string(),label:z.string().max(300),type:z.enum(['external','selfCheck']),expected: z.string().max(80)}).strict()
const RuleInputSchema=z.object({stage:StageSchema,label:z.string().min(1).max(100),start:dateSchema,end:dateSchema,event:dateSchema,requires:z.array(z.string()).max(50),condition:z.string().max(500),eligibility:z.boolean(),evidence:z.string().min(1).max(10000),sourceId:z.string(),scope:z.string(),operation:z.enum(['upsert','cancel']),targetId:z.string().optional(),draftKey:z.string().optional()}).strict()
export type RuleInput=z.infer<typeof RuleInputSchema>
export const ruleSchema=RuleInputSchema.extend({id:z.string(),revision:z.number().int().positive(),active:z.boolean(),confirmedAt:z.string(),fieldSources:z.record(z.string(),z.object({sourceId:z.string(),evidence:z.string()})).optional()}).strict()
export type Rule=z.infer<typeof ruleSchema>
export const attemptSchema=z.object({id:z.string(),examId:z.string(),label:z.string().min(1).max(120),scope:z.string(),archived:z.boolean(),predecessor:z.string().optional()}).strict()
const examSchema=z.object({id:z.string(),title:z.string().min(1).max(160),kind:z.enum(['civil','postgrad','certificate','other']),archived:z.boolean()}).strict()
export type Exam=z.infer<typeof examSchema>; export type Attempt=z.infer<typeof attemptSchema>
export const noticeSchema=z.object({id:z.string(),examId:z.string(),title:z.string().min(1).max(160),url:z.string().max(2048),text:z.string().min(1).max(1048576),hash:z.string().length(64),scope:z.string(),kind:z.enum(['base','amendment','correction']),status:z.enum(['draft','confirmed','discarded']),capturedAt:z.string(),candidates:z.array(RuleInputSchema).max(200),baseVersion:z.number().int().nonnegative()}).strict()
export type Notice=z.infer<typeof noticeSchema>
export const eventSchema=z.object({id:z.string(),attemptId:z.string(),ruleId:z.string(),ruleRevision:z.number().int().positive(),status:StateSchema,at:z.string(),note:z.string().max(200),review:z.boolean()}).strict()
export type TaskEvent=z.infer<typeof eventSchema>
export const dbSchema=z.object({schema: z.literal(1),revision:z.number().int().nonnegative(),exams:z.array(examSchema).max(500),attempts:z.array(attemptSchema).max(1000),notices:z.array(noticeSchema).max(1000),rules:z.array(ruleSchema).max(10000),events:z.array(eventSchema).max(20000),checks:z.array(z.object({attemptId:z.string(),ruleId:z.string(),ruleRevision:z.number().int().positive(),value:z.enum(['true','false','unknown']),at:z.string()}).strict()).max(20000).default([])}).strict()
export type DB=z.infer<typeof dbSchema>
export const emptyDB=():DB=>({schema:1,revision:0,exams:[],attempts:[],notices:[],rules:[],events:[],checks:[]})
export const id=()=>crypto.randomUUID()
export const iso=(clock:()=>Date=()=>new Date())=>clock().toISOString()
export function fail(code:string):never{throw Error(code)}
export function validUrl(v:string){if(!v)return true; try{const u=new URL(v);return ['http:','https:'].includes(u.protocol)&&!u.username&&!u.password&&!Array.from(u.searchParams.keys()).some(k=>/token|password|auth|session|idcard|secret|credential/i.test(k))}catch{return false}}
export function dateValid(d:DateValue){if(d.precision!=='exact'&&d.precision!=='date')return !d.value; const m=d.value.match(d.precision==='date'?/^(\d{4})-(\d{2})-(\d{2})$/:/^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2})$/);if(!m)return false;const [y,mo,day,h=0,mi=0]=m.slice(1).map(Number);const x=new Date(Date.UTC(y,mo-1,day,h,mi));return y>=1900&&y<=2199&&x.getUTCFullYear()===y&&x.getUTCMonth()===mo-1&&x.getUTCDate()===day&&x.getUTCHours()===h&&x.getUTCMinutes()===mi}
export const instant=(d:DateValue)=>d.precision==='exact'&&dateValid(d)?Date.parse(d.value+':00+08:00'):null
export const dayShanghai=(now:Date)=>new Date(now.getTime()+8*3600000).toISOString().slice(0,10)
export function assertDB(v:unknown):DB{
 const d=dbSchema.parse(v)
 const unique=(arr:{id:string}[])=>{if(new Set(arr.map(a=>a.id)).size!==arr.length)fail('DUPLICATE_ID')}
 unique(d.exams);unique(d.attempts);unique(d.notices);unique(d.events)
 const all=new Set(d.exams.map(e=>e.id)), notices=new Map(d.notices.map(n=>[n.id,n])), attempts=new Map(d.attempts.map(a=>[a.id,a]))
 if(new Set(d.rules.map(r=>r.id+':'+r.revision)).size!==d.rules.length)fail('DUPLICATE_REVISION')
 for(const a of d.attempts)if(!all.has(a.examId)||a.predecessor&&(!attempts.has(a.predecessor)||attempts.get(a.predecessor)!.examId!==a.examId))fail('BROKEN_REFERENCE')
 for(const n of d.notices){if(!all.has(n.examId)||!validUrl(n.url)||n.candidates.some(c=>c.sourceId!==n.id||!n.text.includes(c.evidence)))fail('BROKEN_REFERENCE')}
 for(const r of d.rules){ const n=notices.get(r.sourceId);if(!n||!n.text.includes(r.evidence)||![r.start,r.end,r.event].every(dateValid)||Object.values(r.fieldSources??{}).some(f=>!notices.get(f.sourceId)?.text.includes(f.evidence)||notices.get(f.sourceId)?.examId!==n.examId))fail('BROKEN_REFERENCE') }
 for(const e of d.events){const a=attempts.get(e.attemptId),r=d.rules.find(r=>r.id===e.ruleId&&r.revision===e.ruleRevision);if(!a||!r||notices.get(r.sourceId)?.examId!==a.examId||(r.scope!=='*'&&r.scope!==a.scope))fail('BROKEN_REFERENCE')}
 for(const c of d.checks){const a=attempts.get(c.attemptId),r=d.rules.find(r=>r.id===c.ruleId&&r.revision===c.ruleRevision);if(!a||!r||notices.get(r.sourceId)?.examId!==a.examId||(r.scope!=='*'&&r.scope!==a.scope))fail('BROKEN_CHECK_REFERENCE')}
 const active=d.rules.filter(r=>r.active);if(new Set(active.map(r=>r.id)).size!==active.length)fail('MULTIPLE_ACTIVE_REVISIONS')
 for(const a of d.attempts)assertGraph(active.filter(r=>notices.get(r.sourceId)?.examId===a.examId&&(r.scope==='*'||r.scope===a.scope)))
 return d
}
export function assertGraph(rules:Rule[]){const by=new Map(rules.map(r=>[r.id,r])),vis=new Set<string>(),done=new Set<string>();function walk(k:string){if(vis.has(k))fail('DEPENDENCY_CYCLE');if(done.has(k))return;const r=by.get(k);if(!r)fail('DEPENDENCY_MISSING');vis.add(k);r!.requires.forEach(walk);vis.delete(k);done.add(k)}rules.forEach(r=>walk(r.id))}
export function activeRules(d:DB,examId:string,scope:string){return d.rules.filter(r=>r.active&&(r.scope==='*'||r.scope===scope)&&d.notices.find(n=>n.id===r.sourceId)?.examId===examId).sort((a,b)=>STAGES.indexOf(a.stage)-STAGES.indexOf(b.stage))}
export function pendingFor(d:DB,examId:string,scope:string){return d.notices.filter(n=>n.examId===examId&&n.status==='draft'&&(n.scope==='*'||n.scope===scope||n.scope==='?'))}
export function affected(d:DB,a:Attempt,r:Rule){return pendingFor(d,a.examId,a.scope).some(n=>n.scope==='?'||!n.candidates.length||n.candidates.some(c=>c.targetId===r.id||c.stage===r.stage))}
export function currentEvent(d:DB,a:Attempt,r:Rule){return d.events.filter(e=>e.attemptId===a.id&&e.ruleId===r.id).at(-1)}
export const isDone=(s:Status)=>['done','passed','paid','exempt','notRequired','notApplicable'].includes(s)
export function allowedStatuses(r:Rule):Status[]{if(r.eligibility)return ['notStarted','notApplicable','cancelled'];const common:Status[]=['notStarted','submitted','waiting','correction','rejected','cancelled','notApplicable'];if(['audit','review'].includes(r.stage))return [...common,'passed'];if(r.stage==='pay')return [...common,'paid','exempt','notRequired','paymentFailed'];return [...common,'done']}
export function stageDone(r:Rule,s:Status){return allowedStatuses(r).includes(s)&&isDone(s)}

export function ruleConflict(d:DB,a:Attempt,r:Rule){return activeRules(d,a.examId,a.scope).some(x=>x.id!==r.id&&x.stage===r.stage&&x.label===r.label&&x.scope!==r.scope)}
export function changeReview(d:DB,a:Attempt,r:Rule){const e=currentEvent(d,a,r);return affected(d,a,r)||ruleConflict(d,a,r)||!!e&&e.ruleRevision!==r.revision}
export const completed=(d:DB,a:Attempt,r:Rule)=>{const e=currentEvent(d,a,r);return !!e&&stageDone(r,e.status)&&!changeReview(d,a,r)}
export type Readiness='review'|'done'|'blocked'|'future'|'expired'|'ready'|'unknown'|'waiting'
export function readiness(d:DB,a:Attempt,r:Rule,now:Date):Readiness{
 if(changeReview(d,a,r))return 'review';const e=currentEvent(d,a,r);if(e&&stageDone(r,e.status))return 'done';if(a.archived||e?.status==='cancelled')return 'blocked'
 const needed=activeRules(d,a.examId,a.scope);if(r.requires.some(k=>!needed.some(x=>x.id===k&&completed(d,a,x))))return 'blocked'
 if(r.condition||r.eligibility){const check=d.checks.filter(c=>c.attemptId===a.id&&c.ruleId===r.id&&c.ruleRevision===r.revision).at(-1);if(!check||check.value==='unknown')return 'unknown';if(check.value==='false')return 'blocked'}
 const s=instant(r.start),end=instant(r.end),cur=now.getTime(),day=dayShanghai(now)
 if(end!==null&&cur===end)return 'unknown'
 if(end!==null&&cur>end||r.end.precision==='date'&&day>r.end.value)return 'expired'
 if(s!==null&&cur<s||r.start.precision==='date'&&day<r.start.value)return 'future'
 if(e&&['submitted','waiting','correction','rejected','paymentFailed'].includes(e.status))return 'waiting'
 if(r.start.precision==='unknown'&&r.end.precision==='unknown'&&r.event.precision==='unknown')return 'unknown'
 return 'ready'
}
export function tri(op:'and'|'or'|'not',xs:('true'|'false'|'unknown')[]):'true'|'false'|'unknown'{if(op==='not')return xs[0]==='true'?'false':xs[0]==='false'?'true':'unknown';return op==='and'?(xs.includes('false')?'false':xs.every(x=>x==='true')?'true':'unknown'):(xs.includes('true')?'true':xs.every(x=>x==='false')?'false':'unknown')}
export async function hashText(v:string){const b=await crypto.subtle.digest('SHA-256',new TextEncoder().encode(v));return Array.from(new Uint8Array(b),x=>x.toString(16).padStart(2,'0')).join('')}
