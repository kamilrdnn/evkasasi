// ================= EKLER 2: sol menü, hızlı harcama düzenleme, arama, hedefler, bütçe planı, taksit takvimi, tahmin, yıllık özet, fiş galerisi, sesle gider =================
(function(){const st=document.createElement('style');st.textContent='#rc-modal{z-index:70}#ek-modal{z-index:60}';document.head.appendChild(st);})();
const monthsAbbr=ym=>ymLbl(ym).split(' ')[0].slice(0,3);
const catAll=()=>[...new Set([...EXP,...state.transactions.map(t=>t.category).filter(c=>c&&c!=='Transfer')])];
const accOpts=(sel,kinds)=>state.accounts.filter(a=>!kinds||kinds.includes(a.type)).map(a=>`<option value="${E(a.id)}"${a.id===sel?' selected':''}>${E(a.name)}${a.type==='kart'?' (kart)':''}</option>`).join('');
const trLow=s=>String(s==null?'':s).toLocaleLowerCase('tr');
const ymOf=t=>txMonth(t);
const daysLeftInMonth=()=>{const n=new Date(),last=new Date(n.getFullYear(),n.getMonth()+1,0).getDate();return Math.max(1,last-n.getDate()+1);};

// ---------- sol menü ----------
const MENU=[
  ['search','Ara ve filtrele','flOpen'],['mic','Sesle gider ekle','sesOpen'],
  ['bar-chart-3','Raporlar (ay karşılaştırma)','repOpen'],['calendar-range','Yıllık özet','yilOpen'],
  ['target','Aylık bütçe planı','bpOpen'],['piggy-bank','Birikim hedefleri','sgOpen'],
  ['calendar-days','Taksit takvimi','tkOpen'],['trending-up','Gelecek ay tahmini','gtOpen'],
  ['calendar-clock','Yaklaşan ödemeler','upOpen'],['handshake','Borç / Alacak defteri','dbOpen'],
  ['image','Fiş galerisi','fgOpen'],['file-up','Ekstre yükle (PDF/CSV)','openEkstre'],
  ['shield-check','Güvenlik ve yedek','secOpen']];
function drawerBuild(){
  let d=$('ek-drawer');if(d)return d;
  d=document.createElement('div');d.id='ek-drawer';d.className='fixed inset-0 z-[55] hidden';
  d.innerHTML=`<div id="ek-dr-bg" class="absolute inset-0 bg-slate-950/60 backdrop-blur-sm opacity-0 transition-opacity duration-200" onclick="menuClose()"></div>
   <div id="ek-dr-panel" class="absolute left-0 top-0 bottom-0 w-[80%] max-w-xs bg-white dark:bg-[#0F172A] border-r border-slate-200 dark:border-slate-800 shadow-2xl -translate-x-full transition-transform duration-200 flex flex-col">
     <div class="flex items-center justify-between px-4 py-4 border-b border-slate-200/80 dark:border-slate-800"><span class="font-extrabold text-lg text-slate-900 dark:text-white">Menü</span><button type="button" onclick="menuClose()" class="p-1.5 rounded-lg text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800"><i data-lucide="x" class="w-5 h-5"></i></button></div>
     <div class="flex-1 overflow-y-auto p-3 space-y-1">${MENU.map(m=>`<button type="button" onclick="menuGo('${m[2]}')" class="w-full flex items-center gap-3 px-3.5 py-2 rounded-xl text-sm font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800/70 text-left"><span class="p-1.5 rounded-lg bg-emerald-500/10 text-emerald-500"><i data-lucide="${m[0]}" class="w-4 h-4"></i></span><span>${m[1]}</span></button>`).join('')}</div>
     <div class="p-3 border-t border-slate-200/80 dark:border-slate-800"><button type="button" onclick="menuGo('openSettingsModal')" class="w-full flex items-center gap-3 px-3.5 py-3 rounded-xl text-sm font-medium text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800/70"><i data-lucide="settings" class="w-4 h-4"></i> Ayarlar</button></div></div>`;
  document.body.appendChild(d);if(W.lucide)lucide.createIcons();return d;
}
W.menuOpen=function(){const d=drawerBuild();d.classList.remove('hidden');requestAnimationFrame(()=>requestAnimationFrame(()=>{$('ek-dr-bg').classList.remove('opacity-0');$('ek-dr-panel').classList.remove('-translate-x-full');}));};
W.menuClose=function(){const d=$('ek-drawer');if(!d)return;$('ek-dr-bg').classList.add('opacity-0');$('ek-dr-panel').classList.add('-translate-x-full');setTimeout(()=>d.classList.add('hidden'),200);};
W.menuGo=function(fn){menuClose();setTimeout(()=>{try{W[fn]();}catch(e){showToast('Açılamadı');}},120);};
function menuButtons(){
  const h=document.querySelector('header');
  if(h&&!$('ek-menu-btn')){const first=h.firstElementChild;if(first){const b=document.createElement('button');b.id='ek-menu-btn';b.type='button';b.setAttribute('aria-label','Menü');b.onclick=menuOpen;b.className='p-2 -ml-1 rounded-xl text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800';b.innerHTML='<i data-lucide="menu" class="w-5 h-5"></i>';first.insertBefore(b,first.firstChild);}}
  const nav=document.querySelector('aside nav');
  if(nav&&!$('ek-menu-btn2')){const b=document.createElement('button');b.id='ek-menu-btn2';b.type='button';b.onclick=menuOpen;b.className='w-full flex items-center gap-3 px-3.5 py-2.5 rounded-xl text-sm font-medium text-emerald-600 dark:text-emerald-400 hover:bg-emerald-500/10';b.innerHTML='<i data-lucide="menu" class="w-4 h-4"></i><span>Tüm özellikler</span>';nav.appendChild(b);}
  if(W.lucide)lucide.createIcons();
}

