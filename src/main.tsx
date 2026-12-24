import React,{useState,useEffect,useRef} from 'react'
import {createRoot} from 'react-dom/client'
import {House,Layers,Upload,FileText,CalendarDays,Settings,Check,WifiOff,ShieldCheck,Info,ArrowLeft} from 'lucide-react'
import {DB,emptyDB,activeRules} from './domain/model'
import {makeDemo,demoClock} from './domain/demo'
import {loadDB,saveDB,Mode} from './services/storage'
import {Lang,tr,Key} from './services/strings'
import {Dashboard} from './pages/Dashboard'
import {ImportPage,ReviewPage,Versions} from './pages/NoticePages'
import {Exams,AttemptPage,TaskPage,Tasks,CalendarPage,Backup} from './pages/TaskPages'
import './styles.css'
const nav:[Key,string,typeof House][]=[['today','dashboard',House],['exams','exams',Layers],['import','import',Upload],['versions','versions',FileText],['calendar','calendar',CalendarDays],['backup','backup',Settings]]
function App(){
 const [l,L]=useState<Lang>(()=>localStorage.getItem('ac-lang')==='en'?'en':'zh'),[mode,M]=useState<Mode>('local'),[d,D]=useState<DB>(emptyDB),[loading,B]=useState(true),[err,E]=useState(''),[toast,T]=useState(''),[page,P]=useState('dashboard'),[selected,S]=useState(''),[cache,C]=useState(false),[now,N]=useState(new Date());const busy=useRef(false)
 const go=(s:string)=>{P(s);window.scrollTo({top:0})}
 async function refresh(m=mode){B(true);E('');try{let v=await loadDB(m);if(m==='demo'&&!v.exams.length)v=await saveDB(m,v.revision,await makeDemo());D(v)}catch(e){E(String(e))}finally{B(false)}}
 useEffect(()=>{refresh(mode);const bc=new BroadcastChannel('applychain-v1');bc.onmessage=e=>{if(e.data===mode)T(l==='zh'?'另一标签已更新，请刷新后编辑。':'Another tab updated data. Reload before editing.')};return()=>bc.close()},[mode])
 useEffect(()=>{document.documentElement.lang=l==='zh'?'zh-CN':'en';localStorage.setItem('ac-lang',l)},[l])
 useEffect(()=>{const timer=setInterval(()=>N(new Date()),30000);return()=>clearInterval(timer)},[])
 useEffect(()=>{if(import.meta.env.PROD&&'serviceWorker'in navigator){navigator.serviceWorker.register('./sw.js').then(()=>navigator.serviceWorker.ready).then(()=>C(true)).catch(()=>C(false))}},[])
 async function save(fn:(old:DB)=>DB|Promise<DB>){if(busy.current)return false;busy.current=true;E('');try{const next=await fn(d);if(next===d)return true;const v=await saveDB(mode,d.revision,next);D(v);T(l==='zh'?'已保存到当前设备':'Saved on this device');const bc=new BroadcastChannel('applychain-v1');bc.postMessage(mode);bc.close();return true}catch(e){E(String(e));return false}finally{busy.current=false}}
 const clock=mode==='demo'?demoClock():now,parts=page.split(':'),root=parts[0],a=d.attempts.find(a=>a.id===parts[1]),r=a?activeRules(d,a.examId,a.scope).find(r=>r.id===parts[2]):undefined,n=d.notices.find(n=>n.id===parts[1])
 const header:Key=({dashboard:'dashboard',exams:'exams',import:'import',versions:'versions',calendar:'calendar',backup:'backup',review:'diff',task:'task',attempt:'attempt',tasks:'actions'} as Record<string,Key>)[root]??'dashboard'
 let view:React.ReactNode
 if(loading)view=<p>{tr(l,'loading')}…</p>
 else switch(root){case 'dashboard':view=<Dashboard d={d} l={l} now={clock} selected={selected} setSelected={S} go={go}/>;break
 case 'import':view=<ImportPage key={page} d={d} l={l} save={save} go={go}/>;break
 case 'versions':view=<Versions d={d} l={l} go={go}/>;break
 case 'review':view=n?<ReviewPage key={n.id} d={d} n={n} l={l} save={save} go={go}/>:<p>{tr(l,'empty')}</p>;break
 case 'exams':view=<Exams d={d} l={l} save={save} go={go}/>;break
 case 'attempt':view=a?<AttemptPage d={d} a={a} l={l} now={clock} save={save} go={go}/>:null;break
 case 'task':view=a&&r?<TaskPage key={a.id+r.id} d={d} a={a} r={r} l={l} now={clock} save={save}/>:<p>{tr(l,'empty')}</p>;break
 case 'tasks':view=<Tasks d={d} l={l} now={clock} filter={parts[1]} go={go}/>;break
 case 'calendar':view=<CalendarPage d={d} l={l} now={clock} go={go}/>;break
 case 'backup':view=<Backup key={mode} d={d} l={l} save={save} mode={mode} reset={async()=>{await save(()=>mode==='demo'?makeDemo():emptyDB());go('dashboard')}}/>;break
 }
 return <div className="shell"><aside className="sidebar"><button className="brand" onClick={()=>go('dashboard')}><span className="brandmark"><Check size={24} strokeWidth={3}/></span><span>ApplyChain<small>报名不掉链</small></span></button><nav aria-label={l==='zh'?'主导航':'Main navigation'}>{nav.map(([k,p,Icon])=><button key={p} onClick={()=>go(p)} className={root===p||p==='exams'&&['attempt','task'].includes(root)||p==='versions'&&root==='review'?'active':''}><Icon size={20}/><span>{tr(l,k)}</span></button>)}</nav><div className="privacy"><ShieldCheck size={18}/><span>{tr(l,'offline')}</span></div></aside><main><header className="page-header"><h1>{tr(l,header)}</h1><div className="header-tools"><div className="segmented"><button className={l==='zh'?'selected':''} onClick={()=>L('zh')}>中文</button><button className={l==='en'?'selected':''} onClick={()=>L('en')}>EN</button></div><span className="local-label"><WifiOff size={17}/>{tr(l,'offline')}</span></div></header><div className="subheader"><div><b>{tr(l,'notLive')}</b><span className="muted block">{tr(l,'last')}: {d.rules.length?new Date(d.rules.map(r=>r.confirmedAt).sort().at(-1)!).toLocaleString(l==='zh'?'zh-CN':'en-US',{timeZone:'Asia/Shanghai'}):'—'} · {mode==='demo'?'2027-01-24 12:00 CST':clock.toLocaleString(l==='zh'?'zh-CN':'en-US',{timeZone:'Asia/Shanghai'})}</span></div><div className="button-row">{mode==='demo'?<><span className="pill blue">{tr(l,'demo')}</span><button className="outline" onClick={()=>{M('local');go('dashboard')}}>{tr(l,'leaveDemo')}</button></>:<button className="outline" onClick={()=>{M('demo');go('dashboard')}}>{tr(l,'tryDemo')}</button>}<button className="primary" onClick={()=>go('import')}><Upload size={18}/>{tr(l,'import')}</button></div></div>
 {err&&<div className="error" role="alert"><span>{err}</span><button className="outline" onClick={()=>refresh()}>{tr(l,'retry')}</button><button className="text-button" onClick={()=>E('')}>{tr(l,'close')}</button></div>}
 {toast&&<div className="toast" role="status">{toast}<button className="text-button" onClick={()=>T('')}>×</button></div>}
 {['task','attempt','review','tasks'].includes(root)&&<button className="link back" onClick={()=>go(root==='review'?'versions':root==='task'?'exams':'dashboard')}><ArrowLeft size={16}/>{l==='zh'?'返回':'Back'}</button>}{view}
 <footer><Info size={15}/> {l==='zh'?'本地自述记录，不代表官方审核。':'Local self-reported records, not official approval.'} · {cache?(l==='zh'?'离线缓存就绪':'Offline cache ready'):(l==='zh'?'离线缓存尚未确认':'Offline cache not confirmed')} · V1.0 Snapshot</footer></main></div>
}
createRoot(document.getElementById('root')!).render(<App/>)
