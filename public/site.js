// Relie la page à Supabase. La page parle à claude.use('db') ; ici, ces appels passent par les fonctions jsm_*.
{
const C=window.JSM||{},ready=/^https:\/\//.test(C.url)&&!!C.key;
const get=k=>{try{return localStorage.getItem(k)}catch{return null}},put=(k,v)=>{try{v==null?localStorage.removeItem(k):localStorage.setItem(k,v)}catch{}};
const uuid=()=>crypto.randomUUID?.()||'10000000-1000-4000-8000-100000000000'.replace(/[018]/g,c=>(+c^crypto.getRandomValues(new Uint8Array(1))[0]&15>>+c/4).toString(16));
let me=get('jsm-me');if(!me){me=uuid();put('jsm-me',me)}
async function rpc(f,body){const r=await fetch(`${C.url.replace(/\/+$/,'')}/rest/v1/rpc/${f}`,{method:'POST',headers:{apikey:C.key,...(C.key.startsWith('eyJ')?{Authorization:'Bearer '+C.key}:{}),'Content-Type':'application/json'},body:JSON.stringify(body)});
 const t=await r.text();if(!r.ok){let m='';try{m=JSON.parse(t).message}catch{}throw{code:['closed','invalid','code','full'].includes(m)?m:'unavailable'}}return t?JSON.parse(t):null}
const subs={},prev={};let epoch=0,timer,code=get('jsm-code');
async function pull(){clearTimeout(timer);const e=epoch;try{const s=await rpc('jsm_state',{p_voter:me});if(e===epoch)for(const k in subs){const j=JSON.stringify(s[k]);if(prev[k]!==j){prev[k]=j;subs[k]({docs:(s[k]||[]).map(({id,...d})=>({id,data:()=>d})),metadata:{fromCache:false}})}}}catch{}
 timer=setTimeout(pull,document.hidden?30000:3000)}
document.addEventListener('visibilitychange',()=>document.hidden||pull());
const write=async f=>{epoch++;try{await f()}finally{epoch++;for(const k in prev)delete prev[k];pull()}};
const adm=(a,d,c=code)=>rpc('jsm_admin',{p_code:c,p_action:a,p_data:d});
const db={collection:c=>({onSnapshot(cb){subs[c]=cb;clearTimeout(timer);timer=setTimeout(pull,0)}}),doc(path){const[c,id]=path.split('/');return{
 set:v=>write(()=>c==='votes'?rpc('jsm_vote',{p_voter:me,p_id:id,p_m:v.m,p_p:v.p}):c==='videos'?adm('video',{m:+id,url:v.url}):adm('clip',{id,m:v.m,p:v.p,u:v.u})),
 delete:m=>write(()=>c==='votes'?rpc('jsm_unvote',{p_voter:me,p_m:m}):c==='videos'?adm('video',{m:+id}):adm('unclip',{id}))}}};
window.SITE={ready,admin:false,
 async login(c){await adm('check',{},c);code=c;put('jsm-code',c);this.admin=true},logout(){code=null;put('jsm-code',null);this.admin=false},
 async resume(){if(ready&&code)try{await adm('check',{});this.admin=true}catch(e){if(e.code==='code')this.logout()}},
 reset:m=>write(()=>adm('reset',{m})),match:d=>write(()=>adm('match',d))};
window.claude={use:async n=>!ready?null:n==='db'?db:n==='user'?{isOwner:async()=>false,can:async()=>true}:null};
}
