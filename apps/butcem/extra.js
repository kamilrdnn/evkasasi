/* Bütçem ek katmanı: uygulama içi güncelleme, bildirim, metin yedeği, güvenli sıfırlama. Kaynak dosyaya dokunmaz. */
(function(){
const VER="__SURUM__",REPO="kamilrdnn/evkasasi";
const verN=()=>{const n=Number(VER);return n>0?n:0};
const NAT=()=>{try{return!!(window.Capacitor&&Capacitor.isNativePlatform&&Capacitor.isNativePlatform())}catch(e){return false}};
const AI=()=>{try{return Capacitor.Plugins.ApkInstaller||(Capacitor.registerPlugin&&Capacitor.registerPlugin("ApkInstaller"))||null}catch(e){return null}};
const LN=()=>{try{return NAT()&&Capacitor.Plugins&&Capacitor.Plugins.LocalNotifications||null}catch(e){return null}};
const esc=s=>String(s).replace(/[&<>"]/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;"}[c]));
let upd=null,busy="",last="";
const seenGet=()=>{try{return Number(localStorage.getItem("butcem_updseen"))||0}catch(e){return 0}};
const seenSet=n=>{try{localStorage.setItem("butcem_updseen",String(n))}catch(e){}};
const $=id=>document.getElementById(id);
function toast(m){try{showToast(m)}catch(e){}}

async function notify(n,notes){const L=LN();if(!L||seenGet()===n)return;
 try{let p=(await L.checkPermissions()).display;if(p!=="granted")p=(await L.requestPermissions()).display;if(p!=="granted")return;
  try{await L.createChannel({id:"kasa",name:"Güncellemeler",description:"Yeni sürüm bildirimleri",importance:4,visibility:1})}catch(e){}
  const first=String(notes||"").split("\n")[0].slice(0,120);
  await L.schedule({notifications:[{id:900,title:"Bütçem'in yeni sürümü hazır 🆕",body:"Sürüm "+n+" indirilmeye hazır."+(first?" "+first:"")+" Uygulamayı açıp «Şimdi güncelle»ye dokun.",smallIcon:"ic_stat_kasa",iconColor:"#10B981",channelId:"kasa",schedule:{at:new Date(Date.now()+1500),allowWhileIdle:true}}]});
  seenSet(n)}catch(e){}}

async function check(manual){
 if(!verN()){last=manual?"Bu önizleme sürümünde güncelleme kontrolü yok.":"";paint();return}
 const c=new AbortController(),t=setTimeout(()=>c.abort(),8000);
 try{const r=await fetch("https://api.github.com/repos/"+REPO+"/releases/latest",{signal:c.signal,headers:{Accept:"application/vnd.github+json"}});
  if(!r.ok)throw new Error("http "+r.status);
  const j=await r.json(),m=/^apk-(\d+)$/.exec(j.tag_name||""),n=m?Number(m[1]):0,as=(j.assets||[]).find(a=>/\.apk$/i.test(a.name));
  if(n>verN()&&as){upd={n,url:as.browser_download_url,notes:String(j.body||"").trim().slice(0,400)};last="";notify(n,upd.notes)}
  else{upd=null;last=manual?"Uygulaman güncel (sürüm "+verN()+").":""}}
 catch(e){last=manual?"Güncelleme kontrol edilemedi. İnternet bağlantını kontrol et.":""}
 finally{clearTimeout(t)}
 paint()}

async function install(){const P=AI();
 if(!NAT()||!P||!upd){toast("Güncelleme yalnızca telefon uygulamasında çalışır.");return}
 busy="İndiriliyor… %0";paint();let hl=null;
 try{hl=await P.addListener("ilerleme",e=>{busy="İndiriliyor… %"+e.yuzde;paint()})}catch(e){}
 try{await P.guncelle({url:upd.url});busy="";toast("İndirildi. Açılan ekranda Güncelle'ye dokun.")}
 catch(e){busy="";const m=String((e&&e.message)||e);toast(m==="izin"?"Açılan ekranda Bütçem için “Bu kaynaktan izin ver”i aç, sonra tekrar Güncelle'ye bas.":m)}
 try{hl&&hl.remove&&hl.remove()}catch(e){}
 paint()}

function paint(){
 let b=$("upd-banner");
 if(!b){b=document.createElement("div");b.id="upd-banner";b.className="fixed top-3 left-3 right-3 md:left-auto md:right-6 md:w-96 z-[60]";document.body.appendChild(b)}
 b.innerHTML=upd?`<div class="rounded-2xl p-4 bg-emerald-600 text-white shadow-xl"><div class="font-semibold text-sm">🆕 Yeni sürüm hazır (sürüm ${upd.n})</div>${upd.notes?`<div class="text-xs opacity-90 mt-1 whitespace-pre-line">${esc(upd.notes)}</div>`:""}<div class="mt-3 flex gap-2">${busy?`<span class="text-xs">${esc(busy)}</span>`:`<button id="upd-go" class="px-3 py-2 rounded-lg bg-white text-emerald-700 text-xs font-semibold">⬇️ Şimdi güncelle</button><button id="upd-later" class="px-3 py-2 rounded-lg bg-emerald-700 text-white text-xs">Sonra</button>`}</div></div>`:"";
 const go=$("upd-go");if(go)go.onclick=install;const lt=$("upd-later");if(lt)lt.onclick=()=>{upd=null;paint()};
 const st=$("upd-status");if(st)st.innerHTML=`<div>Yüklü sürüm: <b>${verN()||"önizleme"}</b></div>${last?`<div class="mt-1">${esc(last)}</div>`:""}${upd?`<div class="mt-1 text-emerald-500 font-medium">Yeni sürüm var: ${upd.n}</div>`:""}`}

function injectSettings(){
 const box=document.querySelector("#settings-modal .space-y-3");if(!box||$("upd-status"))return;
 const cls="w-full flex items-center justify-between p-3.5 rounded-xl bg-slate-50 dark:bg-[#1E293B] hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors text-sm font-medium text-slate-800 dark:text-slate-200";
 const wrap=document.createElement("div");wrap.className="space-y-3 pt-3 border-t border-slate-200 dark:border-slate-800";
 wrap.innerHTML=`<div class="text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">Uygulama güncellemesi</div><div id="upd-status" class="text-xs text-slate-500 dark:text-slate-400"></div><button id="upd-chk" class="${cls}"><span>🔄 Güncellemeyi kontrol et</span></button><button id="upd-inst" class="${cls} hidden"><span>⬇️ Şimdi güncelle</span></button>
 <div class="text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400 pt-2">Yedek (metin olarak)</div><p class="text-xs text-slate-500 dark:text-slate-400">Telefonda dosya indirme çalışmayabilir. Metni kopyalayıp not defterine kaydedebilirsin.</p><textarea id="bk-text" rows="4" class="w-full rounded-xl bg-slate-50 dark:bg-[#1E293B] border border-slate-200 dark:border-slate-700 p-3 text-xs text-slate-800 dark:text-slate-200" placeholder="Yedek metni burada görünür; geri yüklemek için buraya yapıştır"></textarea><div class="grid grid-cols-2 gap-2"><button id="bk-show" class="${cls} justify-center"><span>Yedeği göster</span></button><button id="bk-copy" class="${cls} justify-center"><span>Kopyala</span></button></div><button id="bk-load" class="${cls} justify-center"><span>Bu metinden geri yükle</span></button><p class="text-center text-xs text-slate-400 pt-1">Bütçem · sürüm ${verN()||"önizleme"}</p>`;
 box.appendChild(wrap);
 $("upd-chk").onclick=async()=>{last="Kontrol ediliyor…";paint();await check(true)};
 $("upd-inst").onclick=install;
 $("bk-show").onclick=()=>{$("bk-text").value=JSON.stringify(state)};
 $("bk-copy").onclick=async()=>{const t=$("bk-text");if(!t.value)t.value=JSON.stringify(state);try{await navigator.clipboard.writeText(t.value);toast("Kopyalandı")}catch(e){t.select();try{document.execCommand("copy");toast("Kopyalandı")}catch(_){toast("Metni elle seçip kopyala")}}};
 $("bk-load").onclick=()=>{try{const p=JSON.parse($("bk-text").value);if(!p.transactions||!p.fixedBills)throw 0;state=normState(p);saveState();closeModal("settings-modal");renderAll();toast("Yedek geri yüklendi!")}catch(e){toast("Bu metin geçerli bir yedek değil")}};
 paint()}

/* telefonda indirme çalışmaz: dışa aktarmayı metin kutusuna yönlendir */
const _csv=window.exportCSV,_json=window.exportJSON;
window.exportJSON=function(){if(NAT()){injectSettings();$("bk-text").value=JSON.stringify(state);toast("Yedek metni aşağıda");return}_json()};
window.exportCSV=function(){if(NAT()){injectSettings();const h=['Tarih','Tür','Kategori','Açıklama','Tutar (TL)','Kişi/Etiket','Taksit'];const q=x=>'"'+String(x).replace(/"/g,'""')+'"';$("bk-text").value="\ufeff"+[h.map(q).join(";")].concat(state.transactions.map(t=>[t.date,t.type==="gelir"?"Gelir":"Gider",t.category,t.description,t.amount,t.tag,t.currentInstallment+"/"+t.installments].map(q).join(";"))).join("\n");toast("CSV metni aşağıda");return}_csv()};

/* sıfırlama iki adımlı olsun */
let rArm=false,rT=null;
window.resetAsk=function(btn){if(!rArm){rArm=true;btn.dataset.o=btn.innerHTML;btn.textContent="Emin misin? Tüm verilerin silinir. Tekrar dokun";clearTimeout(rT);rT=setTimeout(()=>{rArm=false;btn.innerHTML=btn.dataset.o||btn.innerHTML},4000);return}
 rArm=false;clearTimeout(rT);btn.innerHTML=btn.dataset.o||btn.innerHTML;confirmResetData()};

const _open=window.openSettingsModal;
window.openSettingsModal=function(){injectSettings();paint();_open()};
document.addEventListener("DOMContentLoaded",()=>{injectSettings();paint();if(NAT()){check(false);document.addEventListener("visibilitychange",()=>{if(!document.hidden)check(false)})}});
})();
