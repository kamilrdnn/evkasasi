/* Bütçem — Kasalar (nakit/banka/kredi kartı + ek kart), Ev Kasası tarzı ekleme akışı,
   altın & döviz (otomatik kur), 4'lü zarf sistemi. Ana kodun üstüne biner. */
(function(){
const W=window, $=id=>document.getElementById(id);
let seq=0;
const nid=()=>Date.now()*100+(seq++%100);
const pad=n=>String(n).padStart(2,'0');
const todayStr=()=>{const d=new Date();return d.getFullYear()+'-'+pad(d.getMonth()+1)+'-'+pad(d.getDate())};
const num=v=>{const x=parseFloat(String(v==null?'':v).replace(',','.'));return isFinite(x)?x:0};
const r2=x=>Math.round(x*100)/100;
const E=s=>esc(s);
const tl2=n=>'₺'+Number(n||0).toLocaleString('tr-TR',{minimumFractionDigits:2,maximumFractionDigits:2});
const CARD='rounded-2xl p-5 bg-white dark:bg-[#0F172A] border border-slate-200/80 dark:border-slate-800 shadow-sm';
const SMALLBTN='text-xs px-3 py-1.5 rounded-xl bg-slate-900 dark:bg-emerald-500 text-white font-semibold hover:opacity-90 flex items-center gap-1';

// ---------- kategoriler ----------
const EXP=['Market','Faturalar','Kira','Ulaşım','Sağlık','Dışarıda Yemek','Alışveriş','Eğlence','Birikim','Diğer'];
const INC=['Maaş / Gelir','Ek Gelir'];
CATEGORY_META['Ek Gelir']={icon:'banknote',color:'#10B981',rule:'income'};
W.catOptions=function(sel,type){
  const list=(type==='gelir'?INC:EXP).slice();
  if(sel&&!list.includes(sel))list.push(sel);
  return list.map(c=>`<option value="${E(c)}"${c===sel?' selected':''}>${E(c)}</option>`).join('');
};
// 4 sade zarf
const ZARF={
  'Birikim':{cats:['Birikim'],icon:'piggy-bank',color:'#14B8A6'},
  'Giderler':{cats:['Faturalar','Kira','Diğer'],icon:'receipt',color:'#3B82F6'},
  'İhtiyaç':{cats:['Market','Ulaşım','Sağlık'],icon:'shopping-cart',color:'#10B981'},
  'Eğlence':{cats:['Dışarıda Yemek','Alışveriş','Eğlence'],icon:'film',color:'#8B5CF6'}
};
const zarfOf=c=>{for(const k in ZARF)if(ZARF[k].cats.includes(c))return k;return 'Giderler'};

// ---------- kasalar ----------
const TN={nakit:'Nakit',banka:'Banka hesabı',kart:'Kredi kartı'};
const accOf=id=>(state.accounts||[]).find(a=>a.id===id);
const txAmt=t=>t.installments>1?t.amount*t.installments:t.amount; // karta yansıyan toplam borç
function extraSum(a){return Object.values(a.extraOpening||{}).reduce((s,x)=>s+(+x||0),0)}
function debtOf(a){
  let d=(+a.opening||0)+extraSum(a);
  for(const t of state.transactions){
    if(t.type==='gider'&&t.accountId===a.id)d+=txAmt(t);
    else if(t.type==='transfer'&&t.toId===a.id)d-=t.amount;
  }
  return d;
}
function balOf(a){
  let b=+a.opening||0;
  for(const t of state.transactions){
    if(t.accountId===a.id){if(t.type==='gelir')b+=t.amount;else if(t.type==='gider')b-=t.amount;}
    else if(t.type==='transfer'){if(t.fromId===a.id)b-=t.amount;if(t.toId===a.id)b+=t.amount;}
  }
  return b;
}
function lastClose(a){
  const n=new Date(),d=n.getDate();let y=n.getFullYear(),m=n.getMonth();
  const day=a.closingDay||0; if(!day)return null;
  const cl=(yy,mm)=>Math.min(day,new Date(yy,mm+1,0).getDate());
  if(d<cl(y,m)){m--;if(m<0){m=11;y--;}}
  return y+'-'+pad(m+1)+'-'+pad(cl(y,m));
}
function daysTo(day){
  if(!day)return null;
  const n=new Date(),d=n.getDate(),y=n.getFullYear(),m=n.getMonth();
  const t=Math.min(day,new Date(y,m+1,0).getDate());
  if(t>=d)return t-d;
  return new Date(y,m+1,0).getDate()-d+Math.min(day,new Date(y,m+2,0).getDate());
}
function periodPaid(a){const lc=lastClose(a),ym=todayStr().slice(0,7);
  return state.transactions.filter(t=>t.type==='transfer'&&t.toId===a.id&&(lc?t.date>lc:(t.date||'').slice(0,7)===ym)).reduce((s,t)=>s+t.amount,0);}
function periodSpend(a,via){
  const lc=lastClose(a), ym=todayStr().slice(0,7);
  return state.transactions.filter(t=>t.type==='gider'&&t.accountId===a.id&&(via===undefined||(t.viaCard||'')===via)
    &&(lc?t.date>lc:(t.date||'').slice(0,7)===ym)).reduce((s,t)=>s+(t.installments>1?t.amount:t.amount),0);
}
W.acctLabel=function(t){
  if(t.type==='transfer'){const f=accOf(t.fromId),o=accOf(t.toId);return (f?f.name:'Dış kaynak')+' → '+(o?o.name:'?');}
  const a=accOf(t.accountId);if(!a)return '';
  return a.name+(t.viaCard?' ('+t.viaCard+')':'');
};

// ---------- kurlar ----------
const RATE_NAMES={g24:'GRA',ceyrek:'CEYREKALTIN',yarim:'YARIMALTIN',usd:'USD',eur:'EUR',gbp:'GBP'};
const rateOf=id=>{const r=(state.rates||{})[id];return r&&r.b>0?r:null};
function rateTotals(){
  let altin=0,doviz=0;
  for(const a of state.assets){const r=rateOf(a.id);if(!r)continue;const v=(+a.amount||0)*r.b;if(a.kind==='altin')altin+=v;else doviz+=v;}
  return {altin,doviz};
}
W.kasaTotals=function(){
  let nakit=0,banka=0,borc=0,limit=0;
  for(const a of state.accounts){
    if(a.type==='nakit')nakit+=balOf(a);else if(a.type==='banka')banka+=balOf(a);
    else{borc+=debtOf(a);limit+=(+a.limit||0);}
  }
  const rt=rateTotals();
  return {nakit,banka,kasa:nakit+banka,borc,limit,altin:rt.altin,doviz:rt.doviz};
};
let rateBusy=false,rateStatus='idle';
async function getJson(u){
  const c=new AbortController(),t=setTimeout(()=>c.abort(),9000);
  try{const r=await fetch(u,{signal:c.signal,cache:'no-store'});if(!r.ok)throw new Error('http');return await r.json();}
  finally{clearTimeout(t);}
}
W.fetchRates=async function(force){
  const now=Date.now();
  if(rateBusy)return;
  if(!force&&state.rates&&state.rates.at&&now-state.rates.at<10*60000)return;
  rateBusy=true;rateStatus='loading';renderVarlik();
  const out={};
  try{
    try{
      const j=await getJson('https://finans.truncgil.com/v4/today.json');
      for(const id in RATE_NAMES){const r=j[RATE_NAMES[id]];if(r&&Number(r.Buying)>0)out[id]={b:Number(r.Buying),s:Number(r.Selling)||Number(r.Buying)};}
      const K=0.916,has=j.HAS&&Number(j.HAS.Buying)>0?j.HAS:null;
      if(has)out.g22={b:Number(has.Buying)*K,s:(Number(has.Selling)||Number(has.Buying))*K};
      else if(out.g24)out.g22={b:out.g24.b*K/1.00502,s:out.g24.s*K/1.00502};
    }catch(e){}
    if(!out.usd||!out.eur||!out.gbp){
      try{
        let rt=null;
        try{const j=await getJson('https://open.er-api.com/v6/latest/USD');if(j.result==='success')rt=j.rates;}
        catch(e){const j=await getJson('https://api.frankfurter.dev/v1/latest?base=USD&symbols=TRY,EUR,GBP');rt=Object.assign({USD:1},j.rates);}
        if(rt&&rt.TRY>0){
          if(!out.usd)out.usd={b:rt.TRY,s:rt.TRY};
          if(!out.eur&&rt.EUR>0)out.eur={b:rt.TRY/rt.EUR,s:rt.TRY/rt.EUR};
          if(!out.gbp&&rt.GBP>0)out.gbp={b:rt.TRY/rt.GBP,s:rt.TRY/rt.GBP};
        }
      }catch(e){}
    }
    if(Object.keys(out).length){
      state.rates=Object.assign({},state.rates,out,{at:now});
      saveState();rateStatus='ok';
    }else rateStatus='err';
  }finally{rateBusy=false;}
  renderAll();
};

// ---------- Kasalar sekmesi ----------
const GRAD=['from-slate-800 to-slate-900','from-indigo-600 to-violet-700','from-emerald-600 to-teal-700','from-rose-600 to-orange-600','from-sky-600 to-blue-800'];
function renderKasa(){
  const root=$('kasa-root');if(!root)return;
  const T=kasaTotals();
  const allCards=state.accounts.filter(a=>a.type==='kart');
  const bankName=a=>{const b=a.bankId&&accOf(a.bankId);return b?b.name:''};
  const plain=(a)=>{
    const lc=a.type==='banka'?allCards.filter(c=>c.bankId===a.id):[];
    return `<div class="p-4 rounded-2xl bg-white dark:bg-[#0F172A] border border-slate-200/80 dark:border-slate-800 shadow-sm">
      <div class="flex items-center justify-between gap-3">
      <div class="min-w-0"><span class="text-[11px] uppercase tracking-wider text-slate-400">${TN[a.type]}</span><h4 class="text-sm font-bold text-slate-900 dark:text-white truncate">${E(a.name)}</h4></div>
      <div class="text-right shrink-0"><span class="money-val text-lg font-extrabold ${balOf(a)<0?'text-rose-500':'text-slate-900 dark:text-white'}">${tl2(balOf(a))}</span>
      <span class="flex justify-end gap-0.5 -mr-1.5 mt-0.5"><button onclick="openAcc('${a.id}')" class="p-1.5 rounded-lg text-slate-400 hover:text-emerald-500" title="Düzenle"><i data-lucide="pencil" class="w-4 h-4"></i></button><button onclick="askDel(this,'acc','${a.id}')" class="p-1.5 rounded-lg text-slate-400 hover:text-rose-500" title="Sil"><i data-lucide="trash-2" class="w-4 h-4"></i></button></span></div></div>
      <div class="flex flex-wrap items-center gap-2 mt-2.5">
        ${a.type==='banka'?`<button onclick="openAcc(null,'kart','${a.id}')" class="text-[11px] px-2.5 py-1 rounded-lg bg-emerald-50 dark:bg-emerald-500/10 text-emerald-700 dark:text-emerald-400 font-semibold">+ Bu bankaya kart ekle</button>`:''}
        <button onclick="openEkstre('${a.id}')" class="text-[11px] px-2.5 py-1 rounded-lg bg-slate-100 dark:bg-[#1E293B] text-slate-700 dark:text-slate-300 font-semibold">Ekstre yükle</button>
        ${lc.length?`<span class="text-[11px] text-slate-500 dark:text-slate-400">Bağlı kart: ${lc.map(c=>E(c.name)).join(', ')}</span>`:''}
      </div></div>`;
  };
  const inp='w-full px-2 py-1 rounded-lg bg-white/15 text-white placeholder-white/50 text-xs outline-none focus:bg-white/25';
  const card=(a)=>{
    const i=allCards.indexOf(a);
    const debt=debtOf(a),lim=+a.limit||0,used=lim>0?Math.max(0,Math.min(100,Math.round(debt/lim*100))):0;
    const dc=daysTo(a.closingDay),dd=a.dueDay?daysTo(a.dueDay):null,bn=bankName(a);
    const ex=(a.extraCards||[]).map((n,k)=>`<div class="py-2 border-t border-white/15">
        <div class="flex items-center justify-between gap-2"><span class="text-xs font-semibold truncate">💳 ${E(n)} <span class="text-white/60 font-normal">· dönem ${tl2(periodSpend(a,n))}</span></span>
        <button onclick="askDel(this,'ek','${a.id}|${k}')" class="text-[11px] px-2 py-0.5 rounded-lg bg-white/15 hover:bg-white/25">Kaldır</button></div>
        <div class="flex gap-1.5 mt-1.5"><input id="ek-e-${a.id}-${k}" inputmode="decimal" placeholder="Mevcut borcu" value="${(a.extraOpening&&a.extraOpening[n])||''}" class="${inp}"><button onclick="ekDebt('${a.id}',${k})" class="shrink-0 text-[11px] px-2.5 rounded-lg bg-white/20 hover:bg-white/30 font-semibold">Kaydet</button></div></div>`).join('');
    return `<div class="rounded-2xl p-5 bg-gradient-to-br ${GRAD[i%GRAD.length]} text-white shadow-lg relative overflow-hidden">
      <div class="absolute -right-8 -bottom-8 w-32 h-32 rounded-full bg-white/10 blur-xl"></div>
      <div class="flex items-start justify-between mb-4 relative">
        <div class="min-w-0"><span class="text-[11px] uppercase tracking-wider text-white/70">${bn?E(bn)+' · ':''}Kredi kartı</span><h4 class="text-base font-bold truncate">${E(a.name)}</h4></div>
        ${dc!=null?`<span class="text-xs px-2.5 py-1 rounded-full bg-white/15 font-semibold shrink-0">Kesime ${dc} gün</span>`:''}
      </div>
      <div class="grid grid-cols-2 gap-3 mb-3 relative">
        <div><span class="text-[11px] text-white/70 block">Toplam borç</span><span class="money-val text-xl font-extrabold">${tl2(debt)}</span></div>
        <div><span class="text-[11px] text-white/70 block">Kalan limit</span><span class="money-val text-xl font-extrabold text-emerald-300">${lim>0?tl2(lim-debt):'—'}</span></div>
      </div>
      <div class="w-full h-1.5 rounded-full bg-white/20 overflow-hidden relative"><div class="h-full ${used>=90?'bg-rose-400':'bg-emerald-400'} rounded-full" style="width:${used}%"></div></div>
      <div class="flex justify-between text-[10px] text-white/70 mt-1.5 relative"><span>Limit kullanımı: ${lim>0?'%'+used:'limit girilmedi'}</span><span class="money-val">Limit: ${lim>0?tl2(lim):'—'}</span></div>
      <div class="flex justify-between text-[11px] text-white/80 mt-2 relative"><span>Dönem harcaması: <b class="money-val">${tl2(periodSpend(a))}</b> · Ödenen: <b class="money-val">${tl2(periodPaid(a))}</b></span>${dd!=null?`<span>Son ödemeye ${dd} gün</span>`:''}</div>
      <div class="mt-3 pt-1 relative">
        <p class="text-[11px] text-white/70 mb-1">Ek kartlar (limit ve ekstre ana kartla ortak, borçları ana karta eklenir)</p>
        ${ex}
        <div class="border-t border-white/15 pt-2"><div class="grid grid-cols-2 gap-1.5"><input id="ek-n-${a.id}" placeholder="Ek kart adı (örn. Eşim)" class="${inp}"><input id="ek-d-${a.id}" inputmode="decimal" placeholder="Mevcut borcu (yoksa boş)" class="${inp}"></div>
        <button onclick="ekAdd('${a.id}')" class="w-full mt-1.5 py-1.5 rounded-lg bg-white/20 hover:bg-white/30 text-xs font-semibold">Ek kart ekle</button></div>
      </div>
      <div class="flex flex-wrap gap-2 mt-3 relative">
        <button onclick="openTransactionModal('transfer',{from:'${a.bankId||''}',to:'${a.id}'})" class="flex-1 min-w-[120px] py-2 rounded-xl bg-white text-slate-900 text-xs font-semibold">Kart ödemesi yap${bn?' ('+E(bn)+')':''}</button>
        <button onclick="openEkstre('${a.id}')" class="px-3 py-2 rounded-xl bg-white/20 hover:bg-white/30 text-xs font-semibold">Ekstre yükle</button>
        <button onclick="openSync('${a.id}')" class="px-3 py-2 rounded-xl bg-white/20 hover:bg-white/30 text-xs font-semibold">Bankayla eşitle</button>
        <button onclick="openAcc('${a.id}')" class="px-3 py-2 rounded-xl bg-white/20 hover:bg-white/30 text-xs font-semibold">Düzenle</button>
        <button onclick="askDel(this,'acc','${a.id}')" class="px-3 py-2 rounded-xl bg-white/20 hover:bg-white/30 text-xs font-semibold">Sil</button>
      </div>
      <p class="text-[10px] text-white/60 mt-2 relative">«Kart ödemesi yap» ile girilen ödeme toplam borcu kendiliğinden düşürür; «Dönem harcaması» sadece harcamaları sayar.</p></div>`;
  };
  const head=(title,btns)=>`<div class="flex items-center justify-between mb-2 gap-2 flex-wrap"><h4 class="text-sm font-bold text-slate-800 dark:text-slate-200">${title}</h4><div class="flex gap-2">${btns}</div></div>`;
  const B=(on,t)=>`<button onclick="${on}" class="${SMALLBTN}"><i data-lucide="plus" class="w-3.5 h-3.5"></i> ${t}</button>`;
  const nakit=state.accounts.filter(a=>a.type==='nakit'),banks=state.accounts.filter(a=>a.type==='banka');
  const unl=allCards.filter(c=>!c.bankId||!accOf(c.bankId));
  root.innerHTML=`<div class="space-y-6">
    <div class="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-1"><h3 class="font-bold text-base text-slate-900 dark:text-white flex items-center gap-2"><i data-lucide="landmark" class="w-4 h-4 text-emerald-500"></i> Kasalar</h3>
      <span class="text-xs text-slate-500 dark:text-slate-400">Nakit + banka: <b class="money-val text-slate-900 dark:text-white">${tl2(T.kasa)}</b> · Kart borcu: <b class="money-val text-rose-500">${tl2(T.borc)}</b></span></div>
    <div class="flex flex-wrap gap-2"><button onclick="openKurulum()" class="${SMALLBTN}"><i data-lucide="zap" class="w-3.5 h-3.5"></i> Hızlı kurulum: listeden banka seç</button><button onclick="openEkstre()" class="${SMALLBTN}"><i data-lucide="file-up" class="w-3.5 h-3.5"></i> Ekstre yükle</button></div>
    <div>${head('Nakit',B("openAcc(null,'nakit')",'Nakit ekle'))}${nakit.length?`<div class="grid grid-cols-1 md:grid-cols-2 gap-4">${nakit.map(plain).join('')}</div>`:'<p class="text-sm text-slate-400 py-2">Nakit kasası yok.</p>'}</div>
    <div>${head('Bankalar ve kartları',B("openAcc(null,'banka')",'Banka ekle'))}${banks.length?`<div class="space-y-5">${banks.map(b=>{const lc=allCards.filter(c=>c.bankId===b.id);return `<div class="space-y-3">${plain(b)}${lc.length?`<div class="grid grid-cols-1 md:grid-cols-2 gap-4 pl-3 border-l-2 border-emerald-500/40">${lc.map(card).join('')}</div>`:''}</div>`}).join('')}</div>`:'<p class="text-sm text-slate-400 py-2">Henüz banka yok. «Banka ekle» ya da «Hızlı kurulum» ile başla, kartları bankanın altına bağla.</p>'}</div>
    ${unl.length?`<div>${head('Bankaya bağlı olmayan kartlar',B("openAcc(null,'kart')",'Kart ekle'))}<div class="grid grid-cols-1 md:grid-cols-2 gap-4">${unl.map(card).join('')}</div></div>`:(banks.length?'':`<div>${head('Kredi kartları',B("openAcc(null,'kart')",'Kart ekle'))}<p class="text-sm text-slate-400 py-2">Henüz kredi kartı yok.</p></div>`)}
  </div>`;
}
W.renderCreditCards=function(){renderKasa();renderStrip();renderPending();};

function renderStrip(){
  let el=$('kasa-strip');
  if(!el){const ins=$('insights-strip');if(!ins)return;el=document.createElement('div');el.id='kasa-strip';el.className='grid grid-cols-2 md:grid-cols-4 gap-3';ins.parentNode.insertBefore(el,ins);}
  const T=kasaTotals();
  const chip=(lbl,val,cls,tab)=>`<button onclick="switchTab('${tab}')" class="text-left p-3.5 rounded-2xl bg-white dark:bg-[#0F172A] border border-slate-200/80 dark:border-slate-800 shadow-sm"><span class="text-[10px] uppercase tracking-wider text-slate-400 block">${lbl}</span><span class="money-val text-base font-bold ${cls}">${val}</span></button>`;
  el.innerHTML=chip('Nakit',tl2(T.nakit),'text-slate-900 dark:text-white','taksit')+chip('Banka',tl2(T.banka),'text-slate-900 dark:text-white','taksit')
    +chip('Kart borcu',tl2(T.borc),T.borc>0?'text-rose-500':'text-slate-900 dark:text-white','taksit')+chip('Altın + Döviz',tl2(T.altin+T.doviz),'text-amber-600 dark:text-amber-400','varlik')
    +`<div class="col-span-2 md:col-span-4 flex items-center gap-2 p-3 rounded-2xl bg-white dark:bg-[#0F172A] border border-slate-200/80 dark:border-slate-800 shadow-sm">
      <button onclick="goRec()" class="flex-1 min-w-0 text-left flex items-center gap-3"><span class="p-2 rounded-xl bg-emerald-500/10 text-emerald-500 shrink-0"><i data-lucide="repeat" class="w-4 h-4"></i></span>
      <span class="min-w-0"><span class="block text-sm font-semibold text-slate-900 dark:text-white">Otomatik aylık işlemler</span><span class="block text-[11px] text-slate-500 dark:text-slate-400">${(state.recurring||[]).length?(state.recurring||[]).filter(r=>r.active).length+' aktif kayıt · liste ve düzenleme':'Maaş, kira, fatura… her ay kendiliğinden eklensin'}</span></span></button>
      <button onclick="openEdit('rec',null)" class="shrink-0 text-xs px-3 py-2 rounded-xl bg-emerald-500 text-white font-semibold flex items-center gap-1"><i data-lucide="plus" class="w-3.5 h-3.5"></i> Ekle</button></div>`;
  if(window.lucide)lucide.createIcons();
}
W.goRec=function(){switchTab('taksit');setTimeout(()=>{const c=$('rec-card');if(c)c.scrollIntoView({behavior:'smooth',block:'start'});},120);};

// kasa ekle/düzenle (edit-modal içinde)
const BTNS=`<div class="flex gap-2 pt-2"><button type="button" onclick="closeModal('edit-modal')" class="flex-1 py-2.5 rounded-xl bg-slate-100 dark:bg-[#1E293B] text-sm font-medium text-slate-700 dark:text-slate-300">İptal</button><button type="submit" class="flex-1 py-2.5 rounded-xl bg-emerald-500 text-white text-sm font-semibold">Kaydet</button></div>`;
W.openDelAcc=function(id){
  const a=accOf(id);if(!a)return;editCtx={kind:'delacc',id};
  const L=state.transactions.filter(t=>t.accountId===id||t.fromId===id||t.toId===id).sort((x,y)=>String(y.date).localeCompare(String(x.date)));
  const kinds={gider:0,gelir:0,transfer:0};L.forEach(t=>kinds[t.type]=(kinds[t.type]||0)+1);
  const row=t=>`<div class="flex justify-between gap-2 text-xs py-1 border-b border-slate-100 dark:border-slate-800"><span class="truncate"><span class="text-slate-400">${E(t.date)}</span> ${E(t.type==='transfer'?(t.description||'Transfer'):(t.description||t.category))}</span><b class="money-val shrink-0">${t.type==='gelir'?'+':t.type==='gider'?'-':''}${tl2(t.amount)}</b></div>`;
  $('edit-title').textContent='Kasayı sil: '+a.name;
  $('edit-form').innerHTML=`<p class="text-sm text-slate-700 dark:text-slate-300">Bu kasada <b>${L.length} işlem</b> kayıtlı (${kinds.gider} gider, ${kinds.gelir} gelir, ${kinds.transfer} transfer). Kasayı silersen bu işlemlerin hepsi de silinir.</p>
    <div class="max-h-48 overflow-y-auto rounded-xl bg-slate-50 dark:bg-[#1E293B]/60 p-2">${L.slice(0,40).map(row).join('')}${L.length>40?`<p class="text-[11px] text-slate-400 pt-1">… ve ${L.length-40} işlem daha</p>`:''}</div>
    ${kinds.transfer?`<p class="text-[11px] text-amber-600 dark:text-amber-400">Transferler silinince karşı kasanın bakiyesi/borcu da eski haline döner.</p>`:''}
    <div class="flex gap-2 pt-2"><button type="button" onclick="closeModal('edit-modal')" class="flex-1 py-2.5 rounded-xl bg-slate-100 dark:bg-[#1E293B] text-sm font-medium text-slate-700 dark:text-slate-300">Vazgeç</button><button type="submit" class="flex-1 py-2.5 rounded-xl bg-rose-500 text-white text-sm font-semibold">İşlemleriyle sil</button></div>`;
  openModal('edit-modal');
};
W.openSync=function(id){
  const a=accOf(id);if(!a)return;editCtx={kind:'sync',id};
  const d=debtOf(a),lim=+a.limit||0;
  $('edit-title').textContent='Bankayla eşitle: '+a.name;
  $('edit-form').innerHTML=`<p class="text-xs text-slate-500 dark:text-slate-400">Uygulamada şu an: toplam borç <b>${tl2(d)}</b>${lim>0?`, kalan limit <b>${tl2(lim-d)}</b>`:''}. Bankanın uygulamasında gördüğün rakamlardan birini yaz, aradaki farkı «mevcut borç»a ekleyip eşitlerim.</p>`
    +(lim>0?fld('Bankadaki kalan (kullanılabilir) limit (₺)','sy-lim','number','','step="any" placeholder="Örn: 997"'):'')
    +fld('veya bankadaki toplam borç (₺)','sy-debt','number','','step="any" placeholder="Örn: 4003,64"')+BTNS;
  openModal('edit-modal');
};
W.openAcc=function(id,type,bankId){
  const a=id?accOf(id):null;type=a?a.type:type;
  editCtx={kind:'acc',id:id||null,type};
  let h=fld('Ad','ed-name','text',a?a.name:'','required placeholder="'+(type==='kart'?'Örn: Garanti Bonus':type==='banka'?'Örn: Ziraat Vadesiz':'Örn: Cüzdan')+'"');
  if(type==='kart'){
    const cur=a?(a.bankId||''):(bankId||'');
    h+=`<div><label class="${LBL}">Bağlı banka</label><select id="ed-bank" class="${INP}"><option value="">Bankaya bağlı değil</option>${state.accounts.filter(x=>x.type==='banka').map(b=>`<option value="${b.id}"${b.id===cur?' selected':''}>${E(b.name)}</option>`).join('')}</select></div>`;
    h+=fld('Kart limiti (₺)','ed-limit','number',a?a.limit||'':'','min="0" step="any"')
      +`<div class="grid grid-cols-2 gap-3">${fld('Hesap kesim günü','ed-close','number',a?a.closingDay||'':'','min="1" max="31"')}${fld('Son ödeme günü','ed-due','number',a?a.dueDay||'':'','min="1" max="31"')}</div>`
      +fld('Mevcut borç (ana kart, ₺)','ed-open','number',a?a.opening||'':'','step="any" placeholder="0"')
      +`<p class="text-[11px] text-slate-500">Borcun yoksa boş bırak. Ek kartları kartın altından ekleyebilirsin.</p>`;
  }else h+=fld('Başlangıç bakiyesi (₺)','ed-open','number',a?a.opening||'':'','step="any" placeholder="0"');
  $('edit-title').textContent=(a?'Kasayı düzenle':(TN[type]+' ekle'));
  $('edit-form').innerHTML=h+BTNS;openModal('edit-modal');
};
W.ekAdd=function(id){
  const a=accOf(id);if(!a)return;
  const n=($('ek-n-'+id).value||'').trim(),d=Math.abs(num($('ek-d-'+id).value));
  if(!n)return showToast('Ek kart adını yaz');
  a.extraCards=a.extraCards||[];
  if(a.extraCards.includes(n))return showToast('Bu isimde ek kart var');
  a.extraCards.push(n);a.extraOpening=a.extraOpening||{};if(d>0)a.extraOpening[n]=d;
  saveState();renderAll();showToast(n+' eklendi');
};
W.ekDebt=function(id,k){
  const a=accOf(id);if(!a)return;const n=a.extraCards[k];
  const v=Math.abs(num($('ek-e-'+id+'-'+k).value));
  a.extraOpening=a.extraOpening||{};if(v>0)a.extraOpening[n]=v;else delete a.extraOpening[n];
  saveState();renderAll();showToast(n+' borcu güncellendi');
};

// ---------- işlem ekleme (Ev Kasası mantığı) ----------
let txMode='gider';
const MC={gider:'text-rose-500',gelir:'text-emerald-500',taksit:'text-blue-500',transfer:'text-indigo-500'};
function allowed(kind){
  const L=state.accounts;
  if(kind==='nakitbanka')return L.filter(a=>a.type!=='kart');
  if(kind==='kart')return L.filter(a=>a.type==='kart');
  return L;
}
function fillAcc(prefix,kind,sel,via,label,noVia){
  const box=$(prefix+'-accbox');if(!box)return;
  const L=allowed(kind);
  box.dataset.kind=kind;box.dataset.label=label||'';box.dataset.novia=noVia?'1':'';
  if(!L.length){box.innerHTML=`<label class="${LBL}">${label}</label><p class="text-xs text-rose-500">Uygun kasa yok. Önce «Kasalar» sekmesinden ${kind==='kart'?'kredi kartı':'kasa'} ekle.</p>`;return;}
  if(!L.some(a=>a.id===sel))sel=L[0].id;
  const a=accOf(sel);
  let h=`<label class="${LBL}">${label}</label><select id="${prefix}-acc" onchange="accChanged('${prefix}')" class="${INP}">${L.map(x=>`<option value="${x.id}"${x.id===sel?' selected':''}>${E(x.type==='kart'&&x.bankId&&accOf(x.bankId)?accOf(x.bankId).name+' · '+x.name:x.name)} (${TN[x.type]})</option>`).join('')}</select>`;
  if(!noVia&&a&&a.type==='kart'&&(a.extraCards||[]).length)
    h+=`<label class="${LBL} mt-2">Hangi kartla?</label><select id="${prefix}-via" class="${INP}"><option value="">Ana kart</option>${a.extraCards.map(n=>`<option value="${E(n)}"${n===via?' selected':''}>${E(n)} (ek kart)</option>`).join('')}</select>`;
  box.innerHTML=h;
}
W.accChanged=function(prefix){
  const box=$(prefix+'-accbox');if(!box)return;
  fillAcc(prefix,box.dataset.kind,$(prefix+'-acc').value,'',box.dataset.label,!!box.dataset.novia);
};
const val=id=>{const e=$(id);return e?e.value:''};

W.txSetMode=function(k){drawTx(k,{amt:val('tx-amount'),desc:val('tx-desc'),date:val('tx-date')});};
const MAYLAR=['Ocak','Şubat','Mart','Nisan','Mayıs','Haziran','Temmuz','Ağustos','Eylül','Ekim','Kasım','Aralık'];
function shiftMonth(dateStr,off){const d=new Date((dateStr||todayStr()).slice(0,7)+'-01T00:00:00');d.setMonth(d.getMonth()+off);return d.getFullYear()+'-'+pad(d.getMonth()+1);}
function monthLabel(ym){const [y,m]=ym.split('-').map(Number);return MAYLAR[m-1]+' '+y;}
function monthSel(id,dateStr,off,onch){
  const o=[[-1,''],[0,' (işlem tarihi)'],[1,'']].map(([k,t])=>`<option value="${k}"${k===off?' selected':''}>${monthLabel(shiftMonth(dateStr,k))}${t}</option>`).join('');
  return `<label class="${LBL}">Hangi aya sayılsın?</label><select id="${id}" class="${INP}"${onch?` onchange="${onch}"`:''}>${o}</select><p class="text-[11px] text-slate-500 mt-1">Para tarihinde kasaya girer/çıkar; aylık gelir-gider toplamı ve zarflarda seçtiğin ay görünür. Örn. 31 Aralık maaşı → Ocak.</p>`;
}
let txMOff=0;
W.txMonthDraw=function(){const b=$('tx-mbox');if(!b)return;const sel=$('tx-cm');if(sel)txMOff=parseInt(sel.value,10)||0;b.innerHTML=monthSel('tx-cm',val('tx-date')||todayStr(),txMOff,"txMonthDraw()");};
W.edMonthDraw=function(){const b=$('ed-mbox'),d=$('ed-date');if(!b||!d)return;const sel=$('ed-cm'),off=sel?parseInt(sel.value,10)||0:0;b.innerHTML=monthSel('ed-cm',d.value||todayStr(),off,'');};
function drawTx(mode,keep,pre){
  txMode=mode;keep=keep||{};pre=pre||{};
  const tab=(k,l)=>`<button type="button" onclick="txSetMode('${k}')" class="py-2 rounded-lg text-xs sm:text-sm font-semibold transition-all ${txMode===k?'bg-white dark:bg-[#0F172A] shadow-sm '+MC[k]:'text-slate-500 dark:text-slate-400'}">${l}</button>`;
  const m=txMode;
  let h=`<div class="grid grid-cols-4 gap-1.5 p-1 rounded-xl bg-slate-100 dark:bg-[#1E293B]">${tab('gider','Gider')}${tab('gelir','Gelir')}${tab('taksit','Taksit')}${tab('transfer','Transfer')}</div>`;
  h+=`<div><label class="${LBL}">${m==='taksit'?'Toplam tutar (₺)':'Tutar (₺)'}</label><input type="number" id="tx-amount" step="any" min="0.01" required inputmode="decimal" placeholder="Örn: 1450" value="${E(keep.amt||'')}" oninput="txPrev()" class="${INP}"></div>`;
  if(m==='gider')h+=`<div id="tx-accbox"></div>`;
  else if(m==='gelir')h+=`<div id="tx-accbox"></div>`;
  else if(m==='taksit')h+=`<div id="tx-accbox"></div><div><label class="${LBL}">Taksit sayısı</label><input type="number" id="tx-cnt" min="2" max="60" value="3" oninput="txPrev()" class="${INP}"><p id="tx-prev" class="text-xs text-slate-500 mt-1"></p></div>`;
  else h+=`<div id="tx-accbox"></div><div id="tot-accbox"></div>`;
  if(m!=='transfer')h+=`<div><label class="${LBL}">Kategori</label><select id="tx-category" class="${INP}">${catOptions(m==='gelir'?'Maaş / Gelir':'Market',m==='gelir'?'gelir':'gider')}</select></div>`;
  if(m==='gider'||m==='taksit')h+=`<div id="tx-rc" class="rounded-xl border border-dashed border-slate-300 dark:border-slate-700 p-3"><div class="flex items-center gap-2"><label class="flex-1 cursor-pointer text-sm font-semibold text-sky-600 dark:text-sky-400 flex items-center gap-2"><i data-lucide="camera" class="w-4 h-4"></i><span>Fiş fotoğrafı çek / seç</span><input type="file" id="tx-rcfile" accept="image/*" class="hidden" onchange="rcPick(this)"></label><span id="tx-rcx"></span></div><div id="tx-rcinfo" class="text-[11px] text-slate-500 dark:text-slate-400 mt-1">Tutar, tarih ve yeri fişten okumaya çalışırım. Fotoğraf giderle birlikte saklanır.</div><img id="tx-rcimg" class="hidden mt-2 rounded-lg max-h-40 mx-auto"></div>`;
  h+=`<div><label class="${LBL}">Açıklama / not ${m==='transfer'?'(isteğe bağlı)':'(isteğe bağlı)'}</label><input type="text" id="tx-desc" placeholder="Örn: Haftalık market" value="${E(keep.desc||'')}" class="${INP}"></div>`;
  h+=`<div><label class="${LBL}">Tarih</label><input type="date" id="tx-date" value="${E(keep.date||todayStr())}" required oninput="txMonthDraw()" class="${INP}"></div>`;
  if(m==='gider'||m==='gelir')h+=`<div id="tx-mbox"></div>`;
  if(m==='gider'||m==='gelir')h+=`<div><label class="${LBL}">Tekrar</label><select id="tx-rep" class="${INP}"><option value="">Tek seferlik</option><option value="1">Her ay otomatik ekle (aynı tutar, aynı gün)</option><option value="ASK">Her ay hatırlat, tutarı ben gireyim</option></select><p class="text-[11px] text-slate-500 mt-1">Günü gelince ve 1 gün önce bildirim gelir. <button type="button" onclick="closeModal('tx-modal');openNotif()" class="underline text-emerald-600">Bildirim ayarı</button></p></div>`;
  h+=`<button type="submit" class="w-full py-3 rounded-xl bg-emerald-500 hover:bg-emerald-600 text-white font-semibold text-sm shadow-lg shadow-emerald-500/25 transition-all">Kaydet</button>`;
  $('tx-form-body').innerHTML=h;
  if(m==='gider')fillAcc('tx','all',pre.acc,'','Hangi kasadan / kartla ödedin?');
  else if(m==='gelir')fillAcc('tx','nakitbanka',pre.acc,'','Hangi kasaya girdi?',true);
  else if(m==='taksit')fillAcc('tx','kart',pre.acc,'','Hangi kartla?');
  else{fillAcc('tx','nakitbanka',pre.from,'','Nereden?',true);fillAcc('tot','all',pre.to,'','Nereye? (kart seçersen kart ödemesi olur)',true);}
  if(m==='gider'||m==='gelir'){txMOff=0;txMonthDraw();}
  rcDraw();lucide.createIcons();
  txPrev();
}
W.txPrev=function(){
  const p=$('tx-prev');if(!p)return;const t=num(val('tx-amount')),n=Math.floor(num(val('tx-cnt')));
  p.textContent=(t>0&&n>=2)?`Aylık ≈ ${tl2(r2(t/n))} × ${n} taksit`:'';
};
W.openTransactionModal=function(mode,pre){
  RC={url:null,busy:false};
  drawTx(mode||'gider',null,pre||{});
  openModal('tx-modal');
  setTimeout(()=>{const e=$('tx-amount');if(e)e.focus();},100);
};
W.handleAddTransaction=function(e){
  e.preventDefault();
  const m=txMode,amount=num(val('tx-amount'));
  if(!(amount>0))return showToast('Tutarı gir');
  const date=val('tx-date')||todayStr(),note=(val('tx-desc')||'').trim();
  const base={id:nid(),date,tag:'Ben',installments:1,currentInstallment:1};
  if((m==='gider'||m==='gelir')&&$('tx-cm')){const o=parseInt(val('tx-cm'),10)||0;if(o)base.countMonth=shiftMonth(date,o);}
  const accId=val('tx-acc'),via=val('tx-via')||'';
  if(m==='transfer'){
    const f=accOf(accId),to=accOf(val('tot-acc'));
    if(!f||!to)return showToast('Kasaları seç');
    if(f.id===to.id)return showToast('Aynı kasaya transfer olmaz');
    state.transactions.unshift(Object.assign(base,{type:'transfer',amount,fromId:f.id,toId:to.id,category:'Transfer',
      description:note||(to.type==='kart'?'Kart ödemesi: '+to.name:'Transfer: '+f.name+' → '+to.name)}));
  }else{
    const a=accOf(accId);if(!a)return showToast('Önce bir kasa ekle (Kasalar sekmesi)');
    const category=val('tx-category');
    if(m==='taksit'){
      const n=Math.floor(num(val('tx-cnt')));if(!(n>=2))return showToast('Taksit sayısı en az 2');
      state.transactions.unshift(Object.assign(base,{type:'gider',amount:r2(amount/n),installments:n,category,description:note||category,accountId:a.id,viaCard:via}));
    }else{
      const type=m==='gelir'?'gelir':'gider';
      state.transactions.unshift(Object.assign(base,{type,amount,category,description:note||category,accountId:a.id,viaCard:type==='gider'?via:''}));
      if(val('tx-rep')){
        const d=new Date(date+'T00:00:00');
        const ask=val('tx-rep')==='ASK';state.recurring.push({id:nid(),name:note||category,type,amount:ask?0:amount,ask,category,day:Math.min(31,d.getDate()),active:true,lastMonth:monthKey(d),accountId:a.id,viaCard:type==='gider'?via:''});
      }
    }
  }
  if(RC.url&&(m==='gider'||m==='taksit')&&state.transactions[0]===base){base.receipt=true;rcPut(base.id,RC.url);RC={url:null,busy:false};}
  saveState();closeModal('tx-modal');renderAll();
  showToast(m==='gelir'?'Gelir eklendi':m==='transfer'?'Transfer kaydedildi':m==='taksit'?'Taksit eklendi':'Gider eklendi');
};
W.quickAddExpense=function(desc,amount,category){
  const a=state.accounts.find(x=>x.type==='nakit')||state.accounts.find(x=>x.type==='banka');
  if(!a)return showToast('Önce bir nakit veya banka kasası ekle');
  state.transactions.unshift({id:nid(),type:'gider',amount,description:desc,category,tag:'Ben',installments:1,currentInstallment:1,date:todayStr(),accountId:a.id,viaCard:''});
  saveState();renderAll();showToast(`${desc} (${formatTL(amount)}) eklendi!`);
};

// ---------- otomatik aylık işlemler ----------
W.runRecurring=function(silent){
  if(!Array.isArray(state.recurring))state.recurring=[];
  const now=new Date(),today=now.getFullYear()+'-'+pad(now.getMonth()+1)+'-'+pad(now.getDate());
  const defAcc=t=>{const a=state.accounts.find(x=>x.type==='nakit')||state.accounts.find(x=>x.type==='banka');return a?a.id:''};
  let added=0,pend=0;
  for(const r of state.recurring){
    if(!r.active)continue;
    let [y,m]=(r.lastMonth||monthKey(now)).split('-').map(Number);
    for(let g=0;g<24;g++){
      m++;if(m>12){m=1;y++;}
      const last=new Date(y,m,0).getDate(),ds=y+'-'+pad(m)+'-'+pad(Math.min(r.day,last));
      if(ds>today)break;
      const accId=(r.accountId&&accOf(r.accountId))?r.accountId:defAcc();
      if(r.ask||!(r.amount>0)){
        state.pending=state.pending||[];const key=r.id+'|'+ds;
        if(!state.pending.some(x=>x.key===key))state.pending.push({id:nid(),key,ruleId:r.id,name:r.name,type:r.type,category:r.category,date:ds,accountId:accId,viaCard:r.viaCard||''});
        r.lastMonth=y+'-'+pad(m);pend++;continue;
      }
      state.transactions.unshift({id:nid(),type:r.type,amount:r.amount,description:r.name,category:r.category,date:ds,tag:'Ben',installments:1,currentInstallment:1,auto:true,ruleId:r.id,
        accountId:accId,viaCard:r.viaCard||''});
      r.lastMonth=y+'-'+pad(m);added++;
    }
  }
  if(added||pend){saveState();if(!silent||pend)renderAll();if(added)showToast(`${added} otomatik işlem eklendi`);else showToast('Tutarını girmen gereken işlem var');}
  return added;
};

// ---------- düzenleme penceresi: kasa seçimi + kasa/otomatik kayıtları ----------
const _openEdit=W.openEdit,_saveEdit=W.saveEdit,_askDel=W.askDel,_edType=W.edTypeChanged;
function injectAcc(type,accId,via){
  const f=$('edit-form');if(!f)return;const btns=f.lastElementChild;
  const d=document.createElement('div');d.id='ed-accbox';f.insertBefore(d,btns);
  fillAcc('ed',type==='gelir'?'nakitbanka':'all',accId,via,'Kasa / kart',type==='gelir');
}
W.openEdit=function(kind,id){
  _openEdit(kind,id);
  if(kind==='tx'){const t=state.transactions.find(x=>x.id===id);if(t&&t.type!=='transfer'){injectAcc(t.type,t.accountId,t.viaCard||'');
    const f=$('edit-form'),d=$('ed-date');
    if(f&&d&&t.installments<=1){const off=t.countMonth?(['-1','0','1'].map(Number).find(k=>shiftMonth(t.date,k)===t.countMonth)||0):0;
      const box=document.createElement('div');box.id='ed-mbox';f.insertBefore(box,f.lastElementChild);box.innerHTML=monthSel('ed-cm',t.date,off,'');
      d.addEventListener('input',edMonthDraw);}}}
  else if(kind==='rec'){const r=id==null?{type:'gider'}:(state.recurring||[]).find(x=>x.id===id);if(r)injectAcc(r.type,r.accountId,r.viaCard||'');
    const am=$('ed-amount');if(am){am.required=false;am.removeAttribute('min');am.placeholder='Her ay değişiyorsa boş bırak';if(!(+am.value>0))am.value='';
      const lb=am.parentElement&&am.parentElement.querySelector('label');if(lb)lb.textContent='Tutar (₺) · her ay değişiyorsa boş bırak, günü gelince bildirimle sorulur';}}
};
W.edTypeChanged=function(){
  _edType();
  const box=$('ed-accbox');if(!box)return;const t=val('ed-type');
  fillAcc('ed',t==='gelir'?'nakitbanka':'all',val('ed-acc'),val('ed-via'),'Kasa / kart',t==='gelir');
};
W.saveEdit=function(e){
  if(!editCtx)return _saveEdit(e);
  const {kind,id}=editCtx;
  if(kind==='delacc'){
    e.preventDefault();const a=accOf(id);if(!a)return;
    if(state.accounts.some(x=>x.type==='kart'&&x.bankId===id)){closeModal('edit-modal');return showToast('Bu bankaya bağlı kart var. Önce kartı sil');}
    if(state.accounts.length<=1){closeModal('edit-modal');return showToast('En az bir kasa kalmalı');}
    const gone=state.transactions.filter(t=>t.accountId===id||t.fromId===id||t.toId===id);
    gone.forEach(t=>{if(t.receipt&&W.rcDel)rcDel(t.id);});
    state.transactions=state.transactions.filter(t=>!(t.accountId===id||t.fromId===id||t.toId===id));
    state.recurring=(state.recurring||[]).map(r=>r.accountId===id?Object.assign(r,{accountId:''}):r);
    state.accounts=state.accounts.filter(x=>x.id!==id);
    saveState();closeModal('edit-modal');renderAll();showToast('Kasa ve '+gone.length+' işlemi silindi');return;
  }
  if(kind==='sync'){
    e.preventDefault();const a=accOf(id);if(!a)return;
    const l=$('sy-lim')?val('sy-lim'):'',dv=val('sy-debt');
    let target=null;if(String(dv).trim()!=='')target=num(dv);else if(String(l).trim()!==''&&(+a.limit||0)>0)target=(+a.limit)-num(l);
    if(target===null||!isFinite(target))return showToast('Bir rakam yaz');
    const diff=r2(target-debtOf(a));a.opening=r2((+a.opening||0)+diff);
    saveState();closeModal('edit-modal');renderAll();showToast('Eşitlendi: borç '+tl2(target)+(diff?' (fark '+(diff>0?'+':'')+tl2(diff)+')':''));return;
  }
  if(kind==='notif'){e.preventDefault();const n=nf();n.on=$('nt-on').checked;n.before=$('nt-before').checked;n.same=$('nt-same').checked;n.hour=parseInt(val('nt-hour'),10)||9;saveState();closeModal('edit-modal');notifSync(true).then(()=>showToast(n.on?'Bildirimler güncellendi':'Bildirimler kapatıldı'));return;}
  if(kind==='acc'){
    e.preventDefault();
    const name=val('ed-name').trim();if(!name)return;
    const type=editCtx.type,open=num(val('ed-open'));
    let a=id?accOf(id):null;
    if(!a){a={id:'a'+nid(),type,name};state.accounts.push(a);}
    a.name=name;a.opening=open;
    if(type==='kart'){a.limit=Math.max(0,num(val('ed-limit')));
      const c=Math.floor(num(val('ed-close'))),d=Math.floor(num(val('ed-due')));
      a.closingDay=(c>=1&&c<=31)?c:0;a.dueDay=(d>=1&&d<=31)?d:0;a.bankId=val('ed-bank')||'';a.extraCards=a.extraCards||[];a.extraOpening=a.extraOpening||{};}
    saveState();closeModal('edit-modal');renderAll();showToast('Kasa kaydedildi');return;
  }
  if(kind==='rec'){
    e.preventDefault();
    const amt=Math.max(0,num(val('ed-amount')));
    const day=Math.min(31,Math.max(1,parseInt(val('ed-day'),10)||1));
    state.recurring=state.recurring||[];
    const type=val('ed-type'),acc=val('ed-acc'),via=val('ed-via')||'';
    const vals={name:val('ed-name').trim(),type,amount:amt,ask:!(amt>0),category:val('ed-cat'),day,active:$('ed-active').checked,accountId:acc,viaCard:type==='gider'?via:''};
    if(id==null){
      const now=new Date(),prev=new Date(now.getFullYear(),now.getMonth()-1,1),startPrev=$('ed-now')&&$('ed-now').checked;
      state.recurring.push(Object.assign({id:nid()},vals,{lastMonth:startPrev?monthKey(prev):monthKey(now)}));
    }else Object.assign(state.recurring.find(x=>x.id===id),vals);
    saveState();closeModal('edit-modal');runRecurring(true);renderAll();showToast('Kaydedildi');return;
  }
  if(kind==='tx'){
    const t=state.transactions.find(x=>x.id===id);
    const acc=val('ed-acc'),via=val('ed-via')||'',cmo=$('ed-cm')?parseInt(val('ed-cm'),10)||0:null;
    _saveEdit(e);
    if(t&&cmo!==null){if(cmo)t.countMonth=shiftMonth(t.date,cmo);else delete t.countMonth;saveState();renderAll();}
    if(t&&acc&&accOf(acc)){
      t.accountId=acc;t.viaCard=t.type==='gider'?via:'';
      if(t.type==='gelir'&&accOf(acc).type==='kart'){const a=state.accounts.find(x=>x.type!=='kart');if(a)t.accountId=a.id;t.viaCard='';}
      saveState();renderAll();
    }
    return;
  }
  return _saveEdit(e);
};
W.askDel=function(btn,kind,id){
  if(kind!=='acc'&&kind!=='ek')return _askDel(btn,kind,id);
  if(btn.dataset.arm==='1'){
    if(kind==='acc'){
      const used=state.transactions.some(t=>t.accountId===id||t.fromId===id||t.toId===id);
      if(used){renderAll();openDelAcc(id);return;}
      if(state.accounts.some(x=>x.type==='kart'&&x.bankId===id)){showToast('Bu bankaya bağlı kart var. Önce kartı sil');renderAll();return;}
      if(state.accounts.length<=1){showToast('En az bir kasa kalmalı');renderAll();return;}
      state.accounts=state.accounts.filter(a=>a.id!==id);showToast('Kasa silindi');
    }else{
      const [aid,k]=String(id).split('|'),a=accOf(aid);
      if(a&&a.extraCards){const n=a.extraCards[+k];a.extraCards.splice(+k,1);if(a.extraOpening)delete a.extraOpening[n];showToast('Ek kart kaldırıldı');}
    }
    saveState();renderAll();return;
  }
  btn.dataset.arm='1';
  btn.className='px-2 py-1 rounded-lg bg-rose-500 text-white text-xs font-semibold';btn.textContent='Emin misin?';
  setTimeout(()=>{if(btn.isConnected)renderAll();},3000);
};

// ---------- zarflar (4 sade zarf) ----------
W.renderEnvelopes=function(){
  const box=$('envelopes-grid');if(!box)return;
  const ym=todayStr().slice(0,7),spent={};
  state.transactions.filter(t=>t.type==='gider'&&txMonth(t)===ym).forEach(t=>{const z=zarfOf(t.category);spent[z]=(spent[z]||0)+t.amount;});
  box.innerHTML=Object.keys(ZARF).map(k=>{
    const z=ZARF[k],limit=+state.envelopes[k]||0,sp=spent[k]||0,over=limit>0&&sp>limit,pct=limit>0?Math.min(100,Math.round(sp/limit*100)):0;
    return `<div class="p-4 rounded-xl bg-slate-50 dark:bg-[#1E293B]/50 border ${over?'border-rose-400/60':'border-slate-200/80 dark:border-slate-700/60'}">
      <div class="flex items-center justify-between mb-3"><div class="flex items-center gap-2"><div class="w-8 h-8 rounded-lg flex items-center justify-center" style="background:${z.color}18;color:${z.color}"><i data-lucide="${z.icon}" class="w-4 h-4"></i></div><span class="font-semibold text-sm text-slate-900 dark:text-white">${k}</span></div>
      <button onclick="openEnvelopeModal('${k}')" class="text-xs font-medium text-emerald-600 dark:text-emerald-400 hover:underline">Limit belirle</button></div>
      <div class="flex items-baseline justify-between mb-1.5"><span class="money-val text-lg font-bold ${over?'text-rose-500':'text-slate-900 dark:text-white'}">${formatTL(sp)}</span><span class="money-val text-xs text-slate-400">${limit>0?'/ '+formatTL(limit):'limit yok'}</span></div>
      <div class="w-full h-2 rounded-full bg-slate-200 dark:bg-slate-700 overflow-hidden mb-2"><div class="h-full rounded-full ${over?'bg-rose-500':'bg-emerald-500'}" style="width:${pct}%"></div></div>
      <p class="text-xs ${over?'text-rose-500 font-semibold':'text-slate-500 dark:text-slate-400'}">${limit>0?(over?`<span class="money-val">${formatTL(sp-limit)}</span> limit aşımı`:`Kalan: <span class="money-val">${formatTL(limit-sp)}</span>`):'Bu ayın limitini belirle'}</p>
      <p class="text-[10px] text-slate-400 mt-1.5">${z.cats.join(' · ')}</p></div>`;
  }).join('');
};
const _openEnv=W.openEnvelopeModal;
W.openEnvelopeModal=function(cat){_openEnv(cat);const e=$('env-limit-input');if(e&&!(+state.envelopes[cat]>0))e.value='';};

// ---------- Varlıklar ----------
W.updateAsset=function(id,field,v){
  const a=state.assets.find(x=>x.id===id);if(!a)return;
  a.amount=Math.max(0,num(v));saveState();renderAll();
};
function holdCard(a){
  const r=rateOf(a.id),v=r?(+a.amount||0)*r.b:0;
  return `<div class="p-4 rounded-xl bg-slate-50 dark:bg-[#1E293B]/60 border border-slate-200/80 dark:border-slate-700/60 space-y-2.5">
    <div class="flex items-center justify-between gap-2"><span class="text-sm font-bold text-slate-900 dark:text-white">${E(a.name)}</span>
    <span class="text-[10px] text-slate-400 text-right">${r?`alış ${tl2(r.b)}<br>satış ${tl2(r.s)}`:'kur bekleniyor'}</span></div>
    <div class="money-val text-lg font-extrabold text-emerald-600 dark:text-emerald-400">${tl2(v)}</div>
    <div><label class="text-[10px] text-slate-400 block mb-0.5">Miktar (${E(a.unit)})</label><input type="number" step="any" min="0" value="${a.amount||''}" placeholder="0" onchange="updateAsset('${a.id}','amount',this.value)" class="w-full px-2 py-1.5 rounded-lg bg-white dark:bg-[#0F172A] border border-slate-200 dark:border-slate-700 text-sm text-slate-900 dark:text-white"></div></div>`;
}
function renderVarlik(){
  const root=$('varlik-root');if(!root)return;
  const ae=document.activeElement;
  if(ae&&root.contains(ae)&&ae.tagName==='INPUT'&&ae.value!==''&&!rateBusy)return;
  const T=kasaTotals(),net=T.kasa-T.borc+T.altin+T.doviz;
  const at=state.rates&&state.rates.at?new Date(state.rates.at).toLocaleString('tr-TR',{day:'numeric',month:'short',hour:'2-digit',minute:'2-digit'}):'';
  const st=rateStatus==='loading'?'Kurlar güncelleniyor…':rateStatus==='err'?(at?'Kur alınamadı, son kurlar kullanılıyor ('+at+')':'Kur alınamadı. İnternet bağlantını kontrol et.'):(at?'Canlı kur · son güncelleme '+at:'Kurlar çekiliyor…');
  const chip=(l,v,c)=>`<div class="p-3 rounded-xl bg-slate-50 dark:bg-[#1E293B]/60"><span class="text-[10px] uppercase tracking-wider text-slate-400 block">${l}</span><span class="money-val text-sm font-bold ${c||'text-slate-900 dark:text-white'}">${v}</span></div>`;
  root.innerHTML=`<div class="space-y-6">
    <div class="${CARD}"><div class="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-4">
      <div><h3 class="font-bold text-base text-slate-900 dark:text-white flex items-center gap-2"><i data-lucide="gem" class="w-4 h-4 text-emerald-500"></i> Net Varlık</h3>
      <p class="text-xs text-slate-500 dark:text-slate-400 mt-0.5">Kasalar + altın + döviz − kart borcu</p></div>
      <div class="px-4 py-2.5 rounded-xl bg-gradient-to-r from-[#0F172A] to-[#1E293B] text-white border border-slate-700/60"><span class="text-[10px] uppercase tracking-wider text-slate-400 block">Toplam net varlık</span><span class="money-val text-xl font-extrabold ${net<0?'text-rose-400':'text-emerald-400'}">${tl2(net)}</span></div></div>
      <div class="grid grid-cols-2 md:grid-cols-5 gap-2.5">${chip('Nakit',tl2(T.nakit))}${chip('Banka',tl2(T.banka))}${chip('Kart borcu',tl2(T.borc),T.borc>0?'text-rose-500':'')}${chip('Altın',tl2(T.altin),'text-amber-600 dark:text-amber-400')}${chip('Döviz',tl2(T.doviz),'text-sky-600 dark:text-sky-400')}</div></div>
    <div class="${CARD}"><div class="flex items-center justify-between gap-3 mb-4"><div><h3 class="font-bold text-base text-slate-900 dark:text-white">Altın</h3><p class="text-xs text-slate-500 dark:text-slate-400 mt-0.5">${st}</p></div>
      <button onclick="fetchRates(true)" class="${SMALLBTN}"><i data-lucide="refresh-cw" class="w-3.5 h-3.5 ${rateBusy?'animate-spin':''}"></i> Kurları yenile</button></div>
      <div class="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">${state.assets.filter(a=>a.kind==='altin').map(holdCard).join('')}</div></div>
    <div class="${CARD}"><h3 class="font-bold text-base text-slate-900 dark:text-white mb-1">Döviz</h3><p class="text-xs text-slate-500 dark:text-slate-400 mb-4">Nakit/banka toplamına karışmaz, ayrı gösterilir. Net varlığa alış kuruyla eklenir.</p>
      <div class="grid grid-cols-1 sm:grid-cols-3 gap-4">${state.assets.filter(a=>a.kind==='doviz').map(holdCard).join('')}</div></div></div>`;
}
W.renderAssets=renderVarlik;

// ---------- modal yardımcısı ----------
function mkModal(id,wide){
  if($(id))return;
  const d=document.createElement('div');d.id=id;
  d.className='fixed inset-0 z-50 hidden items-center justify-center bg-slate-950/60 backdrop-blur-sm p-4';
  d.innerHTML=`<div class="bg-white dark:bg-[#0F172A] border border-slate-200 dark:border-slate-800 rounded-2xl w-full ${wide?'max-w-lg':'max-w-md'} p-5 shadow-2xl tab-fade max-h-[90vh] overflow-y-auto" id="${id}-in"></div>`;
  document.body.appendChild(d);
}
const MH=(title,id)=>`<div class="flex items-center justify-between mb-4"><h3 class="text-base font-bold text-slate-900 dark:text-white">${title}</h3><button type="button" onclick="closeModal('${id}')" class="p-1.5 rounded-lg text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800"><i data-lucide="x" class="w-5 h-5"></i></button></div>`;
const BTN1='w-full py-3 rounded-xl bg-emerald-500 hover:bg-emerald-600 text-white font-semibold text-sm';
const BTN2='px-3 py-2 rounded-xl bg-slate-100 dark:bg-[#1E293B] text-xs font-semibold text-slate-700 dark:text-slate-300';

// ---------- tutarı girilmeyi bekleyenler ----------
function renderPending(){
  let box=$('pending-box');const L=state.pending||[];
  if(!box){const st=$('kasa-strip');if(!st)return;box=document.createElement('div');box.id='pending-box';st.parentNode.insertBefore(box,st);}
  if(!L.length){box.innerHTML='';return;}
  box.innerHTML=`<div class="rounded-2xl p-4 bg-amber-50 dark:bg-amber-500/10 border border-amber-200/70 dark:border-amber-500/30 space-y-3">
    <p class="text-xs font-bold text-amber-800 dark:text-amber-300 flex items-center gap-1.5"><i data-lucide="bell-ring" class="w-4 h-4"></i> Tutarını girmeni bekleyen ${L.length} işlem</p>
    ${L.map(p=>`<div class="flex flex-wrap items-center gap-2"><div class="min-w-0 flex-1 basis-40"><p class="text-sm font-semibold text-slate-900 dark:text-white truncate">${E(p.name)}</p><p class="text-[11px] text-slate-500 dark:text-slate-400">${p.date} · ${p.type==='gelir'?'gelir':'gider'}${accOf(p.accountId)?' · '+E(accOf(p.accountId).name):''}</p></div>
      <input id="pd-${p.id}" type="number" inputmode="decimal" step="any" min="0" placeholder="Tutar ₺" class="w-28 px-2.5 py-2 rounded-xl bg-white dark:bg-[#0F172A] border border-slate-200 dark:border-slate-700 text-sm text-slate-900 dark:text-white">
      <button onclick="pendAdd(${p.id})" class="px-3 py-2 rounded-xl bg-emerald-500 text-white text-xs font-semibold">Ekle</button>
      <button onclick="pendSkip(${p.id})" class="px-3 py-2 rounded-xl bg-white/70 dark:bg-white/10 text-xs font-semibold text-slate-600 dark:text-slate-300">Atla</button></div>`).join('')}</div>`;
}
W.pendAdd=function(id){
  const p=(state.pending||[]).find(x=>x.id===id);if(!p)return;
  const amt=num(val('pd-'+id));if(!(amt>0))return showToast('Tutarı yaz');
  state.transactions.unshift({id:nid(),type:p.type,amount:amt,description:p.name,category:p.category,date:p.date,tag:'Ben',installments:1,currentInstallment:1,auto:true,ruleId:p.ruleId,accountId:accOf(p.accountId)?p.accountId:'',viaCard:p.viaCard||''});
  state.pending=state.pending.filter(x=>x.id!==id);saveState();renderAll();showToast(p.name+' eklendi');
};
W.pendSkip=function(id){state.pending=(state.pending||[]).filter(x=>x.id!==id);saveState();renderAll();showToast('Atlandı');};

// ---------- hızlı kurulum: listeden banka seç ----------
const BANKS=["Ziraat Bankası","Halkbank","VakıfBank","İş Bankası","Garanti BBVA","Akbank","Yapı Kredi","QNB","DenizBank","TEB","ING","Enpara","Kuveyt Türk","Albaraka Türk","Fibabanka","Şekerbank","Odeabank","Vakıf Katılım","Ziraat Katılım","Emlak Katılım","HSBC","Anadolubank"];
let Q={banks:[]};
const qlist=()=>BANKS.concat(Q.banks.map(b=>b.n).filter(n=>!BANKS.includes(n)));
function qsync(){Q.banks.forEach((b,i)=>{const e=$('kb-'+i);if(e)b.bal=e.value;b.cards.forEach((c,j)=>{['nm','debt','lim','cut','due'].forEach(k=>{const x=$(`kc-${i}-${j}-${k}`);if(x)c[k]=x.value;});});});}
function drawKur(){
  const L=qlist(),have=n=>state.accounts.some(a=>a.type==='banka'&&a.name.toLowerCase()===n.toLowerCase());
  const chips=L.map((n,i)=>{const on=Q.banks.some(b=>b.n===n);return `<button type="button" onclick="kurBank(${i})" class="px-3 py-1.5 rounded-full text-xs font-semibold border ${on?'bg-emerald-500 border-emerald-500 text-white':'bg-slate-50 dark:bg-[#1E293B] border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300'}">${E(n)}${have(n)?' ✓':''}</button>`}).join('');
  const sel=Q.banks.map((b,i)=>`<div class="p-3 rounded-xl bg-slate-50 dark:bg-[#1E293B]/60 border border-slate-200/80 dark:border-slate-700/60 space-y-2">
    <div class="flex items-center justify-between"><b class="text-sm text-slate-900 dark:text-white">${E(b.n)}</b><span class="text-[11px] text-slate-400">${have(b.n)?'Zaten ekli: kartlar buna bağlanır':'Yeni banka hesabı'}</span></div>
    ${have(b.n)?'':`<div><label class="${LBL}">Hesaptaki para (₺)</label><input id="kb-${i}" inputmode="decimal" placeholder="0" value="${E(b.bal)}" class="${INP}"></div>`}
    ${b.cards.map((c,j)=>`<div class="p-2.5 rounded-lg bg-white dark:bg-[#0F172A] border border-slate-200/70 dark:border-slate-700/60 space-y-2">
      <div class="flex items-center justify-between"><span class="text-xs font-semibold text-slate-700 dark:text-slate-300">Kredi kartı ${j+1}</span><button type="button" onclick="kurDel(${i},${j})" class="text-[11px] text-rose-500">Kaldır</button></div>
      <input id="kc-${i}-${j}-nm" placeholder="Kart adı (örn. Bonus, Axess)" value="${E(c.nm)}" class="${INP}">
      <div class="grid grid-cols-2 gap-2"><input id="kc-${i}-${j}-lim" inputmode="decimal" placeholder="Limit ₺" value="${E(c.lim)}" class="${INP}"><input id="kc-${i}-${j}-debt" inputmode="decimal" placeholder="Mevcut borç ₺" value="${E(c.debt)}" class="${INP}"><input id="kc-${i}-${j}-cut" inputmode="numeric" placeholder="Kesim günü" value="${E(c.cut)}" class="${INP}"><input id="kc-${i}-${j}-due" inputmode="numeric" placeholder="Son ödeme günü" value="${E(c.due)}" class="${INP}"></div></div>`).join('')}
    <button type="button" onclick="kurCard(${i})" class="${BTN2}">+ Kredi kartı ekle</button></div>`).join('');
  $('kur-modal-in').innerHTML=MH('⚡ Hızlı kurulum','kur-modal')+`<div class="space-y-4">
    <p class="text-xs text-slate-500 dark:text-slate-400">Bankana dokun, hesapta kaç lira olduğunu yaz. Kredi kartın varsa «Kredi kartı ekle»ye bas: kart o bankaya bağlanır. Boş bıraktığın alan 0 sayılır.</p>
    <div class="flex flex-wrap gap-2">${chips}</div>
    <div class="flex gap-2"><input id="kur-x" placeholder="Listede yoksa banka adı yaz" class="${INP}"><button type="button" onclick="kurAdd()" class="${BTN2} shrink-0">Ekle</button></div>
    ${sel?`<div class="space-y-3">${sel}</div>`:''}
    <button type="button" onclick="kurSave()" class="${BTN1}">Kaydet</button></div>`;
  lucide.createIcons();
}
W.openKurulum=function(){mkModal('kur-modal',true);Q={banks:[]};drawKur();openModal('kur-modal');};
W.kurBank=function(i){qsync();const n=qlist()[i],k=Q.banks.findIndex(b=>b.n===n);if(k>=0)Q.banks.splice(k,1);else Q.banks.push({n,bal:'',cards:[]});drawKur();};
W.kurAdd=function(){qsync();const n=($('kur-x').value||'').trim();if(n&&!Q.banks.some(b=>b.n.toLowerCase()===n.toLowerCase()))Q.banks.push({n,bal:'',cards:[]});drawKur();};
W.kurCard=function(i){qsync();Q.banks[i].cards.push({nm:'',debt:'',lim:'',cut:'',due:''});drawKur();};
W.kurDel=function(i,j){qsync();Q.banks[i].cards.splice(j,1);drawKur();};
W.kurSave=function(){
  qsync();
  if(!Q.banks.length)return showToast('En az bir banka seç');
  for(const b of Q.banks)for(const c of b.cards){
    const bad=x=>x!==''&&!(Math.floor(num(x))>=1&&Math.floor(num(x))<=31);
    if(bad(c.cut)||bad(c.due))return showToast((c.nm||b.n+' kartı')+': kesim ve son ödeme günü 1-31 arası olmalı');
  }
  let nb=0,nc=0;
  for(const b of Q.banks){
    let bank=state.accounts.find(a=>a.type==='banka'&&a.name.toLowerCase()===b.n.toLowerCase());
    if(!bank){bank={id:'a'+nid(),type:'banka',name:b.n,opening:num(b.bal)};state.accounts.push(bank);nb++;}
    b.cards.forEach((c,j)=>{
      const nm=(c.nm||'').trim()||('Kredi Kartı'+(b.cards.length>1?' '+(j+1):''));
      state.accounts.push({id:'a'+nid(),type:'kart',name:nm,opening:Math.abs(num(c.debt)),limit:Math.abs(num(c.lim)),closingDay:Math.floor(num(c.cut))||0,dueDay:Math.floor(num(c.due))||0,bankId:bank.id,extraCards:[],extraOpening:{}});nc++;
    });
  }
  saveState();closeModal('kur-modal');renderAll();showToast(nb+' banka, '+nc+' kart eklendi');
};

// ---------- fiş fotoğrafı: IndexedDB'de saklanır, tutar/tarih/yer internet varsa OCR ile okunur ----------
let RC={url:null,busy:false};
const idb=()=>new Promise((ok,no)=>{const r=indexedDB.open('butcem_fis',1);r.onupgradeneeded=()=>r.result.createObjectStore('f');r.onsuccess=()=>ok(r.result);r.onerror=()=>no(r.error);});
W.rcPut=async function(id,url){try{const d=await idb();d.transaction('f','readwrite').objectStore('f').put(url,id);}catch(e){}};
W.rcGet=function(id){return idb().then(d=>new Promise(ok=>{const q=d.transaction('f').objectStore('f').get(id);q.onsuccess=()=>ok(q.result||null);q.onerror=()=>ok(null);})).catch(()=>null);};
W.rcDel=async function(id){try{const d=await idb();d.transaction('f','readwrite').objectStore('f').delete(id);}catch(e){}};
function rcDraw(){const im=$('tx-rcimg'),x=$('tx-rcx');if(!im)return;
  if(RC.url){im.src=RC.url;im.classList.remove('hidden');if(x)x.innerHTML='<button type="button" onclick="rcClear()" class="text-xs text-rose-500 font-semibold">Kaldır</button>';}
  else{im.classList.add('hidden');if(x)x.innerHTML='';}}
W.rcClear=function(){RC={url:null,busy:false};rcDraw();const i=$('tx-rcinfo');if(i)i.textContent='Fotoğraf kaldırıldı.';};
function rcShrink(file){return new Promise((ok,no)=>{const u=URL.createObjectURL(file),im=new Image();
  im.onload=()=>{const k=Math.min(1,1400/Math.max(im.width,im.height)),c=document.createElement('canvas');c.width=Math.round(im.width*k);c.height=Math.round(im.height*k);
    const g=c.getContext('2d');g.fillStyle='#fff';g.fillRect(0,0,c.width,c.height);g.drawImage(im,0,0,c.width,c.height);URL.revokeObjectURL(u);ok(c.toDataURL('image/jpeg',0.72));};
  im.onerror=()=>{URL.revokeObjectURL(u);no(new Error('img'));};im.src=u;});}
const MONEY=/\d{1,3}(?:\.\d{3})+,\d{2}|\d+,\d{2}|\d+\.\d{2}(?!\d)/g;
const mval=t=>{const v=parseAmt(t);return v?Math.abs(v.v):0;};
W.parseReceipt=function(text){
  const lines=String(text).split(/\r?\n/).map(l=>l.trim()).filter(Boolean);
  let amount=0,why='';
  const keyRe=/(GENEL\s*TOPLAM|TOPLAM\s*TUTAR|ÖDENECEK|ODENECEK|TOPLAM|TUTAR|TOP\b|TOPLAM\s*:)/i,bad=/KDV|KDU|VERGİ|VERGI|İNDİRİM|INDIRIM|PARA\s*ÜST|NAKİT|NAKIT|KREDİ|KREDI/i;
  for(const l of lines){if(keyRe.test(l)&&!/KDV|KDU|TOPKDV|VERGİ|VERGI/i.test(l)){const m=l.replace(/\s+(?=[.,]\d{2}\b)/g,'').match(MONEY);if(m){const v=mval(m[m.length-1]);if(v>amount){amount=v;why='toplam';}}}}
  if(!amount){const all=[];lines.filter(l=>!bad.test(l)).forEach(l=>(l.match(MONEY)||[]).forEach(t=>all.push(mval(t))));if(all.length){amount=Math.max(...all);why='en büyük tutar';}}
  let date='';const dm=/(\d{1,2})[.\/-](\d{1,2})[.\/-](\d{4}|\d{2})\b/.exec(text);
  if(dm){let d=+dm[1],mo=+dm[2],y=+dm[3];if(y<100)y+=2000;if(mo>=1&&mo<=12&&d>=1&&d<=31&&y>=2000)date=y+'-'+pad(mo)+'-'+pad(d);}
  let shop='';for(const l of lines.slice(0,8)){const t=l.replace(/[^A-Za-zÇĞİÖŞÜçğıöşü0-9 .&'-]/g,' ').replace(/\s+/g,' ').trim();
    if(/[A-Za-zÇĞİÖŞÜçğıöşü]{3,}/.test(t)&&!/FİŞ|FIS|TARİH|TARIH|SAAT|VERGİ|VERGI|NO\b|KASA|EKÜ|EKU|^\d/i.test(t)&&t.length>=3){shop=t.replace(/(\s+\S{1,2})+$/,m=>m.trim().length<=2?'':m).slice(0,40).trim();break;}}
  return {amount,date,shop,why};
};
let tessP=null;
function loadTess(){
  if(window.Tesseract)return Promise.resolve();
  return tessP||(tessP=new Promise((ok,no)=>{const s=document.createElement('script');s.src='https://cdn.jsdelivr.net/npm/tesseract.js@5.1.1/dist/tesseract.min.js';s.onload=ok;s.onerror=()=>{tessP=null;no(new Error('net'));};document.head.appendChild(s);}));}
W.rcOcr=async function(url,onProg){
  await loadTess();
  const w=await Tesseract.createWorker('tur',1,{langPath:'https://cdn.jsdelivr.net/npm/@tesseract.js-data/tur/4.0.0_best_int',logger:m=>{if(onProg&&m.status)onProg(m);}});
  try{const r=await w.recognize(url);return r.data.text||'';}finally{try{await w.terminate();}catch(e){}}
};
W.rcPick=async function(inp){
  const f=inp.files&&inp.files[0];if(!f)return;const info=$('tx-rcinfo');
  try{RC.url=await rcShrink(f);}catch(e){if(info)info.textContent='Fotoğraf açılamadı.';return;}
  rcDraw();inp.value='';RC.busy=true;
  if(info)info.textContent='Fiş okunuyor… (ilk seferde dil dosyası iner, internet gerekir)';
  try{
    const txt=await rcOcr(RC.url,m=>{if(info&&m.status==='recognizing text')info.textContent='Fiş okunuyor… %'+Math.round((m.progress||0)*100);});
    const r=parseReceipt(txt),got=[];
    const am=$('tx-amount');if(am&&r.amount&&!(num(am.value)>0)){am.value=r.amount;got.push(tl2(r.amount));txPrev();}
    const dt=$('tx-date');if(dt&&r.date&&r.date<=todayStr()){dt.value=r.date;got.push(r.date);txMonthDraw&&txMonthDraw();}
    const ds=$('tx-desc');if(ds&&r.shop&&!ds.value){ds.value=r.shop;got.push(r.shop);
      const cat=guessCat(r.shop,'gider'),cs=$('tx-category');if(cs&&cat!=='Diğer'&&[...cs.options].some(o=>o.value===cat))cs.value=cat;}
    if(info)info.innerHTML=got.length?'Fişten okunan: <b>'+E(got.join(' · '))+'</b>. Doğru mu, kontrol et.':'Fişten bilgi çıkaramadım, tutarı elle gir. Fotoğraf yine de kaydedilecek.';
  }catch(e){
    if(info)info.textContent=(e&&e.message==='net')?'İnternet yok, fiş okunamadı. Tutarı elle gir; fotoğraf yine de kaydedilecek.':'Fiş okunamadı. Tutarı elle gir; fotoğraf yine de kaydedilecek.';
  }
  RC.busy=false;
};
W.rcShow=async function(id){
  mkModal('rc-modal',true);const url=await rcGet(id);
  $('rc-modal-in').innerHTML=MH('Fiş','rc-modal')+(url?`<img src="${url}" class="w-full rounded-xl">`:'<p class="text-sm text-slate-500">Bu fişin fotoğrafı bu cihazda bulunamadı.</p>');
  lucide.createIcons();openModal('rc-modal');
};

// ---------- ekstre yükleme ----------
const KEYS=[
  [/UBER ?EATS|GETİR ?YEMEK|YEMEKSEPETI|YEMEKSEPETİ|TRENDYOL ?YEMEK/i,'Dışarıda Yemek'],
  [/ELEKTRİKLİ|ELEKTRIKLI|EV ALET|ARÇELİK|ARCELIK|VESTEL|FAKİR|FAKIR/i,'Alışveriş'],
  [/MİGROS|MIGROS|\bBIM\b|\bBİM\b|A101|ŞOK|\bSOK\b|CARREFOUR|MARKET|MANAV|KASAP|FIRIN/i,'Market'],
  [/SHELL|OPET|\bBP\b|PETROL|TOTAL|AKARYAKIT|TAKSİ|TAKSI|UBER(?! ?EATS)|İETT|IETT|OTOBÜS|METRO|HGS|OGS|MARTI|MARTI/i,'Ulaşım'],
  [/ELEKTRİK|ELEKTRIK|DOĞALGAZ|DOGALGAZ|\bSU\b|TURKCELL|VODAFONE|TÜRK TELEKOM|TURK TELEKOM|İNTERNET|INTERNET|FATURA|SUPERONLINE/i,'Faturalar'],
  [/RESTORAN|RESTAURANT|CAFE|KAFE|YEMEK|GETİR|GETIR|YEMEKSEPETI|TRENDYOL YEMEK|STARBUCKS|BURGER|PİDE|PIDE|LOKANTA|DÖNER|DONER/i,'Dışarıda Yemek'],
  [/NETFLIX|SPOTIFY|YOUTUBE|SİNEMA|SINEMA|STEAM|PLAYSTATION|DISNEY|EXXEN|BLUTV|GAIN/i,'Eğlence'],
  [/ECZANE|HASTANE|KLİNİK|KLINIK|DOKTOR|SAĞLIK|SAGLIK/i,'Sağlık'],
  [/KİRA|KIRA/i,'Kira'],
  [/TRENDYOL|HEPSIBURADA|AMAZON|N11|ZARA|LC WAIKIKI|DEFACTO|MEDIAMARKT|TEKNOSA|IKEA/i,'Alışveriş']
];
const guessCat=(d,type)=>{if(type==='gelir')return /MAAŞ|MAAS|ÜCRET|UCRET/i.test(d)?'Maaş / Gelir':'Ek Gelir';for(const [re,c] of KEYS)if(re.test(d))return c;return 'Diğer';};
function parseAmt(tok){
  tok=String(tok).trim();let neg=false;
  if(/^\(.*\)$/.test(tok)){neg=true;tok=tok.slice(1,-1);}
  if(/^-/.test(tok)||/-$/.test(tok))neg=true;
  const plus=/^\+/.test(tok);
  tok=tok.replace(/[^\d.,]/g,'');if(!tok)return null;
  const lc=tok.lastIndexOf(','),ld=tok.lastIndexOf('.');let n;
  if(lc>=0&&ld>=0)n=lc>ld?tok.replace(/\./g,'').replace(',','.'):tok.replace(/,/g,'');
  else if(lc>=0)n=(tok.length-lc-1<=2)?tok.replace(',','.'):tok.replace(/,/g,'');
  else if(ld>=0)n=(tok.length-ld-1===3&&tok.indexOf('.')===ld)?tok.replace('.',''):tok;
  else n=tok;
  const v=parseFloat(n);if(!isFinite(v))return null;
  return {v:neg?-v:v,signed:neg||plus};
}
function parseDate(m){
  let y,mo,d;
  if(m[4]){y=+m[4];mo=+m[5];d=+m[6];}else{d=+m[1];mo=+m[2];y=+m[3];if(y<100)y+=2000;}
  if(!(mo>=1&&mo<=12&&d>=1&&d<=31))return null;
  return y+'-'+pad(mo)+'-'+pad(d);
}
const DRE=/(\d{1,2})[.\/-](\d{1,2})[.\/-](\d{4}|\d{2})\b|(\d{4})-(\d{2})-(\d{2})/;
function parseStatement(text){
  const rows=[];
  for(let line of String(text).split(/\r?\n/)){
    line=line.trim();if(!line)continue;
    const dm=DRE.exec(line);if(!dm)continue;
    const date=parseDate(dm);if(!date)continue;
    line=line.replace(/(\d)\s{1,3}([.,]\d{2})(?!\d)/g,'$1$2');
    let rest=line.replace(dm[0],' ').replace(/\d{6}\*+\d{2,4}-?/g,' ').replace(/(^|\s)(SATIŞ|SATIS|ÖN OTORİZASYON|ON OTORIZASYON)(-|\s)/gi,' ')
      .replace(/(^|\s)(Alışveriş|Para Transferi|Diğer|Fatura Ödemeleri|Nakit Çekim|Gelen Havale|Giden Havale)(?=\s|$)/gi,' ');
    const toks=rest.match(/[-+(]?\d[\d.,]*\d\)?-?|[-+]?\d/g)||[];
    const money=toks.filter(t=>/[.,]\d{2}\)?-?$/.test(t));
    if(!money.length)continue;
    const a=parseAmt(money[0]);if(!a)continue;
    let v=a.v;
    if(!a.signed){if(/\b(ALACAK|GİRİŞ|GIRIS|YATAN|GELEN)\b/i.test(line))v=Math.abs(v);else if(/\b(BORÇ|BORC|ÇIKIŞ|CIKIS|ÇEKİLEN|CEKILEN)\b/i.test(line))v=-Math.abs(v);}
    let desc=rest;toks.forEach(t=>{desc=desc.replace(t,' ');});
    desc=desc.replace(/["';|\t]+/g,' ').replace(/\b(TL|TRY|₺|ALACAK|BORÇ|BORC|GİRİŞ|GIRIS|ÇIKIŞ|CIKIS)\b/gi,' ').replace(/\s+/g,' ').replace(/^[\s,.\-:]+|[\s,.\-:]+$/g,'');
    rows.push({date,desc:desc.slice(0,70)||'Ekstre kaydı',v});
  }
  return rows;
}
let EX={rows:[],acc:''};
W.getEX=()=>EX;
function drawEkstre(){
  const L=state.accounts;
  const opts=L.map(a=>`<option value="${a.id}"${a.id===EX.acc?' selected':''}>${E(a.type==='kart'&&a.bankId&&accOf(a.bankId)?accOf(a.bankId).name+' · '+a.name:a.name)} (${TN[a.type]})</option>`).join('');
  const step1=`<div class="space-y-3">
    <p class="text-xs text-slate-500 dark:text-slate-400">Bankanın uygulamasından ekstreyi <b>PDF, CSV veya TXT</b> olarak indirip seç ya da satırları kopyalayıp yapıştır. PDF'in içinde yazı olmalı (taranmış resim PDF okunamaz). Tarih ve tutar içeren satırlar alınır, başlıklar atlanır.</p>
    <div><label class="${LBL}">Hangi kasanın ekstresi?</label><select id="ex-acc" onchange="EX_acc(this.value)" class="${INP}">${opts}</select></div>
    <div><label class="${LBL}">Dosya seç (PDF / CSV / TXT)</label><input id="ex-file" type="file" accept=".pdf,application/pdf,.csv,.txt,.tsv,text/plain,text/csv" onchange="exFile(this)" class="${INP}"></div>
    <div><label class="${LBL}">veya ekstre metnini yapıştır</label><textarea id="ex-text" rows="6" placeholder="12.12.2026  MIGROS ANKARA  -245,90&#10;13.12.2026  MAAŞ  30.000,00" class="${INP} font-mono text-xs"></textarea></div>
    <label class="flex items-center gap-2 text-xs text-slate-600 dark:text-slate-400"><input type="checkbox" id="ex-flip" class="w-4 h-4 accent-emerald-500"> İşaretleri ters çevir (ekstrede giriş/çıkış tersse)</label>
    <button type="button" onclick="exParse()" class="${BTN1}">Çözümle ve önizle</button></div>`;
  $('ekstre-modal-in').innerHTML=MH('Ekstre yükle','ekstre-modal')+step1;lucide.createIcons();
}
W.EX_acc=function(v){EX.acc=v;};
let pdfLib=null;
async function loadPdf(){
  if(pdfLib)return pdfLib;
  let lib=$('pdfjs-lib'),wk=$('pdfjs-worker');
  if(!lib||!wk){ /* web surumu: pdf.js internetten indirilir (APK'da gomulu) */
    const B='https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174/';
    const g=async f=>{const r=await fetch(B+f);if(!r.ok)throw new Error('nolib');return r.text();};
    const [a,b]=await Promise.all([g('pdf.min.js'),g('pdf.worker.min.js')]);
    lib={textContent:a};wk={textContent:b};
  }
  const u=URL.createObjectURL(new Blob([lib.textContent],{type:'text/javascript'}));
  await new Promise((ok,no)=>{const sc=document.createElement('script');sc.src=u;sc.onload=ok;sc.onerror=no;document.head.appendChild(sc);});
  W.pdfjsLib.GlobalWorkerOptions.workerSrc=URL.createObjectURL(new Blob([wk.textContent],{type:'text/javascript'}));
  return pdfLib=W.pdfjsLib;
}
async function pdfToText(buf){
  const lib=await loadPdf();
  const pdf=await lib.getDocument({data:new Uint8Array(buf)}).promise;
  const out=[];
  for(let p=1;p<=pdf.numPages;p++){
    const tc=await (await pdf.getPage(p)).getTextContent();
    const items=tc.items.filter(i=>i.str&&i.str.trim()!=='').map(i=>({x:i.transform[4],y:i.transform[5],w:i.width||0,s:i.str}));
    items.sort((a,b)=>b.y-a.y||a.x-b.x);
    let line=[],cy=null;
    const flush=()=>{if(line.length){line.sort((a,b)=>a.x-b.x);let o=line[0].s;
      for(let k=1;k<line.length;k++){const pv=line[k-1],c=line[k];o+=((c.x-(pv.x+pv.w))<1.5||/^[,.]\d/.test(c.s)?'':'  ')+c.s;}   /* "+200" ve ",00 TL" ayri parca gelirse birlestir */
      out.push(o);}line=[];};
    for(const it of items){if(cy===null||Math.abs(it.y-cy)>3){flush();cy=it.y;}line.push(it);}
    flush();
  }
  return out.join('\n');
}
W.exFile=function(inp){
  const f=inp.files&&inp.files[0];if(!f)return;
  if(/\.pdf$/i.test(f.name)||f.type==='application/pdf'){
    showToast('PDF okunuyor…');
    f.arrayBuffer().then(pdfToText).then(t=>{
      if(!t.trim())return showToast('Bu PDF taranmış resim gibi görünüyor, içinde yazı yok. Bankadan metin tabanlı PDF ya da CSV indir');
      $('ex-text').value=t;showToast(f.name+' okundu');exParse();
    }).catch(e=>showToast(String(e&&e.name)==='PasswordException'?'PDF şifreli, şifresiz indir':'PDF okunamadı. Metnini kopyalayıp yapıştırmayı dene'));
    return;
  }
  f.arrayBuffer().then(buf=>{
    let t;try{t=new TextDecoder('utf-8',{fatal:true}).decode(buf);}catch(e){t=new TextDecoder('windows-1254').decode(buf);}
    $('ex-text').value=t;showToast(f.name+' okundu');
  }).catch(()=>showToast('Dosya okunamadı'));
};
W.openEkstre=function(accId){
  if(!state.accounts.length)return showToast('Önce bir kasa ekle');
  mkModal('ekstre-modal',true);EX={rows:[],acc:accId||(state.accounts.find(a=>a.type!=='nakit')||state.accounts[0]).id};
  drawEkstre();openModal('ekstre-modal');
};
W.exParse=function(){
  EX.acc=val('ex-acc')||EX.acc;const a=accOf(EX.acc);if(!a)return;
  const flip=$('ex-flip').checked,txt=val('ex-text');
  const rows=parseStatement(txt);
  if(!rows.length)return showToast('Tarih ve tutar içeren satır bulunamadı');
  const exist=new Set(state.transactions.filter(t=>t.accountId===a.id).map(t=>t.date+'|'+r2(t.amount)+'|'+(t.description||'').toLowerCase()));
  EX.rows=rows.map(r=>{
    let v=flip?-r.v:r.v,type,skip=false;
    if(a.type==='kart'){if(v>0)type='gider';else type='iade';}   // kartta pozitif = harcama; negatif = iade (borcu düşürür) / ödeme
    else type=v<0?'gider':'gelir';
    const amt=Math.abs(v),dup=exist.has(r.date+'|'+r2(amt)+'|'+r.desc.toLowerCase());
    const isRef=type==='iade'&&/İADE|IADE|REFUND|İPTAL|IPTAL|DÜZELTME|DUZELTME/i.test(r.desc);
    return {date:r.date,desc:r.desc,amt,type,cat:guessCat(r.desc,type==='iade'?'gider':type),skip,dup,on:type==='iade'?(isRef&&!dup):(!skip&&!dup),
      note:type==='iade'&&!isRef?'kart ödemesi: kendin «Kart ödemesi yap» ile girdiysen kapalı kalsın':(type==='iade'?'iade: borcu düşürür':'')};
  });
  /* banka ekstresi akilli ayarlari: kendi hesabina transfer, ayni gun iptal/iade cifti, ekstredeki bakiye */
  const tr=x=>String(x||'').toLocaleLowerCase('tr').replace(/\s+/g,' ').trim();
  const nm=/Ad Soyad\s*\/\s*Unvan\s*:\s*(.+?)\s{2,}/.exec(txt),me=nm?tr(nm[1]):'';
  if(me&&me.length>4)EX.rows.forEach(r=>{if(!r.skip&&tr(r.desc).includes(me)){r.self=true;r.on=false;r.note='kendi hesabına transfer olabilir (kapalı)';}});
  EX.rows.forEach((r,i)=>{if(r.skip||r.self||r.pair)return;
    const j=EX.rows.findIndex((q,k)=>k!==i&&!q.pair&&!q.skip&&!q.self&&q.date===r.date&&q.desc===r.desc&&q.type!==r.type&&Math.abs(q.amt-r.amt)<0.005);
    if(j>=0){r.pair=EX.rows[j].pair=true;r.on=EX.rows[j].on=false;r.note=EX.rows[j].note='aynı gün iptal/iade çifti (kapalı)';}});
  const bm=/(?:^|\s)Bakiye\s*:\s*([\d.,]+)/.exec(txt);EX.bal=bm?parseAmt(bm[1]).v:null;
  drawExPreview();
};
function drawExPreview(){
  const a=accOf(EX.acc),n=EX.rows.filter(r=>r.on).length;
  const rows=EX.rows.map((r,i)=>`<div class="flex items-center gap-2 p-2 rounded-lg ${r.on?'bg-slate-50 dark:bg-[#1E293B]/60':'opacity-60'}">
    <input type="checkbox" ${r.on?'checked':''} onchange="exTog(${i},this.checked)" class="w-4 h-4 accent-emerald-500 shrink-0">
    <div class="min-w-0 flex-1"><p class="text-xs font-semibold text-slate-900 dark:text-white truncate">${E(r.desc)}</p>
      <p class="text-[10px] text-slate-500">${r.date}${r.dup?' · zaten kayıtlı':''}${r.skip?' · ödeme/iade (atlanır)':''}${r.note?' · '+r.note:''}</p>
      ${(r.skip||r.type==='iade')?'':`<select onchange="exCat(${i},this.value)" class="mt-1 text-[11px] px-1.5 py-1 rounded-lg bg-white dark:bg-[#0F172A] border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300">${catOptions(r.cat,r.type)}</select>`}</div>
    <span class="money-val text-xs font-bold shrink-0 ${(r.type==='gelir'||r.type==='iade')?'text-emerald-600 dark:text-emerald-400':'text-slate-900 dark:text-white'}">${(r.type==='gelir'||r.type==='iade')?'+':'-'}${tl2(r.amt)}</span></div>`).join('');
  $('ekstre-modal-in').innerHTML=MH('Önizleme','ekstre-modal')+`<div class="space-y-3">
    <p class="text-xs text-slate-500 dark:text-slate-400"><b>${E(a?a.name:'')}</b> için ${EX.rows.length} satır bulundu. Eklemek istediklerini işaretli bırak, kategorileri düzelt.${(EX.bal!=null&&a&&a.type!=='kart')?` <br>Ekstredeki bakiye: <b>${tl2(EX.bal)}</b> · Kasadaki şimdiki: <b>${tl2(balOf(a))}</b>`:''}</p>
    <div class="space-y-1.5 max-h-[50vh] overflow-y-auto pr-1">${rows}</div>
    <div class="flex gap-2"><button type="button" onclick="drawEkstreBack()" class="${BTN2}">Geri</button><button type="button" onclick="exImport()" class="${BTN1} flex-1">Seçilenleri ekle (${n})</button></div></div>`;
  lucide.createIcons();
}
W.drawEkstreBack=drawEkstre;
W.exTog=function(i,on){EX.rows[i].on=on;drawExPreview();};
W.exCat=function(i,c){EX.rows[i].cat=c;};
W.exImport=function(){
  const a=accOf(EX.acc);if(!a)return;const sel=EX.rows.filter(r=>r.on);
  if(!sel.length)return showToast('Eklenecek satır seçilmedi');
  for(const r of sel){
    if(r.type==='iade')state.transactions.unshift({id:nid(),type:'transfer',amount:r2(r.amt),description:'Kart iadesi/ödemesi: '+r.desc,category:'Transfer',date:r.date,tag:'Ben',installments:1,currentInstallment:1,fromId:'',toId:a.id,imported:true});
    else state.transactions.unshift({id:nid(),type:r.type,amount:r2(r.amt),description:r.desc,category:r.cat,date:r.date,tag:'Ben',installments:1,currentInstallment:1,accountId:a.id,viaCard:'',imported:true});
  }
  saveState();closeModal('ekstre-modal');renderAll();showToast(sel.length+' işlem eklendi');
};

// ---------- bildirimler (otomatik işlemler: 1 gün önce + günü geldiğinde) ----------
const NAT=()=>{try{return!!(W.Capacitor&&Capacitor.isNativePlatform&&Capacitor.isNativePlatform())}catch(e){return false}};
const LN=()=>{try{return NAT()&&Capacitor.Plugins&&Capacitor.Plugins.LocalNotifications||null}catch(e){return null}};
const nf=()=>{if(!state.notif)state.notif={on:true,hour:9,before:true,same:true};return state.notif;};
function notifPlan(now){
  now=now||Date.now();const n=nf(),hr=Number.isInteger(n.hour)?n.hour:9,out=[],base=new Date();
  const add=(y,mo,d,title,body)=>{const at=new Date(y,mo,d,hr,0,0);if(at.getTime()>now+30000)out.push({at,title,body});};
  const accName=id=>{const a=accOf(id);return a?' ('+a.name+')':'';};
  const occ=(day,fn)=>{for(let k=0;k<3;k++){const y=new Date(base.getFullYear(),base.getMonth()+k,1),last=new Date(y.getFullYear(),y.getMonth()+1,0).getDate(),d=Math.min(day,last);fn(y.getFullYear(),y.getMonth(),d);}};
  for(const r of (state.recurring||[])){
    if(!r.active)continue;const inc=r.type==='gelir',amt=tl2(r.amount),ac=accName(r.accountId),ask=r.ask||!(r.amount>0);
    occ(r.day,(y,m,d)=>{
      if(ask){
        if(n.before)add(y,m,d-1,inc?'Yarın gelirin var 💰':'Yarın ödeme var 📅',`Yarın ${r.name} ${inc?'gelirin':'ödemen'} var${ac}. Tutar değişken: günü gelince uygulamadan tutarı gireceksin.`);
        if(n.same)add(y,m,d,inc?'Bugün gelir günü 💰':'Bugün ödeme günü 📅',`Bugün ${r.name} ${inc?'gelirin':'ödemen'} günü${ac}. Ne kadar olduğunu girmek için uygulamayı aç.`);
        return;
      }
      if(n.before)add(y,m,d-1,inc?'Yarın gelirin var 💰':'Yarın ödeme var 📅',inc?`Yarın ${r.name} gelirin yatacak: +${amt}${ac}.`:`Yarın ${r.name} ödemesi gerçekleşecek: ${amt}${ac}.`);
      if(n.same)add(y,m,d,inc?'Bugün gelir günü 💰':'Bugün ödeme günü ✅',inc?`Bugün ${r.name} gelirin günü: +${amt}${ac}. Kayıt uygulamayı açınca otomatik düşer.`:`Bugün ${r.name} ödemesi gerçekleşti: ${amt}${ac}. Kayıt uygulamayı açınca otomatik düşer.`);
    });
  }
  for(const b of (state.fixedBills||[])){
    if(b.paid)continue;const m=/\d{1,2}/.exec(String(b.dueDate||''));const day=m?+m[0]:0;if(!(day>=1&&day<=31))continue;
    const amt=tl2(b.amount);
    occ(day,(y,mo,d)=>{
      if(n.before)add(y,mo,d-1,'Yarın ödeme var 📅',`Yarın ${b.name} ödemen var: ${amt}.`);
      if(n.same)add(y,mo,d,'Bugün ödeme günü 📅',`Bugün ${b.name} ödeme günü: ${amt}. Ödediysen listeden işaretle.`);
    });
  }
  return out.sort((a,b)=>a.at-b.at);
}
let notifState='',nT=null;
async function notifSync(ask){
  const L=LN();if(!L)return;
  try{
    const pend=await L.getPending();const mine=(pend.notifications||[]).filter(x=>x.id>=1000);
    if(mine.length)await L.cancel({notifications:mine.map(x=>({id:x.id}))});
    const n=nf();if(!n.on){notifState='off';return;}
    const hasAny=(state.recurring||[]).length||(state.fixedBills||[]).length;
    if(!n.asked&&hasAny){ask=true;n.asked=true;}
    let p=(await L.checkPermissions()).display;if(p!=='granted'&&ask)p=(await L.requestPermissions()).display;
    if(p!=='granted'){notifState='perm';return;}
    try{await L.createChannel({id:'odeme',name:'Ödeme hatırlatmaları',description:'Otomatik gelir ve gider günleri',importance:4,visibility:1});}catch(e){}
    const plan=notifPlan().slice(0,60);
    if(plan.length)await L.schedule({notifications:plan.map((x,i)=>({id:1000+i,title:x.title,body:x.body,largeBody:x.body,smallIcon:'ic_stat_kasa',iconColor:'#10B981',channelId:'odeme',schedule:{at:x.at,allowWhileIdle:true}}))});
    notifState='ok:'+plan.length;
  }catch(e){notifState='err';}
}
const notifSoon=()=>{if(!LN())return;clearTimeout(nT);nT=setTimeout(()=>notifSync(false),1500);};
const _saveState=W.saveState;
W.saveState=function(){const r=_saveState.apply(this,arguments);notifSoon();return r;};
W.openNotif=function(){
  const n=nf();editCtx={kind:'notif'};
  const hrs=[7,8,9,10,12,15,18,20,21].map(h=>`<option value="${h}"${n.hour===h?' selected':''}>${pad(h)}:00</option>`).join('');
  const chk=(id,on,t)=>`<label class="flex items-center gap-2 text-sm text-slate-700 dark:text-slate-300"><input type="checkbox" id="${id}" ${on?'checked':''} class="w-4 h-4 accent-emerald-500"> ${t}</label>`;
  const st=!NAT()?'Bildirimler yalnızca telefondaki Android uygulamasında çalışır.':notifState==='perm'?'Bildirim izni verilmemiş. Telefon ayarlarından Bütçem için bildirimlere izin ver.':notifState.startsWith('ok:')?notifState.slice(3)+' bildirim planlandı.':'';
  $('edit-title').textContent='Ödeme ve gelir bildirimleri';
  $('edit-form').innerHTML=chk('nt-on',n.on,'Bildirimleri aç')
    +chk('nt-before',n.before,'Gününden 1 gün önce haber ver')+chk('nt-same',n.same,'Günü geldiğinde haber ver')
    +`<div><label class="${LBL}">Bildirim saati</label><select id="nt-hour" class="${INP}">${hrs}</select></div>`
    +`<p class="text-[11px] text-slate-500 dark:text-slate-400">Otomatik gelir/giderler ve ödenmemiş sabit giderler için gelir. Örnek: «Yarın Kira ödemesi gerçekleşecek: ₺15.000,00 (Ziraat)». ${st}</p>`
    +`<button type="button" onclick="notifTest()" class="${BTN2} w-full">Test bildirimi gönder</button>`+BTNS;
  openModal('edit-modal');
};
W.notifTest=async function(){
  const L=LN();if(!L)return showToast('Test yalnızca Android uygulamasında çalışır');
  try{let p=(await L.checkPermissions()).display;if(p!=='granted')p=(await L.requestPermissions()).display;if(p!=='granted')return showToast('Bildirim izni verilmedi');
    try{await L.createChannel({id:'odeme',name:'Ödeme hatırlatmaları',description:'Otomatik gelir ve gider günleri',importance:4,visibility:1});}catch(e){}
    await L.schedule({notifications:[{id:901,title:'Yarın ödeme var 📅',body:'Yarın Kira ödemesi gerçekleşecek: ₺15.000,00 (Ziraat). Bu bir test bildirimidir.',smallIcon:'ic_stat_kasa',iconColor:'#10B981',channelId:'odeme',schedule:{at:new Date(Date.now()+4000),allowWhileIdle:true}}]});
    showToast('4 saniye içinde bildirim gelecek');}catch(e){showToast('Test gönderilemedi');}
};

// ---------- başlangıç ----------
window.addEventListener('DOMContentLoaded',()=>{
  const f=$('tx-filter-cat');
  if(f)f.innerHTML='<option>Tümü</option>'+EXP.concat(INC).map(c=>`<option value="${E(c)}">${E(c)}</option>`).join('');
  {const tot=$('rec-inc-total');const row=tot&&tot.parentElement&&tot.parentElement.parentElement;
   if(row&&!$('bell-btn')){const b=document.createElement('button');b.id='bell-btn';b.type='button';b.setAttribute('onclick','openNotif()');b.className='text-xs px-3 py-1.5 rounded-xl bg-amber-50 dark:bg-amber-500/10 text-amber-700 dark:text-amber-400 font-semibold flex items-center gap-1';b.innerHTML='<i data-lucide="bell" class="w-3.5 h-3.5"></i> Bildirimler';row.appendChild(b);}}
  setTimeout(()=>notifSync(false),2500);
  setTimeout(()=>fetchRates(false),700);
  setInterval(()=>fetchRates(false),10*60000);
  document.addEventListener('visibilitychange',()=>{if(!document.hidden)fetchRates(false);});
});
/*@@EKLER@@*/
})();
