process.env.TZ='Europe/Rome';
const mail=process.env.GMAIL_USER&&process.env.GMAIL_APP_PASSWORD?require('nodemailer').createTransport({service:'gmail',auth:{user:process.env.GMAIL_USER,pass:process.env.GMAIL_APP_PASSWORD}}):null;
const admin=require('firebase-admin');
const fixKey=k=>{const t=String(k).replace(/\\[nr]/g,'\n'),m=t.match(/BEGIN[ A-Z]*PRIVATE KEY[^A-Za-z0-9+\/=]*([\s\S]*?)[^A-Za-z0-9+\/=]*END[ A-Z]*PRIVATE KEY/);if(!m)return k;const body=m[1].replace(/[^A-Za-z0-9+\/=]/g,'');return '-----BEGIN PRIVATE KEY-----\n'+body.match(/.{1,64}/g).join('\n')+'\n-----END PRIVATE KEY-----\n'};
const loadSA=raw=>{let sa;try{sa=JSON.parse(raw)}catch(e){const fixed=raw.replace(/("private_key"\s*:\s*")([\s\S]*?)("\s*,\s*"client_email")/,(m,x,y,z)=>x+y.replace(/\r?\n/g,'\\n')+z);sa=JSON.parse(fixed)}if(sa.private_key)sa.private_key=fixKey(sa.private_key);return sa};
console.log('notify.js versione 3');
try{const raw=process.env.FIREBASE_SERVICE_ACCOUNT||'';console.log('Segreto: caratteri',raw.length,'| righe',raw.split('\n').length,'| inizia con',JSON.stringify(raw.slice(0,22)),'| finisce con',JSON.stringify(raw.slice(-3)));
 const sa=loadSA(raw),pk=sa.private_key||'',body=pk.replace(/-----[A-Z ]+-----|\s/g,'');
 console.log('Campi trovati:',Object.keys(sa).join(', '));
 console.log('Chiave: lunghezza',body.length,'(attesa circa 1624) | inizio:',/^[-A-Z ]+$/.test(pk.slice(0,27))?JSON.stringify(pk.slice(0,27)):'(non è un\'intestazione)','| fine:',/END PRIVATE KEY/.test(pk.slice(-30))?JSON.stringify(pk.slice(-30)):'(non è una chiusura)','| caratteri non validi:',(pk.replace(/-----[A-Z ]+-----/g,'').match(/[^A-Za-z0-9+\/=\s]/g)||[]).length);
 try{require('crypto').createPrivateKey(pk);console.log('Chiave privata: valida')}catch(e){console.log('ATTENZIONE: la chiave privata è danneggiata o incompleta ('+e.message+')')}}
catch(e){console.log('ATTENZIONE: il segreto FIREBASE_SERVICE_ACCOUNT non è un JSON valido:',e.message)}
admin.initializeApp({credential:admin.credential.cert(loadSA(process.env.FIREBASE_SERVICE_ACCOUNT))});
const db=admin.firestore(),hr=new Date().getHours(),offCache={};
const offOf=async uid=>{if(offCache[uid])return offCache[uid];let r=[];try{const d=await db.collection('users').doc(uid).get();if(d.exists)r=d.data().off||[]}catch{}offCache[uid]=r;return r};
if((hr<7||hr>=22)&&!process.env.FORCE&&!process.env.TEST){console.log('Fuori orario: nessun invio');process.exit(0)}
const days=d=>Math.ceil((new Date(d.length>10?d:d+'T00:00')-Date.now())/864e5);
const iso=d=>d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0')+'-'+String(d.getDate()).padStart(2,'0');
const nextOcc=d=>{const[,m,dd]=d.slice(0,10).split('-').map(Number),now=new Date(),mk=Y=>{const x=new Date(Y,m-1,dd);return m===2&&dd===29&&x.getMonth()!==1?new Date(Y,1,28):x},t0=new Date(now.getFullYear(),now.getMonth(),now.getDate());let c=mk(now.getFullYear());if(c<t0)c=mk(now.getFullYear()+1);return iso(c)};
const fmt=d=>new Date(d.length>10?d:d+'T12:00').toLocaleDateString('it-IT',{day:'numeric',month:'short',year:'numeric'});
const STD={salute:'🩺',manut:'🛠️',giar:'🌿',gar:'🧰'};
const secB=i=>i.sec||(i.k==='Vaccino'?'vaccini':i.k==='Visita pediatrica'?'visite':'scuola');