// ---------- hızlı harcama (kendi butonların) ----------
const QDEF=[{id:'q1',emoji:'☕',label:'Kahve',amount:120,cat:'Dışarıda Yemek'},{id:'q2',emoji:'🛒',label:'Market',amount:500,cat:'Market'},{id:'q3',emoji:'⛽',label:'Yakıt',amount:1000,cat:'Ulaşım'},{id:'q4',emoji:'🍽️',label:'Öğle Yemeği',amount:350,cat:'Dışarıda Yemek'}];
let qEditMode=false;
const qList=()=>state.quick||QDEF;
function quickDraw(){
  const c=$('quick-card');if(!c)return;
  const chips=qList().map(q=>`<button type="button" onclick="qTap('${q.id}')" class="shrink-0 px-4 py-2.5 rounded-xl ${qEditMode?'bg-amber-500/15 ring-1 ring-amber-500/50':'bg-slate-100 dark:bg-[#1E293B] hover:bg-emerald-500 hover:text-white dark:hover:bg-emerald-500'} text-slate-700 dark:text-slate-200 text-xs font-semibold transition-all active:scale-95 flex items-center gap-2"><span>${E(q.emoji||'💸')} ${E(q.label)}</span><span class="opacity-75">${q.amount>0?nf0(q.amount)+' ₺':'tutar sor'}</span>${qEditMode?'<i data-lucide="pencil" class="w-3 h-3"></i>':''}</button>`).join('');
  c.innerHTML=`<div class="flex items-center justify-between mb-3"><span class="text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400 flex items-center gap-1.5"><i data-lucide="zap" class="w-3.5 h-3.5 text-emerald-500"></i> Tek Tıkla Hızlı Harcama</span>
    <button type="button" onclick="qToggle()" class="text-[11px] font-semibold ${qEditMode?'text-emerald-500':'text-slate-400'}">${qEditMode?'Bitti':'Düzenle'}</button></div>
    <div class="flex items-center gap-2.5 overflow-x-auto no-scrollbar pb-1">${chips}<button type="button" onclick="qForm(null)" class="shrink-0 px-4 py-2.5 rounded-xl border border-dashed border-slate-300 dark:border-slate-600 text-slate-500 dark:text-slate-400 text-xs font-semibold flex items-center gap-1.5"><i data-lucide="plus" class="w-3.5 h-3.5"></i> Ekle</button></div>
    ${qEditMode?'<p class="text-[11px] text-amber-600 dark:text-amber-400 mt-2">Düzenlemek ya da silmek için butona dokun.</p>':''}`;
  if(W.lucide)lucide.createIcons();
}
const nf0=n=>Number(n).toLocaleString('tr-TR');
W.qToggle=function(){qEditMode=!qEditMode;quickDraw();};
W.qTap=function(id){
  const q=qList().find(x=>x.id===id);if(!q)return;
  if(qEditMode)return qForm(id);
  if(q.amount>0)return quickAddExpense(q.label,q.amount,q.cat);
  openTransactionModal('gider');setTimeout(()=>{const d=$('tx-desc'),c=$('tx-category');if(d)d.value=q.label;if(c&&[...c.options].some(o=>o.value===q.cat))c.value=q.cat;const a=$('tx-amount');if(a)a.focus();},80);
};
W.qForm=function(id){
  const q=id?qList().find(x=>x.id===id):null;
  ekModal(q?'Butonu düzenle':'Yeni hızlı harcama',`<form onsubmit="qSave(event,${id?`'${id}'`:'null'})" class="space-y-3">
   <div class="grid grid-cols-4 gap-2"><div><label class="${EKL}">Simge</label><input id="qf-emoji" maxlength="2" value="${E(q?q.emoji:'💸')}" class="${EKI} text-center"></div><div class="col-span-3"><label class="${EKL}">Ad</label><input id="qf-label" required maxlength="20" value="${E(q?q.label:'')}" placeholder="Örn: Ekmek" class="${EKI}"></div></div>
   <div><label class="${EKL}">Tutar (₺) · boş bırakırsan her seferinde sorar</label><input id="qf-amount" type="number" step="any" min="0" inputmode="decimal" value="${q&&q.amount>0?q.amount:''}" class="${EKI}"></div>
   <div><label class="${EKL}">Kategori</label><select id="qf-cat" class="${EKI}">${catOptions(q?q.cat:'Market','gider')}</select></div>
   <button type="submit" class="${BTN1}">Kaydet</button>${q?`<button type="button" onclick="qDel('${id}')" class="w-full py-2.5 rounded-xl bg-rose-500/10 text-rose-500 text-sm font-semibold">Bu butonu sil</button>`:''}</form>`,false);
};
W.qSave=function(e,id){
  e.preventDefault();const l=val('qf-label').trim();if(!l)return;
  const L=(state.quick||QDEF).map(x=>Object.assign({},x)),o={id:id||('q'+nid()),emoji:val('qf-emoji').trim()||'💸',label:l,amount:Math.max(0,num(val('qf-amount'))),cat:val('qf-cat')};
  const i=L.findIndex(x=>x.id===id);if(i>=0)L[i]=o;else L.push(o);
  state.quick=L;saveState();closeModal('ek-modal');quickDraw();
};
W.qDel=function(id){state.quick=(state.quick||QDEF).filter(x=>x.id!==id);saveState();closeModal('ek-modal');quickDraw();};

