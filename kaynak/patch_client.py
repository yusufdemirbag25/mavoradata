import re, sys
src = open('base_index.html', encoding='utf8').read()
s = src

def R(old, new, count=1):
    global s
    n = s.count(old)
    if n != count:
        print("EŞLEŞME HATASI (%d/%d):" % (n, count), old[:90].replace("\n", "\\n")); sys.exit(1)
    s = s.replace(old, new)

def RX(pat, new, flags=re.S):
    global s
    m = list(re.finditer(pat, s, flags))
    if len(m) != 1:
        print("REGEX HATASI (%d):" % len(m), pat[:90]); sys.exit(1)
    s = s[:m[0].start()] + new + s[m[0].end():]

# ---------- 1. kafa: önyükleme + simge + devre dışı sekme stili ----------
R('</head>', '<link rel="icon" href="data:image/svg+xml,%3Csvg xmlns=%27http://www.w3.org/2000/svg%27 viewBox=%270 0 32 32%27%3E%3Crect width=%2732%27 height=%2732%27 rx=%278%27 fill=%27%230a8f55%27/%3E%3Ctext x=%2716%27 y=%2723%27 font-size=%2720%27 font-weight=%27800%27 text-anchor=%27middle%27 fill=%27white%27 font-family=%27Arial%27%3EM%3C/text%3E%3C/svg%3E"><style>.tabs button[disabled]{opacity:.5;cursor:not-allowed}</style><!--MV_BOOT--></head>')

# ---------- 2. katalog: elle eklenen ürünler ve fiyat/stok sunucudan ----------
RX(r'let NEW=\{cats:\{\},prods:\[\],seq:\{\}\};try\{const r=JSON\.parse\(localStorage\.getItem\("mvNew"\)\);if\(r&&r\.cats&&r\.prods\)NEW=\{seq:\{\},\.\.\.r\}\}catch\(e\)\{\}',
   '''const MB=window.MV_BOOT||{p:{},extra:[],me:null};
let NEW={cats:{},prods:[],seq:{}};
(MB.extra||[]).forEach(e=>{const d=e.data||{};if(e.kind!=="koz"||!d.kz)return;const st=(MB.p||{})[e.id]||[],m=/^MVR-([A-Z0-9]+)-(\\d+)$/.exec(e.kod||"");
 if(m)NEW.seq[m[1]]=Math.max(NEW.seq[m[1]]||0,+m[2]);
 if(st[3]===0)return;
 if(d.cat&&!NEW.cats[d.kz])NEW.cats[d.kz]=d.cat;
 NEW.prods.push({id:e.id,kz:d.kz,t:d.t,d:d.d||"",st:d.st||"",price:st[0],was:st[1]||0,kod:e.kod,ad:d.t,ts:d.ts||0})});''')
RX(r'try\{const O=JSON\.parse\(localStorage\.getItem\("mvPrice"\)\|\|"null"\)\|\|\{\};P\.forEach\(p=>\{const o=O\[p\.id\];if\(o&&p\.kind!=="custom"\)\{p\.price=o\[0\];p\.was=o\[1\]\|\|0\}\}\)\}catch\(e\)\{\}',
   '''window.mvApplyState=st=>{P.forEach(p=>{const x=(st.p||{})[p.id];if(!x)return;if(p.kind!=="custom"){p.price=x[0];p.was=x[1]||0}p.stock=x[2];p.off=x[3]===0})};
window.mvApplyState({p:MB.p||{}});''')

# ---------- 3. sepet: stok sınırı ----------
R('if(a){const id=a.dataset.add;cart[id]=(cart[id]||0)+1;',
  'if(a){const id=a.dataset.add,bs=id.split("|")[0],pb=byId(bs),inc=Object.keys(cart).reduce((t,k)=>t+(k.split("|")[0]===bs?cart[k]:0),0);if(pb&&pb.stock!=null&&inc>=pb.stock){if(window.mvToast)mvToast(pb.stock===0?"Bu ürün şu an tükendi.":"Stokta yalnızca "+pb.stock+" adet var.");return}cart[id]=(cart[id]||0)+1;')
R('const q=e.target.closest("[data-q]");if(q){cart[q.dataset.q]=Math.max(0,cart[q.dataset.q]+ +q.dataset.d);render();return}',
  'const q=e.target.closest("[data-q]");if(q){if(+q.dataset.d>0){const bs=q.dataset.q.split("|")[0],pb=byId(bs),inc=Object.keys(cart).reduce((t,k)=>t+(k.split("|")[0]===bs?cart[k]:0),0);if(pb&&pb.stock!=null&&inc>=pb.stock){if(window.mvToast)mvToast("Stokta yalnızca "+pb.stock+" adet var.");return}}cart[q.dataset.q]=Math.max(0,cart[q.dataset.q]+ +q.dataset.d);render();return}')

# ---------- 4. ödeme ----------
R('let ck={ship:"std",pay:"kart",done:null};', 'const PAYON={kart:false,havale:false,kapida:true};\nlet ck={ship:"std",pay:"kapida",done:null};')
R('''<button type="button" role="tab" data-pay="${x[0]}" aria-selected="${ck.pay===x[0]}">${x[1]}</button>''',
  '''<button type="button" role="tab" data-pay="${x[0]}" aria-selected="${ck.pay===x[0]}"${PAYON[x[0]]?"":" disabled"}>${x[1]}${PAYON[x[0]]?"":" · yakında"}</button>''')
