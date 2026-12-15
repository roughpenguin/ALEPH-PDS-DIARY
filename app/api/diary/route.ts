import {env} from 'cloudflare:workers';
import {access,identify,fail,json,unauth} from './security';
import {update,type Diary} from './commands';
import {korea} from '../../../lib/pds';
export const dynamic='force-dynamic';
const accountOps=['signup','login','logout','password','erase'];
async function handle(req:Request){
 try{
  const db=env.DB;
  if(!db)throw Error();
  const url=new URL(req.url);
  let x:Record<string,unknown>={};
  if(req.method==='POST'){
   if(!req.headers.get('content-type')?.startsWith('application/json')||req.headers.get('sec-fetch-site')==='cross-site'||(req.headers.has('origin')&&req.headers.get('origin')!==url.origin))return fail('요청 출처를 확인하세요.',403);
   const body=await req.text();
   if(body.length>850000)return fail('입력 용량을 초과했습니다.',413);
   try{x=JSON.parse(body)}catch{return fail('입력 형식 오류')}
   if(!x||typeof x.op!=='string')return fail('작업이 필요합니다.');
  }
  const a=await identify(db,req);
  if(accountOps.includes(String(x.op)))return await access(db,req,x,a);
  if(!a)return unauth();
  const d=JSON.parse(a.diary) as Diary;
  const view=()=>({...d,account:{handle:a.handle,created:a.created},rev:a.rev});
  if(req.method==='GET'||x.op==='list'){
   const id=url.searchParams.get('task');
   if(id){
    const item=d.tasks.find(t=>t.id===id&&!t.deleted);
    return item?json(item):fail('해당 자료를 찾지 못했습니다.',404);
   }
   return json(view());
  }
  if(x.context!==undefined&&x.context!==a.created)return unauth();
  if(x.rev!==undefined&&x.rev!==a.rev)return fail('다른 창에서 바뀌었습니다. 새로 불러와 주세요.',409);
  const result=update(d,x,korea());
  if('error' in result)return fail(result.error,result.status);
  const doc=JSON.stringify(d);
  if(new TextEncoder().encode(doc).length>900000)return fail('공간이 부족합니다. 먼저 내보내세요.',413);
  const saved=await db.prepare('UPDATE accounts SET diary=?,rev=rev+1 WHERE id=? AND rev=? AND EXISTS (SELECT 1 FROM sessions WHERE digest=? AND owner=? AND expires>?)')
    .bind(doc,a.id,a.rev,a.digest,a.id,Date.now()).run();
  if(!saved.meta.changes)return fail('상태가 달라졌습니다. 새로 불러와 주세요.',409);
  a.rev++;
  return json({data:view(),uid:result.uid});
 }catch{return fail('서버 연결을 확인해 주세요.',503)}
}
export async function GET(req:Request){return handle(req)}
export async function POST(req:Request){return handle(req)}

