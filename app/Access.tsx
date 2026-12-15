"use client";
import {useState} from 'react';
import {ArrowRight,LockKeyhole,ChevronLeft,Check,CalendarDays} from 'lucide-react';
import type {Diary} from './api/diary/commands';
export type Personal=Diary&{account:{handle:string,created:string},rev:number};
export async function api<T=Personal>(body?:Record<string,unknown>){
 const res=await fetch('/api/diary',{cache:'no-store',...(body?{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify(body)}:{})});
 const data=await res.json() as T & {error?:string};
 if(!res.ok)throw Object.assign(new Error(data.error||'저장할 수 없습니다.'),{status:res.status});
 return data;
}
export function Gate({onEnter}:{onEnter:()=>void}){
 const [join,mode]=useState(false),[msg,say]=useState(''),[busy,lock]=useState(false),[name,setName]=useState('');
 async function submit(e:React.FormEvent<HTMLFormElement>){
  e.preventDefault(); if(busy)return;
  const data=new FormData(e.currentTarget);lock(true);say('');
  try{
   if(join&&data.get('password')!==data.get('repeat'))throw Error('비밀번호가 서로 다릅니다.');
   await api({op:join?'signup':'login',handle:name,password:data.get('password')});
   if(join){mode(false);say('가입을 마쳤어요. 지금 만든 아이디로 로그인하세요.')}
   else onEnter();
  }catch(err){say((err as Error).message)}finally{lock(false)}
 }
 return <main className="gate"><div className="welcome"><section className="scene">
 <div className="brand"><img alt="" src="/favicon.svg"/>하루결</div>
 <div><span className="kicker">PLAN　 /　 DO　 /　 SEE</span><h1>하루의 계획을<br/>나만의 기록으로.</h1>
 <p>오늘 할 일을 정하고, 마친 일을 돌아보며<br/>나에게 맞는 순서를 찾아보세요.</p></div>
 <div className="trackdots" aria-hidden="true">{[1,2,3,4,5].map(i=><i key={i}>{i}</i>)}</div></section>
 <section className="door"><span className="seal"><LockKeyhole/></span><h2>{join?'계정 만들기':'로그인'}</h2>
 <p>{join?'개인정보가 들어가지 않은 아이디를 사용하세요.':'내 다이어리에서 오늘의 기록을 이어가세요.'}</p>
 <form onSubmit={submit} key={String(join)}><label>아이디<input autoComplete="username" autoCapitalize="none" spellCheck={false} required maxLength={32} value={name} onChange={e=>setName(e.target.value)} placeholder="영문, 숫자, 밑줄 4~32자"/></label>
 <label>비밀번호<input type="password" autoComplete={join?'new-password':'current-password'} required name="password" placeholder={join?'12자 이상, 최대 72바이트':'비밀번호를 입력하세요'}/></label>
 {join&&<label>비밀번호 확인<input type="password" name="repeat" required autoComplete="new-password" placeholder="한 번 더 입력하세요"/></label>}
 {msg&&<p role="status">{msg}</p>}
 <button className="primary wide" disabled={busy}>{busy?'확인 중…':join?'가입하기':'로그인'}<ArrowRight/></button>
 </form><button className="link wide" disabled={busy} onClick={()=>{mode(!join);say('')}}>{join?<><ChevronLeft/>로그인으로 돌아가기</>:'처음이라면 회원가입'}</button>
 <small>{join?'비밀번호 찾기는 지원하지 않습니다. 다른 곳에서 쓰지 않는 비밀번호를 정하세요.':'로그인 후 12시간 동안 세션이 유지됩니다.'}</small></section></div></main>
}
export function Settings({d,exit,done}:{d:Personal,exit:()=>void,done:()=>void}){
 const [op,setOp]=useState(''),[msg,say]=useState(''),[busy,lock]=useState(false);
 const action=async(e:React.FormEvent<HTMLFormElement>)=>{
  e.preventDefault();const data=new FormData(e.currentTarget);lock(true);say('');
  try{
   if(op==='erase'&&data.get('check')!=='삭제')throw Error('확인란에 삭제를 입력하세요.');
   if(op==='password'&&data.get('next')!==data.get('repeat'))throw Error('새 비밀번호가 일치하지 않습니다.');
   await api({op,password:data.get('password'),next:data.get('next')});exit();
  }catch(err){say((err as Error).message)}finally{lock(false)}
 };
 return <div className="settings paper"><div className="line"><h2>{d.account.handle} · 내 계정</h2><button onClick={done}>닫기</button></div>
 <p>계정을 삭제하면 계획과 수정 이력, 할 일, 실행 기록, 회고, 관찰 기록과 모든 세션이 함께 삭제됩니다. 먼저 내보내기로 보관하세요.</p>
 {!op?<><button className="outline" onClick={()=>setOp('password')}>비밀번호 변경</button> <button className="red" onClick={()=>setOp('erase')}>계정 삭제</button></>:<form onSubmit={action}>
 <label>현재 비밀번호<input type="password" autoComplete="current-password" name="password" required/></label>
 {op==='password'?<><label>새 비밀번호<input type="password" autoComplete="new-password" name="next" required/></label><label>새 비밀번호 확인<input type="password" autoComplete="new-password" name="repeat" required/></label></>:<label>영구 삭제하려면 ‘삭제’를 입력하세요<input name="check" required/></label>}
 <p role="alert">{msg}</p><button disabled={busy} className="primary">{op==='erase'?'계정과 자료 영구 삭제':'변경 후 모든 기기에서 로그아웃'}</button></form>}</div>
}
type Send=(p:Record<string,unknown>,msg?:string)=>Promise<void>;
export function Study({d,today,send,choose,busy}:{d:Personal,today:string,send:Send,choose:(id:string)=>void,busy:boolean}){
 const [edit,toggle]=useState(false),[sure,ask]=useState(false);
 const rows=d.days,closed=rows.filter(x=>x.value!==null),last=rows.at(-1),active=last&&last.day===today&&last.value===null;
 const sum=(rs:typeof rows)=>rs.reduce((s,r)=>s+(r.value??0),0);
 const avg=(rs:typeof rows)=>rs.length?(sum(rs)/rs.length).toFixed(2):'—';
 const n=closed.length+1;
 const changes=closed.length===2&&!d.change;
 const count=last?.items.filter(id=>d.completions.some(c=>c.task===id&&c.finished.startsWith(today))).length||0;
 return <section className="study paper"><div className="line"><h2><CalendarDays/>5일 관찰 <small>{closed.length} / 5</small></h2><b>합계 {sum(closed)}개 · 평균 {avg(closed)}개</b></div>
 <p>하루 할 일 3개를 등록 순서대로 할 때와 가장 중요한 일부터 할 때, 하루 완료 수가 달라질까?</p>
 <div className="days">{[0,1,2,3,4].map(i=>{
  const row=closed[i]??(i===closed.length&&active?last:null);
  return <button key={i} disabled={!row} onClick={()=>row&&choose(row.id)}><span>{i+1}일차</span><strong>{row?.value!=null?row.value+'개':row?'진행 중':'—'}</strong><small>{row?.day.slice(5)||'대기'}</small></button>
 })}</div>
 <p>1~2일차 평균 {avg(closed.slice(0,2))}개　·　3~5일차 평균 {avg(closed.slice(2))}개</p>
 {d.change&&<p>규칙 변경 · {new Date(d.change.at).toLocaleString('ko-KR',{timeZone:'Asia/Seoul'})} · {d.change.why}</p>}
 {changes?<form onSubmit={e=>{e.preventDefault();send({op:'change',why:new FormData(e.currentTarget).get('why')},'변경 시각과 1·2일차 근거를 저장했어요. ALEPH에도 남겨 주세요.')}}><label>1·2일차 결과를 보고 중요한 일부터 하는 방식으로 변경할 이유<input name="why" required maxLength={300}/></label><button disabled={busy} className="primary">규칙 한 번 변경하기</button></form>:
 active?<><button className="outline" onClick={()=>choose(last.id)}>오늘 할 일 보기</button> <button className="primary" disabled={busy} onClick={()=>{if(!sure){ask(true);return}send({op:'close',id:last.id},'마감했어요. 아래 원본 행으로 ALEPH에도 기록하세요.');ask(false)}}>{sure?'마감 후 수정 불가 · 확정':'오늘 '+count+'개로 마감'}</button>{sure&&<button onClick={()=>ask(false)}>취소</button>}</>:
 closed.length<5&&last?.day!==today?(!edit?<button className="primary" onClick={()=>toggle(true)}>{n}일차 · 할 일 3개 정하기</button>:<form onSubmit={e=>{e.preventDefault();const f=new FormData(e.currentTarget);send({op:'begin',titles:f.getAll('title'),first:Number(f.get('first')||0)},'관찰 계획을 만들었어요. 아래 할 일에서 완료를 체크하세요.')}}>
 <p>{d.change?'가장 중요한 일부터, 나머지는 등록 순서대로 처리하세요.':'등록 순서대로 처리하세요.'} 등록 후 목록은 고정됩니다. 예상 시간은 항목당 20분입니다.</p>
 {[1,2,3].map(i=><label key={i}>할 일 {i}<input name="title" required maxLength={100}/></label>)}
 {d.change&&<label>가장 중요한 일<select name="first">{[0,1,2].map(i=><option key={i} value={i}>할 일 {i+1}</option>)}</select></label>}
 <button type="button" onClick={()=>toggle(false)}>취소</button><button className="primary" disabled={busy}>오늘 계획 확정</button></form>):<strong><Check/> {closed.length===5?'관찰 완료 · 합계와 평균을 대조하세요.':'오늘 기록을 마쳤어요. 다음 날 이어가세요.'}</strong>}
 {closed.map((r,i)=><details key={r.id} open={r.day===today}><summary>{i+1}일차 · ALEPH 기록용 원본 행</summary><p>{r.day} · 할 일 3개 · 완료 {r.value}개 · {i<2?'등록 순서':'중요한 일 먼저'} · 마감 {r.closed.slice(11)} (서울)</p><small>개인값을 숨긴 구간은 {r.value===0?'0':'1-4'}입니다. ALEPH 과정 기록에 직접 남기세요.</small></details>)}
 <details><summary>계산 방법과 기록 순서</summary><p>서울 날짜별로 정한 3개 중 마감 시 완료한 고유 항목 수를 셉니다. 결측일은 건너뛰고 중복은 한 번만, 0~3 밖은 제외합니다. 평균은 소수 둘째 자리까지, 주 시작은 월요일입니다. 마감 전 자정이 지나면 소급 마감할 수 없어요. 2일차 뒤, 3일차 전 규칙을 한 번 바꾸고 ALEPH에도 같은 순서로 남겨 주세요.</p></details></section>
}

