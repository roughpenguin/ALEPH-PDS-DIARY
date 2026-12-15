// Pure unit fixtures only. Never sends requests, sets a device clock or writes observation data.
import {update} from '../app/api/diary/commands.ts';
import assert from 'node:assert/strict';
import fs from 'node:fs';
const empty=()=>({plans:[],tasks:[],versions:[],reviews:[],completions:[],logs:[],days:[],change:null});
const test=empty();
const run=(op,i,extra={})=>update(test,{op,...extra},'2001-01-0'+i+'T12:00');
const create={titles:['alpha','beta','gamma'],first:2};
assert.ok(run('change',1,{why:'test'}).error);
for(let i=1;i<=5;i++){
 if(i===3){
  assert.ok(run('begin',i,create).error);
  assert.ok(run('change',i,{why:'test'}).uid);
  assert.ok(run('change',i,{why:'test'}).error);
  assert.deepEqual(test.change.refs,test.days.map(d=>d.id));
 }
 const r=run('begin',i,create);assert.ok(r.uid);
 assert.ok(run('begin',i,create).error);
 const day=test.days.at(-1);
 for(const id of day.items.slice(0,i%4)){
  run('done',i,{id,done:true});run('done',i,{id,done:true});
 }
 assert.ok(run('close',i,{id:r.uid}).uid);
 assert.ok(run('close',i,{id:r.uid}).error);
 assert.ok(run('done',i,{id:day.items[0],done:false}).error);
}
assert.deepEqual(test.days.map(r=>r.value),[1,2,3,0,1]);
assert.ok(run('begin',6,create).error);
if(process.argv[2]){
 const d=empty(),data=JSON.parse(fs.readFileSync(process.argv[2],'utf8').replace(/^\uFEFF/,''));
 const r=update(d,{op:'import',data},'2001-01-01T12:00');
 assert.ok(r.uid);
 for(const key of ['plans','versions','tasks','logs','completions','reviews'])assert.deepEqual(d[key],data[key]);
 assert.ok(update(d,{op:'import',data},'2001-01-01T12:00').error);
 console.log('T06 import roundtrip OK');
}
console.log('observation unit checks PASS');