RX(r'<p class="ckdemo" role="note"><b>Prototip:</b>.*?</p>\n', '')
R('''<p>Sipariş numaran <b>${esc(d.no)}</b>. Sipariş detaylarını <b>${esc(d.mail)}</b> adresine gönderdik.</p>''',
  '''<p>Sipariş numaran <b>${esc(d.no)}</b>. Bu numarayı ve <b>${esc(d.mail)}</b> adresini not al; “Sipariş takibi” sayfasından siparişini izleyebilirsin.</p>''')
R('''${d.mid?`<button type="button" class="btn o" data-mail="${d.mid}">E-postayı gör (prototip)</button>`:""}''', '')
R('''<p class="ckn">Prototipte e-posta gerçekten gönderilmez; müşteriye gidecek içerik “E-postayı gör” ile açılır.</p>''', '')
R('''el.onsubmit=e=>{if(e.target.id!=="ckcode")return;''', '''el.onsubmit=async e=>{if(e.target.id!=="ckcode")return;''')
R('ck.ct=v;ck.code=v;const q=sums();', 'ck.ct=v;ck.code=v;await window.mvCodeLoad(v,sums().sub);const q=sums();')
R(' f.onsubmit=e=>{e.preventDefault();const bad=[],need=', ' f.onsubmit=async e=>{e.preventDefault();const bad=[],need=')
RX(r'  const mail=by\("mail"\)\.value\.trim\(\),pay=ck\.pay==="havale".*?ckView\(\);scrollTo\(\{top:0,behavior:"instant"\}\)\}\}',
r'''  const mail=by("mail").value.trim(),pay=ck.pay==="havale"?"Ödeme bilgisi sipariş sonrası paylaşılacak.":"Ödemeyi teslimatta yaparsın.",S=sums(),btn=f.querySelector(".ckpay");
  const o={mail,ad:by("ad").value.trim(),soyad:by("soyad").value.trim(),tel:by("tel").value.trim(),il:by("il").value.trim(),ilce:by("ilce").value.trim(),adr:by("adr").value.trim(),pk:by("pk").value.trim(),pay:ck.pay,ship:ck.ship,code:S.cd?S.cr.code:"",items:S.ids.map(k=>({id:k,adet:cart[k]}))};
  if(btn.dataset.busy)return;btn.dataset.busy=1;btn.disabled=true;const lb=btn.innerHTML;btn.innerHTML="Sipariş gönderiliyor…";
  const rr=await window.mvOrder(o);
  btn.disabled=false;delete btn.dataset.busy;btn.innerHTML=lb;
  if(!rr.ok){let m=rr.message||"Sipariş şu an alınamadı. Lütfen tekrar dene.";
   if((rr.error==="stock"||rr.error==="unavailable")&&rr.ids&&rr.ids.length){const names=rr.ids.map(i=>{const q=byId(String(i).split("|")[0]);return q?sttl(q):i});m+=" ("+names.join(", ")+")";try{const st=await fetch("/api/state").then(x=>x.json());if(st.ok)window.mvApplyState(st)}catch(e){}}
   $("#cker").textContent=m;return}
  try{if(window.mvSaveAddr&&by("saveaddr")&&by("saveaddr").checked)await mvSaveAddr({ad:o.ad,soyad:o.soyad,tel:o.tel,adr:o.adr,il:o.il,ilce:o.ilce,pk:o.pk})}catch(e){console.error(e)}
  Object.keys(cart).forEach(k=>delete cart[k]);render();ck.code="";ck.ct="";ck.cmsg="";ck.done={no:rr.no,mail,pay};ckView();scrollTo({top:0,behavior:"instant"})}}''')

