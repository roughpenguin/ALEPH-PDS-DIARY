import {env} from 'cloudflare:workers';
import {z} from 'zod';
import {initialSQL} from '../../../db/initial';
import {korea} from '../../../lib/pds';
export const dynamic='force-dynamic';
const text=(n=120)=>z.string().trim().min(1).max(n);
const date=text(10).refine(s=>/^\d{4}-\d\d-\d\d$/.test(s)&&Number.isFinite(Date.parse(s))&&new Date(s).toISOString().startsWith(s));
const time=text(16).refine(s=>date.safeParse(s.slice(0,10)).success&&/^.{10}T([01]\d|2[0-3]):[0-5]\d$/.test(s));
const base={title:text(),priority:z.enum(['높음','보통','낮음']),minutes:z.number().int().positive().max(525600)};
const id=text(64);
const plan={...base,start:date,end:date,goal:text(360)};
const command=z.discriminatedUnion('op',[
 z.object({op:z.literal('plan'),...plan,id:id.optional(),revision:z.number().int().optional()}),
 z.object({op:z.literal('review'),...plan,plan:id,summary:text(500)}),
 z.object({op:z.literal('task'),...base,plan:id,id:id.optional(),tag:text(36),due:date}),
 z.object({op:z.literal('done'),id,done:z.boolean()}),
 z.object({op:z.literal('delete'),id}),
 z.object({op:z.literal('log'),task:id,start:time,end:time,note:z.string().trim().max(360),block:z.string().trim().max(200),id:z.string().uuid()})
]);
const json=(data:unknown,status=200)=>Response.json(data,{status,headers:{'Cache-Control':'no-store','X-Content-Type-Options':'nosniff'}});
const bad=(error='입력값과 날짜를 확인하세요.',status=400)=>json({error},status);
function db(){if(!env.DB)throw Error('DB unavailable');return env.DB}
async function snapshot(){
 const tables=['plans','versions','tasks','completions','logs','reviews'];
 const records=await db().batch(tables.map(t=>db().prepare('SELECT * FROM '+t+' ORDER BY rowid')));
 return Object.fromEntries(tables.map((n,i)=>[n,records[i].results]));
}
export async function GET(){
 try{
  if(!await db().prepare('SELECT id FROM plans LIMIT 1').first())
   await db().batch(initialSQL(korea()).map(([sql,...values])=>db().prepare(String(sql)).bind(...values)));
  return json(await snapshot());
 }catch{return bad('서버 데이터를 불러오지 못했습니다.',503)}
}
export async function POST(req:Request){
 if(!req.headers.get('content-type')?.startsWith('application/json')||req.headers.get('sec-fetch-site')==='cross-site')return bad();
 if(Number(req.headers.get('content-length'))>12000)return bad();
 const parsed=command.safeParse(await req.json().catch(()=>null));
 if(!parsed.success)return bad();
 const c=parsed.data,now=korea(),uid=crypto.randomUUID();
 const sql=(q:string,...v:unknown[])=>db().prepare(q).bind(...v);
 try{
 switch(c.op){
 case 'plan':
 case 'review':{
  if(c.end<c.start)return bad('종료일이 시작일보다 빠릅니다.');
  const values=[c.title,c.start,c.end,c.priority,c.goal,c.minutes];
  if(c.op==='plan'&&c.id){
   if(!c.revision)return bad();
   const [saved]=await db().batch([
    sql('INSERT INTO versions SELECT ?,id,title,start,end,priority,goal,minutes,revision,? FROM plans WHERE id=? AND revision=?',uid,now,c.id,c.revision),
    sql('UPDATE plans SET title=?,start=?,end=?,priority=?,goal=?,minutes=?,revision=revision+1 WHERE id=? AND revision=?',...values,c.id,c.revision)]);
   if(!saved.meta.changes)return bad('계획이 변경됐습니다. 새로고침 후 다시 확인하세요.',409);
  }else{
   const batch=[sql('INSERT INTO plans VALUES (?,?,?,?,?,?,?,?,?)',uid,...values,1,now)];
   if(c.op==='review')batch.push(sql('INSERT INTO reviews VALUES (?,?,?,?,?,?)',crypto.randomUUID(),c.plan,uid,c.goal,c.summary,now));
   await db().batch(batch);
  }break;
 }
 case 'task':{
  const v=[c.title,c.due,c.priority,c.tag,c.minutes];
  const result=await (c.id?sql('UPDATE tasks SET title=?,due=?,priority=?,tag=?,minutes=? WHERE id=? AND plan=? AND deleted IS NULL',...v,c.id,c.plan):
    sql('INSERT INTO tasks VALUES (?,?,?,?,?,?,?,?,NULL)',uid,c.plan,...v,now)).run();
  if(!result.meta.changes)return bad('할 일을 찾지 못했습니다.',409);break;
 }
 case 'done':
  await (c.done?sql('INSERT OR IGNORE INTO completions SELECT id,? FROM tasks WHERE id=? AND deleted IS NULL',now,c.id):
   sql('DELETE FROM completions WHERE task=?',c.id)).run();break;
 case 'delete':
  await db().batch([sql('UPDATE tasks SET deleted=? WHERE id=? AND deleted IS NULL',now,c.id),sql('DELETE FROM completions WHERE task=?',c.id)]);break;
 case 'log':{
  const minutes=(Date.parse(c.end+'+09:00')-Date.parse(c.start+'+09:00'))/60000;
  if(!(minutes>0&&minutes<=10080))return bad('종료 시각은 시작 후 1분 이상, 7일 이내로 정하세요.');
  const result=await sql('INSERT OR IGNORE INTO logs SELECT ?,id,?,?,?,?,? FROM tasks WHERE id=? AND deleted IS NULL',c.id,c.start,c.end,minutes,c.block,c.note,c.task).run();
  if(!result.meta.changes&&!await sql('SELECT id FROM logs WHERE id=?',c.id).first())return bad('삭제된 할 일입니다.',409);break;
 }
 }
 return json({data:await snapshot(),uid});
 }catch{return bad('저장할 수 없습니다. 연결 상태와 계획을 확인하세요.',409)}
}
