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
function periodSpend(a,via){
  const lc=lastClose(a), ym=todayStr().slice(0,7);
  return state.transactions.filter(t=>t.type==='gider'&&t.accountId===a.id&&(via===undefined||(t.viaCard||'')===via)
    &&(lc?t.date>lc:(t.date||'').slice(0,7)===ym)).reduce((s,t)=>s+(t.installments>1?t.amount:t.amount),0);
}
W.acctLabel=function(t){
  if(t.type==='transfer'){const f=accOf(t.fromId),o=accOf(t.toId);return (f?f.name:'?')+' → '+(o?o.name:'?');}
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
  const list=t=>state.accounts.filter(a=>a.type===t);
  const T=kasaTotals();
  const plain=a=>`<div class="p-4 rounded-2xl bg-white dark:bg-[#0F172A] border border-slate-200/80 dark:border-slate-800 shadow-sm flex items-center justify-between gap-3">
      <div class="min-w-0"><span class="text-[11px] uppercase tracking-wider text-slate-400">${TN[a.type]}</span><h4 class="text-sm font-bold text-slate-900 dark:text-white truncate">${E(a.name)}</h4></div>
      <div class="text-right shrink-0"><span class="money-val text-lg font-extrabold ${balOf(a)<0?'text-rose-500':'text-slate-900 dark:text-white'}">${tl2(balOf(a))}</span>
      <span class="flex justify-end gap-0.5 -mr-1.5 mt-0.5"><button onclick="openAcc('${a.id}')" class="p-1.5 rounded-lg text-slate-400 hover:text-emerald-500" title="Düzenle"><i data-lucide="pencil" class="w-4 h-4"></i></button><button onclick="askDel(this,'acc','${a.id}')" class="p-1.5 rounded-lg text-slate-400 hover:text-rose-500" title="Sil"><i data-lucide="trash-2" class="w-4 h-4"></i></button></span></div></div>`;
  const inp='w-full px-2 py-1 rounded-lg bg-white/15 text-white placeholder-white/50 text-xs outline-none focus:bg-white/25';
  const card=(a,i)=>{
    const debt=debtOf(a),lim=+a.limit||0,used=lim>0?Math.max(0,Math.min(100,Math.round(debt/lim*100))):0;
    const dc=daysTo(a.closingDay),dd=a.dueDay?daysTo(a.dueDay):null;
    const ex=(a.extraCards||[]).map((n,k)=>`<div class="py-2 border-t border-white/15">
        <div class="flex items-center justify-between gap-2"><span class="text-xs font-semibold truncate">💳 ${E(n)} <span class="text-white/60 font-normal">· dönem ${tl2(periodSpend(a,n))}</span></span>
        <button onclick="askDel(this,'ek','${a.id}|${k}')" class="text-[11px] px-2 py-0.5 rounded-lg bg-white/15 hover:bg-white/25">Kaldır</button></div>
        <div class="flex gap-1.5 mt-1.5"><input id="ek-e-${a.id}-${k}" inputmode="decimal" placeholder="Mevcut borcu" value="${(a.extraOpening&&a.extraOpening[n])||''}" class="${inp}"><button onclick="ekDebt('${a.id}',${k})" class="shrink-0 text-[11px] px-2.5 rounded-lg bg-white/20 hover:bg-white/30 font-semibold">Kaydet</button></div></div>`).join('');
    return `<div class="rounded-2xl p-5 bg-gradient-to-br ${GRAD[i%GRAD.length]} text-white shadow-lg relative overflow-hidden">
      <div class="absolute -right-8 -bottom-8 w-32 h-32 rounded-full bg-white/10 blur-xl"></div>
      <div class="flex items-start justify-between mb-4 relative">
        <div class="min-w-0"><span class="text-[11px] uppercase tracking-wider text-white/70">Kredi kartı</span><h4 class="text-base font-bold truncate">${E(a.name)}</h4></div>
        ${dc!=null?`<span class="text-xs px-2.5 py-1 rounded-full bg-white/15 font-semibold shrink-0">Kesime ${dc} gün</span>`:''}
      </div>
      <div class="grid grid-cols-2 gap-3 mb-3 relative">
        <div><span class="text-[11px] text-white/70 block">Toplam borç</span><span class="money-val text-xl font-extrabold">${tl2(debt)}</span></div>
        <div><span class="text-[11px] text-white/70 block">Kalan limit</span><span class="money-val text-xl font-extrabold text-emerald-300">${lim>0?tl2(lim-debt):'—'}</span></div>
      </div>
      <div class="w-full h-1.5 rounded-full bg-white/20 overflow-hidden relative"><div class="h-full ${used>=90?'bg-rose-400':'bg-emerald-400'} rounded-full" style="width:${used}%"></div></div>
      <div class="flex justify-between text-[10px] text-white/70 mt-1.5 relative"><span>Limit kullanımı: ${lim>0?'%'+used:'limit girilmedi'}</span><span class="money-val">Limit: ${lim>0?tl2(lim):'—'}</span></div>
      <div class="flex justify-between text-[11px] text-white/80 mt-2 relative"><span>Dönem harcaması: <b class="money-val">${tl2(periodSpend(a))}</b></span>${dd!=null?`<span>Son ödemeye ${dd} gün</span>`:''}</div>
      <div class="mt-3 pt-1 relative">
        <p class="text-[11px] text-white/70 mb-1">Ek kartlar (limit ve ekstre ana kartla ortak, borçları ana karta eklenir)</p>
        ${ex}
        <div class="border-t border-white/15 pt-2"><div class="grid grid-cols-2 gap-1.5"><input id="ek-n-${a.id}" placeholder="Ek kart adı (örn. Eşim)" class="${inp}"><input id="ek-d-${a.id}" inputmode="decimal" placeholder="Mevcut borcu (yoksa boş)" class="${inp}"></div>
        <button onclick="ekAdd('${a.id}')" class="w-full mt-1.5 py-1.5 rounded-lg bg-white/20 hover:bg-white/30 text-xs font-semibold">Ek kart ekle</button></div>
      </div>
      <div class="flex gap-2 mt-3 relative">
        <button onclick="openTransactionModal('transfer',{to:'${a.id}'})" class="flex-1 py-2 rounded-xl bg-white text-slate-900 text-xs font-semibold">Kart ödemesi yap</button>
        <button onclick="openAcc('${a.id}')" class="px-3 py-2 rounded-xl bg-white/20 hover:bg-white/30 text-xs font-semibold">Düzenle</button>
        <button onclick="askDel(this,'acc','${a.id}')" class="px-3 py-2 rounded-xl bg-white/20 hover:bg-white/30 text-xs font-semibold">Sil</button>
      </div></div>`;
  };
  const grp=(t,title,btn)=>{
    const L=list(t);
    return `<div><div class="flex items-center justify-between mb-2"><h4 class="text-sm font-bold text-slate-800 dark:text-slate-200">${title}</h4>
      <button onclick="openAcc(null,'${t}')" class="${SMALLBTN}"><i data-lucide="plus" class="w-3.5 h-3.5"></i> ${btn}</button></div>
      ${L.length?`<div class="grid grid-cols-1 md:grid-cols-2 gap-4">${t==='kart'?L.map(card).join(''):L.map(plain).join('')}</div>`
      :`<p class="text-sm text-slate-400 py-3">${t==='kart'?'Henüz kredi kartı yok. «Kart ekle» ile kendi kartını tanımla.':t==='banka'?'Henüz banka hesabı yok.':'Nakit kasası yok.'}</p>`}</div>`;
  };
  root.innerHTML=`<div class="space-y-5">
    <div class="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-1"><h3 class="font-bold text-base text-slate-900 dark:text-white flex items-center gap-2"><i data-lucide="landmark" class="w-4 h-4 text-emerald-500"></i> Kasalar</h3>
      <span class="text-xs text-slate-500 dark:text-slate-400">Nakit + banka: <b class="money-val text-slate-900 dark:text-white">${tl2(T.kasa)}</b> · Kart borcu: <b class="money-val text-rose-500">${tl2(T.borc)}</b></span></div>
    ${grp('nakit','Nakit','Nakit ekle')}${grp('banka','Banka hesapları','Banka ekle')}${grp('kart','Kredi kartları & ekstre','Kart ekle')}</div>`;
}
W.renderCreditCards=function(){renderKasa();renderStrip();};