# ---------- 5. hesap modülü: veri katmanı ----------
RX(r'const users=\(\)=>rd\(KU\)\|\|mem\.u,saveU=u=>\{mem\.u=u;wr\(KU,u\)\},sess=\(\)=>rd\(KS\)\|\|mem\.s,setS=e=>\{.*?\};\n',
'''const API=async(m,p,b)=>{try{const r=await fetch("/api"+p,{method:m,credentials:"same-origin",headers:b!==undefined?{"content-type":"application/json"}:{},body:b!==undefined?JSON.stringify(b):undefined}),j=await r.json().catch(()=>({}));return{...j,status:r.status}}catch(e){return{ok:false,error:"network",message:"Bağlantı kurulamadı. İnternet bağlantını kontrol edip tekrar dene.",status:0}}};
window.mvApi=API;
let ME=(window.MV_BOOT&&MV_BOOT.me)||null;
const mapO=o=>({no:o.no,ts:o.ts,user:o.user_id?(ME&&ME.mail):null,mail:o.mail,ad:o.ad,soyad:o.soyad,tel:o.tel,il:o.il,ilce:o.ilce,adr:o.adr,pk:o.pk,items:(o.items||[]).map(i=>({id:i.id,t:i.title,adet:i.qty,price:i.price})),sub:o.sub,disc:o.disc,cd:o.cd,code:o.code||"",sh:o.sh,cod:o.cod,tot:o.tot,pay:o.pay,durum:o.durum,hist:o.hist&&o.hist.length?o.hist:[{d:o.durum,ts:o.ts}]});
const DATA={my:null,adm:null,mem:[],cod:[]};
const loadMy=async()=>{if(!ME){DATA.my=[];return}const r=await API("GET","/me/orders");DATA.my=r.ok?r.orders.map(mapO):[]};
const loadAdm=async()=>{const[a,m,c]=await Promise.all([API("GET","/admin/orders?limit=300"),API("GET","/admin/members"),API("GET","/admin/codes")]);DATA.adm=a.ok?a.orders.map(mapO):[];DATA.mem=m.ok?m.members:[];DATA.cod=c.ok?c.codes.map(x=>({code:x.code,tur:x.tur==="yuzde"?"yuzde":"tl",deger:x.deger,aktif:!!x.active,kul:x.kul||0,not:x.not||""})):[]};
const saveAddrs=async(L,extra)=>{const r=await API("PUT","/me",{addrs:L,...(extra||{})});if(r.ok){ME=r.user;return true}toast(r.message||"Kaydedilemedi.");return false};
''')
RX(r'const cur=\(\)=>\{const e=sess\(\).*?\};\n', 'const cur=()=>ME?{...ME,addrs:ME.addrs||[]}:null;\n')
R('const toast=t=>{const n=$("#atoast");n.textContent=t;n.hidden=false;clearTimeout(tt);tt=setTimeout(()=>n.hidden=true,2800)};',
  'const toast=t=>{const n=$("#atoast");n.textContent=t;n.hidden=false;clearTimeout(tt);tt=setTimeout(()=>n.hidden=true,2800)};window.mvToast=toast;')
RX(r'const KR="mvReset",RS=.*?\n', 'let busy=false;\n')
RX(r'F\.addEventListener\("submit",async e=>\{e\.preventDefault\(\);const up=mode==="up".*?toast\("Hoş geldin, "\+r\.ad\+"!"\)\}\);\n',
r'''F.addEventListener("submit",async e=>{e.preventDefault();if(busy)return;const ml=F.mail.value.trim().toLocaleLowerCase("tr"),pw=F.pw.value;
 if(mode==="forgot"){if(!MAILRE.test(ml))return bad(F.mail,"Geçerli bir e-posta yaz, örneğin ad@ornek.com.");
  busy=true;const r=await API("POST","/forgot",{mail:ml});busy=false;if(!r.ok)return bad(F.mail,r.message||"Şu an kod gönderilemedi, biraz sonra tekrar dene.");
  setMode("reset");F.mail.value=ml;const n=$("#arsn");n.hidden=false;n.textContent="Bu e-posta kayıtlıysa sıfırlama kodunu gönderdik. Kod 15 dakika geçerli. Gelen kutunda yoksa spam klasörüne de bak.";F.code.focus();return}
 if(mode==="reset"){const code=F.code.value.trim();
  if(!/^\d{6}$/.test(code))return bad(F.code,"6 haneli kodu yaz.");if(!pwOk(pw))return bad(F.pw,PWMSG);if(pw!==F.pw2.value)return bad(F.pw2,"Şifreler aynı değil.");
  busy=true;const r=await API("POST","/reset",{mail:ml,code,password:pw});busy=false;if(!r.ok)return bad(F.code,r.message||"Şifre güncellenemedi.");
  setMode("in");F.mail.value=ml;const n=$("#arsn");n.hidden=false;n.textContent="Şifren güncellendi. Yeni şifrenle giriş yapabilirsin.";F.pw.focus();return}
 if(mode==="up"){if(!MAILRE.test(ml))return bad(F.mail,"Geçerli bir e-posta yaz, örneğin ad@ornek.com.");
  if(!pwOk(pw))return bad(F.pw,PWMSG);if(pw!==F.pw2.value)return bad(F.pw2,"Şifreler aynı değil.");setMode("up2");F.ad.focus();return}
 if(mode==="up2"){const g=n=>F[n].value.trim();
  for(const[n,msg]of[["ad","Adını yaz."],["soyad","Soyadını yaz."],["tel","Telefon numaranı yaz."],["adr","Adresini yaz."],["il","İli yaz."],["ilce","İlçeyi yaz."],["pk","5 haneli posta kodunu yaz."]])if(!g(n)||(n==="pk"&&!/^\d{5}$/.test(g(n))))return bad(F[n],msg);
  const adr={id:"a"+Date.now().toString(36),baslik:g("abaslik")||"Ev",ad:g("ad"),soyad:g("soyad"),tel:g("tel"),adr:g("adr"),il:g("il"),ilce:g("ilce"),pk:g("pk"),def:1};
  busy=true;const r=await API("POST","/register",{mail:ml,password:pw,ad:adr.ad,soyad:adr.soyad,tel:adr.tel,addrs:[adr]});busy=false;
  if(!r.ok){if(r.status===409){setMode("in");F.mail.value=ml;ER.textContent="Bu e-posta ile zaten bir hesap var. Şifrenle giriş yapabilirsin.";return F.pw.focus()}return bad(null,r.message||"Kayıt şu an yapılamadı.")}
  ME=r.user;DATA.my=[];DATA.adm=null;render();close();toast("Hoş geldin, "+ME.ad+"! Hesabın ve adresin kaydedildi.");return}
 if(!MAILRE.test(ml))return bad(F.mail,"Geçerli bir e-posta yaz, örneğin ad@ornek.com.");
 if(!pw)return bad(F.pw,"Şifreni yaz.");
 busy=true;const r=await API("POST","/login",{mail:ml,password:pw});busy=false;
 if(!r.ok)return bad(r.status===401?F.pw:null,r.status===401?"E-posta veya şifre hatalı.":(r.message||"Giriş şu an yapılamadı."));
 ME=r.user;DATA.my=null;DATA.adm=null;render();close();toast("Hoş geldin, "+ME.ad+"!")});
''')
R('A.addEventListener("click",e=>{if(e.target.id==="armv"&&lastReset)mailView(lastReset)});\n', '')
R('const out=()=>{setS(null);if(/^#(hesabim|admin)$/.test(location.hash))location.hash="";render();toast("Çıkış yaptın.")};',
  'const out=async()=>{await API("POST","/logout");ME=null;DATA.my=null;DATA.adm=null;if(/^#(hesabim|admin)$/.test(location.hash))location.hash="";render();toast("Çıkış yaptın.")};')
