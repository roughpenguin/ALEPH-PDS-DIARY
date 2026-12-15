// Local-only acceptance checks for this application's two synthetic users.
import assert from 'node:assert/strict';
import {DatabaseSync} from 'node:sqlite';
import fs from 'node:fs';
import {randomUUID} from 'node:crypto';
const url='http://127.0.0.1:5173/api/diary';
const pass=randomUUID(),next=randomUUID(),name=()=>('qa'+randomUUID().replaceAll('-','').slice(0,15));
const A={handle:name()},B={handle:name()};
const evidence=[];
async function check(actor,body,status=200,query='',headers={}){
 const res=await fetch(url+query,{method:body?'POST':'GET',headers:{'Content-Type':'application/json',...(actor?.session?{Cookie:actor.session}:{}),...headers},body:body?JSON.stringify(body):undefined});
 const data=await res.json();
 assert.equal(res.status,status,JSON.stringify([body?.op,res.status,status,data.error]));
 const text=JSON.stringify(data);
 assert.ok(!text.includes(pass)&&!text.includes(next)&&!text.includes('verifier')&&!text.includes('digest'));
 const result=res.status>=400?data.error:data.data?'저장 성공':data.plans?'계획 '+data.plans.length+' / 할 일 '+data.tasks.length:data.title||'성공';
 evidence.push([actor===A?'A':actor===B?'B':'–',body?.op||'GET',res.status,result]);
 if(body?.op==='login'&&status===200){
  const cookie=res.headers.get('set-cookie');
  for(const flag of ['Secure','HttpOnly','SameSite=Lax','Max-Age=43200'])assert.ok(cookie.includes(flag));
  actor.session=cookie.split(';')[0];
 }
 return data;
}
const auth=(a,op,password=pass,status=200)=>check(a,{op,handle:a.handle,password},status);
await check(null,null,401);
for(const a of [A,B])await auth(a,'signup',pass,201);
await auth(A,'signup',pass,409);
const dir='.wrangler/state/v3/d1/miniflare-D1DatabaseObject/';
const db=new DatabaseSync(dir+fs.readdirSync(dir).find(s=>s.endsWith('.sqlite')&&s!=='metadata.sqlite'),{readOnly:true});
const rows=db.prepare('SELECT verifier FROM accounts WHERE handle IN (?,?)').all(A.handle,B.handle);
assert.equal(rows.length,2);
assert.ok(rows.every(r=>r.verifier.startsWith('$2b$10$')&&r.verifier.length===60&&r.verifier!==pass));
assert.notEqual(rows[0].verifier,rows[1].verifier);
console.log('masked bcrypt',rows.map(r=>r.verifier.slice(0,11)+'…[가림]'));
assert.equal((await auth(A,'login',next,401)).error,(await auth({handle:name()},'login',pass,401)).error);
const common={title:'검사용',minutes:20,priority:'높음'},due='2026-12-15';
for(const a of [A,B]){
 await auth(a,'login');
 assert.equal((await check(a)).tasks.length,0);
 a.plan=(await check(a,{...common,op:'plan',start:due,end:due,goal:'본인 자료 확인'})).uid;
 a.task=(await check(a,{...common,op:'task',title:a===A?'A 일정':'B 일정',plan:a.plan,due,tag:'확인'})).uid;
 a.owner=db.prepare('SELECT id FROM accounts WHERE handle=?').get(a.handle).id;
}
for(const [me,other] of [[A,B],[B,A]]){
 const before=await check(other);
 const mine=await check(me);
 assert.equal(mine.tasks.length,1);assert.equal(mine.tasks[0].id,me.task);
 const read=await check(me,null,200,'?task='+me.task);assert.equal(read.id,me.task);
 await check(me,null,404,'?task='+other.task);
 await check(me,{...common,op:'task',plan:other.plan,id:other.task,due,tag:'확인'},404);
 await check(me,{op:'delete',id:other.task},404);
 const list=await check(me,{op:'list',owner:other.owner},200,'?owner='+other.owner,{'x-owner-id':other.owner});
 assert.deepEqual(list,mine);assert.deepEqual(before,await check(other));
 console.log('unchanged',before.tasks.length,'=>',list.tasks.length);
}
await check(A,{op:'done',id:A.task,done:true});
await check(A,{op:'done',id:A.task,done:true});
assert.equal((await check(A)).completions.length,1);
await check(A,{op:'done',id:A.task,done:false});
await check(A,{op:'begin',titles:['일정 하나','일정 둘','일정 셋'],first:0});
await check(A,{op:'begin',titles:['일정 하나','일정 둘','일정 셋'],first:0},409);
await check(A,{...common,op:'task',plan:A.plan,id:A.task,due,tag:'수정'});
await check(A,{op:'delete',id:A.task});
await check(A);
await check(A,{op:'logout'});
await check(A,null,401);
await auth(A,'login');
await check(A,{op:'password',password:pass,next});
await check(A,null,401);
await auth(A,'login',next);
await check(A,{op:'erase',password:next});await check(B,{op:'erase',password:pass});
for(const a of [A,B]){
 assert.equal(db.prepare('SELECT count(*) n FROM accounts WHERE handle=?').get(a.handle).n,0);
 assert.equal(db.prepare('SELECT count(*) n FROM sessions WHERE owner=?').get(a.owner).n,0);
}
console.log(evidence.map(r=>r.join(' ')).join('\n'),'\nPASS');
db.close();