// ---------- ara ve filtrele ----------
W.flOpen=function(){
  const cats=catAll().map(c=>`<option value="${E(c)}">${E(c)}</option>`).join('');
  ekModal('Ara ve filtrele',`<div class="space-y-3">
   <input id="fl-q" oninput="flRun()" placeholder="Ara: açıklama, kategori, tutar…" class="${EKI}">
   <div class="grid grid-cols-2 gap-2"><select id="fl-type" onchange="flRun()" class="${EKI}"><option value="">Tüm türler</option><option value="gider">Gider</option><option value="gelir">Gelir</option><option value="transfer">Transfer</option></select>
     <select id="fl-cat" onchange="flRun()" class="${EKI}"><option value="">Tüm kategoriler</option>${cats}</select></div>
   <select id="fl-acc" onchange="flRun()" class="${EKI}"><option value="">Tüm kasalar</option>${accOpts('')}</select>
   <div class="grid grid-cols-2 gap-2"><div><label class="${EKL}">Başlangıç</label><input id="fl-from" type="date" onchange="flRun()" class="${EKI}"></div><div><label class="${EKL}">Bitiş</label><input id="fl-to" type="date" onchange="flRun()" class="${EKI}"></div></div>
   <div class="grid grid-cols-2 gap-2"><input id="fl-min" type="number" inputmode="decimal" oninput="flRun()" placeholder="En az ₺" class="${EKI}"><input id="fl-max" type="number" inputmode="decimal" oninput="flRun()" placeholder="En çok ₺" class="${EKI}"></div>
   <div id="fl-sum" class="text-xs text-slate-500"></div><div id="fl-res" class="space-y-1.5"></div></div>`);
  flRun();
};
W.flRun=function(){
  const q=trLow(val('fl-q')).trim(),ty=val('fl-type'),ca=val('fl-cat'),ac=val('fl-acc'),fr=val('fl-from'),to=val('fl-to'),mn=num(val('fl-min')),mx=num(val('fl-max'));
  const L=state.transactions.filter(t=>{
    if(ty&&t.type!==ty)return false;if(ca&&t.category!==ca)return false;
    if(ac&&t.accountId!==ac&&t.fromId!==ac&&t.toId!==ac)return false;
    if(fr&&t.date<fr)return false;if(to&&t.date>to)return false;
    if(mn>0&&t.amount<mn)return false;if(mx>0&&t.amount>mx)return false;
    if(q&&!(trLow(t.description).includes(q)||trLow(t.category).includes(q)||String(t.amount).replace('.',',').includes(q)||String(t.amount).includes(q)||t.date.includes(q)))return false;
    return true;}).sort((a,b)=>a.date<b.date?1:a.date>b.date?-1:0);
  const gi=L.filter(t=>t.type==='gelir').reduce((s,t)=>s+t.amount,0),ge=L.filter(t=>t.type==='gider').reduce((s,t)=>s+(t.installments>1?t.amount:t.amount),0);
  $('fl-sum').innerHTML=`<b>${L.length}</b> işlem · gelir <span class="text-emerald-500 font-semibold">${tl2(gi)}</span> · gider <span class="text-rose-500 font-semibold">${tl2(ge)}</span>${L.length>150?' · ilk 150 gösteriliyor':''}`;
  $('fl-res').innerHTML=L.slice(0,150).map(t=>{const a=accOf(t.accountId),pos=t.type==='gelir';
    return `<button type="button" onclick="closeModal('ek-modal');openEdit('tx',${t.id})" class="w-full text-left flex items-center gap-2 p-2.5 rounded-xl bg-slate-50 dark:bg-[#1E293B]/60"><div class="min-w-0 flex-1"><p class="text-sm font-semibold text-slate-900 dark:text-white truncate">${E(t.description||t.category)}</p><p class="text-[11px] text-slate-500 truncate">${t.date} · ${E(t.category||'')}${a?' · '+E(a.name):''}${t.installments>1?' · '+t.currentInstallment+'/'+t.installments+' taksit':''}</p></div><span class="money-val text-sm font-bold shrink-0 ${pos?'text-emerald-500':t.type==='transfer'?'text-sky-500':'text-slate-900 dark:text-white'}">${pos?'+':t.type==='gider'?'-':''}${tl2(t.amount)}</span></button>`;}).join('')||'<p class="text-sm text-slate-400 text-center py-4">Eşleşen işlem yok.</p>';
};

// ---------- birikim hedefleri ----------
const sgMonths=ym=>{if(!ym)return 0;const [y,m]=ym.split('-').map(Number),n=new Date();return Math.max(1,(y-n.getFullYear())*12+(m-1-n.getMonth())+1);};
W.sgOpen=function(){
  const L=state.savGoals||[];
  ekModal('Birikim hedefleri',`<div class="space-y-4">
   ${L.length?L.map(g=>{const p=g.target>0?Math.min(100,Math.round(g.saved/g.target*100)):0,left=Math.max(0,g.target-g.saved),mo=g.date?sgMonths(g.date):0;
    return `<div class="${EKC} !p-3.5 space-y-2"><div class="flex items-center justify-between gap-2"><p class="text-sm font-bold text-slate-900 dark:text-white truncate">${E(g.name)}</p><button type="button" onclick="sgDel(${g.id})" class="p-1 text-slate-400 hover:text-rose-500"><i data-lucide="trash-2" class="w-4 h-4"></i></button></div>
     <div class="h-2.5 rounded-full bg-slate-200 dark:bg-slate-700 overflow-hidden"><div class="h-full ${p>=100?'bg-emerald-500':'bg-teal-500'}" style="width:${p}%"></div></div>
     <p class="text-xs text-slate-500 dark:text-slate-400"><b class="money-val text-slate-900 dark:text-white">${tl2(g.saved)}</b> / ${tl2(g.target)} · %${p}${left>0?` · kalan ${tl2(left)}`:' · hedefe ulaştın 🎉'}</p>
     ${g.date&&left>0?`<p class="text-[11px] text-emerald-600 dark:text-emerald-400">${E(ymLbl(g.date))} için ayda <b>${tl2(left/mo)}</b> ayırmalısın (${mo} ay)</p>`:''}
     <div class="flex gap-2"><input id="sg-a${g.id}" type="number" step="any" inputmode="decimal" placeholder="Tutar" class="${EKI} !py-2"><button type="button" onclick="sgMove(${g.id},1)" class="${BTN2} shrink-0">Ekle</button><button type="button" onclick="sgMove(${g.id},-1)" class="${BTN2} shrink-0">Çek</button></div></div>`;}).join(''):'<p class="text-sm text-slate-400 text-center py-2">Henüz hedef yok.</p>'}
   <form onsubmit="sgAdd(event)" class="${EKC} !p-3.5 space-y-2"><p class="text-xs font-semibold text-slate-500">Yeni hedef</p><input id="sg-name" required placeholder="Örn: Tatil, Telefon, Acil durum" class="${EKI}">
     <div class="grid grid-cols-2 gap-2"><input id="sg-target" type="number" step="any" min="1" required inputmode="decimal" placeholder="Hedef tutar ₺" class="${EKI}"><input id="sg-saved" type="number" step="any" min="0" inputmode="decimal" placeholder="Şu an biriken ₺" class="${EKI}"></div>
     <div><label class="${EKL}">Ne zamana kadar? (isteğe bağlı)</label><input id="sg-date" type="month" class="${EKI}"></div><button type="submit" class="${BTN1}">Hedefi ekle</button>
     <p class="text-[11px] text-slate-500">Bu bölüm sadece takip içindir, kasalarındaki parayı değiştirmez.</p></form></div>`);
};
W.sgAdd=function(e){e.preventDefault();const n=val('sg-name').trim(),t=num(val('sg-target'));if(!n||!(t>0))return;(state.savGoals=state.savGoals||[]).push({id:nid(),name:n,target:t,saved:Math.max(0,num(val('sg-saved'))),date:val('sg-date')||''});saveState();sgOpen();};
W.sgMove=function(id,s){const g=(state.savGoals||[]).find(x=>x.id===id),a=num(val('sg-a'+id));if(!g||!(a>0))return showToast('Tutarı yaz');g.saved=Math.max(0,r2(g.saved+s*a));saveState();sgOpen();};
W.sgDel=function(id){state.savGoals=(state.savGoals||[]).filter(x=>x.id!==id);saveState();sgOpen();};