RX(r'window\.mvSaveAddr=ad=>\{.*?\};\n',
   'window.mvSaveAddr=async ad=>{const u=cur();if(!u)return;const L=u.addrs.map(x=>({...x}));if(L.some(x=>x.adr===ad.adr&&x.il===ad.il&&x.ilce===ad.ilce&&x.pk===ad.pk))return;L.push({id:"a"+Date.now().toString(36),baslik:"Adres "+(L.length+1),...ad,def:L.length?0:1});await saveAddrs(L,u.tel?{}:{tel:ad.tel})};\n')

# ---------- 6. siparişler, kodlar, e-posta ----------
R('const orders=()=>rd(KO)||mem.o,saveO=o=>{mem.o=o;wr(KO,o)};', 'const orders=()=>DATA.adm||[],saveO=()=>{};')
R('const myOrders=u=>orders().filter(o=>o.user===u.mail||String(o.mail||"").toLocaleLowerCase("tr")===u.mail);', 'const myOrders=u=>DATA.my||[];')
RX(r'const mails=\(\)=>rd\(KM\)\|\|mem\.m,saveM=m=>\{mem\.m=m;wr\(KM,m\)\};\n', 'const mails=()=>[];\n')
RX(r'const mailTo=\(to,subject,html,kind\)=>\{.*?return m\};\n', 'const mailTo=()=>({id:null});\n')
RX(r'const codes=\(\)=>\{let c=rd\(KC\)\|\|mem\.c;.*?return c\};\n', 'const codes=()=>DATA.cod;\n')
RX(r'window\.mvCode=\(code,base\)=>\{.*?\};\n',
r'''const CR={};
window.mvCodeLoad=async(code,base)=>{const k=String(code||"").trim().toUpperCase().replace(/\s/g,"");if(!k)return;const r=await API("POST","/code",{code:k,base});CR[k]=r.ok?{tur:r.tur,deger:r.deger,code:r.code}:{bad:1,msg:r.message}};
window.mvCode=(code,base)=>{const k=String(code||"").trim().toUpperCase().replace(/\s/g,""),c=CR[k];if(!k||!c||c.bad)return{ok:0,msg:(c&&c.msg)||"Bu indirim kodu geçerli değil."};return{ok:1,amount:c.tur==="yuzde"?Math.round(base*c.deger/100):Math.min(c.deger,base),label:c.tur==="yuzde"?"%"+c.deger:tl(c.deger),code:c.code}};
''')
RX(r'const newNo=\(\)=>\{.*?\};\n', '')
RX(r'window\.mvOrder=o=>\{.*?return\{\.\.\.rec,mid:m\.id\}\};\n',
r'''window.mvOrder=async o=>{const r=await API("POST","/orders",{mail:o.mail,ad:o.ad,soyad:o.soyad,tel:o.tel,il:o.il,ilce:o.ilce,adr:o.adr,pk:o.pk,pay:o.pay,ship:o.ship,code:o.code||"",items:o.items.map(i=>({id:i.id,qty:i.adet}))});if(r.ok){DATA.my=null;return{ok:1,no:r.order.no,tot:r.order.tot}}return{ok:0,error:r.error,message:r.message,ids:r.ids||[]}};
''')
RX(r'const seed=async\(\)=>\{.*?seedStats\(\);render\(\)\};\n', '')
R('seed().then(()=>{if(/^#(hesabim|admin)$/.test(location.hash))route()});', 'if(/^#(hesabim|admin)$/.test(location.hash))route();')

# ---------- 7. takip ----------
RX(r'function trackLookup\(no,mail\)\{.*?r\.innerHTML=trackResult\(o\)\}\n',
r'''async function trackLookup(no,mail){const r=$("#tkr"),er=$("#tker");if(!r)return;
 const x=await API("GET","/orders/track?no="+encodeURIComponent(String(no).trim())+"&mail="+encodeURIComponent(String(mail).trim()));
 if(!x.ok){r.innerHTML="";if(er)er.textContent=x.status===404?"Sipariş bulunamadı. Numarayı ve sipariş verirken yazdığın e-postayı kontrol et.":(x.message||"Şu an sorgulanamadı, biraz sonra tekrar dene.");return}
 if(er)er.textContent="";r.innerHTML=trackResult(mapO(x.order))}
''')
R('function panel(v){v==="admin"?renderAdmin():v==="takip"?renderTrack():renderUser()}',
  'function panel(v){if(v==="admin"){renderAdmin();if(cur()&&cur().role==="admin"&&!DATA.adm)loadAdm().then(()=>{if(view==="admin")renderAdmin()})}else if(v==="takip")renderTrack();else{renderUser();if(cur()&&DATA.my===null)loadMy().then(()=>{if(view==="hesabim")renderUser()})}}')

