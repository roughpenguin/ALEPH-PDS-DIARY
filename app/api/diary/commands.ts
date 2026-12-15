import {z} from 'zod';
const text=(n=120)=>z.string().trim().min(1).max(n);
const date=text(10).refine(s=>/^\d{4}-\d\d-\d\d$/.test(s)&&Number.isFinite(Date.parse(s))&&new Date(s).toISOString().startsWith(s));
const time=text(16).refine(s=>date.safeParse(s.slice(0,10)).success&&/^.{10}T([01]\d|2[0-3]):[0-5]\d$/.test(s));
const base={title:text(),priority:z.enum(['높음','보통','낮음']),minutes:z.number().int().positive().max(525600)};
const id=text(64);
const plan={...base,start:date,end:date,goal:text(360)};

import type {Store} from '../../../lib/pds';
const command=z.discriminatedUnion('op',[
 z.object({op:z.literal('plan'),...plan,id:id.optional(),revision:z.number().int().optional()}),
 z.object({op:z.literal('review'),...plan,plan:id,summary:text(500)}),
 z.object({op:z.literal('task'),...base,plan:id,id:id.optional(),tag:text(36),due:date}),
 z.object({op:z.literal('done'),id,done:z.boolean()}),
 z.object({op:z.literal('delete'),id}),
 z.object({op:z.literal('log'),task:id,start:time,end:time,note:z.string().trim().max(360),block:z.string().trim().max(200),id:z.string().uuid()})
]);

