import type * as schema from '../db/schema';
export type Plan=typeof schema.plans.$inferSelect;
export type Task=typeof schema.tasks.$inferSelect;
export type Log=typeof schema.logs.$inferSelect;
export type Store={plans:Plan[],tasks:Task[],logs:Log[],completions:(typeof schema.completions.$inferSelect)[],versions:(typeof schema.versions.$inferSelect)[],reviews:(typeof schema.reviews.$inferSelect)[]};
export const korea=(date=new Date())=>new Date(date.getTime()+32400000).toISOString().slice(0,16);
export function analyze(d:Store,plan:string,today:string,from='',to=''){
 const all=d.tasks.filter(t=>t.plan===plan&&!t.deleted&&(!from||t.due>=from)&&(!to||t.due<=to)).map(t=>{
  const logs=d.logs.filter(x=>x.task===t.id);
  const finished=d.completions.find(c=>c.task===t.id)?.finished;
  const actual=logs.reduce((sum,l)=>sum+l.minutes,0);
  return {...t,logs,finished,actual,late:!finished&&t.due<today,blocked:logs.some(l=>l.block.trim()!=='')};
 });
 const done=all.filter(t=>t.finished),late=all.filter(t=>t.late),blocked=all.filter(t=>t.blocked);
 const estimate=all.reduce((a,b)=>a+b.minutes,0),actual=all.reduce((a,b)=>a+b.actual,0);
 return {all,done,late,blocked,estimate,actual,diff:actual-estimate};
}
export type Row=ReturnType<typeof analyze>['all'][number];
export function filterSort(list:Row[],q:string,filter:string,sort:string){
 const order=['높음','보통','낮음'];
 return list.filter(t=>(t.title+' #'+t.tag).toLowerCase().includes(q.trim().toLowerCase())&&
 (filter==='전체'||(filter==='완료'&&!!t.finished)||(filter==='진행 중'&&!t.finished)||(filter==='지연'&&t.late)||(filter==='막힘'&&t.blocked)||filter===t.priority)).sort((a,b)=>
 sort==='우선순위순'?order.indexOf(a.priority)-order.indexOf(b.priority)||a.due.localeCompare(b.due):
 sort==='예상 시간순'?a.minutes-b.minutes:sort==='최근 등록순'?b.created.localeCompare(a.created):a.due.localeCompare(b.due)||a.created.localeCompare(b.created));
}