# ---------- 8. hesabım paneli: adres, profil, şifre ----------
R('pbind=(el,v)=>{el.addEventListener("click",e=>{const tb=', 'pbind=(el,v)=>{el.addEventListener("click",async e=>{const tb=')
RX(r'  if\(v==="hesabim"\)\{const q=e\.target\.closest\("\[data-anew\].*?renderUser\(\);return\}\}\n',
r'''  if(v==="hesabim"){const q=e.target.closest("[data-anew],[data-ae],[data-acancel],[data-adf],[data-adx]");if(q){const u=cur();let L=u.addrs.map(x=>({...x}));
   if("anew" in q.dataset)ae="new";else if(q.dataset.ae)ae=q.dataset.ae;else if("acancel" in q.dataset)ae=null;
   else if(q.dataset.adf){L.forEach(x=>x.def=x.id===q.dataset.adf?1:0);if(await saveAddrs(L))toast("Varsayılan adres güncellendi.")}
   else if(q.dataset.adx){if(!q.dataset.s){q.dataset.s=1;q.textContent="Emin misin?";q.classList.add("sure");setTimeout(()=>{if(q.isConnected){delete q.dataset.s;q.textContent="Sil";q.classList.remove("sure")}},3000);return}const was=L.find(x=>x.id===q.dataset.adx);L=L.filter(x=>x.id!==q.dataset.adx);if(was&&was.def&&L[0])L[0].def=1;if(await saveAddrs(L))toast("Adres silindi.")}
   renderUser();return}}
''')
RX(r'  const sv=e\.target\.closest\("\[data-sv\]"\);if\(sv\)\{.*?return\}\n',
r'''  const sv=e.target.closest("[data-sv]");if(sv){const O=orders(),o=O[+sv.dataset.sv],s=sv.parentNode.querySelector(".dus");if(o&&s.value!==o.durum){sv.disabled=true;const d=s.value,r=await API("POST","/admin/orders/status",{no:o.no,durum:d});if(!r.ok){toast(r.message||"Kaydedilemedi.");sv.disabled=false;return}await loadAdm();try{const st=await fetch("/api/state").then(x=>x.json());if(st.ok)window.mvApplyState(st)}catch(x){}renderAdmin();toast(o.no+" → "+d+" olarak güncellendi.")}return}
''')
RX(r'  const dl=e\.target\.closest\("\.dl:not\(\[data-mv\]\)"\);if\(dl\)\{.*?toast\("Üye silindi\."\)\}\}\);\n', '});\n')
RX(r' el\.addEventListener\("change",e=>\{const s=e\.target\.closest\("\.dus"\);if\(s\)\{(.*?)return\}\n  const r=e\.target\.closest\("\.rls"\);.*?\}\}\);\n',
   ' el.addEventListener("change",e=>{const s=e.target.closest(".dus");if(s){const dirty=s.value!==s.dataset.o;s.parentNode.querySelector(".svb").disabled=!dirty;s.classList.toggle("dirty",dirty);return}});\n')
RX(r' el\.addEventListener\("submit",async e=>\{e\.preventDefault\(\);const f=e\.target,er=\$\("#pner"\),u=cur\(\),U=users\(\);if\(!u\)return;.*?toast\("Şifren değiştirildi\."\)\}\}\)\};\n',
r''' el.addEventListener("submit",async e=>{e.preventDefault();const f=e.target,er=$("#pner"),u=cur();if(!u)return;
  if(f.id==="pinfo"){const ad=f.ad.value.trim(),sy=f.soyad.value.trim();if(!ad||!sy){er.textContent="Ad ve soyad boş olamaz.";return}const r=await API("PUT","/me",{ad,soyad:sy,tel:f.tel.value.trim()});if(!r.ok){er.textContent=r.message||"Kaydedilemedi.";return}ME=r.user;render();toast("Bilgilerin kaydedildi.")}
  else if(f.id==="paddr"){const g=n=>f[n].value.trim();for(const[n,m]of[["ad","Adı yaz."],["soyad","Soyadı yaz."],["tel","Telefon numarasını yaz."],["adr","Adresi yaz."],["il","İli yaz."],["ilce","İlçeyi yaz."],["pk","5 haneli posta kodunu yaz."]])if(!g(n)||(n==="pk"&&!/^\d{5}$/.test(g(n)))){er.textContent=m;return}
   const L=u.addrs.map(x=>({...x})),x={baslik:g("baslik")||"Adres",ad:g("ad"),soyad:g("soyad"),tel:g("tel"),adr:g("adr"),il:g("il"),ilce:g("ilce"),pk:g("pk")},id=f.dataset.id;
   let last=id;if(id){const o=L.find(y=>y.id===id);Object.assign(o,x)}else{last="a"+Date.now().toString(36);L.push({id:last,...x,def:0})}
   if(f.def&&f.def.checked&&!f.def.disabled)L.forEach(y=>y.def=y.id===last?1:0);if(!L.some(y=>y.def))L[0].def=1;
   if(!(await saveAddrs(L))){er.textContent="Kaydedilemedi.";return}ae=null;renderUser();toast("Adres kaydedildi.")}
  else if(f.id==="ppass"){if(!pwOk(f.n1.value)){er.textContent=PWMSG;return}if(f.n1.value!==f.n2.value){er.textContent="Yeni şifreler aynı değil.";return}
   const r=await API("POST","/me/password",{old:f.old.value,password:f.n1.value});if(!r.ok){er.textContent=r.message||"Şifre değiştirilemedi.";return}f.reset();er.textContent="";toast("Şifren değiştirildi.")}})};
''')