// ---------- aylık bütçe planı ----------
const spentByCat=ym=>{const o={};state.transactions.filter(t=>t.type==='gider'&&ymOf(t)===ym).forEach(t=>{o[t.category]=(o[t.category]||0)+t.amount;});return o;};
function bpSummary(){
  const ym=curYM(),sp=spentByCat(ym),B=state.catBudget||{};let plan=0,spent=0,over=0;
  for(const c in B){if(B[c]>0){plan+=B[c];spent+=sp[c]||0;if((sp[c]||0)>B[c])over++;}}
  const inc=(+state.planIncome>0)?+state.planIncome:(state.recurring||[]).filter(r=>r.active&&r.type==='gelir'&&r.amount>0).reduce((s,r)=>s+r.amount,0);
  const left=Math.max(0,plan-spent),dl=daysLeftInMonth();
  return `<div class="grid grid-cols-2 gap-2 text-center"><div class="${EKC} !p-3"><p class="text-[10px] uppercase text-slate-400">Planlanan gider</p><p class="text-sm font-bold money-val text-slate-900 dark:text-white">${tl2(plan)}</p></div><div class="${EKC} !p-3"><p class="text-[10px] uppercase text-slate-400">Harcanan</p><p class="text-sm font-bold money-val ${spent>plan&&plan>0?'text-rose-500':'text-slate-900 dark:text-white'}">${tl2(spent)}</p></div>
   <div class="${EKC} !p-3"><p class="text-[10px] uppercase text-slate-400">Planda kalan</p><p class="text-sm font-bold money-val text-emerald-500">${tl2(left)}</p></div><div class="${EKC} !p-3"><p class="text-[10px] uppercase text-slate-400">Günlük harcama payı</p><p class="text-sm font-bold money-val text-slate-900 dark:text-white">${tl2(left/dl)}</p></div></div>
   ${inc>0?`<p class="text-xs text-slate-500">Beklenen gelir ${tl2(inc)} · plana göre ayırmadığın: <b class="${inc-plan<0?'text-rose-500':'text-emerald-500'}">${tl2(inc-plan)}</b>${over?` · ${over} kategori aşıldı`:''}</p>`:`<p class="text-xs text-slate-500">${over?over+' kategori aşıldı':'Gelirini aşağıdan yazarsan plan karşılaştırılır.'}</p>`}`;
}
W.bpOpen=function(){
  const ym=curYM(),sp=spentByCat(ym),B=state.catBudget||{};
  ekModal('Aylık bütçe planı',`<div class="space-y-4"><p class="text-[11px] text-slate-500">${E(ymLbl(ym))} için her kategoriye bir üst sınır yaz. Harcama %80'i geçince uyarı gelir.</p>
   <div><label class="${EKL}">Bu ay beklediğin gelir (₺) · boşsa otomatik gelirlerinden hesaplanır</label><input id="bp-inc" type="number" step="any" inputmode="decimal" value="${+state.planIncome>0?state.planIncome:''}" oninput="bpSet('__inc',this.value)" class="${EKI}"></div>
   <div id="bp-sum" class="space-y-2">${bpSummary()}</div>
   <div class="space-y-2.5">${EXP.filter(c=>c!=='Birikim').map((c,i)=>{const b=B[c]||0,s=sp[c]||0,p=b>0?Math.min(100,Math.round(s/b*100)):0;
     return `<div><div class="flex items-center gap-2"><span class="text-sm text-slate-800 dark:text-slate-200 flex-1 min-w-0 truncate">${E(c)}</span><span id="bp-s${i}" class="text-[11px] text-slate-500 money-val shrink-0">${tl2(s)} /</span><input type="number" step="any" min="0" inputmode="decimal" value="${b>0?b:''}" placeholder="limit" oninput="bpSet('${E(c)}',this.value,${i})" class="${EKI} !w-24 !py-1.5 text-right"></div>
       <div class="h-1.5 mt-1 rounded-full bg-slate-200 dark:bg-slate-700 overflow-hidden"><div id="bp-b${i}" class="h-full ${p>=100?'bg-rose-500':p>=80?'bg-amber-500':'bg-emerald-500'}" style="width:${p}%"></div></div></div>`;}).join('')}</div></div>`);
};
W.bpSet=function(c,v,i){
  if(c==='__inc')state.planIncome=num(v);else{(state.catBudget=state.catBudget||{})[c]=Math.max(0,num(v));}
  saveState();
  const sm=$('bp-sum');if(sm)sm.innerHTML=bpSummary();
  if(i!=null){const b=(state.catBudget||{})[c]||0,s=(spentByCat(curYM())[c]||0),p=b>0?Math.min(100,Math.round(s/b*100)):0,el=$('bp-b'+i);if(el){el.style.width=p+'%';el.className='h-full '+(p>=100?'bg-rose-500':p>=80?'bg-amber-500':'bg-emerald-500');}}
};
// kategori limitleri de uyarıya katılsın
const _alertList=alertList;
alertList=function(){
  const out=_alertList(),ym=curYM(),sp=spentByCat(ym),B=state.catBudget||{};
  for(const c in B){const b=B[c];if(!(b>0))continue;const p=(sp[c]||0)/b;
    if(p>=1)out.push({key:'b:'+c+':100:'+ym,lvl:2,title:c+' bütçesi aşıldı',body:`${tl2(sp[c])} harcadın, planın ${tl2(b)}.`});
    else if(p>=0.8)out.push({key:'b:'+c+':80:'+ym,lvl:1,title:c+' bütçesi %'+Math.round(p*100),body:`${tl2(sp[c]||0)} / ${tl2(b)}.`});}
  return out;
};

