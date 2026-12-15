import bcrypt from 'bcryptjs';
const ttl=12*60*60;
const cookie='__Host-haru7';
const hex=(bytes:Uint8Array)=>Array.from(bytes,n=>n.toString(16).padStart(2,'0')).join('');
const random=()=>hex(crypto.getRandomValues(new Uint8Array(32)));
const hash=async(s:string)=>hex(new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(s))));
const sessionCookie=(value:string,lifetime:number)=>cookie+'='+value+'; Path=/; HttpOnly; Secure; SameSite=Lax; Max-Age='+lifetime;
export const json=(body:unknown,status=200,setCookie='')=>Response.json(body,{status,headers:{
 'Cache-Control':'private, no-store','X-Content-Type-Options':'nosniff','Vary':'Cookie',
 ...(setCookie?{'Set-Cookie':setCookie}:{})}});
export const fail=(error:string,status=400)=>json({error},status);
export const unauth=()=>fail('로그인이 필요합니다.',401);
const end=()=>json({ok:true},200,sessionCookie('',0));
export const fresh=()=>({plans:[],tasks:[],logs:[],versions:[],reviews:[],completions:[],days:[],change:null});
export type Account={id:string,handle:string,created:string,diary:string,rev:number,digest:string};
const valid=(s:unknown):s is string=>typeof s==='string'&&s.length>=12&&new TextEncoder().encode(s).length<=72;
const invalid='아이디 또는 비밀번호를 확인하세요.';
const policy='비밀번호는 12자 이상, UTF-8 기준 72바이트 이내로 입력하세요.';
async function limited(db:D1Database,req:Request){
 const ip=req.headers.get('cf-connecting-ip')||'local';
 const bucket=await hash(ip+'|'+Math.floor(Date.now()/300000));
 const row=await db.prepare('INSERT INTO limits VALUES(?,1,?) ON CONFLICT(bucket) DO UPDATE SET count=count+1 RETURNING count').bind(bucket,Date.now()+300000).first<{count:number}>();
 return !row||row.count>40;
}
export async function identify(db:D1Database,req:Request){
 const raw=req.headers.get('cookie')?.split(/;\s*/).find(c=>c.startsWith(cookie+'='))?.slice(cookie.length+1);
 if(!raw||!(/^[a-f0-9]{64}$/).test(raw))return null;
 return db.prepare('SELECT a.id,a.handle,a.created,a.diary,a.rev,s.digest FROM sessions s JOIN accounts a ON a.id=s.owner WHERE s.digest=? AND s.expires>?').bind(await hash(raw),Date.now()).first<Account>();
}
export async function access(db:D1Database,req:Request,x:Record<string,unknown>,a:Account|null){
 const q=(s:string,...v:unknown[])=>db.prepare(s).bind(...v);
 if(x.op==='logout'){
  if(a)await q('DELETE FROM sessions WHERE digest=?',a.digest).run();
  return end();
 }
 const register=x.op==='signup',login=x.op==='login';
 if(!register&&!login&&!a)return unauth();
 if(await limited(db,req))return fail('잠시 후 다시 시도하세요.',429);
 const handle=login||register?String(x.handle||'').trim().toLowerCase():a!.handle;
 if(!/^[a-z0-9_]{4,32}$/.test(handle)||!valid(x.password)){
  return register?fail('아이디는 영문, 숫자, 밑줄 4~32자입니다. '+policy):fail(invalid,401);
 }
 if(register){
  const secret=await bcrypt.hash(x.password,10);
  const r=await q('INSERT OR IGNORE INTO accounts VALUES(?,?,?,?,0,?)',crypto.randomUUID(),handle,secret,JSON.stringify(fresh()),new Date().toISOString()).run();
  return r.meta.changes?json({ok:true},201):fail('이미 사용 중인 아이디입니다.',409);
 }
 const row=await q('SELECT id,verifier FROM accounts WHERE handle=?',handle).first<{id:string,verifier:string}>();
 // For unknown handles do a full cost-10 comparison too.
 const ok=await bcrypt.compare(x.password,row?.verifier||('$2b$10$'+'a'.repeat(53)));
 if(!row||!ok)return fail(invalid,401);
 if(login){
  const raw=random(),digest=await hash(raw);
  const results=await db.batch([q('DELETE FROM sessions WHERE expires<=? OR digest=?',Date.now(),a?.digest||''),
    q('DELETE FROM limits WHERE expires<=?',Date.now()),
    q('INSERT INTO sessions SELECT ?,id,? FROM accounts WHERE id=? AND verifier=?',digest,Date.now()+ttl*1000,row.id,row.verifier)]);
  return results[2].meta.changes?json({ok:true},200,sessionCookie(raw,ttl)):unauth();
 }
 if(!a||row.id!==a.id)return unauth();
 const guard=' WHERE id=? AND verifier=? AND EXISTS(SELECT 1 FROM sessions WHERE digest=? AND owner=? AND expires>?)';
 if(x.op==='erase'){
  const r=await q('DELETE FROM accounts'+guard,a.id,row.verifier,a.digest,a.id,Date.now()).run();
  return r.meta.changes?end():unauth();
 }
 if(x.op==='password'){
  if(!valid(x.next)||x.next===x.password)return fail('현재와 다른 비밀번호를 입력하세요. '+policy);
  const v=await bcrypt.hash(x.next,10);
  const [r]=await db.batch([q('UPDATE accounts SET verifier=?'+guard,v,a.id,row.verifier,a.digest,a.id,Date.now()),
   q('DELETE FROM sessions WHERE owner=? AND EXISTS (SELECT 1 FROM accounts WHERE id=? AND verifier=?)',a.id,a.id,v)]);
  return r.meta.changes?end():unauth();
 }
 return fail('지원하지 않는 요청입니다.');
}
