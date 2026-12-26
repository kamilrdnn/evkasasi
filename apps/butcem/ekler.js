// ================= EKLER: yedek, kilit, raporlar, uyarılar, borç defteri, net değer, dövizle gider =================
// Bu dosya hesap.js'in içine (IIFE sonuna) eklenir; pad/num/tl2/E/mkModal/MH/BTN1/BTN2/accOf/balOf/debtOf/NAT/LN... buradan görünür.
const EKI='w-full px-3.5 py-2.5 rounded-xl bg-slate-50 dark:bg-[#1E293B] border border-slate-200 dark:border-slate-700 text-sm text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-emerald-500/40';
const EKL='block text-xs font-medium text-slate-500 mb-1';
const EKC='rounded-2xl p-4 bg-white dark:bg-[#0F172A] border border-slate-200/80 dark:border-slate-800 shadow-sm';
const CAP=()=>{try{return NAT()&&Capacitor.Plugins||{}}catch(e){return{}}};
const fmtD=ts=>ts?new Date(ts).toLocaleString('tr-TR',{day:'numeric',month:'long',hour:'2-digit',minute:'2-digit'}):'hiç';
const ekModal=(title,html,wide)=>{mkModal('ek-modal',wide!==false);$('ek-modal-in').innerHTML=MH(title,'ek-modal')+html;if(W.lucide)lucide.createIcons();openModal('ek-modal');};
let skipLockUntil=0;
const noLock=()=>{skipLockUntil=Date.now()+180000;};

// ---------- dosya paylaş / indir ----------
async function saveOut(name,text,mime){
  const P=CAP();noLock();
  if(P.Filesystem&&P.Share){
    try{
      const r=await P.Filesystem.writeFile({path:name,data:text,directory:'CACHE',encoding:'utf8'});
      await P.Share.share({title:name,url:r.uri,dialogTitle:'Kaydet ya da gönder'});
      return 'ok';
    }catch(e){if(/cancel|iptal|dismiss/i.test(String(e&&(e.message||e))))return 'iptal';}
  }
  if(!NAT()){
    const a=document.createElement('a');a.href=URL.createObjectURL(new Blob([text],{type:mime||'text/plain'}));a.download=name;document.body.appendChild(a);a.click();
    setTimeout(()=>{URL.revokeObjectURL(a.href);a.remove();},1500);return 'ok';
  }
  return 'metin';
}

// ---------- yedek ----------
function idbAll(){return idb().then(d=>new Promise(ok=>{const out={},st=d.transaction('f').objectStore('f'),q=st.openCursor();
  q.onsuccess=()=>{const c=q.result;if(c){out[c.key]=c.value;c.continue();}else ok(out);};q.onerror=()=>ok(out);})).catch(()=>({}));}
async function buildBackup(withRc){
  const st=JSON.parse(JSON.stringify(state));delete st.lock;
  const o={app:'butcem',v:2,at:Date.now(),state:st};
  if(withRc){const all=await idbAll(),ids=new Set(state.transactions.filter(t=>t.receipt).map(t=>String(t.id))),r={};
    for(const k in all)if(ids.has(String(k)))r[k]=all[k];o.receipts=r;}
  return o;
}
async function restoreObj(o){
  let st=o,rc=null;
  if(o&&o.app==='butcem'&&o.state){st=o.state;rc=o.receipts||null;}
  if(!st||!Array.isArray(st.transactions)||!Array.isArray(st.fixedBills))throw new Error('gecersiz');
  const keepLock=state.lock;st=normState(JSON.parse(JSON.stringify(st)));delete st.lock;if(keepLock)st.lock=keepLock;
  if(rc)for(const k in rc){const id=isNaN(+k)?k:+k;await rcPut(id,rc[k]);}
  state=st;saveState();renderAll();
  return {tx:st.transactions.length,rc:rc?Object.keys(rc).length:0};
}
W.bkDo=async function(){
  const b=$('bk-do');if(b)b.disabled=true;
  try{
    const o=await buildBackup(true),name='butcem_yedek_'+todayStr()+'.json',txt=JSON.stringify(o);
    const r=await saveOut(name,txt,'application/json');
    if(r==='ok'){state.bk=Object.assign(state.bk||{},{last:Date.now()});saveState();showToast('Yedek hazır');secDraw();}
    else if(r==='metin'){const o2=await buildBackup(false);const t=$('bk-text');if(t){t.value=JSON.stringify(o2);t.classList.remove('hidden');}showToast('Dosya paylaşılamadı. Metni kopyalayıp not defterine kaydet (fişler dahil değil).');}
  }catch(e){showToast('Yedek alınamadı');}
  if(b)b.disabled=false;
};
W.bkCopy=async function(){
  const t=$('bk-text');if(!t)return;if(!t.value){const o=await buildBackup(false);t.value=JSON.stringify(o);}
  t.classList.remove('hidden');
  try{await navigator.clipboard.writeText(t.value);showToast('Kopyalandı');state.bk=Object.assign(state.bk||{},{last:Date.now()});saveState();}catch(e){t.select();try{document.execCommand('copy');showToast('Kopyalandı');}catch(_){showToast('Metni elle seçip kopyala');}}
};
W.bkPickFile=function(inp){
  const f=inp.files&&inp.files[0];if(!f)return;const rd=new FileReader();
  rd.onload=async()=>{try{const r=await restoreObj(JSON.parse(rd.result));closeModal('ek-modal');showToast('Geri yüklendi: '+r.tx+' işlem'+(r.rc?', '+r.rc+' fiş':''));}catch(e){showToast('Bu dosya geçerli bir yedek değil');}};
  rd.onerror=()=>showToast('Dosya okunamadı');rd.readAsText(f);inp.value='';
};
W.bkTextGo=function(){const t=$('bk-text');t.classList.remove('hidden');if(t.value)bkFromText();else showToast('Önce yedek metnini yapıştır');};
W.cpGo=function(){const t=$('cp-t');t.select();try{document.execCommand('copy');showToast('Kopyalandı');}catch(e){}};
W.bkFromText=async function(){
  try{const r=await restoreObj(JSON.parse($('bk-text').value));closeModal('ek-modal');showToast('Geri yüklendi: '+r.tx+' işlem');}catch(e){showToast('Bu metin geçerli bir yedek değil');}
};
async function bkNotif(ask){
  const L=LN();if(!L)return;
  try{
    await L.cancel({notifications:[{id:902}]});
    const b=state.bk||{};if(!b.weekly)return;
    let p=(await L.checkPermissions()).display;if(p!=='granted'&&ask)p=(await L.requestPermissions()).display;
    if(p!=='granted')return;
    try{await L.createChannel({id:'odeme',name:'Ödeme hatırlatmaları',description:'Otomatik gelir ve gider günleri',importance:4,visibility:1});}catch(e){}
    await L.schedule({notifications:[{id:902,title:'Yedek zamanı 💾',body:'Haftalık yedeğini almayı unutma. Bütçem → Güvenlik ve yedek bölümünden tek dokunuşla paylaşabilirsin.',smallIcon:'ic_stat_kasa',iconColor:'#10B981',channelId:'odeme',schedule:{on:{weekday:1,hour:11,minute:0},allowWhileIdle:true}}]});
  }catch(e){}
}
W.bkWeekly=function(on){state.bk=Object.assign(state.bk||{},{weekly:!!on});saveState();bkNotif(true);if(on&&!NAT())showToast('Hatırlatma yalnızca telefon uygulamasında bildirim olarak gelir');};