function renderStrip(){
  let el=$('kasa-strip');
  if(!el){const ins=$('insights-strip');if(!ins)return;el=document.createElement('div');el.id='kasa-strip';el.className='grid grid-cols-2 md:grid-cols-4 gap-3';ins.parentNode.insertBefore(el,ins);}
  const T=kasaTotals();
  const chip=(lbl,val,cls,tab)=>`<button onclick="switchTab('${tab}')" class="text-left p-3.5 rounded-2xl bg-white dark:bg-[#0F172A] border border-slate-200/80 dark:border-slate-800 shadow-sm"><span class="text-[10px] uppercase tracking-wider text-slate-400 block">${lbl}</span><span class="money-val text-base font-bold ${cls}">${val}</span></button>`;
  el.innerHTML=chip('Nakit',tl2(T.nakit),'text-slate-900 dark:text-white','taksit')+chip('Banka',tl2(T.banka),'text-slate-900 dark:text-white','taksit')
    +chip('Kart borcu',tl2(T.borc),T.borc>0?'text-rose-500':'text-slate-900 dark:text-white','taksit')+chip('Altın + Döviz',tl2(T.altin+T.doviz),'text-amber-600 dark:text-amber-400','varlik');
}

// kasa ekle/düzenle (edit-modal içinde)
const BTNS=`<div class="flex gap-2 pt-2"><button type="button" onclick="closeModal('edit-modal')" class="flex-1 py-2.5 rounded-xl bg-slate-100 dark:bg-[#1E293B] text-sm font-medium text-slate-700 dark:text-slate-300">İptal</button><button type="submit" class="flex-1 py-2.5 rounded-xl bg-emerald-500 text-white text-sm font-semibold">Kaydet</button></div>`;
W.openAcc=function(id,type){
  const a=id?accOf(id):null;type=a?a.type:type;
  editCtx={kind:'acc',id:id||null,type};
  let h=fld('Ad','ed-name','text',a?a.name:'','required placeholder="'+(type==='kart'?'Örn: Garanti Bonus':type==='banka'?'Örn: Ziraat Vadesiz':'Örn: Cüzdan')+'"');
  if(type==='kart'){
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
  let h=`<label class="${LBL}">${label}</label><select id="${prefix}-acc" onchange="accChanged('${prefix}')" class="${INP}">${L.map(x=>`<option value="${x.id}"${x.id===sel?' selected':''}>${E(x.name)} (${TN[x.type]})</option>`).join('')}</select>`;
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
  h+=`<div><label class="${LBL}">Açıklama / not ${m==='transfer'?'(isteğe bağlı)':'(isteğe bağlı)'}</label><input type="text" id="tx-desc" placeholder="Örn: Haftalık market" value="${E(keep.desc||'')}" class="${INP}"></div>`;
  h+=`<div><label class="${LBL}">Tarih</label><input type="date" id="tx-date" value="${E(keep.date||todayStr())}" required class="${INP}"></div>`;
  if(m==='gider'||m==='gelir')h+=`<div><label class="${LBL}">Tekrar</label><select id="tx-rep" class="${INP}"><option value="">Tek seferlik</option><option value="1">Her ay otomatik ekle (aynı tutar, aynı gün)</option></select></div>`;
  h+=`<button type="submit" class="w-full py-3 rounded-xl bg-emerald-500 hover:bg-emerald-600 text-white font-semibold text-sm shadow-lg shadow-emerald-500/25 transition-all">Kaydet</button>`;
  $('tx-form-body').innerHTML=h;
  if(m==='gider')fillAcc('tx','all',pre.acc,'','Hangi kasadan / kartla ödedin?');
  else if(m==='gelir')fillAcc('tx','nakitbanka',pre.acc,'','Hangi kasaya girdi?',true);
  else if(m==='taksit')fillAcc('tx','kart',pre.acc,'','Hangi kartla?');
  else{fillAcc('tx','nakitbanka',pre.from,'','Nereden?',true);fillAcc('tot','all',pre.to,'','Nereye? (kart seçersen kart ödemesi olur)',true);}
  txPrev();
}
W.txPrev=function(){
  const p=$('tx-prev');if(!p)return;const t=num(val('tx-amount')),n=Math.floor(num(val('tx-cnt')));
  p.textContent=(t>0&&n>=2)?`Aylık ≈ ${tl2(r2(t/n))} × ${n} taksit`:'';
};
W.openTransactionModal=function(mode,pre){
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
        state.recurring.push({id:nid(),name:note||category,type,amount,category,day:Math.min(31,d.getDate()),active:true,lastMonth:monthKey(d),accountId:a.id,viaCard:type==='gider'?via:''});
      }
    }
  }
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
  let added=0;
  for(const r of state.recurring){
    if(!r.active)continue;
    let [y,m]=(r.lastMonth||monthKey(now)).split('-').map(Number);
    for(let g=0;g<24;g++){
      m++;if(m>12){m=1;y++;}
      const last=new Date(y,m,0).getDate(),ds=y+'-'+pad(m)+'-'+pad(Math.min(r.day,last));
      if(ds>today)break;
      state.transactions.unshift({id:nid(),type:r.type,amount:r.amount,description:r.name,category:r.category,date:ds,tag:'Ben',installments:1,currentInstallment:1,auto:true,ruleId:r.id,
        accountId:(r.accountId&&accOf(r.accountId))?r.accountId:defAcc(),viaCard:r.viaCard||''});
      r.lastMonth=y+'-'+pad(m);added++;
    }
  }
  if(added){saveState();if(!silent)renderAll();showToast(`${added} otomatik işlem eklendi`);}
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
  if(kind==='tx'){const t=state.transactions.find(x=>x.id===id);if(t&&t.type!=='transfer')injectAcc(t.type,t.accountId,t.viaCard||'');}
  else if(kind==='rec'){const r=id==null?{type:'gider'}:(state.recurring||[]).find(x=>x.id===id);if(r)injectAcc(r.type,r.accountId,r.viaCard||'');}
};
W.edTypeChanged=function(){
  _edType();
  const box=$('ed-accbox');if(!box)return;const t=val('ed-type');
  fillAcc('ed',t==='gelir'?'nakitbanka':'all',val('ed-acc'),val('ed-via'),'Kasa / kart',t==='gelir');
};
W.saveEdit=function(e){
  if(!editCtx)return _saveEdit(e);
  const {kind,id}=editCtx;
  if(kind==='acc'){
    e.preventDefault();
    const name=val('ed-name').trim();if(!name)return;
    const type=editCtx.type,open=num(val('ed-open'));
    let a=id?accOf(id):null;
    if(!a){a={id:'a'+nid(),type,name};state.accounts.push(a);}
    a.name=name;a.opening=open;
    if(type==='kart'){a.limit=Math.max(0,num(val('ed-limit')));
      const c=Math.floor(num(val('ed-close'))),d=Math.floor(num(val('ed-due')));
      a.closingDay=(c>=1&&c<=31)?c:0;a.dueDay=(d>=1&&d<=31)?d:0;a.extraCards=a.extraCards||[];a.extraOpening=a.extraOpening||{};}
    saveState();closeModal('edit-modal');renderAll();showToast('Kasa kaydedildi');return;
  }
  if(kind==='rec'){
    e.preventDefault();
    const amt=num(val('ed-amount'));if(!(amt>0))return;
    const day=Math.min(31,Math.max(1,parseInt(val('ed-day'),10)||1));
    state.recurring=state.recurring||[];
    const type=val('ed-type'),acc=val('ed-acc'),via=val('ed-via')||'';
    const vals={name:val('ed-name').trim(),type,amount:amt,category:val('ed-cat'),day,active:$('ed-active').checked,accountId:acc,viaCard:type==='gider'?via:''};
    if(id==null){
      const now=new Date(),prev=new Date(now.getFullYear(),now.getMonth()-1,1),startPrev=$('ed-now')&&$('ed-now').checked;
      state.recurring.push(Object.assign({id:nid()},vals,{lastMonth:startPrev?monthKey(prev):monthKey(now)}));
    }else Object.assign(state.recurring.find(x=>x.id===id),vals);
    saveState();closeModal('edit-modal');runRecurring(true);renderAll();showToast('Kaydedildi');return;
  }
  if(kind==='tx'){
    const t=state.transactions.find(x=>x.id===id);
    const acc=val('ed-acc'),via=val('ed-via')||'';
    _saveEdit(e);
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
      if(used){showToast('Bu kasada işlem var. Önce o işlemleri sil');renderAll();return;}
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
  state.transactions.filter(t=>t.type==='gider'&&(t.date||'').slice(0,7)===ym).forEach(t=>{const z=zarfOf(t.category);spent[z]=(spent[z]||0)+t.amount;});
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

// ---------- başlangıç ----------
window.addEventListener('DOMContentLoaded',()=>{
  const f=$('tx-filter-cat');
  if(f)f.innerHTML='<option>Tümü</option>'+EXP.concat(INC).map(c=>`<option value="${E(c)}">${E(c)}</option>`).join('');
  setTimeout(()=>fetchRates(false),700);
  setInterval(()=>fetchRates(false),10*60000);
  document.addEventListener('visibilitychange',()=>{if(!document.hidden)fetchRates(false);});
});
})();