const mondayIso=d=>{const x=new Date(d.getFullYear(),d.getMonth(),d.getDate());x.setDate(x.getDate()-((x.getDay()+6)%7));return iso(x)};
function digestLines(items,hid,off){const now=new Date(),td=iso(now),wd=(now.getDay()+6)%7,wk=mondayIso(now),L=[],ok=m=>!off.includes(m)&&!hid.includes(m),veh=Object.fromEntries(items.filter(i=>i.m==='veic').map(v=>[v.id,v.t]));
  if(ok('turni'))items.filter(i=>i.m==='turni'&&i.d===td).forEach(i=>L.push('🕒 Turno'+(i.who?' · '+i.who:'')+(i.t?': '+i.t:'')));
  if(ok('agenda'))items.filter(i=>i.m==='agenda'&&(i.d||'').startsWith(td)).sort((a,b)=>a.d.localeCompare(b.d)).forEach(i=>L.push('📅 '+(i.d.length>10?i.d.slice(11,16)+' ':'')+(i.t||'')));
  if(ok('bimbi'))items.filter(i=>i.m==='bimbi'&&secB(i)!=='vaccini'&&i.d===td).forEach(i=>L.push('🧒 '+(i.t||i.k||'')+(i.h?' alle '+i.h:'')+(i.who?' · '+i.who:'')));
  if(ok('comp'))items.filter(i=>i.m==='comp'&&i.d&&nextOcc(i.d)===td).forEach(i=>L.push('🎂 '+(i.t||'')));
  if(ok('menu')){const pr=items.find(i=>i.m==='menu'&&i.wk===wk&&i.day===wd&&i.meal==='Pranzo'),ce=items.find(i=>i.m==='menu'&&i.wk===wk&&i.day===wd&&i.meal==='Cena');if(pr||ce)L.push('🍽️ '+[pr&&'Pranzo: '+pr.t,ce&&'Cena: '+ce.t].filter(Boolean).join(' · '))}
  const SC=[];items.forEach(i=>{if(i.done||!i.d)return;let mm=i.m,t=null;if(i.m==='vsc'){mm='veic';t='🚗 '+(veh[i.veh]?veh[i.veh]+' · ':'')+(i.k||'')}else if(i.m==='doc')t='🪪 '+(i.k||'')+(i.who?' · '+i.who:'');else if(i.m==='bimbi'&&secB(i)==='vaccini')t='💉 '+(i.t||'Vaccino');else if(STD[i.m])t=STD[i.m]+' '+(i.t||i.k||i.who||'');else if(i.m==='disp')t='🥫 '+(i.t||'');else if(i.m==='srec'){mm='spese';t='🔁 '+(i.t||'')}if(!t||!ok(mm))return;const n=days(i.d);if(n!==null&&n<=7)SC.push({n,t})});
  SC.sort((a,b)=>a.n-b.n);if(SC.length)L.push('⏳ In scadenza: '+SC.slice(0,4).map(x=>x.t+(x.n<0?' (scaduto)':x.n===0?' (oggi)':' ('+x.n+' g)')).join(', ')+(SC.length>4?' e altre '+(SC.length-4):''));
  return L}
async function digests(f,items,hid,sent,ts){const td=iso(new Date()),hrN=new Date().getHours();let ms;try{ms=await f.collection('members').listDocuments()}catch{return}
  for(const m of ms){const uid=m.id,key='dg:'+uid+':'+td;if(sent[key])continue;let ud={};try{const d=await db.collection('users').doc(uid).get();ud=d.exists?d.data():{}}catch{}
    if(!ud.digest||hrN<(ud.dh||8))continue;const L=digestLines(items,hid,ud.off||[]);if(!L.length){sent[key]=1;continue}
    const title='☀️ Buongiorno! Oggi in famiglia',body=L.join('\n');let ok=false;
    for(const d of ts.docs){if(d.data().uid!==uid)continue;try{await admin.messaging().send({token:d.data().token,data:{title,body,tag:'dg'+td},webpush:{headers:{Urgency:'high',TTL:'43200'}}});ok=true}catch(e){console.log('Errore riepilogo',e.code||e.message)}}
    if(mail){try{const u=await admin.auth().getUser(uid);if(u.email){await mail.sendMail({from:'Casa Nostra <'+process.env.GMAIL_USER+'>',to:u.email,subject:title,text:body+'\n\n— Casa Nostra'});ok=true}}catch(e){console.log('Errore email riepilogo',e.message)}}
    if(ok){sent[key]=1;console.log('Riepilogo inviato a',uid)}}}