// ---------- uygulama kilidi ----------
const lockOn=()=>!!(state.lock&&state.lock.on&&state.lock.hash);
async function hashPin(pin,salt){
  const s=salt+':'+pin;
  try{const b=await crypto.subtle.digest('SHA-256',new TextEncoder().encode(s));return [...new Uint8Array(b)].map(x=>x.toString(16).padStart(2,'0')).join('');}
  catch(e){let h=5381;for(let i=0;i<s.length;i++)h=((h<<5)+h+s.charCodeAt(i))|0;return 'f'+h;}
}
let lockPin='',lockFail=0,lockWait=0,lockShown=false,lockResetArm=false;
function lockEl(){
  let el=$('lock-screen');
  if(!el){el=document.createElement('div');el.id='lock-screen';el.className='fixed inset-0 z-[100] hidden flex-col items-center justify-center bg-slate-950 text-white p-6';document.body.appendChild(el);}
  return el;
}
function lockDraw(msg){
  const el=lockEl(),n=(state.lock&&state.lock.len)||4,dots=Array.from({length:n},(_,i)=>`<span class="w-3.5 h-3.5 rounded-full ${i<lockPin.length?'bg-emerald-400':'bg-slate-700'}"></span>`).join('');
  const key=k=>`<button type="button" onclick="lockKey('${k}')" class="h-16 rounded-2xl bg-slate-800/80 active:bg-slate-700 text-2xl font-semibold">${k}</button>`;
  const bio=!!(state.lock&&state.lock.bio&&CAP().Biyometri);
  el.innerHTML=`<div class="w-full max-w-xs text-center"><div class="mx-auto w-14 h-14 rounded-2xl bg-emerald-500/15 text-emerald-400 flex items-center justify-center mb-4"><i data-lucide="lock" class="w-7 h-7"></i></div>
    <h2 class="text-lg font-bold">Bütçem kilitli</h2><p class="text-xs text-slate-400 mt-1 min-h-[1rem]">${E(msg||'PIN kodunu gir')}</p>
    <div class="flex justify-center gap-3 my-6">${dots}</div>
    <div class="grid grid-cols-3 gap-3">${['1','2','3','4','5','6','7','8','9'].map(key).join('')}
      ${bio?`<button type="button" onclick="lockBio()" class="h-16 rounded-2xl bg-slate-800/80 active:bg-slate-700 flex items-center justify-center"><i data-lucide="fingerprint" class="w-7 h-7 text-emerald-400"></i></button>`:'<span></span>'}${key('0')}
      <button type="button" onclick="lockKey('<')" class="h-16 rounded-2xl bg-slate-800/80 active:bg-slate-700 flex items-center justify-center"><i data-lucide="delete" class="w-6 h-6"></i></button></div>
    <button type="button" onclick="lockForgot(this)" class="mt-6 text-xs text-slate-500 underline">PIN'i unuttum</button></div>`;
  if(W.lucide)lucide.createIcons();
}
function lockShow(msg){
  if(!lockOn())return;
  lockPin='';lockResetArm=false;const el=lockEl();el.classList.remove('hidden');el.classList.add('flex');lockShown=true;lockDraw(msg);
  document.documentElement.style.overflow='hidden';
  if(state.lock.bio&&CAP().Biyometri)setTimeout(lockBio,350);
}
function lockHide(){const el=$('lock-screen');if(el){el.classList.add('hidden');el.classList.remove('flex');}lockShown=false;lockPin='';document.documentElement.style.overflow='';}
W.lockKey=async function(k){
  if(Date.now()<lockWait)return lockDraw('Çok fazla deneme. '+Math.ceil((lockWait-Date.now())/1000)+' sn bekle');
  if(k==='<')lockPin=lockPin.slice(0,-1);else if(lockPin.length<((state.lock&&state.lock.len)||4))lockPin+=k;
  lockDraw();
  const n=(state.lock&&state.lock.len)||4;
  if(lockPin.length===n){
    const h=await hashPin(lockPin,state.lock.salt);
    if(h===state.lock.hash){lockFail=0;lockHide();}
    else{lockFail++;lockPin='';if(lockFail>=5){lockWait=Date.now()+30000;lockFail=0;lockDraw('Çok fazla deneme. 30 sn bekle');}else lockDraw('PIN yanlış ('+lockFail+'/5)');}
  }
};
W.lockBio=async function(){
  const B=CAP().Biyometri;if(!B)return;
  try{noLock();const r=await B.sor({baslik:'Bütçem',altBaslik:'Kilidi açmak için doğrula'});if(r&&r.ok){lockFail=0;lockHide();}}catch(e){}
};
W.lockForgot=function(btn){
  if(!lockResetArm){lockResetArm=true;btn.className='mt-6 text-xs text-rose-400 font-semibold underline';btn.textContent='Tüm veri silinip kilit kalkar. Yedeğin yoksa geri gelmez. Onaylıyorsan tekrar dokun';return;}
  try{localStorage.removeItem('butcem_v3');}catch(e){}
  try{indexedDB.deleteDatabase('butcem_fis');}catch(e){}
  location.reload();
};
document.addEventListener('visibilitychange',()=>{
  if(!lockOn())return;
  if(document.hidden){W._ekHideAt=Date.now();}
  else if(W._ekHideAt&&Date.now()-W._ekHideAt>20000&&Date.now()>skipLockUntil&&!lockShown){lockShow();}
});
W.lockSetup=function(){
  ekModal('PIN belirle',`<div class="space-y-3"><div><label class="${EKL}">Yeni PIN (4-6 rakam)</label><input id="lk-a" type="password" inputmode="numeric" maxlength="6" autocomplete="off" class="${EKI}"></div>
  <div><label class="${EKL}">PIN'i tekrar yaz</label><input id="lk-b" type="password" inputmode="numeric" maxlength="6" autocomplete="off" class="${EKI}"></div>
  <p class="text-[11px] text-slate-500">PIN'i unutursan uygulamadaki veri silinerek açılabilir. Bu yüzden düzenli yedek al.</p>
  <button type="button" onclick="lockSave()" class="${BTN1}">Kilidi aç</button></div>`,false);
};
W.lockSave=async function(){
  const a=val('lk-a'),b=val('lk-b');
  if(!/^\d{4,6}$/.test(a))return showToast('PIN 4 ile 6 rakam olmalı');
  if(a!==b)return showToast('İki PIN aynı değil');
  const salt=String(nid());
  state.lock=Object.assign(state.lock||{},{on:true,salt,len:a.length,hash:await hashPin(a,salt)});
  saveState();showToast('Kilit açıldı');secOpen();
};
W.lockOff=async function(){
  const p=val('lk-cur');const h=await hashPin(p,state.lock.salt);
  if(h!==state.lock.hash)return showToast('PIN yanlış');
  delete state.lock;saveState();showToast('Kilit kapatıldı');secOpen();
};
W.lockBioToggle=async function(on){
  const B=CAP().Biyometri;if(!B)return;
  if(on){try{noLock();const v=await B.uygun();if(!(v&&v.uygun)){showToast('Telefonda kayıtlı parmak izi/yüz yok');secOpen();return;}const r=await B.sor({baslik:'Bütçem',altBaslik:'Parmak izini onayla'});if(!(r&&r.ok)){secOpen();return;}}catch(e){secOpen();return;}}
  state.lock.bio=!!on;saveState();secOpen();
};
W.lockAskCur=function(){
  ekModal('Kilidi kapat',`<div class="space-y-3"><div><label class="${EKL}">Mevcut PIN</label><input id="lk-cur" type="password" inputmode="numeric" maxlength="6" class="${EKI}"></div><button type="button" onclick="lockOff()" class="${BTN1}">Kilidi kapat</button></div>`,false);
};

