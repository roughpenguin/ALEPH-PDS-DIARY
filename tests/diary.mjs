import assert from 'node:assert/strict';
import fs from 'node:fs';
import {DatabaseSync} from 'node:sqlite';
import {stripTypeScriptTypes} from 'node:module';
import {analyze,korea,filterSort} from '../lib/pds.ts';
import {initialSQL} from '../db/initial.ts';
import {z} from 'zod';
const db=new DatabaseSync(':memory:');
db.exec(fs.readFileSync('drizzle/'+fs.readdirSync('drizzle').find(n=>n.endsWith('.sql')),'utf8'));
const contract=JSON.parse(fs.readFileSync('contracts/pds-schema-v2.json'));
for(const [name,table] of Object.entries(contract.tables))assert.deepEqual(db.prepare('pragma table_info('+name+')').all().map(col=>col.name),Object.keys(table.columns));
function prepare(query,args=[]){
 const stmt=db.prepare(query);
 return {bind:(...v)=>prepare(query,v),first:()=>stmt.get(...args),run:()=>({meta:stmt.run(...args)}),
  perform:()=>stmt.columns().length?{results:stmt.all(...args)}:{meta:stmt.run(...args)}};
}
function batch(list){
 db.exec('BEGIN');
 try { const out=list.map(s=>s.perform());db.exec('COMMIT');return out }
 catch(e){db.exec('ROLLBACK');throw e}
}
// Run the application handlers against an isolated D1-compatible SQLite adapter.
const code=stripTypeScriptTypes(fs.readFileSync('app/api/diary/route.ts','utf8')).replace(/^import .*$/gm,'').replaceAll('export ','');
const {GET,POST}=Function('env','z','initialSQL','korea',code+'\nreturn {GET,POST}')({DB:{prepare,batch}},z,initialSQL,korea);
const read=async()=> (await GET()).json();
const send=async(body,expected=200)=>{
 const response=await POST(new Request('https://example.invalid/api/diary',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify(body)}));
 assert.equal(response.status,expected,body.op);return response.json()
};
const snap=await read();
assert.deepEqual(snap,await read());
const day='2026-12-15';
const r=analyze(snap,'weather',day);
assert.deepEqual([r.all.length,r.done.length,r.late.length,r.blocked.length,r.estimate,r.actual,r.diff],[6,4,0,2,45,8,-37]);
assert.equal(analyze(snap,'weather','2026-12-16').late.length,0);
assert.equal(analyze(snap,'weather','2026-12-17').late.length,2);
assert.equal(analyze(snap,'weather',day,day,day).all.length,4);
assert.equal(filterSort(r.all,'#검증','완료','예상 시간순')[0].minutes,5);
assert.equal(korea(new Date('2026-12-15T15:00Z')),'2026-12-16T00:00');
const plan={op:'plan',title:'검사',start:day,end:day,goal:'테스트',minutes:30,priority:'높음'};
const {uid}=await send(plan);
const edited={...plan,id:uid,revision:1,title:'수정'};
await send(edited);await send(edited,409);
assert.equal((await read()).versions.filter(x=>x.plan===uid&&x.title==='검사').length,1);
const task={op:'task',plan:uid,title:'작업',tag:'연습',priority:'보통',due:day,minutes:12};
const {uid:id}=await send(task);
await send({...task,id,title:'작업2'});
const done={op:'done',id,done:true};
await send(done);await send(done);
assert.equal((await read()).completions.filter(x=>x.task===id).length,1);
await send({...done,done:false});
const log={op:'log',task:id,start:day+'T22:59',end:'2026-12-16T00:02',id:crypto.randomUUID(),block:'사유',note:'문장'};
await send({...log,end:log.start},400);await send(log);await send(log);await send({...log,id:crypto.randomUUID()});
const report=analyze(await read(),uid,day);
assert.deepEqual([report.blocked.length,report.done.length,report.actual,report.diff],[1,0,126,114]);
await send({op:'delete',id});
assert.equal(analyze(await read(),uid,day).all.length,0);
assert.equal((await read()).logs.filter(x=>x.task===id).length,2);
const next=await send({...plan,op:'review',plan:uid,summary:'다음 목표'});
assert.ok(next.data.reviews.some(x=>x.plan===uid&&x.next===next.uid&&x.improvement===plan.goal));
console.log('PASS · SQL schema, initialization, plan revisions, tasks, duplicate completion, undo, dated logs, metrics, review linkage');
