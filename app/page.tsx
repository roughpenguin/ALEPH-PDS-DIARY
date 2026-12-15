"use client";
import {useEffect,useRef,useState} from 'react';
import {BookOpen, ListChecks, CalendarDays, Clock3, Plus, History, Check, Search, Pencil, Trash2, Download, X, LockOpen, ChartNoAxesColumn, ListFilter, Flag, RotateCw, NotepadText, CircleCheck, Timer, CalendarClock, TriangleAlert, Activity, ClipboardList, BookMarked} from 'lucide-react';
import {korea,analyze,filterSort,type Store,type Row} from '../lib/pds';
import {Gate,Settings,Study,api,type Personal} from './Access';
const priority=['높음','보통','낮음'];
const tabs=['다이어리','실행 기록','회고'];
const titles:Record<string,string>={plan:'새 계획',edit:'계획 수정',history:'계획 수정 이력',task:'할 일 추가',update:'할 일 수정',log:'실행 기록 추가',delete:'할 일 삭제',review:'회고로 다음 계획 세우기',detail:'할 일과 실행 기록',evidence:'집계 근거'};
const metrics=['계획','완료','지연','막힘','예상 시간','실제 시간','차이'];
const md=(s:string)=>s.slice(5,10).replace('-','.');
const stamp=(s:string)=>s.replace('T',' ');
const options=(list:string[])=>list.map(v=><option key={v}>{v}</option>);
function Entry({row}:{row:Row}){
 return <article className="entry"><b>{row.title}</b><p>{row.due} 마감 · {row.priority} · #{row.tag} · {row.finished?'완료 '+stamp(row.finished):'진행 중'}</p>
 <p>예상 {row.minutes}분 · 실제 {row.actual}분 · 차이 {row.actual-row.minutes}분</p>
 {row.logs.map(l=><section key={l.id}><strong>{stamp(l.start)} ~ {l.end.startsWith(l.start.slice(0,10))?l.end.slice(11):stamp(l.end)} · {l.minutes}분</strong>
 {l.note&&<p>{l.note}</p>}<p className={l.block?'red':''}>막힘 · {l.block||'없음'}</p></section>)}</article>
}
export default function Root(){
 const [user,load]=useState<Personal|null>(null),[pending,wait]=useState(true),[problem,error]=useState(false);
 async function enter(){wait(true);error(false);try{load(await api())}catch(e){load(null);error((e as {status:number}).status!==401)}finally{wait(false)}}
 useEffect(()=>{enter();const show=(e:PageTransitionEvent)=>{if(e.persisted)enter()};window.addEventListener('pageshow',show);return()=>window.removeEventListener('pageshow',show)},[]);
 if(pending)return <main className="gate">하루결을 열고 있어요…</main>;
 if(problem)return <main className="gate"><button onClick={enter}>연결을 확인하고 다시 시도하세요</button></main>;
 return user?<Page initial={user} exit={()=>load(null)}/>:<Gate onEnter={enter}/>
}
function Page({initial,exit}:{initial:Personal,exit:()=>void}){
 const [settings,manage]=useState(false),[study,observe]=useState(true);
 const [d,set]=useState(initial),[id,choose]=useState(initial.days.at(-1)?.id||initial.plans[0]?.id||''),[tab,go]=useState(0),[mode,modal]=useState(''),[key,pick]=useState(''),[metric,select]=useState(0);
 const [busy,lock]=useState(false),[notice,say]=useState(''),[error,warn]=useState(''),[problem,fail]=useState(false),[ready,init]=useState(true);
 const [q,query]=useState(''),[filter,apply]=useState('전체'),[sort,order]=useState('마감일순'),[from,since]=useState(''),[to,until]=useState('');
 const [now,tick]=useState(''),dialog=useRef<HTMLDialogElement>(null),mutex=useRef(false),logid=useRef(''),toast=useRef<ReturnType<typeof setTimeout>|undefined>(undefined);
 const today=now.slice(0,10),plan=d.plans.find(p=>p.id===id)||d.plans[0];
 const totals=analyze(d,id,today),summary=analyze(d,id,today,from,to),rows=filterSort(totals.all,q,filter,sort);
 const current=totals.all.find(t=>t.id===key),reviews=d.reviews.filter(r=>r.plan===id),previous=d.reviews.find(r=>r.next===id);
 const v=[summary.all.length,summary.done.length,summary.late.length,summary.blocked.length,summary.estimate,summary.actual,summary.diff];
 const progress=v[0]?Math.round(v[1]/v[0]*100):0;
 const proof=[summary.all,summary.done,summary.late,summary.blocked,summary.all,summary.all.filter(t=>t.logs.length),summary.all][metric];
 const active=mode==='edit'?plan:null;
 function reset(){query('');apply('전체');since('');until('')}
 function switchPlan(p:string){choose(p);reset();go(0)}
 function open(name:string,k=''){warn('');pick(k);logid.current=crypto.randomUUID();tick(korea());modal(name)}
 function close(){if(!mutex.current){dialog.current?.close();modal('');warn('')}}
 function toastMsg(msg:string){say(msg);clearTimeout(toast.current);toast.current=setTimeout(()=>say(''),3200)}
 async function refresh(download=false){
  try{
   const data:Personal=await api();if(data.account.created!==initial.account.created||data.account.handle!==initial.account.handle){exit();return}if(data.plans.length&&!data.plans.some(p=>p.id===id))choose(data.plans[0].id);set(data);tick(korea());init(true);fail(false);
   if(download){
    const bundle={schema:'harugyeol-v3',zone:'Asia/Seoul',unit:'minute',exported:korea(),...data};
    const a=document.createElement('a');a.href=URL.createObjectURL(new Blob([JSON.stringify(bundle,null,2)],{type:'application/json'}));a.download='harugyeol-'+korea().slice(0,10)+'.json';a.click();setTimeout(()=>URL.revokeObjectURL(a.href),3000);
   }
  }catch(err){if((err as {status:number}).status===401)exit();else fail(true)}
 }
 useEffect(()=>{tick(korea());const timer=setInterval(()=>{tick(korea());if(!document.hidden&&!mutex.current)refresh()},60000);return()=>clearInterval(timer)},[id]);
 useEffect(()=>{if(mode&&!dialog.current?.open)dialog.current?.showModal()},[mode]);
 async function send(payload:Record<string,unknown>,msg='저장했습니다'){
  if(mutex.current)return;mutex.current=true;lock(true);warn('');
  try{
   const r=await api<{uid:string,data:Personal}>({...payload,rev:d.rev,context:d.account.created});
   set(r.data);fail(false);
   if((payload.op==='plan'&&!payload.id)||['review','begin','import'].includes(String(payload.op)))switchPlan(r.uid);
   if(payload.op==='task')reset();
   modal('');dialog.current?.close();toastMsg(msg);
  }catch(e){if((e as {status:number}).status===401){exit();return}const msg=e instanceof Error?e.message:'서버 연결을 확인하세요.';if(mode)warn(msg);else toastMsg(msg)}
  finally{mutex.current=false;lock(false)}
 }
 function submit(e:React.FormEvent<HTMLFormElement>){
  e.preventDefault();const x=Object.fromEntries(new FormData(e.currentTarget));const data={...x,minutes:Number(x.minutes)};
  if(mode==='log')return send({...x,op:'log',task:key,id:logid.current});
  if(mode==='delete')return send({op:mode,id:key},'할 일을 삭제했습니다.');
  if(mode==='review')return send({...data,op:'review',plan:id},'회고를 저장하고 새 계획에 반영했습니다.');
  if(mode==='task'||mode==='update')return send({...data,op:'task',plan:id,id:key||undefined});
  return send({...data,op:'plan',id:active?.id,revision:active?.revision});
 }
 function stat(i:number){return <button key={i} className={'stat s'+i} onClick={()=>{select(i);open('evidence')}}><span>{metrics[i]}</span><b>{i===6&&v[i]>0?'+':''}{v[i]}{i>=4&&<small>분</small>}</b></button>}
 const notes=<div className="notes">{reviews.slice().reverse().map(r=><div key={r.id}><p>{r.summary}</p><strong>{r.improvement}</strong><button className="link" onClick={()=>switchPlan(r.next)}>다음 계획 보기</button></div>)}
 <button className="outline wide" onClick={()=>open('review')}><Plus/>회고 작성 · 다음 계획</button></div>;
 const report=<section className="paper stats"><div className="line"><h2><ChartNoAxesColumn/> 회고 요약</h2><button className="link" onClick={()=>{since('');until('');go(tab===2?0:2)}}>{tab===2?'할 일 보기':'회고 보기'}</button></div>
 <div className="progress"><span>완료율</span><b>{progress}%</b></div><div className="track"><div style={{width:progress+'%'}}/></div>
 <div className="numbers">{[0,1,2,3].map(stat)}</div><div className="times">{[4,5,6].map(stat)}</div>
 <p className="hint">숫자를 누르면 집계에 포함된 기록이 열려요.</p></section>;
 const formMode=['edit','plan','review'].includes(mode),taskMode=['task','update'].includes(mode);
 const dotDate=now?new Date(today+'T00:00:00Z').toLocaleDateString('ko-KR',{year:'numeric',month:'long',day:'numeric',weekday:'short',timeZone:'Asia/Seoul'}):'';
 return <>
 <header><div className="shell head"><div className="brand"><img alt="" src="/favicon.svg"/>하루결</div><nav>{tabs.map((name,i)=>{const Icon=[ListChecks,Timer,BookOpen][i];return <button key={i} aria-pressed={i===tab} onClick={()=>{go(i);since('');until('')}}><Icon/>{name}</button>})}</nav>
 <div className="actions"><button onClick={()=>manage(!settings)}>내 계정</button><button className="outline" onClick={()=>refresh(true)} disabled={busy||!ready}><Download/>내보내기</button><button onClick={async()=>{try{await api({op:"logout"});exit()}catch{toastMsg("연결을 확인한 뒤 다시 시도하세요.")}}}>로그아웃</button></div></div></header>
 <main className="shell">
 <div className="line who"><span>{d.account.handle} 님　·　{dotDate}</span><button className="link" onClick={()=>observe(!study)}>{study?'관찰 접기':'5일 관찰 열기'}</button></div>
 {settings&&<Settings d={d} exit={exit} done={()=>manage(false)}/>}
 {!plan&&<section className="paper first"><h2>나의 첫 계획</h2><p>기존 다이어리가 있다면 계획을 만들기 전에 T06에서 내보낸 JSON 파일을 가져오세요. 빈 계정에서 한 번만 가능합니다.</p>
 <label className="outline">T06 기록 가져오기<input type="file" accept=".json,application/json" disabled={busy} onChange={async e=>{const f=e.target.files?.[0];e.target.value='';if(!f)return;try{if(f.size>850000)throw Error();const data=JSON.parse((await f.text()).replace(/^\uFEFF/,''));await send({op:'import',data},'기존 다이어리 기록을 가져왔어요.')}catch{toastMsg('850KB 이하의 T06 JSON을 선택하세요.')}}}/></label> <button className="primary" onClick={()=>open('plan')}>새 계획</button></section>}
 {study&&<Study key={d.days.length+':'+String(d.days.at(-1)?.closed)} d={d} today={today} send={send} choose={switchPlan} busy={busy}/>}
  {problem&&<div role="alert">서버에 연결하지 못했어요. <button onClick={()=>refresh()}>다시 불러오기</button></div>}
 {!ready&&!problem&&<p role="status">기록을 불러오는 중…</p>}
 {plan&&<>
 <div className="line chooser"><label>내 계획<select value={id} onChange={e=>switchPlan(e.target.value)}>{d.plans.map(p=><option key={p.id} value={p.id}>{p.title}</option>)}</select></label><button className="outline" onClick={()=>open('plan')}><Plus/>새 계획</button></div>
 <section className="hero"><div className="info"><div className="meta"><span className="priority"><Flag/>{plan.priority}</span><span><CalendarDays/>{plan.start.replaceAll('-','.')} – {plan.end.replaceAll('-','.')}</span><span><Clock3/>예상 {plan.minutes}분</span></div>
 <h1>{plan.title}</h1><p>{plan.goal}</p><div className="heroActions"><button onClick={()=>open('edit')}><Pencil/>계획 수정</button><button onClick={()=>open('history')}><History/>수정 이력 ({d.versions.filter(h=>h.plan===id).length})</button>
 {previous&&<button onClick={()=>switchPlan(previous.plan)}>이전 계획</button>}</div></div></section>
 {tab===2&&<section className="line filters paper"><strong>할 일 마감일 기준</strong><label>시작<input aria-label="집계 시작일" type="date" value={from} max={to} onChange={e=>since(e.target.value)}/></label><label>종료<input aria-label="집계 종료일" type="date" min={from} value={to} onChange={e=>until(e.target.value)}/></label><button className="link" onClick={()=>{since('');until('')}}>전체 기간</button></section>}
 <div className="columns">
 <div>
 {tab===0&&<section className="paper tasks">
 <div className="line"><h2><ListChecks/> 할 일 <small>{rows.length}</small></h2><button className="primary" onClick={()=>open('task')}><Plus/>할 일 추가</button></div>
 <div className="tools"><label className="search"><Search/><input aria-label="할 일 검색" type="search" placeholder="할 일, 태그 검색" value={q} onChange={e=>query(e.target.value)}/></label>
 <select aria-label="상태와 우선순위 필터" value={filter} onChange={e=>apply(e.target.value)}>{options(['전체','진행 중','완료','지연','막힘',...priority])}</select>
 <select aria-label="정렬 기준" value={sort} onChange={e=>order(e.target.value)}>{options(['마감일순','우선순위순','예상 시간순','최근 등록순'])}</select></div>
 {!rows.length&&<div className="empty">{totals.all.length?<button onClick={reset}>검색 결과 없음 · 조건 지우기</button>:'첫 할 일을 추가하세요.'}</div>}
 {rows.map(t=><article key={t.id} className="task"><button aria-label={t.title+(t.finished?' 완료 취소':' 완료')} className={'check '+(t.finished?'checked':'')} disabled={busy} onClick={e=>{if(e.detail>1)return;send({op:'done',id:t.id,done:!t.finished},t.finished?'진행 중으로 바꿨어요.':'완료로 기록했어요.')}}>{t.finished&&<Check/>}</button>
 <button className="rowtext" onClick={()=>open('detail',t.id)}><strong className={t.finished?'finished':''}>{t.title}</strong>
 <span className="attrs"><span className={'pri p'+priority.indexOf(t.priority)}>{t.priority}</span><span>#{t.tag}</span><span className={t.late?'red':''}>{md(t.due)} {t.late?'지연':'마감'}</span><span>예상 {t.minutes}분</span>{t.logs.length>0&&<span>실제 {t.actual}분</span>}{t.blocked&&<span className="red">막힘</span>}</span></button>
 <div className="rowactions"><button className="log" onClick={()=>open('log',t.id)}><Timer/>기록</button>{!d.days.some(r=>r.items.includes(t.id))&&<><button title="수정" aria-label={t.title+' 수정'} onClick={()=>open('update',t.id)}><Pencil/></button><button title="삭제" aria-label={t.title+' 삭제'} onClick={()=>open('delete',t.id)}><Trash2/></button></>}</div></article>)}
 </section>}
 {tab===1&&<section className="paper"><h2><Timer/>실행 기록 <small>{totals.all.reduce((s,t)=>s+t.logs.length,0)}</small></h2>{totals.all.map(t=><div key={t.id}><Entry row={t}/><button className="link" onClick={()=>open('log',t.id)}><Plus/>실행 추가</button></div>)}{!totals.all.length&&<button onClick={()=>go(0)}>다이어리에서 할 일 추가하기</button>}</section>}
 {tab===2&&<>{report}<section className="paper"><h2><Activity/>시간 비교</h2><p className="hint">할 일별 실제 시간과 예상 시간 · 단위 분</p>
 {summary.all.map(t=><button key={t.id} className="bars" onClick={()=>open('detail',t.id)}><span>{t.title}</span><b>실제 {t.actual} / 예상 {t.minutes}</b><i style={{width:t.actual*100/Math.max(...summary.all.map(x=>Math.max(x.actual,x.minutes)))+'%'}}/><i style={{width:t.minutes*100/Math.max(...summary.all.map(x=>Math.max(x.actual,x.minutes)))+'%'}}/></button>)}
 {!summary.all.length&&<p>이 기간에 마감하는 할 일이 없습니다.</p>}</section></>}
 </div><aside>{tab!==2&&report}<section className="paper review"><h2><NotepadText/>다음 계획에 반영</h2>{notes}</section></aside>
 </div>
 <footer>서울 시간 기준 · 시간 단위는 분입니다. <button onClick={()=>refresh()}><RotateCw/>새로 불러오기</button>
 <p>기반 버전 · T06 하루결 · d5229462621f4b616f367f274c01dbf288c379be</p>{['weather','handoff'].includes(id)&&<p>초기 기록은 공개 프로젝트 작업 내역을 분 단위로 복원했습니다. 초기 계획과 수정 이력, 회고는 당시 작업을 바탕으로 재구성했으며 예상 시간과 우선순위는 추정값입니다.</p>}</footer>
 </>}
 {notice&&<div className="toast" role="status">{notice}</div>}
 <dialog ref={dialog} onCancel={e=>{e.preventDefault();close()}} aria-labelledby="dialogTitle">
 {mode&&<><div className="line"><h2 id="dialogTitle">{mode==='evidence'?metrics[metric]+' · '+v[metric]+(metric<4?'건':'분'):titles[mode]}</h2><button disabled={busy} onClick={close} aria-label="닫기"><X/></button></div>
 {mode==='history'&&[plan,...d.versions.filter(h=>h.plan===id).reverse()].map(h=><article key={h.revision} className="entry"><strong>버전 {h.revision} · {h.title}</strong><p>{h.start} ~ {h.end} · {h.priority} · {h.minutes}분</p><p>{h.goal}</p><small>{'saved' in h?stamp(String(h.saved))+' 수정 전':'현재 계획'}</small></article>)}
 {mode==='detail'&&current&&<><Entry row={current}/><button className="primary" onClick={()=>open('log',key)}>실행 기록 추가</button></>}
 {mode==='evidence'&&<><p className="hint">{metric===6?'실제 시간에서 예상 시간을 뺀 값입니다.':'현재 선택한 계획과 기간의 근거입니다.'}</p>{proof.map(t=><Entry key={t.id} row={t}/>)}{!proof.length&&<p>해당 기록이 없습니다.</p>}</>}
 {(formMode||taskMode||mode==='log'||mode==='delete')&&<form key={mode} onSubmit={submit}>
 {mode==='review'&&<label>회고 내용<textarea name="summary" required maxLength={500} placeholder="어디에서 예상과 달라졌나요?"/></label>}
 {(formMode||taskMode)&&<label>{taskMode?'할 일':mode==='review'?'다음 계획 이름':'계획 이름'}<input name="title" maxLength={120} defaultValue={active?.title||current?.title} required/></label>}
 {formMode&&<><div className="pair"><label>시작일<input type="date" name="start" defaultValue={active?.start||today} required/></label><label>종료일<input type="date" name="end" defaultValue={active?.end||today} required/></label></div>
 <label>{mode==='review'?'다음 계획의 성공 기준으로 반영할 개선점':'성공 기준'}<textarea name="goal" required maxLength={360} defaultValue={active?.goal}/></label></>}
 {taskMode&&<div className="pair"><label>마감일<input type="date" name="due" defaultValue={current?.due||plan?.end} required/></label><label>태그<input name="tag" required maxLength={36} defaultValue={current?.tag||'일반'}/></label></div>}
 {(formMode||taskMode)&&<div className="pair"><label>우선순위<select name="priority" defaultValue={active?.priority||current?.priority||'보통'}>{options(priority)}</select></label><label>예상 시간(분)<input type="number" min="1" max="525600" name="minutes" defaultValue={active?.minutes||current?.minutes||30} required/></label></div>}
 {mode==='log'&&<><strong>{current?.title}</strong><label>시작 시각 (서울)<input type="datetime-local" name="start" required defaultValue={korea(new Date(Date.now()-60000*(current?.minutes||1)))}/></label><label>종료 시각 (서울)<input type="datetime-local" name="end" required defaultValue={now}/></label><label>실행 내용<input name="note" maxLength={360}/></label><label>막힘 사유<input name="block" maxLength={200} placeholder="없다면 비워 두세요"/></label><small>두 시각의 차이를 실제 소요 시간으로 저장합니다.</small></>}
 {mode==='delete'&&<p>‘{current?.title}’을 삭제할까요? 연결된 실행 기록은 보존되며 목록과 집계에서 제외됩니다.</p>}
 {error&&<p role="alert">{error}</p>}
 <div className="formActions"><button type="button" onClick={close} disabled={busy}>취소</button><button className={'primary '+(mode==='delete'?'danger':'')} disabled={busy}>{busy?'저장 중…':mode==='delete'?'삭제':mode==='review'?'다음 계획에 반영':'저장'}</button></div>
 </form>}</>}
 </dialog></main></>
}