// ---------- Güvenlik ve yedek ekranı ----------
async function secOpen(){
  const smsHtml=await smsSection();
  const lk=lockOn(),bkd=state.bk||{},days=bkd.last?Math.floor((Date.now()-bkd.last)/86400000):null;
  const hasBio=!!CAP().Biyometri;
  const old=bkd.last&&days>=7||!bkd.last&&state.transactions.length>0;
  ekModal('Güvenlik ve yedek',`<div class="space-y-5">
   <div class="${EKC} space-y-3"><p class="text-sm font-bold text-slate-900 dark:text-white flex items-center gap-2"><i data-lucide="save" class="w-4 h-4 text-emerald-500"></i> Yedek</p>
     <p class="text-xs ${old?'text-amber-600 dark:text-amber-400 font-semibold':'text-slate-500 dark:text-slate-400'}">Son yedek: ${bkd.last?fmtD(bkd.last)+' ('+(days?days+' gün önce':'bugün')+')':'hiç alınmadı'}${old?' · yedek almanın zamanı':''}</p>
     <button id="bk-do" type="button" onclick="bkDo()" class="${BTN1}">Yedeği al ve paylaş (fişler dahil)</button>
     <p class="text-[11px] text-slate-500">Dosyayı Drive, WhatsApp ya da e-posta ile kendine gönderebilirsin. Telefonu değiştirince aşağıdan geri yükle.</p>
     <label class="flex items-center gap-2 text-sm text-slate-700 dark:text-slate-300"><input type="checkbox" ${bkd.weekly?'checked':''} onchange="bkWeekly(this.checked)" class="w-4 h-4 accent-emerald-500"> Her pazar yedek hatırlat</label>
     <div class="grid grid-cols-2 gap-2"><label class="${BTN2} text-center cursor-pointer" onclick="noLock()">Dosyadan geri yükle<input type="file" accept=".json,.txt,application/json,text/plain" class="hidden" onchange="bkPickFile(this)"></label><button type="button" onclick="bkCopy()" class="${BTN2}">Metin olarak kopyala</button></div>
     <textarea id="bk-text" rows="4" class="${EKI} text-xs hidden" placeholder="Yedek metni burada görünür. Geri yüklemek için buraya yapıştır"></textarea>
     <button type="button" onclick="bkTextGo()" class="${BTN2} w-full">Yapıştırılan metinden geri yükle</button></div>
   <div class="${EKC} space-y-3"><p class="text-sm font-bold text-slate-900 dark:text-white flex items-center gap-2"><i data-lucide="lock" class="w-4 h-4 text-emerald-500"></i> Uygulama kilidi</p>
     <p class="text-xs text-slate-500 dark:text-slate-400">${lk?'Kilit açık. Uygulama açılırken ve 20 saniyeden uzun arka planda kaldıktan sonra PIN sorulur.':'Kilit kapalı. PIN koyarsan uygulamayı başkası açamaz.'}</p>
     ${lk?`<label class="flex items-center gap-2 text-sm text-slate-700 dark:text-slate-300 ${hasBio?'':'opacity-50'}"><input type="checkbox" ${state.lock.bio?'checked':''} ${hasBio?'':'disabled'} onchange="lockBioToggle(this.checked)" class="w-4 h-4 accent-emerald-500"> Parmak izi / yüz ile aç${hasBio?'':' (bu sürümde yok)'}</label>
     <div class="grid grid-cols-2 gap-2"><button type="button" onclick="lockSetup()" class="${BTN2}">PIN değiştir</button><button type="button" onclick="lockAskCur()" class="${BTN2}">Kilidi kapat</button></div>`
     :`<button type="button" onclick="lockSetup()" class="${BTN1}">PIN belirle</button>`}</div>
   ${smsHtml}
  </div>`);
}
W.secOpen=secOpen;W.noLock=noLock;