(async()=>{
 for(const f of await db.collection('families').listDocuments()){
  const [is,ts,cs,ss]=await Promise.all([f.collection('items').get(),f.collection('tokens').get(),f.collection('cfg').doc('main').get(),f.collection('cfg').doc('sent').get()]);
  console.log('Famiglia',f.id,'| voci',is.size,'| dispositivi con notifiche',ts.size,'| email',mail?'attiva':'non configurata');
  if(process.env.TEST){let ok=0;for(const d of ts.docs){try{await admin.messaging().send({token:d.data().token,data:{title:'🔔 Prova Casa Nostra',body:'Se leggi questo, le notifiche funzionano!',tag:'test'+Date.now()}});ok++}catch(e){console.log('Errore invio prova:',e.code||e.message)}}
   console.log('Prova push inviata a',ok,'di',ts.size,'dispositivi');
   if(mail){try{const ms=await f.collection('members').listDocuments(),us=await admin.auth().getUsers(ms.map(d=>({uid:d.id}))),bcc=us.users.map(u=>u.email).filter(Boolean);await mail.sendMail({from:'Casa Nostra <'+process.env.GMAIL_USER+'>',to:process.env.GMAIL_USER,bcc:bcc.join(','),subject:'🔔 Prova Casa Nostra',text:'Se leggi questa email, le notifiche per email funzionano.'});console.log('Prova email inviata a',bcc.length)}catch(e){console.log('Errore email:',e.message)}}
   continue}
  if(ts.empty&&!mail)continue;
  const items=is.docs.map(d=>({id:d.id,...d.data()})),hid=(cs.data()||{}).hidden||[],sent=ss.exists?ss.data():{},out=[];
  const veh=Object.fromEntries(items.filter(i=>i.m==='veic').map(v=>[v.id,v.t]));
  let cm='';const add=(k,title,body)=>{if(!sent[k]){sent[k]=1;out.push({title,body,k,m:cm})}};
  const dl=(i,t,w,per=7,th=[5,15,30])=>{const n=days(i.d);if(n===null)return;
   const b=n<0?(w?'⚠️ Scaduto da '+(-n)+' giorni: aggiorna la scadenza':'⚠️ È scaduto!'):n===0?'⏰ Scade oggi!':'Scade tra '+n+' giorni ('+fmt(i.d)+')';
   if(w){if(n>w)return;add(i.id+':'+i.d+':'+(n===0?'z':Math.floor((w-n)/per)),t,b)}
   else{if(n>th[th.length-1])return;add(i.id+':'+i.d+':'+(n<=0?0:th.find(x=>n<=x)),t,b)}};
  for(const i of items){
   if(i.done||!i.d||hid.includes(i.m==='vsc'?'veic':i.m))continue;
   cm=i.m==='vsc'?'veic':i.m==='srec'?'spese':i.m;
   if(i.m==='doc')dl(i,'🪪 '+i.k+(i.who?' · '+i.who:''),180,30);
   else if(i.m==='vsc')dl(i,'🚗 '+(veh[i.veh]?veh[i.veh]+' · ':'')+i.k,30);
   else if(i.m==='comp'){const no=nextOcc(i.d),n=days(no);if(n!==null&&n<=7){const age=(!i.noyr&&/^\d{4}/.test(i.d))?(+no.slice(0,4)-(+i.d.slice(0,4))):0;add(i.id+':'+no+':'+(n<=0?0:n<=1?1:7),'🎂 '+(i.t||'')+(age>0?' · '+age+' anni':''),n===0?'🎉 Oggi!':n===1?'Domani!':'Tra '+n+' giorni ('+fmt(no)+')')}}
   else if(i.m==='srec')dl(i,'🔁 '+(i.t||'')+(i.amt?' · '+i.amt+' €':''),0,7,[1,3]);
   else if(i.m==='disp')dl(i,'🥫 '+(i.t||'Prodotto'),0,7,[3,7]);
   else if(STD[i.m])dl(i,STD[i.m]+' '+(i.t||i.k||i.who),0);
   else if(i.m==='bimbi'){const t='🧒 '+(i.t||i.k||'')+(i.who?' · '+i.who:'');
    if(secB(i)==='vaccini')dl(i,'💉 '+(i.t||'Vaccino')+(i.who?' · '+i.who:''),90,14);
    else{const dd=Math.round((new Date(i.d+'T00:00').setHours(0,0,0,0)-new Date().setHours(0,0,0,0))/864e5),k=i.id+':'+i.d+':b',w=(i.h?' alle '+i.h:'')+' — '+fmt(i.d);
     if(dd<=3&&dd>=2&&hr>=9)add(k+'3',t,'Tra '+dd+' giorni'+w);
     if(dd===1&&hr>=9)add(k+'1',t,'Domani'+w)}}
   else if(i.m==='turni'||i.m==='agenda'){const ev=new Date(i.d.length>10?i.d:i.d+'T00:00'),dd=Math.round((new Date(ev).setHours(0,0,0,0)-new Date().setHours(0,0,0,0))/864e5),ti=i.m==='turni'?'🕒 Turno'+(i.who?' · '+i.who:'')+(i.t?' '+i.t:''):'📅 '+i.t,k=i.id+':'+i.d+':p';
    if(dd===1&&hr>=10&&hr<20)add(k+'1',ti,'Domani — '+fmt(i.d));
    if(dd===1&&hr>=20)add(k+'2',ti,'Promemoria serale: domani — '+fmt(i.d));
    if(dd===0&&(i.m==='turni'||ev>Date.now())&&!sent[k+'1']&&!sent[k+'2'])add(k+'0',ti,'Oggi — '+fmt(i.d))}
  }
  const ids=new Set(items.map(i=>i.id));for(const k of Object.keys(sent)){if(k.startsWith('dg:')){if(!k.endsWith(iso(new Date())))delete sent[k]}else if(!ids.has(k.split(':')[0]))delete sent[k]}
  if(out.length){
   let ok=false;
   if(mail){try{const ms=await f.collection('members').listDocuments(),us=await admin.auth().getUsers(ms.map(d=>({uid:d.id})));let sn=0;for(const u of us.users){if(!u.email)continue;const off=await offOf(u.uid),mine=out.filter(o=>!off.includes(o.m));if(!mine.length)continue;await mail.sendMail({from:'Casa Nostra <'+process.env.GMAIL_USER+'>',to:u.email,subject:'🏠 Casa Nostra: '+mine.length+' promemoria',text:mine.map(o=>o.title+'\n   '+o.body).join('\n\n')+'\n\n— Casa Nostra'});sn++}if(sn){ok=true;console.log('Email inviate a',sn,'persone')}}catch(e){console.log('Errore email',e.message)}}
   const toks=[];for(const d of ts.docs){const u=d.data().uid;toks.push({ref:d.ref,token:d.data().token,off:u?await offOf(u):[]})}
   for(const o of out)for(const t of toks){if(t.off.includes(o.m))continue;try{await admin.messaging().send({token:t.token,data:{title:o.title,body:o.body,tag:o.k},webpush:{headers:{Urgency:'high',TTL:'86400'}}});ok=true;console.log('Inviata:',o.title)}catch(e){console.log('Errore invio',e.code);if(/not-registered|invalid-argument|invalid-registration/.test(e.code||''))await t.ref.delete().catch(()=>{})}}
   if(!ok)out.forEach(o=>delete sent[o.k]);
  }
  await digests(f,items,hid,sent,ts);
  await f.collection('cfg').doc('sent').set(sent);
 }
})().catch(e=>{console.error(e);process.exit(1)});