// ---------- taksit takvimi ----------
function tkData(){
  const items=state.transactions.filter(t=>t.type==='gider'&&t.installments>1),cur=curYM(),rows=[];
  for(let i=0;i<12;i++){const ym=ymAdd(cur,i),L=[];let tot=0;
    for(const t of items){const rem=t.installments-t.currentInstallment;if(i<=rem){L.push(t);tot+=t.amount;}}
    rows.push({ym,L,tot});}
  return {rows,items};
}
W.tkOpen=function(){
  const {rows,items}=tkData(),mx=Math.max(1,...rows.map(r=>r.tot)),all=rows.reduce((s,r)=>s+r.tot,0);
  ekModal('Taksit takvimi',items.length?`<div class="space-y-3"><p class="text-xs text-slate-500">Önümüzdeki 12 ayda ödenecek taksitler (bu ay dahil): <b class="text-slate-900 dark:text-white money-val">${tl2(all)}</b></p>
   ${rows.map(r=>`<div class="${EKC} !p-3"><div class="flex items-center justify-between gap-2"><span class="text-sm font-semibold text-slate-900 dark:text-white">${E(ymLbl(r.ym))}</span><span class="text-sm font-bold money-val ${r.tot?'text-rose-500':'text-slate-400'}">${tl2(r.tot)}</span></div>
     <div class="h-1.5 my-1.5 rounded-full bg-slate-200 dark:bg-slate-700 overflow-hidden"><div class="h-full bg-rose-400" style="width:${Math.round(r.tot/mx*100)}%"></div></div>
     ${r.L.length?`<p class="text-[11px] text-slate-500 leading-relaxed">${r.L.map(t=>E(t.description)+' '+tl2(t.amount)).join(' · ')}</p>`:'<p class="text-[11px] text-slate-400">Taksit yok</p>'}</div>`).join('')}</div>`:'<p class="text-sm text-slate-400 text-center py-4">Aktif taksit yok. Taksitli harcama eklediğinde burada ay ay görünür.</p>');
};

// ---------- gelecek ay tahmini ----------
function gtCalc(){
  const T=kasaTotals(),cur=curYM(),rec=state.recurring||[];
  const gel=rec.filter(r=>r.active&&r.type==='gelir'&&r.amount>0).reduce((s,r)=>s+r.amount,0);
  const gid=rec.filter(r=>r.active&&r.type==='gider'&&r.amount>0).reduce((s,r)=>s+r.amount,0);
  const bills=(state.fixedBills||[]).filter(b=>!b.paid).reduce((s,b)=>s+(+b.amount||0),0);
  const tk=tkData().rows[1]?tkData().rows[1].tot:0;
  let sum=0,cnt=0;for(let k=1;k<=3;k++){const ym=ymAdd(cur,-k);let m=0,has=false;
    state.transactions.forEach(t=>{if(t.type==='gider'&&ymOf(t)===ym&&!t.auto&&!(t.installments>1)){m+=t.amount;has=true;}});if(has){sum+=m;cnt++;}}
  const avg=cnt?sum/cnt:0;
  const kasa=T.kasa,end=kasa+gel-gid-bills-avg-tk;
  return {kasa,gel,gid,bills,avg,tk,end,borc:T.borc,cnt};
}
W.gtOpen=function(){
  const g=gtCalc(),row=(l,v,c)=>`<div class="flex items-center justify-between py-2 border-b border-slate-100 dark:border-slate-800 text-sm"><span class="text-slate-600 dark:text-slate-300">${l}</span><span class="money-val font-semibold ${c||'text-slate-900 dark:text-white'}">${v}</span></div>`;
  ekModal('Gelecek ay tahmini',`<div class="space-y-3"><p class="text-[11px] text-slate-500">${E(ymLbl(ymAdd(curYM(),1)))} sonunda nakit + banka toplamının ne olacağının kaba tahmini. Kayıtlı otomatik işlemler, sabit giderler, taksitler ve geçmiş harcama ortalamasına bakar.</p>
   <div class="${EKC} !p-3.5">${row('Şu an nakit + banka',tl2(g.kasa))}${row('+ Otomatik gelirler (aylık)','+'+tl2(g.gel),'text-emerald-500')}${row('− Otomatik giderler','-'+tl2(g.gid),'text-rose-500')}${row('− Ödenmemiş sabit giderler','-'+tl2(g.bills),'text-rose-500')}${row('− Gelecek ay taksitleri','-'+tl2(g.tk),'text-rose-500')}${row('− Tahmini diğer harcama'+(g.cnt?` (son ${g.cnt} ay ort.)`:' (veri yok)'),'-'+tl2(g.avg),'text-rose-500')}
    <div class="flex items-center justify-between pt-3"><span class="text-sm font-bold text-slate-900 dark:text-white">Tahmini ay sonu</span><span class="money-val text-lg font-bold ${g.end<0?'text-rose-500':'text-emerald-500'}">${tl2(g.end)}</span></div></div>
   ${g.borc>0?`<p class="text-xs text-slate-500">Kart borcun şu an <b>${tl2(g.borc)}</b>. Bunu da ödersen kasa tahmini yaklaşık <b class="${g.end-g.borc<0?'text-rose-500':''}">${tl2(g.end-g.borc)}</b> olur.</p>`:''}
   ${g.end<0?'<p class="text-xs font-semibold text-rose-500">Dikkat: bu gidişle ay sonu açığa düşebilirsin.</p>':''}</div>`);
};