// ---------- raporlar ----------
const mkey=t=>txMonth(t);
const curYM=()=>todayStr().slice(0,7);
function ymAdd(ym,k){const [y,m]=ym.split('-').map(Number),d=new Date(y,m-1+k,1);return d.getFullYear()+'-'+pad(d.getMonth()+1);}
function ymLbl(ym){const [y,m]=ym.split('-').map(Number);return MAYLAR[m-1]+' '+y;}
function catSums(ym){const o={};for(const t of state.transactions)if(t.type==='gider'&&mkey(t)===ym)o[t.category||'Diğer']=(o[t.category||'Diğer']||0)+t.amount;return o;}
const PAL=['#10B981','#3B82F6','#F59E0B','#8B5CF6','#EF4444','#14B8A6','#EC4899','#64748B'];
let repChart=null;
function repOpen(){
  const cur=curYM(),prev=ymAdd(cur,-1),a=catSums(cur),b=catSums(prev);
  const cats=[...new Set([...Object.keys(a),...Object.keys(b)])].sort((x,y)=>(a[y]||0)-(a[x]||0));
  const sa=Object.values(a).reduce((s,x)=>s+x,0),sb=Object.values(b).reduce((s,x)=>s+x,0);
  const inc=ym=>state.transactions.filter(t=>t.type==='gelir'&&mkey(t)===ym).reduce((s,t)=>s+t.amount,0);
  const dl=(x,y)=>y>0?Math.round((x-y)/y*100):(x>0?100:0);
  const pill=(x,y)=>{const d=dl(x,y);if(!x&&!y)return '<span class="text-slate-400">–</span>';return `<span class="${d>0?'text-rose-500':d<0?'text-emerald-500':'text-slate-400'} font-semibold">${d>0?'▲':d<0?'▼':'='} %${Math.abs(d)}</span>`;};
  const rows=cats.map(c=>`<tr class="border-t border-slate-100 dark:border-slate-800"><td class="py-2 pr-2 text-slate-800 dark:text-slate-200">${E(c)}</td><td class="py-2 text-right money-val">${tl2(a[c]||0)}</td><td class="py-2 text-right text-slate-500 money-val">${tl2(b[c]||0)}</td><td class="py-2 text-right text-xs">${pill(a[c]||0,b[c]||0)}</td></tr>`).join('');
  ekModal('Raporlar',`<div class="space-y-5">
   <div class="grid grid-cols-3 gap-2 text-center">
     <div class="${EKC} !p-3"><p class="text-[10px] uppercase text-slate-400">Bu ay gider</p><p class="text-sm font-bold money-val text-slate-900 dark:text-white">${tl2(sa)}</p></div>
     <div class="${EKC} !p-3"><p class="text-[10px] uppercase text-slate-400">Geçen ay</p><p class="text-sm font-bold money-val text-slate-900 dark:text-white">${tl2(sb)}</p></div>
     <div class="${EKC} !p-3"><p class="text-[10px] uppercase text-slate-400">Fark</p><p class="text-sm font-bold">${pill(sa,sb)}</p></div></div>
   <div class="${EKC} !p-3"><p class="text-xs font-semibold text-slate-500 mb-2">Bu ay gelir ${tl2(inc(cur))} · geçen ay ${tl2(inc(prev))}</p>
     ${cats.length?`<div class="overflow-x-auto"><table class="w-full text-sm"><thead><tr class="text-[10px] uppercase text-slate-400"><th class="text-left font-medium pb-1">Kategori</th><th class="text-right font-medium">${E(ymLbl(cur).split(' ')[0])}</th><th class="text-right font-medium">${E(ymLbl(prev).split(' ')[0])}</th><th class="text-right font-medium">Değişim</th></tr></thead><tbody>${rows}</tbody></table></div>`:'<p class="text-sm text-slate-400 py-3">Henüz gider yok.</p>'}</div>
   <div class="${EKC} !p-3"><p class="text-xs font-semibold text-slate-500 mb-2">Son 6 ay · kategoriye göre gider</p><div style="height:240px"><canvas id="rep-chart"></canvas></div></div>
   <div class="grid grid-cols-2 gap-2"><button type="button" onclick="repCsv()" class="${BTN1}">Excel (CSV) olarak aktar</button><button type="button" onclick="repCsv(true)" class="${BTN2} py-3">Sadece bu ay</button></div></div>`);
  setTimeout(()=>repDraw(),60);
}
function repDraw(){
  const cv=$('rep-chart');if(!cv||!window.Chart)return;if(repChart){try{repChart.destroy();}catch(e){}repChart=null;}
  const cur=curYM(),months=[-5,-4,-3,-2,-1,0].map(k=>ymAdd(cur,k)),sums=months.map(catSums),tot={};
  sums.forEach(s=>{for(const c in s)tot[c]=(tot[c]||0)+s[c];});
  const top=Object.keys(tot).sort((x,y)=>tot[y]-tot[x]),main=top.slice(0,5),rest=top.slice(5);
  const ds=main.map((c,i)=>({label:c,data:sums.map(s=>Math.round(s[c]||0)),backgroundColor:PAL[i],borderRadius:3}));
  if(rest.length)ds.push({label:'Diğer kategoriler',data:sums.map(s=>Math.round(rest.reduce((x,c)=>x+(s[c]||0),0))),backgroundColor:PAL[7],borderRadius:3});
  const dark=document.documentElement.classList.contains('dark'),tc=dark?'#94A3B8':'#64748B';
  repChart=new Chart(cv,{type:'bar',data:{labels:months.map(m=>ymLbl(m).split(' ')[0].slice(0,3)),datasets:ds},options:{responsive:true,maintainAspectRatio:false,
    plugins:{legend:{position:'bottom',labels:{boxWidth:10,color:tc,font:{size:10}}},tooltip:{callbacks:{label:c=>c.dataset.label+': ₺'+Number(c.raw).toLocaleString('tr-TR')}}},
    scales:{x:{stacked:true,ticks:{color:tc},grid:{display:false}},y:{stacked:true,ticks:{color:tc,callback:v=>v>=1000?(v/1000)+'b':v},grid:{color:dark?'#1E293B':'#E2E8F0'}}}}});
}
W.repCsv=async function(onlyMonth){
  const q=x=>'"'+String(x==null?'':x).replace(/"/g,'""')+'"',cm=curYM();
  const rows=state.transactions.filter(t=>!onlyMonth||mkey(t)===cm).slice().sort((a,b)=>a.date<b.date?1:-1).map(t=>{
    const a=accOf(t.accountId),f=accOf(t.fromId),to=accOf(t.toId);
    return [t.date,mkey(t),t.type==='gelir'?'Gelir':t.type==='gider'?'Gider':'Transfer',t.category,t.description,String(t.amount).replace('.',','),t.installments>1?t.currentInstallment+'/'+t.installments:'',a?a.name:(f||to?(f?f.name:'')+' → '+(to?to.name:''):'')].map(q).join(';');});
  const csv='\ufeff'+['Tarih','Hangi ay','Tür','Kategori','Açıklama','Tutar (TL)','Taksit','Kasa'].map(q).join(';')+'\n'+rows.join('\n');
  const r=await saveOut('butcem_'+(onlyMonth?cm:'tum_islemler')+'.csv',csv,'text/csv');
  if(r==='ok')showToast('CSV hazır');else if(r==='metin'){mkModalText('CSV metni',csv);}
};
function mkModalText(title,txt){ekModal(title,`<p class="text-xs text-slate-500 mb-2">Dosya paylaşımı bu sürümde yok. Metni kopyala, bir Excel/not dosyasına yapıştır.</p><textarea id="cp-t" rows="10" class="${EKI} text-xs">${E(txt)}</textarea><button type="button" class="${BTN1} mt-3" onclick="cpGo()">Kopyala</button>`);}

// ---------- uyarılar ----------
function alertList(){
  const out=[],ym=curYM(),spent={};
  state.transactions.filter(t=>t.type==='gider'&&mkey(t)===ym).forEach(t=>{const z=zarfOf(t.category);spent[z]=(spent[z]||0)+t.amount;});
  for(const k in ZARF){if(k==='Birikim')continue;const lim=+state.envelopes[k]||0;if(lim>0){const p=(spent[k]||0)/lim;
    if(p>=1)out.push({key:'z:'+k+':100:'+ym,lvl:2,title:k+' zarfı doldu',body:`Bu ay ${tl2(spent[k])} harcadın, zarf limiti ${tl2(lim)}.`});
    else if(p>=0.8)out.push({key:'z:'+k+':80:'+ym,lvl:1,title:k+' zarfı %'+Math.round(p*100),body:`${tl2(spent[k]||0)} / ${tl2(lim)}. Ay bitmeden dolmak üzere.`});}}
  for(const a of state.accounts){if(a.type!=='kart'||!(+a.limit>0))continue;const d=debtOf(a),p=d/a.limit;
    if(p>=0.8)out.push({key:'c:'+a.id+':'+(p>=1?100:80)+':'+ym,lvl:p>=1?2:1,title:a.name+' limiti %'+Math.round(p*100),body:`Borç ${tl2(d)}, limit ${tl2(a.limit)}. Kalan ${tl2(Math.max(0,a.limit-d))}.`});}
  return out;
}
let alertT=null;
async function alertScan(){
  const L=LN();if(!L)return;const list=alertList(),seen=state.alertSeen=state.alertSeen||{};let changed=false;
  const fresh=list.filter(x=>!seen[x.key]);if(!fresh.length)return;
  try{
    let p=(await L.checkPermissions()).display;if(p!=='granted')p=(await L.requestPermissions()).display;
    fresh.forEach(x=>{seen[x.key]=Date.now();changed=true;});
    if(p==='granted'){
      try{await L.createChannel({id:'odeme',name:'Ödeme hatırlatmaları',description:'Otomatik gelir ve gider günleri',importance:4,visibility:1});}catch(e){}
      await L.schedule({notifications:fresh.slice(0,5).map((x,i)=>({id:800+((Date.now()/1000|0)+i)%100,title:'⚠️ '+x.title,body:x.body,smallIcon:'ic_stat_kasa',iconColor:'#EF4444',channelId:'odeme',schedule:{at:new Date(Date.now()+3000+i*500)}}))});
    }
  }catch(e){}
  // eski ayların kayıtlarını temizle
  const ym=curYM();Object.keys(seen).forEach(k=>{if(!k.endsWith(ym))delete seen[k];});
  if(changed)saveState();
}

// ---------- yaklaşan ödemeler ----------
function nextDate(day,from){const b=from||new Date(),y=b.getFullYear(),m=b.getMonth(),t0=new Date(y,m,b.getDate());
  for(let k=0;k<3;k++){const last=new Date(y,m+k+1,0).getDate(),d=new Date(y,m+k,Math.min(day,last));if(d>=t0)return d;}return null;}
function upcoming(days){
  const out=[],lim=Date.now()+days*86400000,t0=new Date();t0.setHours(0,0,0,0);
  const push=(d,title,sub,amt,kind)=>{if(d&&d.getTime()<=lim)out.push({d,title,sub,amt,kind});};
  for(const r of state.recurring||[]){if(!r.active)continue;const ask=r.ask||!(r.amount>0),a=accOf(r.accountId);
    push(nextDate(r.day),r.name,(r.type==='gelir'?'Gelir':'Ödeme')+(a?' · '+a.name:''),ask?null:r.amount,r.type==='gelir'?'gelir':'gider');}
  for(const b of state.fixedBills||[]){if(b.paid)continue;const m=/\d{1,2}/.exec(String(b.dueDate||''));const day=m?+m[0]:0;if(day>=1&&day<=31)push(nextDate(day),b.name,'Sabit gider',b.amount,'gider');}
  for(const a of state.accounts){if(a.type!=='kart')continue;
    if(a.dueDay>0)push(nextDate(a.dueDay),a.name+' son ödeme','Güncel borç '+tl2(debtOf(a)),null,'kart');
    if(a.closingDay>0)push(nextDate(a.closingDay),a.name+' hesap kesim','Ekstre kesilir',null,'kesim');}
  return out.sort((a,b)=>a.d-b.d);
}
function upOpen(){
  const L=upcoming(30),tod=new Date();tod.setHours(0,0,0,0);
  const when=d=>{const n=Math.round((d-tod)/86400000);return n===0?'Bugün':n===1?'Yarın':n+' gün sonra';};
  const ic={gelir:'text-emerald-500',gider:'text-rose-500',kart:'text-amber-500',kesim:'text-sky-500'};
  ekModal('Yaklaşan ödemeler (30 gün)',L.length?`<div class="space-y-2">${L.map(x=>`<div class="${EKC} !p-3 flex items-center gap-3"><div class="w-12 text-center shrink-0"><p class="text-lg font-bold leading-none ${ic[x.kind]}">${x.d.getDate()}</p><p class="text-[10px] uppercase text-slate-400">${MAYLAR[x.d.getMonth()].slice(0,3)}</p></div>
    <div class="min-w-0 flex-1"><p class="text-sm font-semibold text-slate-900 dark:text-white truncate">${E(x.title)}</p><p class="text-[11px] text-slate-500 truncate">${E(x.sub)} · ${when(x.d)}</p></div>
    <p class="text-sm font-bold money-val ${ic[x.kind]} shrink-0">${x.amt>0?(x.kind==='gelir'?'+':'')+tl2(x.amt):''}</p></div>`).join('')}</div>`
    :'<p class="text-sm text-slate-400 py-4 text-center">30 gün içinde planlı ödeme yok. Otomatik işlemler, sabit giderler ve kart günleri burada görünür.</p>');
}

// ---------- kart gün bildirimleri (tutar yazmaz, güncel borcu uygulamada görürsün) ----------
const _notifPlan=notifPlan;
notifPlan=function(now){
  const out=_notifPlan(now);now=now||Date.now();const n=nf(),hr=Number.isInteger(n.hour)?n.hour:9,base=new Date();
  const add=(y,mo,d,title,body)=>{const at=new Date(y,mo,d,hr,0,0);if(at.getTime()>now+30000)out.push({at,title,body});};
  for(const a of state.accounts||[]){if(a.type!=='kart')continue;
    for(const [day,kind] of [[a.dueDay,'due'],[a.closingDay,'cut']]){if(!(day>0))continue;
      for(let k=0;k<3;k++){const y=new Date(base.getFullYear(),base.getMonth()+k,1),last=new Date(y.getFullYear(),y.getMonth()+1,0).getDate(),d=Math.min(day,last);
        if(kind==='due'){if(n.before)add(y.getFullYear(),y.getMonth(),d-1,'Yarın kart son ödeme 💳',`${a.name} son ödeme günü yarın. Güncel borcu uygulamadan kontrol et.`);if(n.same)add(y.getFullYear(),y.getMonth(),d,'Bugün kart son ödeme günü 💳',`${a.name} için son ödeme günü bugün.`);}
        else if(n.same)add(y.getFullYear(),y.getMonth(),d,'Hesap kesim günü 🧾',`${a.name} hesap kesim günü. Ekstreyi bankanla karşılaştırıp «Bankayla eşitle» yapabilirsin.`);}}}
  return out.sort((x,y)=>x.at-y.at);
};

// ---------- borç / alacak defteri ----------
const debtNet=()=>{let b=0,a=0;for(const d of state.debts||[]){if(d.paid)continue;if(d.dir==='alacak')a+=d.amount;else b+=d.amount;}return {borc:b,alacak:a};};
function dbOpen(){
  const L=state.debts||[],N=debtNet(),open=L.filter(d=>!d.paid),done=L.filter(d=>d.paid);
  const row=d=>`<div class="${EKC} !p-3 flex items-center gap-3 ${d.paid?'opacity-50':''}"><div class="min-w-0 flex-1"><p class="text-sm font-semibold text-slate-900 dark:text-white truncate">${E(d.who)}</p><p class="text-[11px] text-slate-500 truncate">${d.dir==='alacak'?'Bana borçlu':'Ben borçluyum'} · ${E(d.date||'')}${d.note?' · '+E(d.note):''}</p></div>
    <p class="text-sm font-bold money-val ${d.dir==='alacak'?'text-emerald-500':'text-rose-500'} shrink-0">${tl2(d.amount)}</p>
    <button type="button" onclick="dbTog(${d.id})" class="${BTN2} !px-2.5 shrink-0">${d.paid?'Geri al':'Ödendi'}</button>
    <button type="button" onclick="dbDel(${d.id})" class="p-1.5 text-slate-400 hover:text-rose-500 shrink-0"><i data-lucide="trash-2" class="w-4 h-4"></i></button></div>`;
  ekModal('Borç / Alacak defteri',`<div class="space-y-4">
   <div class="grid grid-cols-2 gap-2 text-center"><div class="${EKC} !p-3"><p class="text-[10px] uppercase text-slate-400">Vereceğim</p><p class="text-base font-bold money-val text-rose-500">${tl2(N.borc)}</p></div><div class="${EKC} !p-3"><p class="text-[10px] uppercase text-slate-400">Alacağım</p><p class="text-base font-bold money-val text-emerald-500">${tl2(N.alacak)}</p></div></div>
   <form onsubmit="dbAdd(event)" class="${EKC} !p-3 space-y-2"><div class="grid grid-cols-2 gap-2"><select id="db-dir" class="${EKI}"><option value="alacak">Bana borçlu</option><option value="borc">Ben borçluyum</option></select><input id="db-who" required placeholder="Kim?" class="${EKI}"></div>
     <div class="grid grid-cols-2 gap-2"><input id="db-amt" type="number" step="any" min="0.01" required inputmode="decimal" placeholder="Tutar (₺)" class="${EKI}"><input id="db-note" placeholder="Not (isteğe bağlı)" class="${EKI}"></div><button type="submit" class="${BTN1}">Ekle</button>
     <p class="text-[11px] text-slate-500">Bu defter kasalarına dokunmaz. Net değer hesabında vereceklerin düşülür, alacakların eklenir.</p></form>
   ${open.length?`<div class="space-y-2">${open.map(row).join('')}</div>`:'<p class="text-sm text-slate-400 text-center py-2">Açık borç/alacak yok.</p>'}
   ${done.length?`<p class="text-xs font-semibold text-slate-400 pt-1">Kapananlar</p><div class="space-y-2">${done.map(row).join('')}</div>`:''}</div>`);
}
W.dbAdd=function(e){e.preventDefault();const amt=num(val('db-amt')),who=val('db-who').trim();if(!(amt>0)||!who)return;
  (state.debts=state.debts||[]).unshift({id:nid(),who,dir:val('db-dir')==='borc'?'borc':'alacak',amount:amt,note:val('db-note').trim(),date:todayStr(),paid:false});saveState();dbOpen();renderStrip();};
W.dbTog=function(id){const d=(state.debts||[]).find(x=>x.id===id);if(d){d.paid=!d.paid;saveState();dbOpen();renderStrip();}};
W.dbDel=function(id){state.debts=(state.debts||[]).filter(x=>x.id!==id);saveState();dbOpen();renderStrip();};

// ---------- net değer geçmişi ----------
function netNow(){const T=kasaTotals(),D=debtNet();return Math.round((T.kasa-T.borc+T.altin+T.doviz-D.borc+D.alacak)*100)/100;}
function nwSnap(){
  if(!state.transactions)return;const h=state.nwHist=state.nwHist||[],d=todayStr(),v=netNow();
  const last=h[h.length-1];
  if(last&&last.d===d){if(last.v===v)return;last.v=v;}else h.push({d,v});
  if(h.length>800)h.splice(0,h.length-800);saveState();
}
let nwChart=null;
function nwDraw(){
  const tab=$('tab-varlik'),root=$('varlik-root');if(!tab||!root)return;
  let c=$('nw-card');if(!c){c=document.createElement('div');c.id='nw-card';c.className=EKC;root.parentNode.insertBefore(c,root);}
  const h=(state.nwHist||[]).slice(-120),v=netNow(),D=debtNet();
  c.innerHTML=`<div class="flex items-baseline justify-between gap-2 flex-wrap"><p class="text-sm font-bold text-slate-900 dark:text-white">Net değer</p><p class="text-lg font-bold money-val ${v<0?'text-rose-500':'text-emerald-500'}">${tl2(v)}</p></div>
   <p class="text-[11px] text-slate-500 mt-0.5">Kasalar − kart borcu + altın + döviz${D.borc||D.alacak?' − borçlarım + alacaklarım':''}</p>
   ${h.length>=2?'<div style="height:150px" class="mt-3"><canvas id="nw-chart"></canvas></div>':'<p class="text-xs text-slate-400 mt-3">Grafik, uygulamayı birkaç gün kullandıkça oluşur. Her gün otomatik not alınır.</p>'}`;
  if(h.length>=2&&window.Chart){if(nwChart){try{nwChart.destroy();}catch(e){}nwChart=null;}
    const dark=document.documentElement.classList.contains('dark'),tc=dark?'#94A3B8':'#64748B';
    nwChart=new Chart($('nw-chart'),{type:'line',data:{labels:h.map(x=>x.d.slice(8)+'.'+x.d.slice(5,7)),datasets:[{data:h.map(x=>x.v),borderColor:'#10B981',backgroundColor:'rgba(16,185,129,.12)',fill:true,tension:.3,pointRadius:h.length>30?0:3}]},
      options:{responsive:true,maintainAspectRatio:false,plugins:{legend:{display:false},tooltip:{callbacks:{label:x=>'₺'+Number(x.raw).toLocaleString('tr-TR')}}},scales:{x:{ticks:{color:tc,maxTicksLimit:6},grid:{display:false}},y:{ticks:{color:tc,callback:x=>Math.abs(x)>=1000?Math.round(x/1000)+'b':x},grid:{color:dark?'#1E293B':'#E2E8F0'}}}}});}
}
const _ra=W.renderAssets;
W.renderAssets=function(){_ra.apply(this,arguments);try{nwDraw();}catch(e){}};

// ---------- Özet'e kısayol şeridi + uyarılar ----------
const _renderStrip=renderStrip;
renderStrip=function(){
  _renderStrip.apply(this,arguments);
  const st=$('kasa-strip');if(!st)return;
  let ek=$('ek-strip');if(!ek){ek=document.createElement('div');ek.id='ek-strip';ek.className='space-y-3';st.parentNode.insertBefore(ek,st.nextSibling);}
  const al=alertList(),N=debtNet(),UP=upcoming(7).length,bk=state.bk||{},bkOld=state.transactions.length>0&&(!bk.last||Date.now()-bk.last>7*86400000);
  const b=(ic,t,fn,sub)=>`<button type="button" onclick="${fn}" class="text-left p-3 rounded-2xl bg-white dark:bg-[#0F172A] border border-slate-200/80 dark:border-slate-800 shadow-sm flex items-center gap-2.5"><span class="p-2 rounded-xl bg-emerald-500/10 text-emerald-500 shrink-0"><i data-lucide="${ic}" class="w-4 h-4"></i></span><span class="min-w-0"><span class="block text-sm font-semibold text-slate-900 dark:text-white truncate">${t}</span><span class="block text-[11px] text-slate-500 truncate">${sub}</span></span></button>`;
  const sp=(state.smsPend||[]).length;
  ek.innerHTML=(sp?`<button type="button" onclick="smsOpen()" class="w-full text-left rounded-2xl p-3.5 bg-sky-50 dark:bg-sky-500/10 border border-sky-200/70 dark:border-sky-500/30 text-sm font-semibold text-sky-800 dark:text-sky-300">📩 Bankadan ${sp} işlem onayını bekliyor. Dokun, kontrol et.</button>`:'')+(al.length?`<div class="rounded-2xl p-3.5 bg-rose-50 dark:bg-rose-500/10 border border-rose-200/70 dark:border-rose-500/30 space-y-1.5">${al.map(x=>`<p class="text-xs ${x.lvl>1?'text-rose-700 dark:text-rose-300 font-bold':'text-amber-800 dark:text-amber-300 font-semibold'}">${x.lvl>1?'🔴':'🟠'} ${E(x.title)} <span class="font-normal opacity-80">· ${E(x.body)}</span></p>`).join('')}</div>`:'')
    +(bkOld?`<button type="button" onclick="secOpen()" class="w-full text-left rounded-2xl p-3 bg-amber-50 dark:bg-amber-500/10 border border-amber-200/70 dark:border-amber-500/30 text-xs font-semibold text-amber-800 dark:text-amber-300">💾 ${bk.last?'Son yedeğin '+Math.floor((Date.now()-bk.last)/86400000)+' gün önce.':'Henüz yedek almadın.'} Dokun, yedeği al.</button>`:'')
    +`<div class="grid grid-cols-2 md:grid-cols-4 gap-3">${b('bar-chart-3','Raporlar',"repOpen()",'Grafik, Excel')}${b('calendar-clock','Yaklaşan',"upOpen()",UP?UP+' kayıt 7 gün içinde':'ödemeler · 30 gün')}${b('handshake','Borç / Alacak',"dbOpen()",N.borc||N.alacak?'Ver. '+tl2(N.borc)+' · Al. '+tl2(N.alacak):'Kim, ne kadar')}${b('shield-check','Güvenlik, yedek',"secOpen()",lockOn()?'Kilit açık':'PIN, geri yükle')}</div>`;
  if(W.lucide)lucide.createIcons();
};
W.repOpen=repOpen;W.upOpen=upOpen;W.dbOpen=dbOpen;

// ---------- ayarlar ekranına kısayol ----------
const _osm=W.openSettingsModal;
W.openSettingsModal=function(){
  _osm.apply(this,arguments);
  const box=document.querySelector('#settings-modal .space-y-3');if(box&&!$('ek-set-btn')){
    const b=document.createElement('button');b.id='ek-set-btn';b.type='button';b.className='w-full flex items-center justify-between p-3.5 rounded-xl bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 text-sm font-semibold';
    b.innerHTML='<span>🔐 Güvenlik ve yedek (PIN, dosyaya yedek, geri yükle)</span>';b.onclick=()=>{closeModal('settings-modal');secOpen();};box.insertBefore(b,box.firstChild);}
};

// ---------- dövizle gider ----------
const CURS={USD:['usd','$'],EUR:['eur','€'],GBP:['gbp','£']};
function fxDraw(){
  const am=$('tx-amount');if(!am||$('tx-cur')||txMode!=='gider')return;
  const box=document.createElement('div');box.className='mt-2';
  box.innerHTML=`<select id="tx-cur" class="${EKI}" onchange="fxPrev()"><option value="">₺ Türk lirası</option>${Object.keys(CURS).map(k=>`<option value="${k}">${CURS[k][1]} ${k} ile harcadım</option>`).join('')}</select><p id="tx-curinfo" class="text-[11px] text-slate-500 mt-1"></p>`;
  am.parentElement.appendChild(box);am.addEventListener('input',fxPrev);
}
W.fxPrev=function(){const c=val('tx-cur'),i=$('tx-curinfo');if(!i)return;if(!c){i.textContent='';return;}
  const r=rateOf(CURS[c][0]);if(!r){i.textContent='Kur yok. Varlıklar sekmesinde «Canlı kur» ile güncelle.';return;}
  const a=num(val('tx-amount'));i.textContent=a>0?`≈ ${tl2(r2(a*r.s))} (1 ${c} = ${tl2(r.s)}). Tutar ₺ olarak kaydedilir.`:`Tutarı ${c} olarak yaz. Güncel kur ${tl2(r.s)}.`;};
const _drawTx=drawTx;
drawTx=function(){_drawTx.apply(this,arguments);try{fxDraw();}catch(e){}};
const _hat=W.handleAddTransaction;
W.handleAddTransaction=function(e){
  const c=$('tx-cur')?val('tx-cur'):'';
  if(c&&txMode==='gider'){
    const r=rateOf(CURS[c][0]);if(!r){e.preventDefault();return showToast('Kur yok. Varlıklar sekmesinde «Canlı kur» yap');}
    const a=num(val('tx-amount')),ds=$('tx-desc'),cat=val('tx-category');
    if(!(a>0)){e.preventDefault();return showToast('Tutarı gir');}
    ds.value=((ds.value||'').trim()||cat)+' ('+String(a).replace('.',',')+' '+c+')';
    $('tx-amount').value=r2(a*r.s);
  }
  return _hat.apply(this,arguments);
};

// ---------- sonradan fiş ekle (düzenleme ekranı) ----------
const _oe2=W.openEdit;
W.openEdit=function(kind,id){
  _oe2.apply(this,arguments);
  if(kind!=='tx')return;const t=state.transactions.find(x=>x.id===id);if(!t||t.type!=='gider')return;
  const f=$('edit-form');if(!f||$('ed-rcbox'))return;const d=document.createElement('div');d.id='ed-rcbox';d.className='rounded-xl border border-dashed border-slate-300 dark:border-slate-700 p-3 flex items-center gap-2';
  d.innerHTML=`<label class="flex-1 cursor-pointer text-sm font-semibold text-sky-600 dark:text-sky-400" onclick="noLock()"><span id="ed-rctxt">${t.receipt?'Fişi değiştir':'Fiş fotoğrafı ekle'}</span><input type="file" accept="image/*" class="hidden" onchange="edRcPick(this,${id})"></label>${t.receipt?`<button type="button" onclick="rcShow(${id})" class="${BTN2}">Fişi gör</button>`:''}`;
  f.insertBefore(d,f.lastElementChild);
};
W.edRcPick=async function(inp,id){
  const f=inp.files&&inp.files[0],t=state.transactions.find(x=>x.id===id);if(!f||!t)return;
  try{const url=await rcShrink(f);await rcPut(id,url);t.receipt=true;saveState();const x=$('ed-rctxt');if(x)x.textContent='Fiş kaydedildi ✓ (değiştirmek için tekrar seç)';renderAll();showToast('Fiş eklendi');}
  catch(e){showToast('Fotoğraf açılamadı');}
  inp.value='';
};


// ---------- banka SMS'inden otomatik gider (yalnızca Android uygulaması; SMS cihazdan çıkmaz, onayına düşer) ----------
const SMSP=()=>CAP().Sms||null;
const hash32=str=>{let h=5381;for(let i=0;i<str.length;i++)h=((h<<5)+h+str.charCodeAt(i))|0;return String(h>>>0);};
W.parseSms=function(body,sender){
  const t=String(body||'');
  if(/şifre|sifre|doğrulama|dogrulama|onay kodu|\bOTP\b|3D ?Secure|tek kullanımlık/i.test(t))return null;
  const m=/(\d{1,3}(?:\.\d{3})+,\d{2}|\d+,\d{2})\s*(?:TL|₺|TRY)/i.exec(t)||/(?:TL|₺)\s*(\d{1,3}(?:\.\d{3})+,\d{2}|\d+,\d{2})/i.exec(t);
  if(!m)return null;
  const amount=parseFloat(m[1].replace(/\./g,'').replace(',','.'));if(!(amount>0))return null;
  const inc=/gelen|yatırıl|yatiril|hesabınıza|hesabiniza|alacak kaydedil|maaş|maas|iade|iadesi|para girişi|EFT.*geldi|havale.*geldi/i.test(t);
  const exp=/harcama|alışveriş|alisveris|ödeme|odeme|çekil|cekil|işlem|islem|satış|satis|provizyon|tahsil|komisyon/i.test(t);
  if(!inc&&!exp)return null;
  const type=inc&&!/harcama|alışveriş|alisveris|çekil|cekil/i.test(t)?'gelir':'gider';
  const after=t.slice(m.index+m[0].length).replace(/^\s*(tutarında|tutarinda|tutarlı|tutarli)?\s*/i,'');
  let desc=(/^(.{3,40}?)\s+(?:işyerinde|isyerinde|iş yerinde|üye iş yeri|uye is yeri|için|icin|tarihinde|harcama|alışveriş|alisveris|yapıl|yapil|gerçekleş|gerceklesti)/i.exec(after)||[])[1]||'';
  desc=desc.replace(/[.,;:*]+$/,'').replace(/\s+/g,' ').trim();
  if(!desc||/^(kartınız|kartiniz|hesabınız|hesabiniz|ile|bir)\b/i.test(desc))desc=(sender||'Banka')+(type==='gelir'?' gelen':' harcama');
  return {amount,type,desc:desc.slice(0,40)};
};
async function smsPull(){
  const S=SMSP();if(!S)return 0;let added=0;
  try{
    const r=await S.kuyruk(),L=(r&&r.liste)||[];if(!L.length)return 0;
    state.smsPend=state.smsPend||[];const seen=state.smsSeen=state.smsSeen||{};
    for(const x of L){
      const h=hash32((x.g||'')+'|'+(x.m||'')+'|'+Math.floor((x.t||0)/60000));if(seen[h])continue;seen[h]=1;
      const p=parseSms(x.m,x.g);if(!p)continue;
      const d=new Date(x.t||Date.now());
      state.smsPend.push({id:nid(),from:x.g||'',raw:String(x.m||'').slice(0,300),type:p.type,amount:p.amount,desc:p.desc,date:d.getFullYear()+'-'+pad(d.getMonth()+1)+'-'+pad(d.getDate()),accountId:state.smsAcc||''});added++;
    }
    const ks=Object.keys(seen);if(ks.length>400)ks.slice(0,ks.length-400).forEach(k=>delete seen[k]);
    if(L.length)saveState();
  }catch(e){}
  if(added){try{renderStrip();}catch(e){}}
  return added;
}
function smsOpen(){
  const L=state.smsPend||[];
  const opts=sel=>state.accounts.map(a=>`<option value="${E(a.id)}"${a.id===sel?' selected':''}>${E(a.name)}${a.type==='kart'?' (kart)':''}</option>`).join('');
  ekModal('SMS ile gelen işlemler',L.length?`<div class="space-y-3"><p class="text-[11px] text-slate-500">Bankadan gelen mesajlardan çıkarıldı. Kontrol et, kasayı seç, onayla. Yanlış ya da önemsiz olanı «Yok say» ile sil.</p>
   ${L.map(x=>`<div class="${EKC} !p-3 space-y-2" data-sid="${x.id}"><p class="text-[10px] text-slate-400 truncate">${E(x.from)} · ${E(x.date)} · “${E(x.raw.slice(0,70))}…”</p>
     <div class="grid grid-cols-3 gap-2"><select class="${EKI} sm-type"><option value="gider"${x.type==='gider'?' selected':''}>Gider</option><option value="gelir"${x.type==='gelir'?' selected':''}>Gelir</option></select><input class="${EKI} sm-amt col-span-2" type="number" step="any" inputmode="decimal" value="${x.amount}"></div>
     <input class="${EKI} sm-desc" value="${E(x.desc)}"><select class="${EKI} sm-acc">${opts(x.accountId)}</select>
     <div class="grid grid-cols-2 gap-2"><button type="button" onclick="smsOk(${x.id})" class="${BTN1} !py-2.5">Onayla</button><button type="button" onclick="smsNo(${x.id})" class="${BTN2}">Yok say</button></div></div>`).join('')}
   ${L.length>1?`<button type="button" onclick="smsAll()" class="${BTN2} w-full">Hepsini olduğu gibi onayla</button>`:''}</div>`:'<p class="text-sm text-slate-400 text-center py-4">Onay bekleyen SMS işlemi yok.</p>');
}
function smsApply(x,type,amount,desc,accId){
  const a=accOf(accId)||state.accounts[0];if(!a||!(amount>0))return false;
  if(type==='gelir'&&a.type==='kart')type='gider';
  state.transactions.unshift({id:nid(),type,amount:r2(amount),description:desc||'SMS işlemi',category:guessCat(desc||'',type),tag:'Ben',installments:1,currentInstallment:1,date:x.date,accountId:a.id,viaCard:'',imported:true});
  state.smsAcc=a.id;return true;
}
W.smsOk=function(id){
  const card=document.querySelector('[data-sid="'+id+'"]'),x=(state.smsPend||[]).find(y=>y.id===id);if(!card||!x)return;
  const ok=smsApply(x,card.querySelector('.sm-type').value,num(card.querySelector('.sm-amt').value),card.querySelector('.sm-desc').value.trim(),card.querySelector('.sm-acc').value);
  if(!ok)return showToast('Tutarı kontrol et');
  state.smsPend=state.smsPend.filter(y=>y.id!==id);saveState();renderAll();smsOpen();showToast('Eklendi');
};
W.smsNo=function(id){state.smsPend=(state.smsPend||[]).filter(y=>y.id!==id);saveState();renderStrip();smsOpen();};
W.smsAll=function(){const L=(state.smsPend||[]).slice();let n=0;L.forEach(x=>{if(smsApply(x,x.type,x.amount,x.desc,x.accountId||state.smsAcc||''))n++;});state.smsPend=[];saveState();renderAll();closeModal('ek-modal');showToast(n+' işlem eklendi');};
W.smsOpen=smsOpen;
W.smsPerm=async function(){
  const S=SMSP();if(!S)return showToast('Bu sürümde SMS desteği yok');
  try{const r=await S.requestPermissions();if(r&&r.sms==='granted'){state.smsOn=true;saveState();showToast('SMS izni verildi');}else showToast('İzin verilmedi. Aşağıdaki notu oku');}catch(e){showToast('İzin istenemedi');}
  secOpen();
};
W.smsOff=function(){state.smsOn=false;saveState();secOpen();};
async function smsSection(){
  const S=SMSP();if(!S)return '';
  let st='';try{st=(await S.checkPermissions()).sms;}catch(e){}
  const on=st==='granted'&&state.smsOn!==false;
  return `<div class="${EKC} space-y-3"><p class="text-sm font-bold text-slate-900 dark:text-white flex items-center gap-2"><i data-lucide="message-square" class="w-4 h-4 text-emerald-500"></i> Banka SMS'inden otomatik gider</p>
   <p class="text-xs text-slate-500 dark:text-slate-400">${on?'Açık. Bankadan gelen harcama/gelir SMS’leri yakalanır ve onayına düşer. Mesajlar telefondan dışarı çıkmaz, yalnızca harf içeren gönderen adlarından (GARANTI gibi) ve tutarı olanlar alınır.':'Kapalı. Açarsan bankadan gelen harcama SMS’leri onay listesine düşer, tek dokunuşla gider eklersin.'}</p>
   ${on?`<button type="button" onclick="smsOff()" class="${BTN2} w-full">Kapat</button>`:`<button type="button" onclick="smsPerm()" class="${BTN1}">SMS iznini ver ve aç</button>
   <p class="text-[11px] text-amber-600 dark:text-amber-400">Android 13 ve üstünde izin penceresi çıkmazsa: Telefon Ayarları → Uygulamalar → Bütçem → sağ üstte ⋮ → «Kısıtlanmış ayarlara izin ver». Sonra buraya dönüp tekrar dene.</p>`}
   <button type="button" onclick="smsOpen()" class="${BTN2} w-full">Bekleyenleri gör (${(state.smsPend||[]).length})</button></div>`;
}

// ---------- açılış ----------
const _ss2=W.saveState;
W.saveState=function(){const r=_ss2.apply(this,arguments);clearTimeout(alertT);alertT=setTimeout(()=>{try{nwSnap();}catch(e){}alertScan();},2500);return r;};
if(lockOn())lockShow();
setTimeout(()=>{try{nwSnap();}catch(e){}alertScan();bkNotif(false);smsPull();try{renderStrip();}catch(e){}},2500);

document.addEventListener('visibilitychange',()=>{if(!document.hidden&&(!lockShown||!lockOn()))smsPull();});
