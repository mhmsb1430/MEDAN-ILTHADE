import {initializeApp} from 'https://www.gstatic.com/firebasejs/11.10.0/firebase-app.js';
import {getAuth,signInAnonymously} from 'https://www.gstatic.com/firebasejs/11.10.0/firebase-auth.js';
import {getDatabase,ref,get,set,update,onValue,onChildAdded,push,serverTimestamp} from 'https://www.gstatic.com/firebasejs/11.10.0/firebase-database.js';
import {firebaseConfig} from './config.js';
import {fresh,action,view,A,B,C} from './engine.js';
export async function connect(receive,fail){
 if(!firebaseConfig.apiKey||!firebaseConfig.databaseURL)throw Error('يجب إعداد Firebase أولاً وفق دليل التشغيل');
 const app=initializeApp(firebaseConfig),auth=getAuth(app),db=getDatabase(app);await auth.authStateReady();if(!auth.currentUser)await signInAnonymously(auth);const uid=auth.currentUser.uid;
 const params=new URLSearchParams(location.search),room=params.get('room'),invite=params.get('invite'),seat=params.get('seat'),host=params.get('host')==='1';
 const token=()=>Array.from(crypto.getRandomValues(new Uint8Array(16)),x=>x.toString(16).padStart(2,'0')).join('');
 let offset=0;onValue(ref(db,'.info/serverTimeOffset'),x=>offset=x.val()||0);const now=()=> (Date.now()+offset)/1000;
 const login=document.getElementById('login'); const show=html=>login.innerHTML=html;login.hidden=false;
 if(!room){show('<h2>إنشاء مسابقة</h2><p>بنك الأسئلة جاهز. يمكنك اختيار ملف بديل إن أردت.</p><input id="bank" type="file" accept=".json"><button id="create" class="primary">إنشاء غرفة</button>');document.getElementById('create').onclick=async()=>{try{let f=document.getElementById('bank').files[0];let Q=f?JSON.parse(await f.text()):await fetch('./PRIVATE-bank.json').then(x=>{if(!x.ok)throw Error('تعذر تحميل بنك الأسئلة');return x.json()});if(![...A,...B,...C,68].every(i=>Q[i]?.answer))throw Error('ملف أسئلة غير صالح');let r=token(),keys={t0:token(),t1:token()};await set(ref(db,'rooms/'+r),{host:uid,invites:keys,private:{bank:JSON.stringify(Q),state:JSON.stringify(fresh())}});location.search='?room='+r+'&host=1'}catch(e){fail(e)}};return null;}
 if(!/^[a-f0-9]{32}$/.test(room))throw Error('رابط الغرفة غير صالح');const base='rooms/'+room,rr=p=>ref(db,base+'/'+p);
 if(host){let snap=await get(rr('private'));if(!snap.exists())throw Error('هذه الغرفة لا تخص حساب المنظم');let p=snap.val(),Q=JSON.parse(p.bank),S=JSON.parse(p.state),inv=(await get(rr('invites'))).val();let link=t=>location.origin+location.pathname+'?room='+room+'&seat='+t+'&invite='+inv[t];show('<h3>روابط الفريقين</h3>'+['t0','t1'].map((t,i)=>'<p>الفريق '+(i?'الثاني':'الأول')+' <input readonly value="'+link(t)+'" style="width:100%" onclick="this.select()"><button data-seat="'+t+'">نسخ الرابط</button></p>').join('')+'<small>أبقِ هذه الصفحة مفتوحة أثناء المسابقة. استخدم تبويب منظم واحد فقط.</small>');login.querySelectorAll('button').forEach(b=>b.onclick=()=>navigator.clipboard.writeText(link(b.dataset.seat)).catch(fail));
 let pending=Promise.resolve();async function publish(extra={}){let payload={'private/state':JSON.stringify(S),...extra};for(let t of [0,1])payload['views/t'+t]=JSON.stringify(view(S,Q,t,now()));await update(ref(db,base),payload);receive(view(S,Q,'host',now()))}
 function enqueue(fn){let r=pending.then(fn);pending=r.catch(fail);return r}
 await publish();onChildAdded(rr('commands'),snap=>enqueue(async()=>{let a=snap.val();if(!a)return;let seats=(await get(rr('seats'))).val()||{};let t=seats.t0?.uid===a.uid?0:seats.t1?.uid===a.uid?1:-1;let prev=JSON.stringify(S),extra={['commands/'+snap.key]:null};try{if(t<0)throw Error('فريق غير مسجل');if(a.seq!==S.seq&&a.op!=='answer')throw Error('انتهت صلاحية الطلب');action(S,Q,t,a,Math.min(now(),a.at/1000));extra['feedback/t'+t]=JSON.stringify({id:snap.key,error:''});}catch(e){S=JSON.parse(prev);if(t>=0)extra['feedback/t'+t]=JSON.stringify({id:snap.key,error:e.message})}try{await publish(extra)}catch(e){S=JSON.parse(prev);throw e}}),fail);
 return a=>enqueue(async()=>{let old=JSON.stringify(S);try{action(S,Q,'host',a,now());await publish()}catch(e){S=JSON.parse(old);throw e}});
 }
 if(!['t0','t1'].includes(seat)||!/^[a-f0-9]{32}$/.test(invite||''))throw Error('استخدم رابط الفريق الذي أرسله المنظم');await set(rr('seats/'+seat),{uid,invite});login.hidden=true;let latest=null;onValue(rr('views/'+seat),x=>{if(x.exists()){latest=JSON.parse(x.val());latest.now=now();receive(latest)}},fail);onValue(rr('feedback/'+seat),x=>{if(x.exists()){let f=JSON.parse(x.val());if(f.error)fail(Error(f.error))}},fail);
 return async a=>{if(!latest)throw Error('بانتظار المنظم');await push(rr('commands'),{...a,uid,seq:latest.seq,at:serverTimestamp()})};
}