// ---------- yıllık özet ----------
let yilChart=null;
W.yilOpen=function(y){
  y=+y||new Date().getFullYear();
  const years=[...new Set([new Date().getFullYear(),...state.transactions.map(t=>+ymOf(t).slice(0,4))])].sort((a,b)=>b-a);
  const gi=Array(12).fill(0),ge=Array(12).fill(0),cat={};
  state.transactions.forEach(t=>{const ym=ymOf(t);if(+ym.slice(0,4)!==y)return;const m=+ym.slice(5,7)-1;
    if(t.type==='gelir')gi[m]+=t.amount;else if(t.type==='gider'){ge[m]+=t.amount;cat[t.category]=(cat[t.category]||0)+t.amount;}});
  const TI=gi.reduce((s,x)=>s+x,0),TE=ge.reduce((s,x)=>s+x,0),top=Object.keys(cat).sort((a,b)=>cat[b]-cat[a]).slice(0,6);
  const act=ge.map((v,i)=>[v,i]).filter(x=>x[0]>0).sort((a,b)=>a[0]-b[0]);
  ekModal(y+' yıllık özet',`<div class="space-y-4"><select onchange="yilOpen(this.value)" class="${EKI}">${years.map(x=>`<option value="${x}"${x===y?' selected':''}>${x}</option>`).join('')}</select>
   <div class="grid grid-cols-3 gap-2 text-center"><div class="${EKC} !p-3"><p class="text-[10px] uppercase text-slate-400">Gelir</p><p class="text-sm font-bold money-val text-emerald-500">${tl2(TI)}</p></div><div class="${EKC} !p-3"><p class="text-[10px] uppercase text-slate-400">Gider</p><p class="text-sm font-bold money-val text-rose-500">${tl2(TE)}</p></div><div class="${EKC} !p-3"><p class="text-[10px] uppercase text-slate-400">Fark</p><p class="text-sm font-bold money-val ${TI-TE<0?'text-rose-500':'text-slate-900 dark:text-white'}">${tl2(TI-TE)}</p></div></div>
   <div class="${EKC} !p-3"><div style="height:210px"><canvas id="yil-chart"></canvas></div></div>
   ${act.length?`<p class="text-xs text-slate-500">En az harcadığın ay <b>${MAYLAR[act[0][1]]}</b> (${tl2(act[0][0])}), en çok harcadığın ay <b>${MAYLAR[act[act.length-1][1]]}</b> (${tl2(act[act.length-1][0])}). Aylık ortalama gider ${tl2(TE/act.length)}.</p>`:'<p class="text-sm text-slate-400">Bu yıl için gider yok.</p>'}
   ${top.length?`<div class="${EKC} !p-3 space-y-2"><p class="text-xs font-semibold text-slate-500">En çok harcanan kategoriler</p>${top.map(c=>`<div><div class="flex justify-between text-sm"><span class="text-slate-800 dark:text-slate-200">${E(c)}</span><span class="money-val font-semibold">${tl2(cat[c])} <span class="text-[11px] text-slate-400">%${Math.round(cat[c]/TE*100)}</span></span></div><div class="h-1.5 rounded-full bg-slate-200 dark:bg-slate-700 overflow-hidden mt-1"><div class="h-full bg-emerald-500" style="width:${Math.round(cat[c]/cat[top[0]]*100)}%"></div></div></div>`).join('')}</div>`:''}</div>`);
  setTimeout(()=>{const cv=$('yil-chart');if(!cv||!window.Chart)return;if(yilChart){try{yilChart.destroy();}catch(e){}}
    const dark=document.documentElement.classList.contains('dark'),tc=dark?'#94A3B8':'#64748B';
    yilChart=new Chart(cv,{type:'bar',data:{labels:MAYLAR.map(m=>m.slice(0,3)),datasets:[{label:'Gelir',data:gi.map(Math.round),backgroundColor:'#10B981',borderRadius:3},{label:'Gider',data:ge.map(Math.round),backgroundColor:'#F43F5E',borderRadius:3}]},
      options:{responsive:true,maintainAspectRatio:false,plugins:{legend:{position:'bottom',labels:{boxWidth:10,color:tc,font:{size:10}}}},scales:{x:{ticks:{color:tc,font:{size:9}},grid:{display:false}},y:{ticks:{color:tc,callback:v=>v>=1000?(v/1000)+'b':v},grid:{color:dark?'#1E293B':'#E2E8F0'}}}}});},60);
};

// ---------- fiş galerisi ----------
W.fgOpen=function(){
  const L=state.transactions.filter(t=>t.receipt).sort((a,b)=>a.date<b.date?1:-1);
  ekModal('Fiş galerisi',L.length?`<div class="grid grid-cols-3 gap-2">${L.map(t=>`<button type="button" onclick="rcShow(${t.id})" class="text-left"><div class="aspect-[3/4] rounded-xl bg-slate-100 dark:bg-[#1E293B] overflow-hidden"><img data-fg="${t.id}" class="w-full h-full object-cover hidden"></div><p class="text-[10px] text-slate-500 mt-1 truncate">${t.date.slice(5).split('-').reverse().join('.')} · ${E(t.description||'')}</p><p class="text-[11px] font-semibold money-val text-slate-900 dark:text-white">${tl2(t.amount)}</p></button>`).join('')}</div>`:'<p class="text-sm text-slate-400 text-center py-4">Henüz fiş yok. Gider eklerken ya da düzenlerken fiş fotoğrafı ekleyebilirsin.</p>');
  L.forEach(async t=>{const u=await rcGet(t.id),im=document.querySelector(`img[data-fg="${t.id}"]`);if(u&&im){im.src=u;im.classList.remove('hidden');}});
};