const original=z.object({
 plans:z.array(z.object({...plan,id,created:time,revision:z.number().int().positive()})).min(1),
 tasks:z.array(z.object({...base,id,plan:id,due:date,tag:text(36),created:time,deleted:time.nullable()})),
 completions:z.array(z.object({task:id,finished:time})),
 logs:z.array(z.object({id,task:id,start:time,end:time,minutes:base.minutes,note:z.string().max(360),block:z.string().max(200)})),
 versions:z.array(z.object({...plan,id,plan:id,saved:time,revision:z.number().int().positive()})),
 reviews:z.array(z.object({id,plan:id,next:id,improvement:text(360),summary:text(500),saved:time}))
});
function validLinks(d:Store){
 const plans=new Set(d.plans.map(p=>p.id)),tasks=new Set(d.tasks.map(t=>t.id));
 return [d.plans,d.tasks,d.logs,d.versions,d.reviews].every(xs=>new Set(xs.map(r=>r.id)).size===xs.length)
 && new Set(d.completions.map(c=>c.task)).size===d.completions.length
 && d.tasks.every(t=>plans.has(t.plan))&&d.versions.every(t=>plans.has(t.plan))
 && d.reviews.every(r=>plans.has(r.plan)&&plans.has(r.next))
 && d.completions.every(t=>tasks.has(t.task))
 && d.logs.every(l=>tasks.has(l.task)&&duration(l.start,l.end)===l.minutes);
}
const duration=(a:string,b:string)=>(Date.parse(b+'+09:00')-Date.parse(a+'+09:00'))/60000;
export type Day={id:string,day:string,items:string[],value:number|null,titles:string[],saved:string,closed:string,completed:string[]};
export type Diary=Store & {days:Day[],change:{at:string,why:string,refs:string[]}|null};
const uuid=()=>crypto.randomUUID();
const invalid=(error='입력값을 확인하세요.',status=400)=>({error,status});
const missing=()=>invalid('해당 자료를 찾지 못했습니다.',404);
export function update(d:Diary,x:Record<string,unknown>,now:string){
 const uid=uuid(),today=now.slice(0,10),last=d.days.at(-1);
 if(x.op==='import'){
  if(d.plans.length||d.days.length)return invalid('빈 계정에서만 한 번 가져올 수 있습니다.',409);
  const parsed=original.safeParse(x.data);
  if(!parsed.success||!validLinks(parsed.data))return invalid('T06 JSON의 형식이나 연결을 확인하세요.');
  Object.assign(d,parsed.data);
  return {uid:d.plans[0].id};
 }
 if(x.op==='begin'){
  const titles=z.array(text(100)).length(3).safeParse(x.titles);
  if(!titles.success||new Set(titles.data).size!==3)return invalid('서로 다른 할 일 3개를 적으세요.');
  if((last&&last.day>=today)||d.days.filter(r=>r.value!==null).length>=5)return invalid('날짜와 규칙 변경 순서를 확인하세요.',409);
  if(last?.value===null)d.days.pop();
  const n=d.days.length+1;
  if(d.change&&(!Number.isInteger(x.first)||Number(x.first)<0||Number(x.first)>2))return invalid('가장 중요한 일을 선택하세요.');
  if(n===3&&!d.change)return invalid('규칙부터 변경하세요.');
  const items=titles.data.map(()=>uuid());
  d.plans.push({id:uid,title:n+'일차 · '+today,priority:'높음',start:today,end:today,goal:d.change?'가장 중요한 한 가지부터 처리하고 나머지는 등록 순서대로 진행하기':'등록 순서대로 세 가지 처리하기',minutes:60,revision:1,created:now});
  titles.data.forEach((title,i)=>d.tasks.push({id:items[i],title,priority:d.change&&i===Number(x.first)?'높음':'보통',minutes:20,created:now,deleted:null,plan:uid,tag:'관찰',due:today}));
  d.days.push({id:uid,day:today,items,titles:titles.data,value:null,completed:[],saved:now,closed:''});
  return {uid};
 }
 if(x.op==='close'){
  if(!last||last.value!==null||last.day!==today||x.id!==last.id)return invalid('오늘 진행 중인 관찰만 마감할 수 있습니다.',409);
  last.completed=last.items.filter(id=>d.completions.some(c=>c.task===id&&c.finished.startsWith(today)));
  last.value=last.completed.length;last.closed=now;
  return {uid:last.id};
 }
 if(x.op==='change'){
  const why=text(300).safeParse(x.why);
  if(!why.success||d.change||d.days.length!==2||d.days.some(r=>r.value===null))return invalid('2일차 마감 후 한 번만 이유를 적어 변경하세요.',409);
  d.change={why:why.data,at:new Date().toISOString(),refs:d.days.map(r=>r.id)};
  return {uid};
 }
 const parsed=command.safeParse(x);
 if(!parsed.success)return invalid();
 const c=parsed.data;
 if(c.op==='plan'||c.op==='review'){
  if(c.end<c.start)return invalid('종료일을 확인하세요.');
  const spec={title:c.title,priority:c.priority,start:c.start,end:c.end,minutes:c.minutes,goal:c.goal};
  if(c.op==='plan'&&c.id){
   const p=d.plans.find(r=>r.id===c.id);
   if(!p)return missing();
   if(p.revision!==c.revision)return invalid('다시 불러와 주세요.',409);
   const {created,...prev}=p;
   d.versions.push({...prev,id:uid,plan:p.id,saved:now});
   Object.assign(p,spec,{revision:p.revision+1});
  }else{
   if(c.op==='review'){
    if(!d.plans.some(p=>p.id===c.plan))return missing();
    d.reviews.push({id:uuid(),plan:c.plan,next:uid,summary:c.summary,improvement:c.goal,saved:now});
   }
   d.plans.push({...spec,id:uid,revision:1,created:now});
  }
  return {uid};
 }
 if(c.op==='task'&&!c.id){
  if(!d.plans.some(p=>p.id===c.plan))return missing();
  const {op,...task}=c;
  d.tasks.push({...task,id:uid,created:now,deleted:null});
  return {uid};
 }
 const key=c.op==='log'?c.task:c.id;
 const t=d.tasks.find(t=>t.id===key&&!t.deleted);
 if(!t)return missing();
 if(c.op==='log'){
  const minutes=duration(c.start,c.end);
  if(minutes<1||minutes>10080)return invalid('종료는 시작 후 1분에서 7일 이내여야 합니다.');
  const {op,...log}=c;
  if(!d.logs.some(r=>r.id===c.id))d.logs.push({...log,minutes});
 }else{
  const obs=d.days.find(day=>day.items.includes(t.id));
  if(obs&&(c.op!=='done'||obs.value!==null||obs.day!==today))return invalid('관찰 과제는 등록 내용이 고정되며 당일 마감 전까지 완료 여부만 바꿀 수 있어요.',409);
  if(c.op==='task'){
   if(t.plan!==c.plan)return missing();
   const {op,...task}=c;
   Object.assign(t,task);
  }else if(c.op==='done'&&c.done){
   if(!d.completions.some(r=>r.task===key))d.completions.push({task:t.id,finished:now});
  }else{
   d.completions=d.completions.filter(r=>r.task!==key);
   if(c.op==='delete')t.deleted=now;
  }
 }
 return {uid:t.id};
}