# ---------- 9. yönetim paneli ----------
R('const KST="mvStats"', 'const KST="mvStats"')  # varlık kontrolü
RX(r'const trend=\(\)=>\{.*?\.map\(x=>\(\{\.\.\.x,sc:x\.v\+x\.a\*3\+x\.o\*10\}\)\)\};\n',
r'''const trend=()=>{const ord={},rev={};orders().filter(o=>o.durum!==DU[4]).forEach(o=>o.items.forEach(i=>{const id=String(i.id).split("|")[0];ord[id]=(ord[id]||0)+i.adet;rev[id]=(rev[id]||0)+i.price*i.adet}));return Object.keys(ord).map(id=>{const p=byId(id);return p?{id,t:sttl(p),v:0,a:0,o:ord[id],r:rev[id],sc:ord[id]*10}:null}).filter(Boolean)};
''')
R('İlgi skoru = görüntüleme + 3 × sepete ekleme + 10 × sipariş adedi.\'+(demoOff()?"":" Örnek veri içerir.")+\'', 'Şimdilik yalnızca gerçek siparişlere göre sıralanır; görüntüleme ve sepet sayıları ileride eklenecek.\'+\'')
R('<span><i class="g1"></i>Görüntüleme</span><span><i class="g2"></i>Sepete ekleme</span>', '')
R("fnum(x.v)+' görüntüleme · '+fnum(x.a)+' sepet · '+x.o+' sipariş</span>", "x.o+' adet sipariş</span>")
R('const t=tab.admin,os=orders(),U=users(),ml=Object.keys(U);let b="";', 'if(!DATA.adm){el.innerHTML=\'<h1>Yönetim paneli</h1><p class="pns">Yükleniyor…</p>\';return}const t=tab.admin,os=orders(),ml=DATA.mem;let b="";')
R('hasDemo=os.some(o=>o.demo)||(!demoOff()&&rd(KSD))', 'hasDemo=false')
R('Durumu seçip yanındaki Kaydet’e basınca sipariş takip sayfasında güncellenir ve müşteriye e-posta gider.', 'Durumu seçip yanındaki Kaydet’e basınca sipariş takip sayfasında güncellenir. Siparişi iptal edersen stok geri eklenir.')
RX(r'else if\(t==="uye"\)b=.*?</tbody></table></div>\';\n',
r'''else if(t==="uye")b='<div class="tw"><table class="pt"><thead><tr><th>Üye</th><th>Rol</th><th>Kayıt</th><th>Sipariş</th></tr></thead><tbody>'+ml.map(m=>'<tr><td><b>'+esc(m.ad+" "+m.soyad)+'</b><small>'+esc(m.mail)+(m.tel?" · "+esc(m.tel):"")+'</small></td><td>'+(m.role==="admin"?"Yönetici":"Üye")+'</td><td>'+(m.ts?fd(m.ts):"–")+'</td><td>'+m.siparis+'</td></tr>').join("")+'</tbody></table></div>';
''')
R('["mail","E-postalar"],', '')
R('Veriler bu tarayıcıda saklanır.', 'Veriler sunucuda saklanır.')
# ürün tablosu: stok sütunu
RX(r'const prodRows=q=>\{.*?\};\n',
r'''const prodRows=q=>{q=nz(q.trim());return P.filter(p=>!q||nz(sttl(p)+" "+p.kod).includes(q)).map(p=>{const ro=p.kind==="custom";return'<tr data-pid="'+esc(p.id)+'"><td class="skuc">'+p.kod+'</td><td>'+esc(sttl(p))+'</td><td>'+(KIND[p.kind]||p.kind)+'</td>'+(ro?'<td colspan="4" class="hint2">Ebat fiyatları ayrı bir tabloda tutuluyor.</td>':'<td class="pce"><span class="pvs">'+tl(p.price)+'</span><input class="pin" data-f="p" type="number" min="1" step="1" value="'+p.price+'" aria-label="Fiyat"></td><td class="pce"><span class="pvs">'+(p.was?'<s>'+tl(p.was)+'</s>':"–")+'</span><input class="pin" data-f="w" type="number" min="0" step="1" value="'+(p.was||"")+'" aria-label="Eski fiyat" data-po="'+p.price+'" data-wo="'+(p.was||0)+'" placeholder="yok"></td><td class="pce"><span class="pvs">'+(p.stock==null?"∞":p.stock)+'</span><input class="pin" data-f="s" type="number" min="0" step="1" value="'+(p.stock==null?"":p.stock)+'" aria-label="Stok" placeholder="sınırsız"></td><td><button type="button" class="svb" data-pr="'+esc(p.id)+'" disabled>Kaydet</button></td>')+'</tr>'}).join("")||'<tr><td colspan="8">Eşleşen ürün yok.</td></tr>'};
''')
R('<th>Eski fiyat</th><th></th></tr></thead><tbody id="pbody">', '<th>Eski fiyat</th><th>Stok</th><th></th></tr></thead><tbody id="pbody">')
R('Fiyatın üstüne gelince kutu açılır (dokunmatikte hep açık).', 'Fiyatın ve stoğun üstüne gelince kutu açılır (dokunmatikte hep açık). Stok boşsa sınırsız satılır; sayı yazarsan her sipariş stoktan düşer, 0 olunca ürün “Tükendi” olur.')
R('el.addEventListener("click",e=>{\n  if(e.target.closest("[data-bkpv]"))', 'el.addEventListener("click",async e=>{\n  if(e.target.closest("[data-bkpv]"))')
RX(r'const bkSet=\(rows,label\)=>\{.*?return prev\};\n',
r'''const bkSet=async(rows,label)=>{const prev={};for(let i=0;i<rows.length;i+=8){const ch=rows.slice(i,i+8),rs=await Promise.all(ch.map(x=>API("PUT","/admin/product",{id:x.p.id,price:x.n,was:x.w||null})));rs.forEach((r,k)=>{if(r.ok){const x=ch[k];prev[x.p.id]=[x.o,x.ow];x.p.price=x.n;x.p.was=x.w||0}})}if(window.mvHomeGrid)mvHomeGrid();return prev};
''')
R('const prev=bkSet(R,lbl),U=bkU();', 'const prev=await bkSet(R,lbl),U=bkU();')
R('U.push({ts:Date.now(),label:lbl,n:R.length,prev});', 'U.push({ts:Date.now(),label:lbl,n:Object.keys(prev).length,prev});')
R('toast(R.length+" ürünün fiyatı güncellendi.");return}', 'toast(Object.keys(prev).length+" / "+R.length+" ürünün fiyatı güncellendi.");return}')
RX(r'if\(e\.target\.closest\("\[data-bkun\]"\)\)\{.*?toast\("Son toplu işlem geri alındı\."\)\}\}\);\n',
r'''if(e.target.closest("[data-bkun]")){const U=bkU(),l=U.pop();if(!l)return;const ids=Object.keys(l.prev);for(let i=0;i<ids.length;i+=8)await Promise.all(ids.slice(i,i+8).map(async id=>{const p=byId(id),v=l.prev[id],r=await API("PUT","/admin/product",{id,price:v[0],was:v[1]||null});if(r.ok&&p){p.price=v[0];p.was=v[1]||0}}));wr(KBU,U);if(window.mvHomeGrid)mvHomeGrid();renderAdmin();toast("Son toplu işlem geri alındı.")}});
''')
R('el.addEventListener("click",e=>{\n  const gt=e.target.closest("[data-gt]")', 'el.addEventListener("click",async e=>{\n  const gt=e.target.closest("[data-gt]")')
RX(r'  const pr=e\.target\.closest\("\[data-pr\]"\);if\(pr\)\{.*?\n  const ct=e\.target\.closest\("\[data-ct\]"\);.*?toast\("Kod silindi\."\)\}\}\);\n',
r'''  const pr=e.target.closest("[data-pr]");if(pr){const row=pr.closest("tr"),pi=row.querySelector('[data-f="p"]'),wi=row.querySelector('[data-f="w"]'),si=row.querySelector('[data-f="s"]'),np=Math.round(+pi.value),nw=wi.value===""?0:Math.round(+wi.value),ns=si&&si.value!==""?Math.round(+si.value):null,p=byId(pr.dataset.pr);
   if(!(np>0)){toast("Fiyat 0’dan büyük olmalı.");pi.focus();return}if(nw&&nw<=np){toast("Eski fiyat yeni fiyattan büyük olmalı (ya da boş bırak).");wi.focus();return}if(ns!==null&&!(ns>=0)){toast("Stok 0 veya daha büyük bir sayı olmalı.");si.focus();return}
   pr.disabled=true;const r=await API("PUT","/admin/product",{id:p.id,price:np,was:nw||null,stock:ns});
   if(!r.ok){toast(r.message||"Kaydedilemedi.");pr.disabled=false;return}
   p.price=np;p.was=nw||0;p.stock=ns;if(window.mvHomeGrid)mvHomeGrid();$("#pbody").innerHTML=prodRows(pq);toast(sttl(p)+": "+tl(np)+(nw?" (eski "+tl(nw)+")":"")+(ns!==null?", stok "+ns:", stok sınırsız")+" kaydedildi.");return}
  const ct=e.target.closest("[data-ct]");if(ct){const c=DATA.cod.find(x=>x.code===ct.dataset.ct);if(c){const r=await API("PUT","/admin/codes",{code:c.code,tur:c.tur,deger:c.deger,not:c.not,active:!c.aktif});if(!r.ok){toast(r.message||"Kaydedilemedi.");return}await loadAdm();renderAdmin()}return}
  const cd=e.target.closest("[data-cd]");if(cd){if(!cd.dataset.s){cd.dataset.s=1;cd.textContent="Emin misin?";cd.classList.add("sure");setTimeout(()=>{if(cd.isConnected){delete cd.dataset.s;cd.textContent="Sil";cd.classList.remove("sure")}},3000);return}const r=await API("DELETE","/admin/codes",{code:cd.dataset.cd});if(!r.ok){toast(r.message||"Silinemedi.");return}await loadAdm();renderAdmin();toast("Kod silindi.")}});
''')
R('dirty=Math.round(+pi.value)!==p.price||(wi.value===""?0:Math.round(+wi.value))!==(p.was||0);',
  'si=row.querySelector(\'[data-f="s"]\'),dirty=Math.round(+pi.value)!==p.price||(wi.value===""?0:Math.round(+wi.value))!==(p.was||0)||(si?(si.value===""?null:Math.round(+si.value))!==(p.stock==null?null:p.stock):false);')
