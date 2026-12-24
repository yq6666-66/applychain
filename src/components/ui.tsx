import {ReactNode} from 'react'
import type {Lang,Key} from '../services/strings'
import {tr} from '../services/strings'
import {DateValue,Rule,Notice,DB,Attempt,currentEvent,readiness,changeReview} from '../domain/model'
export function T({l,k}:{l:Lang,k:Key}){return <>{tr(l,k)}</>}
export function Pill({l,value}:{l:Lang,value:Key}){const color=['done','passed','paid','exempt','notRequired'].includes(value)?'green':['review','correction','unknown','pending'].includes(value)?'amber':['expired','rejected','paymentFailed','changeConflict'].includes(value)?'red':['waiting','submitted','ready'].includes(value)?'blue':'gray';return <span className={'pill '+color}>{tr(l,value)}</span>}
export function Card({title,children,action}:{title:ReactNode,children:ReactNode,action?:ReactNode}){return <section className="card"><div className="card-head"><h2>{title}</h2>{action}</div>{children}</section>}
export function DateLabel({date,l}:{date:DateValue,l:Lang}){return <>{date.value?date.value.replace('T',' ')+(date.precision==='exact'?' CST':''):date.raw||tr(l,'unknownDate')}</>}
export function RuleTimes({r,l}:{r:Rule,l:Lang}){return <div className="times">{r.start.value&&<span>{tr(l,'openOnly')} <DateLabel date={r.start} l={l}/></span>}{r.end.value&&<span>{tr(l,'deadline')} <DateLabel date={r.end} l={l}/></span>}{r.event.value&&<span>{tr(l,'eventAt')} <DateLabel date={r.event} l={l}/></span>}{!r.start.value&&!r.end.value&&!r.event.value&&<span>{tr(l,'unknownDate')}</span>}</div>}
export function Source({n,l}:{n?:Notice,l:Lang}){return n?<details className="evidence"><summary>{tr(l,'source')} · {n.title}</summary>{n.url&&<a href={n.url} target="_blank" rel="noopener noreferrer" referrerPolicy="no-referrer">{n.url}</a>}<pre className="notice-text">{n.text}</pre><small>SHA-256: {n.hash}</small></details>:null}
export function stateFor(d:DB,a:Attempt,r:Rule,now:Date):Key{const v=readiness(d,a,r,now),e=currentEvent(d,a,r);if(v==='review')return 'review';if(v==='done'&&e)return e.status;if(v==='blocked'||v==='future'||v==='expired'||v==='unknown')return v;if(e&&e.status!=='notStarted')return e.status;return v}
export function Field({name,children}:{name:ReactNode,children:ReactNode}){return <label className="field"><span>{name}</span>{children}</label>}