// ---------- ekstre karşılaştırma: uygulamada zaten olan satırları yakala ----------
const _exParse=W.exParse;
W.exParse=function(){
  _exParse.apply(this,arguments);
  if(!EX.rows||!EX.rows.length)return;
  const a=accOf(EX.acc);if(!a)return;
  const day=d=>Math.round(new Date(d+'T00:00:00')/86400000);
  const pool=state.transactions.filter(t=>t.accountId===a.id&&(t.type==='gider'||t.type==='gelir'));
  const used=new Set();let matched=0;
  EX.rows.forEach(r=>{if(r.type==='iade'||r.skip)return;
    const m=pool.find(t=>!used.has(t.id)&&t.type===r.type&&Math.abs(t.amount-r.amt)<0.01&&Math.abs(day(t.date)-day(r.date))<=3);
    if(m){used.add(m.id);r.matched=m.id;if(!r.dup){r.dup=true;r.on=false;}matched++;}});
  const dates=EX.rows.map(r=>r.date).sort(),lo=dates[0],hi=dates[dates.length-1];
  EX.missing=pool.filter(t=>!used.has(t.id)&&t.date>=lo&&t.date<=hi&&!t.imported&&t.installments<=1);
  EX.matched=matched;
  drawExPreview();
};
const _dep=drawExPreview;
drawExPreview=function(){
  _dep.apply(this,arguments);
  const el=$('ekstre-modal-in');if(!el||!EX.rows||EX.matched==null)return;
  const yeni=EX.rows.filter(r=>!r.dup&&!r.skip).length,box=document.createElement('div');
  box.className='rounded-xl p-3 bg-sky-50 dark:bg-sky-500/10 border border-sky-200/70 dark:border-sky-500/30 text-xs text-sky-900 dark:text-sky-200 space-y-1';
  box.innerHTML=`<p class="font-semibold">Karşılaştırma: ${EX.matched} satır uygulamada zaten var (kapalı geldi) · ${yeni} satır yeni görünüyor.</p>`
    +(EX.missing&&EX.missing.length?`<p>Uygulamada olup ekstrede görünmeyen ${EX.missing.length} kayıt var, kontrol et:</p><ul class="list-disc pl-4">${EX.missing.slice(0,8).map(t=>`<li>${E(t.date)} · ${E(t.description||t.category)} · ${tl2(t.amount)}</li>`).join('')}</ul>`:'<p>Uygulamada olup ekstrede olmayan kayıt yok.</p>');
  const first=el.querySelector('.space-y-3');if(first)first.insertBefore(box,first.firstChild.nextSibling||null);
};