R('else if(!wi.dataset.t){const np=Math.round(+pi.value);', 'else if(i===pi&&!wi.dataset.t){const np=Math.round(+pi.value);')
R(' el.addEventListener("submit",e=>{const f=e.target;\n  if(f.id==="cdf")', ' el.addEventListener("submit",async e=>{const f=e.target;\n  if(f.id==="cdf")')
R('v=Math.round(+f.deger.value),C=codes();', 'v=Math.round(+f.deger.value),C=DATA.cod;')
R('C.push({code,tur:f.tur.value,deger:v,aktif:true,kul:0,not:f["not"].value.trim()});mem.c=C;wr(KC,C);renderAdmin();toast("Kod eklendi: "+code)}',
  'const r=await API("PUT","/admin/codes",{code,tur:f.tur.value,deger:v,not:f["not"].value.trim()});if(!r.ok){er.textContent=r.message||"Kaydedilemedi.";return}await loadAdm();renderAdmin();toast("Kod eklendi: "+code)}')
R('else if(t==="kod"){const C=codes();', 'else if(t==="kod"){const C=DATA.cod;')

# ---------- 10. ürün ekle: sunucuya ----------
RX(r'function apSave\(f\)\{.*?bad\("Kaydediliyor…"\);m\.className="apmsg";location\.reload\(\)\}\n',
r'''async function apSave(f){apFl="";const m=$("#apmsg"),bad=t=>{m.textContent=t;m.className="apmsg bad"},sfx=f.pf.value.replace(/^MVR-/,""),k0=apKey(sfx);
 if(sfx.length<2||(k0&&AP_LOCK.includes(k0)))return bad("Ürün kodu önekini düzelt.");
 const t=f.t.value.trim(),price=Math.round(+f.p.value),was=f.w.value===""?0:Math.round(+f.w.value);
 if(!k0&&f.cn.value.trim().length<2)return bad("Yeni kategori için bir ad yaz.");
 if(t.length<2)return bad("Ürün adını yaz.");
 if(!(price>0))return bad("Geçerli bir fiyat yaz.");
 if(was&&was<=price)return bad("Eski fiyat, yeni fiyattan büyük olmalı.");
 const nc=!k0,k=nc?"x"+sfx.toLowerCase():k0,cat=nc?{pf:sfx,t:f.cn.value.trim(),dp:f.dp.value==="dgr"?"dgr":"koz"}:(NEW.cats[k]||null);
 const n=apNext(sfx),kod="MVR-"+sfx+"-"+String(n).padStart(3,"0"),ct=nc?cat.t:KZC[k].t;
 bad("Kaydediliyor…");m.className="apmsg";
 const r=await API("PUT","/admin/product",{id:kod.toLowerCase(),kind:"koz",kod,title:t,price,was:was||null,data:{kz:k,t,d:f.d.value.trim(),st:f.st.value.trim(),ts:Date.now(),...(cat?{cat}:{})}});
 if(!r.ok)return bad(r.message||"Kaydedilemedi.");
 try{localStorage.setItem("mvNewFlash","Kaydedildi: "+kod+" · "+t+" ("+ct+")")}catch(e){}
 location.reload()}
''')
RX(r'   const id=x\.dataset\.apx,o=NEW\.prods\.find\(q=>q\.id===id\);.*?location\.reload\(\)\}\}\);\n',
r'''   const id=x.dataset.apx,o=NEW.prods.find(q=>q.id===id);API("PUT","/admin/product",{id,active:false}).then(r=>{if(!r.ok){toast(r.message||"Silinemedi.");return}try{localStorage.setItem("mvNewFlash","Silindi: "+(o?o.kod:id))}catch(e){}location.reload()})}});
''')

# todolar: eski taşıma notu tamam
R('tag:"Teknik",done:0}];wr(KTD,t);wr("mvTodoV",2)}return t};', 'tag:"Teknik",done:1}];wr(KTD,t);wr("mvTodoV",2)}return t};')
R('Şu an e-postalar yalnızca kayıt altına alınıyor.', 'Şu an müşteriye e-posta gitmiyor.')
R('Şu an her şey o tarayıcıda saklanıyor.', 'Tamamlandı: üyelik, sipariş, fiyat ve stok artık sunucuda.')

open('public/index.html', 'w', encoding='utf8').write(s)
print("tamam", len(src), "->", len(s))