// ---------- sesle gider ekle ----------
const BIR={'sıfır':0,'bir':1,'iki':2,'üç':3,'dört':4,'beş':5,'altı':6,'yedi':7,'sekiz':8,'dokuz':9},ONL={'on':10,'yirmi':20,'otuz':30,'kırk':40,'elli':50,'altmış':60,'yetmiş':70,'seksen':80,'doksan':90};
const isNW=w=>w in BIR||w in ONL||w==='yüz'||w==='bin'||w==='buçuk';
function runValue(ws){let tot=0,cur=0;for(const w of ws){if(w in BIR)cur+=BIR[w];else if(w in ONL)cur+=ONL[w];else if(w==='yüz')cur=(cur||1)*100;else if(w==='bin'){tot+=(cur||1)*1000;cur=0;}else if(w==='buçuk')cur+=0.5;}return tot+cur;}
W.parseVoice=function(text){
  let t=trLow(text).replace(/₺/g,' lira ').replace(/\s+/g,' ').trim(),amount=0,type='gider',date=todayStr();
  const d0=new Date();
  if(/evvelsi gün|önceki gün/.test(t)){d0.setDate(d0.getDate()-2);date=d0.getFullYear()+'-'+pad(d0.getMonth()+1)+'-'+pad(d0.getDate());t=t.replace(/evvelsi gün|önceki gün/g,' ');}
  else if(/\bdün\b/.test(t)){d0.setDate(d0.getDate()-1);date=d0.getFullYear()+'-'+pad(d0.getMonth()+1)+'-'+pad(d0.getDate());t=t.replace(/\bdün\b/g,' ');}
  t=t.replace(/\bbugün\b/g,' ');
  const dm=/(\d{1,3}(?:\.\d{3})+(?:,\d+)?|\d+(?:[.,]\d+)?)/.exec(t);
  if(dm){const s=dm[1];amount=/^\d{1,3}(\.\d{3})+(,\d+)?$/.test(s)?parseFloat(s.replace(/\./g,'').replace(',','.')):parseFloat(s.replace(',','.'));t=t.replace(dm[0],' ');const after=new RegExp(dm[0].replace(/[.*+?^${}()|[\]\\]/g,'\\$&')+'\\s*(bin|milyon)\\b').exec(trLow(text).replace(/\s+/g,' '));if(after){amount*=after[1]==='bin'?1000:1000000;t=t.replace(/\b(bin|milyon)\b/,' ');}}
  else{const ws=t.split(' ');let best=null,i=0;while(i<ws.length){if(isNW(ws[i])){let j=i;while(j<ws.length&&isNW(ws[j]))j++;const v=runValue(ws.slice(i,j));if(v>0&&!best)best=[i,j,v];i=j;}else i++;}
    if(best){amount=best[2];ws.splice(best[0],best[1]-best[0],' ');t=ws.join(' ');}}
  if(/maaş|maas|gelir|yattı|yatti|harçlık|harclik|kira geldi/.test(t))type='gelir';
  t=t.replace(/\b(lira|liralık|tl|kuruş|harcadım|harcadim|ödedim|odedim|verdim|ödeme|yaptım|yaptim|aldım|aldim|gitti|için|icin|harcama|ekle|gider|gelir|yattı|yatti|bana|oldu)\b/g,' ').replace(/\s+/g,' ').trim();
  let desc=t?t.charAt(0).toLocaleUpperCase('tr')+t.slice(1):'';
  const cat=guessCat((desc||'').toUpperCase(),type);
  if(!desc)desc=cat==='Diğer'?'Sesli kayıt':cat;
  return {amount,type,desc,cat,date};
};
function vsFill(p){
  $('vs-type').value=p.type;$('vs-amt').value=p.amount||'';$('vs-desc').value=p.desc;$('vs-date').value=p.date;
  const c=$('vs-cat');c.innerHTML=catOptions(p.cat,p.type==='gelir'?'gelir':'gider');
}
W.sesOpen=function(){
  const acc=state.voiceAcc&&accOf(state.voiceAcc)?state.voiceAcc:((state.accounts.find(a=>a.type==='nakit')||state.accounts[0])||{}).id;
  ekModal('Sesle gider ekle',`<div class="space-y-3"><p class="text-xs text-slate-500">Mikrofona dokun ve söyle: <i>«markete 350 lira»</i>, <i>«dün akaryakıta bin 200 lira»</i>, <i>«maaş 25 bin»</i>. Mikrofon çalışmazsa klavyedeki mikrofon tuşuyla yazdırabilirsin.</p>
   <div class="flex gap-2"><input id="vs-text" placeholder="Söyle ya da yaz…" oninput="vsParse()" class="${EKI}"><button type="button" id="vs-mic" onclick="vsListen()" class="shrink-0 w-12 rounded-xl bg-emerald-500 text-white flex items-center justify-center"><i data-lucide="mic" class="w-5 h-5"></i></button></div>
   <p id="vs-st" class="text-[11px] text-slate-400 min-h-[1rem]"></p>
   <div class="${EKC} !p-3.5 space-y-2"><div class="grid grid-cols-3 gap-2"><select id="vs-type" onchange="vsTypeCh()" class="${EKI}"><option value="gider">Gider</option><option value="gelir">Gelir</option></select><input id="vs-amt" type="number" step="any" inputmode="decimal" placeholder="Tutar ₺" class="${EKI} col-span-2"></div>
     <input id="vs-desc" placeholder="Açıklama" class="${EKI}"><div class="grid grid-cols-2 gap-2"><select id="vs-cat" class="${EKI}">${catOptions('Diğer','gider')}</select><input id="vs-date" type="date" value="${todayStr()}" class="${EKI}"></div>
     <select id="vs-acc" class="${EKI}">${accOpts(acc)}</select></div>
   <button type="button" onclick="vsAdd()" class="${BTN1}">Ekle</button></div>`);
};
W.vsTypeCh=function(){const t=val('vs-type');$('vs-cat').innerHTML=catOptions(t==='gelir'?'Maaş / Gelir':val('vs-cat'),t==='gelir'?'gelir':'gider');};
W.vsParse=function(){const t=val('vs-text');if(!t.trim())return;vsFill(parseVoice(t));};
W.vsListen=async function(){
  const st=$('vs-st'),P=CAP();noLock();
  if(P.Ses){
    try{st.textContent='Dinliyorum…';const r=await P.Ses.dinle();if(r&&r.metin){$('vs-text').value=r.metin;vsParse();st.textContent='Duyduğum: “'+r.metin+'”. Kontrol et.';}else st.textContent='Bir şey duyamadım.';}
    catch(e){st.textContent=String(e&&e.message||e)==='iptal'?'İptal edildi.':'Ses tanıma açılamadı. Klavyedeki mikrofon tuşunu kullan.';}
    return;
  }
  const SR=W.SpeechRecognition||W.webkitSpeechRecognition;
  if(!SR){st.textContent='Bu cihazda ses tanıma yok. Klavyedeki mikrofon tuşuyla yazdır.';return;}
  try{const r=new SR();r.lang='tr-TR';r.interimResults=false;r.maxAlternatives=1;st.textContent='Dinliyorum…';
    r.onresult=e=>{const m=e.results[0][0].transcript;$('vs-text').value=m;vsParse();st.textContent='Duyduğum: “'+m+'”. Kontrol et.';};
    r.onerror=()=>{st.textContent='Ses alınamadı. İzin verdiğinden emin ol ya da yaz.';};r.onend=()=>{};r.start();}
  catch(e){st.textContent='Ses tanıma başlatılamadı.';}
};
W.vsAdd=function(){
  const amt=num(val('vs-amt')),a=accOf(val('vs-acc'));if(!(amt>0))return showToast('Tutarı kontrol et');if(!a)return showToast('Kasa seç');
  let type=val('vs-type');if(type==='gelir'&&a.type==='kart')type='gider';
  state.transactions.unshift({id:nid(),type,amount:r2(amt),description:val('vs-desc').trim()||val('vs-cat'),category:val('vs-cat'),tag:'Ben',installments:1,currentInstallment:1,date:val('vs-date')||todayStr(),accountId:a.id,viaCard:''});
  state.voiceAcc=a.id;saveState();closeModal('ek-modal');renderAll();showToast(type==='gelir'?'Gelir eklendi':'Gider eklendi');
};

// ---------- özet şeridini sadeleştir: kısayol ızgarası artık sol menüde ----------
const _rs3=renderStrip;
renderStrip=function(){
  _rs3.apply(this,arguments);
  const ek=$('ek-strip');if(ek){const g=ek.querySelector('.grid.grid-cols-2');if(g)g.remove();}
  quickDraw();menuButtons();
};
setTimeout(()=>{try{menuButtons();quickDraw();}catch(e){}},300);

W.tkData=tkData;W.gtCalc=gtCalc;Object.defineProperty(W,"__EX",{get:()=>EX});
