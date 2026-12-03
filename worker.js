// Mavora backend — Cloudflare Worker + D1
// Site dosyaları (public/index.html) aynı Worker'dan sunulur, bu yüzden CORS gerekmez.

const DURUM = ["Onay bekliyor", "Hazırlanıyor", "Kargoda", "Teslim edildi", "İptal"];
const PAY = ["kart", "havale", "kapida"];
const SHIP = { std: 89, hiz: 149 }; // sitedeki CKSH ile aynı
const FREE = 800; // bu tutar ve üstü standart kargo ücretsiz
const COD_FEE = 35; // kapıda ödeme ücreti
// kitlerdeki ebatlar [en, boy, fiyat]; sitedeki FT ile aynı
const FT = [[40, 50, 1490], [50, 65, 1990], [60, 75, 2490], [70, 90, 3490], [90, 110, 4290], [100, 140, 5290]];
// kişiye özel tuval: çerçeve ebada göre değişir, diğer seçenekler sabit (sitedeki OSZ/OP ile aynı)
const FRAME = [290, 390, 490, 690, 890, 1190];
const OPT_PRICE = { rot: 199, boy: 190, frc: 149, ver: 119, hiz: 249, hed: 99 };
const SESSION_DAYS = 30;
const PBKDF2_ITER = 100000; // Workers üst sınırı

// ürün adları (veritabanında başlık boşsa bunlar kullanılır; elle eklenen ürünlerin adı veritabanında)
const TITLES = {"dolunay":"Dolunay","hogwartsta-gece":"Hogwarts'ta Gece","hogwarts-yolunda":"Hogwarts Yolunda","sihir-yolu":"Sihir Yolu","sihirli-alisveris":"Sihirli Alışveriş","hogwarts-ortak-salonu":"Hogwarts Ortak Salonu","hogwarts-kabul-mektubu":"Hogwarts Kabul Mektubu","ataturk-ve-kurt-bayrakli":"Atatürk ve Kurt (Bayraklı)","deniz-kabuklari":"Deniz Kabukları","ataturk-ve-kurt-siyah-fon":"Atatürk ve Kurt (Siyah Fon)","renkli-gezegenler":"Renkli Gezegenler","asil-ataturk":"Asil Atatürk","uniformali-ataturk":"Üniformalı Atatürk","pembe-kadin":"Pembe Kadın","lotus-cicegi":"Lotus Çiçeği","baharin-mujdesi":"Baharın Müjdesi","ay-cicegi-tarlasindaki-kiz":"Ay Çiçeği Tarlasındaki Kız","askin-gecmis-yansimasi":"Aşkın Geçmiş Yansıması","aslanlarin-aski":"Aslanların Aşkı","harry-potter-azkaban":"Harry Potter Azkaban","yin-yang-2":"Yin Yang 2","yildiz-tarlasinda-gece":"Yıldız Tarlasında Gece","sairin-manzarasi":"Şairin Manzarası","beyaz-manolya":"Beyaz Manolya","gul-demeti":"Gül Demeti","beyaz-sakayik":"Beyaz Şakayık","asik-aslanlar":"Aşık Aslanlar","aksam-sefasi":"Akşam Sefası","uc-at":"Üç At","uc-dost":"Üç Dost","huzura-acilan-kapi":"Huzura Açılan Kapı","sevgilim":"Sevgilim","bir-guzelin-kuslari":"Bir Güzelin Kuşları","gizemli-orman-ve-geyik":"Gizemli Orman ve Geyik","adele-bloch-bauer":"Adele Bloch-Bauer","afrika-kadinlari":"Afrika Kadınları","afgan-kizi":"Afgan Kızı","afrika-gunesi":"Afrika Güneşi","afrika-dansi":"Afrika Dansı","inci-kupeli-kiz":"İnci Küpeli Kız","mavi-adalet":"Mavi Adalet","afacanlar":"Afacanlar","agac-ev":"Ağaç Ev","anne-ve-bebek-fil":"Anne ve Bebek Fil","bes-aycicegi":"Beş Ayçiçeği","anne-ve-yavru-kuslar":"Anne ve Yavru Kuşlar","agactaki-enerji":"Ağaçtaki Enerji","alti-agac":"Altı Ağaç","anka-kusu":"Anka Kuşu","amerikan-gotigi":"Amerikan Gotiği","anne-ve-bebegi":"Anne ve Bebeği","1960-nostaljisi":"1960 Nostaljisi","sokak-sanati-guzeli":"Sokak Sanatı Güzeli","afrika-kahkasi":"Afrika Kahkası","altin-dokunuslu-portre":"Altın Dokunuşlu Portre","renkli-turbanli-kadin":"Renkli Türbanlı Kadın","altin-kelebek":"Altın Kelebek","leopar-ve-kuslar-arasinda":"Leopar ve Kuşlar Arasında","albert-einstein":"Albert Einstein","anne-sevgisi":"Anne Sevgisi","yesil-turbanli-guzel":"Yeşil Türbanlı Güzel","anne-aski":"Anne Aşkı","adalet":"Adalet","afrika-makyaji":"Afrika Makyajı","kumsalda-anne-ve-kiz":"Kumsalda Anne ve Kız","altin-vazo-ve-meyveler":"Altın Vazo ve Meyveler","dort-kardes":"Dört Kardeş","pembe-afro":"Pembe Afro","bandanali-zerafet":"Bandanalı Zerafet","mozaik-turban":"Mozaik Türban","boncuklu-gulus":"Boncuklu Gülüş","dusunceli-guzel":"Düşünceli Güzel","mozaik-yuz":"Mozaik Yüz","desenli-fonda-kadin":"Desenli Fonda Kadın","firca-darbeli-turban":"Fırça Darbeli Türban","turuncu-turban":"Turuncu Türban","siyah-zerafet":"Siyah Zerafet","renkli-model":"Renkli Model","dokuz-arkadas":"Dokuz Arkadaş","isiltili-makyaj":"Işıltılı Makyaj","papaganli-guzel":"Papağanlı Güzel","afrika-stili":"Afrika Stili","kelebeklerin-dansi":"Kelebeklerin Dansı","ada-ve-tatil":"Ada ve Tatil","anne-kuzusu":"Anne Kuzusu","afrika-dogal-guzeli":"Afrika Doğal Güzeli","ahtapot":"Ahtapot","mavi-turbanli-guzel":"Mavi Türbanlı Güzel","1960-hatiralari":"1960 Hatıraları","gunese-dogru":"Güneşe Doğru","gun-batimi-yuruyusu":"Gün Batımı Yürüyüşü","uc-kedicik":"Üç Kedicik","uc-unlu-ressam":"Üç Ünlü Ressam","afrika-hisleri":"Afrika Hisleri","cocuk-ve-turna":"Çocuk ve Turna","gelincik-patikasi":"Gelincikli Patika","ay-yolu":"Ay Yolu","koprulu-tas-ev":"Köprülü Taş Ev","foto-40x50":"Kişiye özel 40×50 cm","foto-50x65":"Kişiye özel 50×65 cm","foto-60x75":"Kişiye özel 60×75 cm","foto-70x90":"Kişiye özel 70×90 cm","foto-90x110":"Kişiye özel 90×110 cm","foto-100x140":"Kişiye özel 100×140 cm","k001":"Soyulabilir Kolajen Jel Yüz Maskesi · 110 ml","k002":"Şeffaflaşan Bio Kolajen Cilt Maskesi","k003":"Şeffaflaşan Bio Kolajen Cilt Maskesi · Nemlendirici","k004":"Retinol Altın Maske · Soyulabilir · 130 g","k005":"7 Çift İpek Takma Kirpik · 3D-07","k006":"Silikon Dudak Fırçası · 3'lü","k007":"Şeffaflaşan Bio Kolajen Maske · 4 Adet","k008":"Glitter Sim Göz Farı · 1723-1-256","k009":"Yaşlanma Karşıtı Göz Kremi","k010":"Glitter Sim Göz Farı · 12'li Set · Karışık Renk","k011":"Çene ve Gıdı Kolajen Lifting Maskesi","k012":"Glitter Sim Göz Farı · 5302-1/125","k013":"Şeffaflaşan Kolajen Cilt Maskesi · 5 Adet","k014":"Bio Kolajen Şeffaflaşan Yüz Maskesi · Gözenek Bakımı","k015":"Glitter Sim Göz Farı · 40'li Set","k016":"Bio Kolajen Şeffaflaşan Kore Yüz Maskesi","k017":"Glitter Sim Göz Farı · 1808-1/96","k018":"Tekli Kirpik · Gerçek Kıl · 10 mm · 5'li sıra","k019":"Beyazlatıcı Güneş Kremi SPF 50+ PA+++ · 50 ml","k020":"Retinol Göz Çevresi Bakım Stick · 3 g","k021":"Soyulabilir Kolajen Jel Yüz Maskesi · 2 Adet","k022":"Tekli Kirpik · Gerçek Kıl · 12 mm · 10'li sıra · Yapıştırıcı ile","k023":"Kendinden Yapışkanlı Kapaklı Kirpik","k024":"7 Çift İpek Takma Kirpik · Y-05","k025":"Ceviz Polipeptid Özlü Yüz Temizleme Jeli · 120 ml","k026":"Doğal Tekli Kirpik · Kısadan Uzuna · 05","k027":"7 Çift İpek Takma Kirpik · 3D-32","k028":"Glitter Sim Göz Farı · 1730-1/170","k029":"Nail Art Ombre Süngeri · Yedek Uçlu","k030":"Ton Eşitleyici Fırçalı Stick Fondöten · Naturel","k031":"3D Etkili Tekli Kirpik · 001","k032":"Glitter Sim Göz Farı · 5101-1-170","k033":"İpek Doğal Tekli Kirpik · 56","k034":"Doğal Tekli Kirpik · Kısadan Uzuna · 01","k035":"İpek Doğal Tekli Kirpik · Kısadan Uzuna · 07","k036":"Glitter Sim Göz Farı · 5305-1/170","k037":"3 Çift İpek Kirpik · Takma Aparatlı · 3D-56","k038":"Glitter Sim Göz Farı · 5306-1/170","k039":"Glitter Sim Göz Farı · 5206-1/170","k040":"3D Etkili Tekli Kirpik · 3DA63","k041":"İpek Doğal Tekli Kirpik · 04","k042":"3 Çift İpek Kirpik · Takma Aparatlı · 3D-Y07Q","k043":"3D Etkili Tekli Kirpik · CA105","k044":"3D Etkili Tekli Kirpik · Kapaklı 2","k045":"Doğal Tekli Kirpik · Kısadan Uzuna · 06","k046":"Kirpik Yapıştırıcısı · Siyah · Fırçalı","k047":"Doğal Tekli Kirpik · Kısadan Uzuna · 56","k048":"Doğal Tekli Kirpik · Kısadan Uzuna · 32","k049":"Glitter Sim Göz Farı · 1724-1-128","k050":"3D Etkili Tekli Kirpik · 3D56","k051":"7 Çift 3D Etkili Takma Kirpik · 3D25","k052":"3D Etkili Tekli Kirpik · 3D307LI","k053":"İpek Doğal Tekli Kirpik · Kısadan Uzuna · 51","k054":"Glitter Sim Göz Farı · 1727-1-128","k055":"Glitter Sim Göz Farı · 6808-1/170","k056":"Doğal Tekli Kirpik · Kısadan Uzuna · 04","k057":"3D Etkili Tekli Kirpik · CA099","k058":"Glitter Sim Göz Farı · 7101-1/256","k059":"7 Çift 3D Etkili Takma Kirpik · 3D13","k060":"Glitter Sim Göz Farı · 5106-1/170","k061":"Yoğun Kıllı Fondöten ve Kontür Fırçası · Beyaz","k062":"Retinol Göz Çevresi Bakım Stick · Koyu Halka · 3 g","k063":"3D Etkili Tekli Kirpik · 20P12 mm","k064":"3D Etkili Tekli Kirpik · 3DA52","k065":"Glitter Sim Göz Farı · 1803-1/256","k066":"Glitter Sim Göz Farı · 4101-1/80","k067":"Doğal Tekli Kirpik · Kısadan Uzuna · 02","k068":"Glitter Sim Göz Farı · 0811-1/170","k069":"3D Etkili Tekli Kirpik · 3D23","k070":"Glitter Sim Göz Farı · 5204-1/170","k071":"Mikro Bükülebilir Kaş ve Kirpik Fırçası · 50 Adet","k072":"3D Etkili Tekli Kirpik · Model 2","k073":"3 Çift İpek Kirpik · Takma Aparatlı · 3D-56","k074":"3D Etkili Tekli Kirpik · 3D55","k075":"7 Çift İpek Takma Kirpik · 3D-13","k076":"Glitter Sim Göz Farı · No 10","k077":"Glitter Sim Göz Farı · 5102-1170","k078":"3D Etkili Tekli Kirpik · CA025","k079":"Glitter Sim Göz Farı · 6808-1/170 · No 5203","k080":"Glitter Sim Göz Farı · 1811-1-128","k081":"3D Etkili Tekli Kirpik · 3D20","k082":"3D Etkili Tekli Kirpik · 3DA54","k083":"Yoğun Kıllı Fondöten ve Kontür Fırçası · Siyah","k084":"7 Çift 3D Etkili Takma Kirpik · 3DA37","k085":"Glitter Sim Göz Farı · 1807-1/20","k086":"3D Etkili Tekli Kirpik · 3D50","k087":"Glitter Sim Göz Farı · 1803-Mix","k088":"3D Etkili Tekli Kirpik · CA010","k089":"3D Etkili Tekli Kirpik · 3D056","k090":"Glitter Sim Göz Farı · 5202-1/170","k091":"Glitter Sim Göz Farı · 4209-1-10","k092":"3D Etkili Tekli Kirpik · CA055","k093":"Glitter Sim Göz Farı · 1801-1/128","k094":"3D Etkili Tekli Kirpik · CA091","k095":"3D Etkili Tekli Kirpik · CA090","k096":"3D Etkili Tekli Kirpik · CA085","k097":"3D Etkili Tekli Kirpik · 3DA18","k098":"3D Etkili Tekli Kirpik · 3D21","k099":"3D Etkili Tekli Kirpik · CA024","k100":"Glitter Sim Göz Farı · 1804-1/256","k101":"3D Etkili Tekli Kirpik · 3DA51","k102":"3D Etkili Tekli Kirpik · CA084","k103":"3D Etkili Tekli Kirpik · 3DA38","k104":"3D Etkili Tekli Kirpik · 3D30","k105":"3D Etkili Tekli Kirpik · CA066","k106":"3D Etkili Tekli Kirpik · 3D22","k107":"3D Etkili Tekli Kirpik · CA097","k108":"Glitter Sim Göz Farı · 3705-1/25","k109":"Glitter Sim Göz Farı · 4204-1-10","k110":"3D Etkili Tekli Kirpik · CA053","k111":"3D Etkili Tekli Kirpik · 3D32","k112":"Glitter Sim Göz Farı · 1813-1/128","k113":"Glitter Sim Göz Farı · No 12","k114":"Glitter Sim Göz Farı · 4248-1-10","k115":"Nail Art Ombre Süngeri · Yedek Uçlu","k116":"Glitter Sim Göz Farı · No 11","k117":"Glitter Sim Göz Farı · No 7","k118":"Glitter Sim Göz Farı · No 13","k119":"Glitter Sim Göz Farı · No 14","k120":"Glitter Sim Göz Farı · No 9","k121":"Glitter Sim Göz Farı · 3705-1/24","k122":"Glitter Sim Göz Farı · 5304-170","k123":"Glitter Sim Göz Farı · 2002 Mix","k124":"Glitter Sim Göz Farı · No 8","k125":"Glitter Sim Göz Farı · 4202-1-10","k126":"Çift Taraflı Damga Eyeliner · Siyah · Suya Dayanıklı","k127":"Tekli Kirpik · Gerçek Kıl · 10 mm","k128":"3 Çift İpek Kirpik · Takma Aparatlı","k129":"3 Çift İpek Kirpik · Takma Aparatlı · 3D-05","k130":"Kapatıcı Özellikli Fondöten Fırçası","k131":"Tekli Kirpik · Gerçek Kıl · 10 mm","k132":"Tekli Kirpik · Gerçek Kıl · 10 mm","k133":"3 Çift İpek Kirpik · Takma Aparatlı · 3D05","k134":"Tekli Kirpik · Gerçek Kıl · 14 mm","vapurun-en-iyi-yeri":"Vapurun En İyi Yeri","nar-lekesi":"Nar Lekesi","bozkirin-gece-bekcisi":"Bozkırın Gece Bekçisi","sahafin-isigi":"Sahafın Işığı","akintiya-karsi":"Akıntıya Karşı","irislerin-arasinda":"İrislerin Arasında","perdenin-arkasinda":"Perdenin Arkasında","ruzgar-masayi-kurdu":"Rüzgâr Masayı Kurdu","simitcinin-ilk-musterisi":"Simitçinin İlk Müşterisi","kestaneler-catlayinca":"Kestaneler Çatlayınca"};

const enc = new TextEncoder();
const hex = (buf) => [...new Uint8Array(buf)].map((b) => b.toString(16).padStart(2, "0")).join("");
const fromHex = (h) => Uint8Array.from(h.match(/../g).map((x) => parseInt(x, 16)));
const rand = (n) => hex(crypto.getRandomValues(new Uint8Array(n)));
const now = () => Date.now();

const json = (data, status = 200, headers = {}) =>
  new Response(JSON.stringify(data), {
    status,
    headers: { "content-type": "application/json; charset=utf-8", "cache-control": "no-store", ...headers },
  });
const fail = (status, code, message) => json({ ok: false, error: code, message }, status);

async function sha256Hex(s) {
  return hex(await crypto.subtle.digest("SHA-256", enc.encode(s)));
}
async function hashPw(pw, saltHex) {
  const key = await crypto.subtle.importKey("raw", enc.encode(pw), "PBKDF2", false, ["deriveBits"]);
  const bits = await crypto.subtle.deriveBits(
    { name: "PBKDF2", hash: "SHA-256", salt: fromHex(saltHex), iterations: PBKDF2_ITER },
    key,
    256
  );
  return hex(bits);
}
function safeEqual(a, b) {
  if (a.length !== b.length) return false;
  let r = 0;
  for (let i = 0; i < a.length; i++) r |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return r === 0;
}

const str = (v, max) => (typeof v === "string" ? v.trim().slice(0, max) : "");
const int = (v) => (Number.isInteger(v) ? v : null);
const MAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

// ---------- e-posta (Cloudflare Email Sending, send_email bağlantısı: EMAIL) ----------
const MAIL_FROM = { email: "siparis@mavoraofficial.com", name: "Mavora" };
const SITE = "https://mavoraofficial.com";
let CTX = null; // istek bağlamı; mail gönderimi yanıtı bekletmesin diye waitUntil ile arka planda
const esc = (v) => String(v == null ? "" : v).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const TL = (n) => Number(n).toLocaleString("tr-TR") + " TL";
async function sendMail(env, to, subject, html, text) {
  if (!env.EMAIL) return false;
  try {
    await env.EMAIL.send({ to, from: MAIL_FROM, subject, html, text });
    return true;
  } catch (e) {
    console.log("mail_hata", String((e && e.message) || e));
    return false;
  }
}
const mailBg = (env, to, subject, html, text) => {
  const p = sendMail(env, to, subject, html, text);
  if (CTX) CTX.waitUntil(p);
  return p;
};
// marka renkleri (siteyle aynı)
const C = { green: "#0a8f55", ink: "#0b2a1e", mute: "#4d6b5d", line: "#d3e6da", surface: "#f1f8f3", tint: "#d4f3df", lime: "#d9f56b" };
const FONT = "'Helvetica Neue',Helvetica,Arial,sans-serif";
const STAGES = ["Alındı", "Hazırlanıyor", "Kargoda", "Teslim edildi"];
// stage: 0-3 ilerleme çubuğunu gösterir, -1 göstermez
function mailLayout({ pre = "", tag = "", title = "", lead = "", inner = "", cta = null, stage = -1, hero = C.green }) {
  const bar = stage < 0 ? "" :
    `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="margin:22px 0 4px"><tr>` +
    STAGES.map((n, i) => `<td width="25%" style="padding:0 3px"><div style="height:6px;border-radius:6px;background:${i <= stage ? C.lime : "rgba(255,255,255,.28)"}"></div><div style="font:${i === stage ? "700" : "500"} 11px ${FONT};color:${i <= stage ? "#fff" : "rgba(255,255,255,.65)"};margin-top:7px;text-align:center">${n}</div></td>`).join("") +
    `</tr></table>`;
  const btn = cta ? `<table role="presentation" cellpadding="0" cellspacing="0" style="margin:26px auto 4px"><tr><td style="background:${C.green};border-radius:12px"><a href="${cta[1]}" style="display:inline-block;padding:15px 34px;font:700 15px ${FONT};color:#fff;text-decoration:none">${cta[0]}</a></td></tr></table>` : "";
  return `<!doctype html><html lang="tr"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="color-scheme" content="light"></head>` +
    `<body style="margin:0;padding:0;background:#e9f2ec"><div style="display:none;max-height:0;overflow:hidden;opacity:0;color:transparent">${esc(pre)}&nbsp;&zwnj;&nbsp;&zwnj;&nbsp;&zwnj;</div>` +
    `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#e9f2ec"><tr><td align="center" style="padding:28px 12px">` +
    `<table role="presentation" width="600" cellpadding="0" cellspacing="0" style="width:100%;max-width:600px;border-radius:20px;overflow:hidden;background:#fff;box-shadow:0 6px 24px rgba(11,42,30,.10)">` +
    `<tr><td align="center" style="background:#fff;padding:30px 24px 22px"><a href="${SITE}"><img src="${SITE}/img/mail-logo.png" width="150" alt="Mavora" style="display:block;border:0;height:auto"></a></td></tr>` +
    `<tr><td style="background:${hero};padding:34px 32px 30px;text-align:center">` +
    (tag ? `<div style="display:inline-block;background:${C.lime};color:${C.ink};font:800 11px ${FONT};letter-spacing:1.6px;text-transform:uppercase;padding:6px 14px;border-radius:30px">${esc(tag)}</div>` : "") +
    `<h1 style="margin:16px 0 0;font:800 28px/1.15 ${FONT};color:#fff;letter-spacing:-.5px">${title}</h1>` +
    (lead ? `<p style="margin:12px 0 0;font:400 15px/1.55 ${FONT};color:rgba(255,255,255,.88)">${lead}</p>` : "") + bar + `</td></tr>` +
    `<tr><td style="padding:30px 32px 34px;font:400 15px/1.6 ${FONT};color:${C.ink}">${inner}${btn}</td></tr>` +
    `<tr><td style="background:${C.ink};padding:26px 32px;text-align:center"><div style="font:800 17px ${FONT};color:#fff;letter-spacing:-.3px">Mav<span style="color:${C.lime}">ora</span></div>` +
    `<div style="font:400 13px/1.5 ${FONT};color:#a9c4b5;margin-top:6px">Elinle yaptığın şeyler için.</div>` +
    `<div style="margin-top:14px;font:600 12px ${FONT}"><a href="${SITE}" style="color:${C.lime};text-decoration:none">Alışverişe dön</a><span style="color:#4d6b5d"> &nbsp;·&nbsp; </span><a href="${SITE}/#siparis-takip" style="color:${C.lime};text-decoration:none">Sipariş takibi</a><span style="color:#4d6b5d"> &nbsp;·&nbsp; </span><a href="${SITE}/#iletisim" style="color:${C.lime};text-decoration:none">İletişim</a></div>` +
    `<div style="font:400 11px/1.5 ${FONT};color:#6f8f7e;margin-top:16px">Bu e-posta mavoraofficial.com üzerinden otomatik gönderildi; yanıtlarını okuyamıyoruz. Yardım için sitedeki iletişim bölümünü kullan.</div></td></tr>` +
    `</table></td></tr></table></body></html>`;
}
const box = (label, v) => `<td valign="top" width="50%" style="padding:0 5px"><div style="background:${C.surface};border-radius:14px;padding:14px 16px"><div style="font:800 10px ${FONT};letter-spacing:1.4px;text-transform:uppercase;color:${C.green};margin-bottom:6px">${label}</div><div style="font:400 13.5px/1.5 ${FONT};color:${C.ink}">${v}</div></div></td>`;
const PAY_AD = { kart: "Kredi kartı", havale: "Havale / EFT", kapida: "Kapıda ödeme" };

async function body(request) {
  try {
    const t = await request.text();
    if (t.length > 100000) return null;
    return JSON.parse(t);
  } catch {
    return null;
  }
}

function cookieOf(request, name) {
  const c = request.headers.get("cookie") || "";
  for (const part of c.split(";")) {
    const [k, ...v] = part.trim().split("=");
    if (k === name) return v.join("=");
  }
  return null;
}
const sessionCookie = (token, maxAge) =>
  `mv_s=${token}; HttpOnly; Secure; SameSite=Lax; Path=/; Max-Age=${maxAge}`;

async function currentUser(request, env) {
  const token = cookieOf(request, "mv_s");
  if (!token || !/^[0-9a-f]{64}$/.test(token)) return null;
  const th = await sha256Hex(token);
  return await env.DB.prepare(
    "SELECT u.id, u.mail, u.ad, u.soyad, u.tel, u.role, u.addrs FROM sessions s JOIN users u ON u.id = s.user_id WHERE s.token_hash = ? AND s.exp > ?"
  )
    .bind(th, now())
    .first();
}

async function startSession(env, userId) {
  const token = rand(32);
  const exp = now() + SESSION_DAYS * 86400000;
  await env.DB.batch([
    env.DB.prepare("DELETE FROM sessions WHERE exp < ?").bind(now()),
    env.DB.prepare("INSERT INTO sessions (token_hash, user_id, exp) VALUES (?, ?, ?)").bind(await sha256Hex(token), userId, exp),
  ]);
  return sessionCookie(token, SESSION_DAYS * 86400);
}

const publicUser = (u) => ({ id: u.id, mail: u.mail, ad: u.ad, soyad: u.soyad, tel: u.tel, role: u.role, addrs: safeJson(u.addrs, []) });

// adres defteri: en fazla 10 kayıt, alanlar kırpılır
function cleanAddrs(list) {
  if (!Array.isArray(list)) return null;
  const out = [];
  for (const a of list.slice(0, 10)) {
    if (!a || typeof a !== "object") continue;
    const x = {
      id: str(a.id, 30) || "a" + rand(4),
      baslik: str(a.baslik, 40) || "Adres",
      ad: str(a.ad, 60), soyad: str(a.soyad, 60), tel: str(a.tel, 30),
      adr: str(a.adr, 300), il: str(a.il, 40), ilce: str(a.ilce, 60), pk: str(a.pk, 5),
      def: a.def ? 1 : 0,
    };
    if (x.adr) out.push(x);
  }
  if (out.length && !out.some((x) => x.def)) out[0].def = 1;
  let seen = false;
  for (const x of out) { if (x.def && seen) x.def = 0; if (x.def) seen = true; }
  return out;
}

// ---------- üyelik ----------
async function register(request, env) {
  const b = await body(request);
  if (!b) return fail(400, "bad_json", "Geçersiz istek.");
  const mail = str(b.mail, 120).toLowerCase();
  const pw = typeof b.password === "string" ? b.password : "";
  if (!MAIL_RE.test(mail)) return fail(400, "mail", "Geçerli bir e-posta gir.");
  if (pw.length < 8 || pw.length > 200) return fail(400, "password", "Şifre en az 8 karakter olmalı.");
  const salt = rand(16);
  const hash = await hashPw(pw, salt);
  try {
    const r = await env.DB.prepare(
      "INSERT INTO users (mail, ad, soyad, tel, role, salt, hash, ts, addrs) VALUES (?, ?, ?, ?, 'customer', ?, ?, ?, ?)"
    )
      .bind(mail, str(b.ad, 60), str(b.soyad, 60), str(b.tel, 30), salt, hash, now(), JSON.stringify(cleanAddrs(b.addrs) || []))
      .run();
    const id = r.meta.last_row_id;
    const cookie = await startSession(env, id);
    const u = await env.DB.prepare("SELECT id, mail, ad, soyad, tel, role, addrs FROM users WHERE id = ?").bind(id).first();
    return json({ ok: true, user: publicUser(u) }, 200, { "set-cookie": cookie });
  } catch (e) {
    if (String(e.message).includes("UNIQUE")) return fail(409, "exists", "Bu e-posta ile zaten bir hesap var.");
    throw e;
  }
}

async function login(request, env) {
  const b = await body(request);
  if (!b) return fail(400, "bad_json", "Geçersiz istek.");
  const mail = str(b.mail, 120).toLowerCase();
  const pw = typeof b.password === "string" ? b.password : "";
  const u = await env.DB.prepare("SELECT * FROM users WHERE mail = ?").bind(mail).first();
  // kullanıcı yoksa da aynı maliyeti öde (zamanlama farkından hesap tespitini zorlaştırır)
  const hash = await hashPw(pw, u ? u.salt : "00000000000000000000000000000000");
  if (!u || !safeEqual(hash, u.hash)) return fail(401, "credentials", "E-posta veya şifre hatalı.");
  const cookie = await startSession(env, u.id);
  return json({ ok: true, user: publicUser(u) }, 200, { "set-cookie": cookie });
}

async function logout(request, env) {
  const token = cookieOf(request, "mv_s");
  if (token && /^[0-9a-f]{64}$/.test(token)) {
    await env.DB.prepare("DELETE FROM sessions WHERE token_hash = ?").bind(await sha256Hex(token)).run();
  }
  return json({ ok: true }, 200, { "set-cookie": sessionCookie("", 0) });
}

// İlk yönetici: yalnızca hiç yönetici yokken ve ADMIN_SETUP_TOKEN gizli değişkeni doğruysa.
async function adminSetup(request, env) {
  if (!env.ADMIN_SETUP_TOKEN) return fail(503, "no_setup", "Kurulum anahtarı tanımlı değil.");
  const b = await body(request);
  if (!b) return fail(400, "bad_json", "Geçersiz istek.");
  const tok = typeof b.token === "string" ? b.token : "";
  if (!safeEqual(await sha256Hex(tok), await sha256Hex(env.ADMIN_SETUP_TOKEN))) return fail(403, "token", "Kurulum anahtarı hatalı.");
  const has = await env.DB.prepare("SELECT 1 AS x FROM users WHERE role = 'admin' LIMIT 1").first();
  if (has) return fail(409, "done", "Yönetici zaten kurulu.");
  const mail = str(b.mail, 120).toLowerCase();
  const pw = typeof b.password === "string" ? b.password : "";
  if (!MAIL_RE.test(mail)) return fail(400, "mail", "Geçerli bir e-posta gir.");
  if (pw.length < 12) return fail(400, "password", "Yönetici şifresi en az 12 karakter olmalı.");
  const salt = rand(16);
  await env.DB.prepare("INSERT INTO users (mail, ad, soyad, tel, role, salt, hash, ts) VALUES (?, ?, ?, '', 'admin', ?, ?, ?)")
    .bind(mail, str(b.ad, 60) || "Admin", str(b.soyad, 60) || "Mavora", salt, await hashPw(pw, salt), now())
    .run();
  return json({ ok: true });
}

// ---------- katalog durumu (herkese açık) ----------
let stateCache = null; // { t, v } — aynı sunucu örneğinde 10 sn önbellek (sipariş/yönetici yazımında sıfırlanır)
async function stateData(env) {
  if (stateCache && now() - stateCache.t < 10000) return stateCache.v;
  const { results } = await env.DB.prepare("SELECT id, kind, kod, title, price, was, stock, active, data FROM product_state").all();
  const p = {};
  const extra = [];
  for (const r of results) {
    p[r.id] = [r.price, r.was, r.stock, r.active];
    if (r.data) extra.push({ id: r.id, kind: r.kind, kod: r.kod, title: r.title, data: safeJson(r.data, null) });
  }
  const v = { p, extra };
  stateCache = { t: now(), v };
  return v;
}
const dropStateCache = () => { stateCache = null; };
async function state(env) {
  return json({ ok: true, ...(await stateData(env)) });
}

// Ana sayfa: katalog durumu ve giriş yapmış kullanıcı HTML'e gömülür (ilk çizimde ek istek gerekmez)
async function servePage(request, env, url) {
  const res = await env.ASSETS.fetch(new Request(new URL("/", url).toString(), { method: "GET" }));
  const html = await res.text();
  let me = null;
  try { const u = await currentUser(request, env); me = u ? publicUser(u) : null; } catch {}
  const st = await stateData(env);
  const boot = JSON.stringify({ ...st, me }).replace(/</g, "\\u003c").replace(/\u2028|\u2029/g, "");
  const h = new Headers(res.headers);
  h.set("content-type", "text/html; charset=utf-8");
  h.set("cache-control", "no-store");
  h.set("X-Content-Type-Options", "nosniff");
  h.set("Referrer-Policy", "strict-origin-when-cross-origin");
  h.delete("content-length"); h.delete("etag");
  return new Response(html.replace("<!--MV_BOOT-->", `<script>window.MV_BOOT=${boot};</script>`), { status: res.status, headers: h });
}

// ---------- sipariş ----------
async function codeDiscount(env, rawCode, base) {
  const k = str(rawCode, 40).toUpperCase().replace(/\s/g, "");
  if (!k) return { amount: 0, code: null };
  const c = await env.DB.prepare("SELECT code, data FROM codes WHERE code = ? AND active = 1").bind(k).first();
  if (!c) return { amount: 0, code: null, invalid: true };
  let d;
  try {
    d = JSON.parse(c.data);
  } catch {
    return { amount: 0, code: null, invalid: true };
  }
  const amount = d.tur === "yuzde" ? Math.round((base * d.deger) / 100) : Math.min(d.deger, base);
  return { amount: Math.max(0, amount), code: c.code };
}

const sizeIndex = (txt) => {
  const m = /^(\d{2,3})x(\d{2,3})$/.exec(txt || "");
  if (!m) return -1;
  const a = +m[1], c = +m[2];
  return FT.findIndex((z) => (z[0] === a && z[1] === c) || (z[0] === c && z[1] === a));
};

// bir sepet kimliğinin gerçek fiyatını/başlığını sunucuda üret
function resolveLine(id, row) {
  const parts = id.split("|");
  const base = parts[0];
  if (base === "fotografindan-tuval") {
    if (parts.length !== 4) return null;
    const i = sizeIndex(parts[1]);
    if (i < 0) return null;
    const opts = parts[3] ? [...new Set(parts[3].split(","))] : [];
    let price = FT[i][2];
    for (const o of opts) {
      if (o === "cer") price += FRAME[i];
      else if (OPT_PRICE[o] !== undefined) price += OPT_PRICE[o];
      else return null;
    }
    const colors = parseInt(parts[2], 10);
    if (!(colors >= 2 && colors <= 60)) return null;
    return { base, price, title: `Kişiye özel ${FT[i][0]}×${FT[i][1]} cm`, opts: `${colors} renk; ${opts.sort().join(",")}`, track: false };
  }
  if (!row || !row.active) return null;
  if (parts.length === 1) return { base, price: row.price, title: row.title || TITLES[row.id] || row.id, opts: null, track: true };
  if (parts.length === 2 && row.kind === "kit") {
    const i = sizeIndex(parts[1]);
    if (i < 0) return null;
    const price = Math.round((row.price * FT[i][2]) / FT[0][2] / 10) * 10;
    return { base, price, title: `${row.title || TITLES[row.id] || row.id}, ${parts[1].replace("x", "×")} cm`, opts: parts[1], track: true };
  }
  return null;
}

function orderMail(env, o, lines) {
  const rows = lines.map((l) =>
    `<tr><td style="padding:13px 0;border-bottom:1px solid ${C.line};font:600 14.5px/1.4 ${FONT};color:${C.ink}">${esc(l.title)}<div style="font:400 12.5px ${FONT};color:${C.mute};margin-top:2px">${l.qty} adet × ${TL(l.price)}</div></td><td align="right" valign="top" style="padding:13px 0;border-bottom:1px solid ${C.line};font:700 14.5px ${FONT};color:${C.ink};white-space:nowrap">${TL(l.price * l.qty)}</td></tr>`).join("");
  const t = (label, v, strong) => `<tr><td style="padding:4px 0;font:${strong ? "800 16px" : "400 14px"} ${FONT};color:${strong ? C.ink : C.mute}">${label}</td><td align="right" style="padding:4px 0;font:${strong ? "800 20px" : "600 14px"} ${FONT};color:${strong ? C.green : C.ink}">${v}</td></tr>`;
  const inner =
    `<div style="font:800 11px ${FONT};letter-spacing:1.4px;text-transform:uppercase;color:${C.mute}">Sipariş özeti · ${esc(o.no)}</div>` +
    `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="margin-top:6px">${rows}</table>` +
    `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="margin-top:14px">` +
    t("Ara toplam", TL(o.sub)) + (o.cd ? t("İndirim", "−" + TL(o.cd)) : "") + t("Kargo", o.sh ? TL(o.sh) : "Ücretsiz") + (o.cod ? t("Kapıda ödeme ücreti", TL(o.cod)) : "") +
    `<tr><td colspan="2" style="padding-top:8px"><div style="border-top:2px solid ${C.ink}"></div></td></tr>` + t("Toplam", TL(o.tot), true) + `</table>` +
    `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="margin:24px -5px 0;width:calc(100% + 10px)"><tr>` +
    box("Teslimat", `${esc(o.ad)} ${esc(o.soyad)}<br>${esc(o.adr)}<br>${esc(o.ilce)} / ${esc(o.il)}`) +
    box("Ödeme", esc(PAY_AD[o.pay] || o.pay) + (o.pay === "kapida" ? `<br><span style="color:${C.mute};font-size:12.5px">Tutarı teslimatta kargo görevlisine ödersin.</span>` : "")) +
    `</tr></table>` +
    `<p style="margin:22px 0 0;font:400 13.5px/1.6 ${FONT};color:${C.mute};text-align:center">Siparişinin durumu değiştikçe sana yine e-posta göndereceğiz.<br>Takip için sipariş numaranı ve bu e-posta adresini kullanabilirsin.</p>`;
  const html = mailLayout({
    pre: `Sipariş numaran ${o.no}. Toplam ${TL(o.tot)}.`, tag: "Sipariş alındı", title: `Teşekkürler ${esc(o.ad)}!`,
    lead: `Siparişini aldık ve hazırlığa başlıyoruz.<br>Sipariş numaran <b style="color:#fff">${esc(o.no)}</b>`, stage: 0, inner, cta: ["Siparişimi takip et", `${SITE}/#siparis-takip`],
  });
  const text = `Teşekkürler ${o.ad}! Siparişini aldık. Sipariş no: ${o.no}\n\n` + lines.map((l) => `${l.title} x${l.qty} - ${TL(l.price * l.qty)}`).join("\n") + `\n\nToplam: ${TL(o.tot)}\nÖdeme: ${PAY_AD[o.pay] || o.pay}\nTeslimat: ${o.adr}, ${o.ilce} / ${o.il}\n\nTakip: ${SITE}/#siparis-takip`;
  return mailBg(env, o.mail, `Siparişini aldık · ${o.no}`, html, text);
}

async function createOrder(request, env) {
  const b = await body(request);
  if (!b) return fail(400, "bad_json", "Geçersiz istek.");
  const ad = str(b.ad, 60), soyad = str(b.soyad, 60), mail = str(b.mail, 120).toLowerCase();
  const tel = str(b.tel, 30), il = str(b.il, 40), ilce = str(b.ilce, 60), adr = str(b.adr, 300);
  if (!ad || !soyad || !MAIL_RE.test(mail) || tel.length < 7 || !il || !ilce || adr.length < 8)
    return fail(400, "fields", "Teslimat bilgilerini eksiksiz doldur.");
  const pay = PAY.includes(b.pay) ? b.pay : null;
  const ship = Object.prototype.hasOwnProperty.call(SHIP, b.ship) ? b.ship : null;
  if (!pay || !ship) return fail(400, "options", "Ödeme veya kargo seçimi geçersiz.");
  if (!Array.isArray(b.items) || b.items.length < 1 || b.items.length > 40) return fail(400, "items", "Sepet boş ya da çok büyük.");

  // sepet satırlarını çöz: düz ürün, ebatlı kit ("kit|40x50") ya da kişiye özel tuval ("fotografindan-tuval|40x50|18|rot,ver")
  const lines = new Map(); // tam kimlik -> adet
  for (const it of b.items) {
    const id = str(it && it.id, 160), qty = int(it && it.qty);
    if (!id || qty === null || qty < 1 || qty > 20) return fail(400, "items", "Sepetteki bir ürün geçersiz.");
    lines.set(id, (lines.get(id) || 0) + qty);
  }
  const bases = [...new Set([...lines.keys()].map((id) => id.split("|")[0]))];
  const { results: rows } = await env.DB.prepare(
    `SELECT id, kind, kod, title, price, stock, active FROM product_state WHERE id IN (${bases.map(() => "?").join(",")})`
  )
    .bind(...bases)
    .all();
  const byId = new Map(rows.map((r) => [r.id, r]));
  const resolved = []; // {id, base, qty, price, title, opts}
  const unknown = [];
  for (const [id, qty] of lines) {
    const r = resolveLine(id, byId.get(id.split("|")[0]));
    if (!r) unknown.push(id);
    else resolved.push({ id, qty, ...r });
  }
  if (unknown.length) return json({ ok: false, error: "unavailable", message: "Bazı ürünler artık satışta değil.", ids: unknown }, 409);
  // stok, ürünün kendisi üzerinden (ebat varyantları aynı stoğu paylaşır)
  const need = new Map();
  for (const l of resolved) if (l.track) need.set(l.base, (need.get(l.base) || 0) + l.qty);
  const short = [...need].filter(([bid, q]) => { const r = byId.get(bid); return r.stock !== null && r.stock < q; }).map(([bid]) => bid);
  if (short.length) return json({ ok: false, error: "stock", message: "Bazı ürünlerde yeterli stok yok.", ids: short }, 409);

  // tutarları sunucuda hesapla (istemciden gelen fiyata güvenme)
  let sub = 0;
  for (const l of resolved) sub += l.price * l.qty;
  const disc = 0; // aksesuar indirimi: sitede şu an aksesuar ürün yok
  const cr = await codeDiscount(env, b.code, sub - disc);
  if (cr.invalid) return fail(400, "code", "Bu indirim kodu geçerli değil.");
  const cd = cr.amount;
  const net = sub - disc - cd;
  const sh = net >= FREE && ship === "std" ? 0 : SHIP[ship];
  const cod = pay === "kapida" ? COD_FEE : 0;
  const tot = net + sh + cod;

  const user = await currentUser(request, env);
  const ts = now();
  const hist = JSON.stringify([{ d: DURUM[0], ts }]);

  for (let attempt = 0; attempt < 4; attempt++) {
    const no = "MV-" + String(100000 + (crypto.getRandomValues(new Uint32Array(1))[0] % 900000));
    const stmts = [
      env.DB.prepare(
        "INSERT INTO orders (no, ts, user_id, mail, ad, soyad, tel, il, ilce, adr, pk, sub, disc, cd, sh, cod, tot, pay, durum, hist, code, demo) VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,0)"
      ).bind(no, ts, user ? user.id : null, mail, ad, soyad, tel, il, ilce, adr, str(b.pk, 5), sub, disc, cd, sh, cod, tot, pay, DURUM[0], hist, cr.code),
    ];
    for (const l of resolved) {
      stmts.push(
        env.DB.prepare("INSERT INTO order_items (order_no, product_id, title, price, qty, opts) VALUES (?,?,?,?,?,?)")
          .bind(no, l.id, l.title, l.price, l.qty, l.opts || null)
      );
    }
    // stok takibi olan ürünlerde düş; eksiye inerse tetikleyici tüm işlemi geri alır
    for (const [bid, q] of need) {
      stmts.push(env.DB.prepare("UPDATE product_state SET stock = stock - ?, updated = ? WHERE id = ? AND stock IS NOT NULL").bind(q, ts, bid));
    }
    try {
      await env.DB.batch(stmts);
      dropStateCache();
      orderMail(env, { no, mail, ad, soyad, il, ilce, adr, sub, cd, sh, cod, tot, pay }, resolved);
      return json({ ok: true, order: { no, ts, sub, disc, cd, sh, cod, tot, pay, durum: DURUM[0] } });
    } catch (e) {
      const m = String(e.message || e);
      if (m.includes("stok_yetersiz")) return fail(409, "stock", "Bazı ürünlerde yeterli stok yok.");
      if (m.includes("UNIQUE") && m.includes("orders.no")) continue; // numara çakıştı, yeniden dene
      throw e;
    }
  }
  return fail(500, "order_no", "Sipariş numarası üretilemedi, tekrar dene.");
}

async function ordersWithItems(env, orders) {
  if (!orders.length) return [];
  const nos = orders.map((o) => o.no);
  const { results: items } = await env.DB.prepare(
    `SELECT order_no, product_id, title, price, qty FROM order_items WHERE order_no IN (${nos.map(() => "?").join(",")})`
  )
    .bind(...nos)
    .all();
  const by = {};
  for (const i of items) (by[i.order_no] ||= []).push({ id: i.product_id, title: i.title, price: i.price, qty: i.qty });
  return orders.map((o) => ({ ...o, hist: safeJson(o.hist, []), items: by[o.no] || [] }));
}
const safeJson = (t, d) => { try { return JSON.parse(t); } catch { return d; } };

async function myOrders(request, env) {
  const u = await currentUser(request, env);
  if (!u) return fail(401, "auth", "Giriş yapmalısın.");
  const { results } = await env.DB.prepare("SELECT * FROM orders WHERE user_id = ? ORDER BY ts DESC LIMIT 100").bind(u.id).all();
  return json({ ok: true, orders: await ordersWithItems(env, results) });
}

// profil + adres defteri
async function updateMe(request, env) {
  const u = await currentUser(request, env);
  if (!u) return fail(401, "auth", "Giriş yapmalısın.");
  const b = await body(request);
  if (!b) return fail(400, "bad_json", "Geçersiz istek.");
  const sets = [], vals = [];
  if (b.ad !== undefined || b.soyad !== undefined) {
    const ad = str(b.ad, 60), soyad = str(b.soyad, 60);
    if (!ad || !soyad) return fail(400, "fields", "Ad ve soyad boş olamaz.");
    sets.push("ad = ?", "soyad = ?"); vals.push(ad, soyad);
  }
  if (b.tel !== undefined) { sets.push("tel = ?"); vals.push(str(b.tel, 30)); }
  if (b.addrs !== undefined) {
    const a = cleanAddrs(b.addrs);
    if (!a) return fail(400, "fields", "Adres listesi geçersiz.");
    sets.push("addrs = ?"); vals.push(JSON.stringify(a));
  }
  if (sets.length) await env.DB.prepare(`UPDATE users SET ${sets.join(", ")} WHERE id = ?`).bind(...vals, u.id).run();
  const nu = await env.DB.prepare("SELECT id, mail, ad, soyad, tel, role, addrs FROM users WHERE id = ?").bind(u.id).first();
  return json({ ok: true, user: publicUser(nu) });
}

async function changePassword(request, env) {
  const u = await currentUser(request, env);
  if (!u) return fail(401, "auth", "Giriş yapmalısın.");
  const b = await body(request);
  const oldPw = b && typeof b.old === "string" ? b.old : "";
  const newPw = b && typeof b.password === "string" ? b.password : "";
  if (newPw.length < 8 || newPw.length > 200) return fail(400, "password", "Yeni şifre en az 8 karakter olmalı.");
  const row = await env.DB.prepare("SELECT salt, hash FROM users WHERE id = ?").bind(u.id).first();
  if (!safeEqual(await hashPw(oldPw, row.salt), row.hash)) return fail(401, "credentials", "Şu anki şifre hatalı.");
  const salt = rand(16);
  const keep = cookieOf(request, "mv_s");
  await env.DB.batch([
    env.DB.prepare("UPDATE users SET salt = ?, hash = ? WHERE id = ?").bind(salt, await hashPw(newPw, salt), u.id),
    // başka cihazlardaki oturumlar kapanır, bu oturum kalır
    env.DB.prepare("DELETE FROM sessions WHERE user_id = ? AND token_hash != ?").bind(u.id, keep && /^[0-9a-f]{64}$/.test(keep) ? await sha256Hex(keep) : ""),
  ]);
  return json({ ok: true });
}

// ---------- şifre sıfırlama: e-postaya 6 haneli kod ----------
const RESET_MIN = 15, RESET_TRIES = 5, RESET_GAP = 60000;
async function forgot(request, env) {
  const b = await body(request);
  const mail = str(b && b.mail, 120).toLowerCase();
  if (!MAIL_RE.test(mail)) return fail(400, "mail", "Geçerli bir e-posta gir.");
  const u = await env.DB.prepare("SELECT id, ad FROM users WHERE mail = ?").bind(mail).first();
  if (u) {
    const old = await env.DB.prepare("SELECT ts FROM reset_codes WHERE mail = ?").bind(mail).first();
    if (!old || now() - old.ts > RESET_GAP) {
      const code = String(100000 + (crypto.getRandomValues(new Uint32Array(1))[0] % 900000));
      await env.DB.prepare("INSERT INTO reset_codes (mail, hash, exp, tries, ts) VALUES (?,?,?,0,?) ON CONFLICT(mail) DO UPDATE SET hash = excluded.hash, exp = excluded.exp, tries = 0, ts = excluded.ts")
        .bind(mail, await sha256Hex(code + ":" + mail), now() + RESET_MIN * 60000, now()).run();
      const html = mailLayout({
        pre: `Şifre sıfırlama kodun: ${code}`, tag: "Şifre sıfırlama", title: "Şifreni sıfırlayalım", lead: `Merhaba ${esc(u.ad)}, aşağıdaki kodu sitedeki sıfırlama ekranına yaz.`,
        inner: `<div style="background:${C.lime};border-radius:16px;padding:22px;text-align:center"><div style="font:800 40px ${FONT};letter-spacing:10px;color:${C.ink};padding-left:10px">${code}</div></div>` +
          `<p style="margin:22px 0 0;font:400 14px/1.6 ${FONT};color:${C.mute};text-align:center">Kod <b style="color:${C.ink}">${RESET_MIN} dakika</b> geçerli.<br>Bu isteği sen yapmadıysan bu e-postayı yok sayabilirsin; şifren değişmez.</p>`,
      });
      mailBg(env, mail, "Mavora şifre sıfırlama kodun", html, `Şifre sıfırlama kodun: ${code}\nKod ${RESET_MIN} dakika geçerli. Bu isteği sen yapmadıysan yok say.`);
    }
  }
  // hesap var mı yok mu belli etme
  return json({ ok: true });
}

async function resetPassword(request, env) {
  const b = await body(request);
  const mail = str(b && b.mail, 120).toLowerCase();
  const code = str(b && b.code, 10);
  const pw = b && typeof b.password === "string" ? b.password : "";
  if (!/^\d{6}$/.test(code)) return fail(400, "code", "6 haneli kodu yaz.");
  if (pw.length < 8 || pw.length > 200) return fail(400, "password", "Yeni şifre en az 8 karakter olmalı.");
  const r = await env.DB.prepare("SELECT hash, exp, tries FROM reset_codes WHERE mail = ?").bind(mail).first();
  const u = r ? await env.DB.prepare("SELECT id, ad FROM users WHERE mail = ?").bind(mail).first() : null;
  if (!r || !u || r.exp < now() || r.tries >= RESET_TRIES) return fail(400, "code", "Kod geçersiz ya da süresi dolmuş. Yeni kod isteyebilirsin.");
  if (!safeEqual(await sha256Hex(code + ":" + mail), r.hash)) {
    await env.DB.prepare("UPDATE reset_codes SET tries = tries + 1 WHERE mail = ?").bind(mail).run();
    return fail(400, "code", "Kod hatalı.");
  }
  const salt = rand(16);
  await env.DB.batch([
    env.DB.prepare("UPDATE users SET salt = ?, hash = ? WHERE id = ?").bind(salt, await hashPw(pw, salt), u.id),
    env.DB.prepare("DELETE FROM sessions WHERE user_id = ?").bind(u.id),
    env.DB.prepare("DELETE FROM reset_codes WHERE mail = ?").bind(mail),
  ]);
  mailBg(env, mail, "Şifren değiştirildi", mailLayout({ pre: "Hesabının şifresi değiştirildi.", tag: "Güvenlik", title: "Şifren değiştirildi", lead: `Merhaba ${esc(u.ad)}, hesabının şifresi az önce değiştirildi.`, inner: `<p style="margin:0;text-align:center;font:400 14px/1.6 ${FONT};color:${C.mute}">Bunu sen yapmadıysan hemen sitedeki iletişim bölümünden bize yaz.</p>`, cta: ["Giriş yap", SITE] }), "Hesabının şifresi değiştirildi. Bunu sen yapmadıysan hemen bize yaz.");
  return json({ ok: true });
}

// indirim kodu ön izlemesi (kesin tutar sipariş anında yeniden hesaplanır)
async function previewCode(request, env) {
  const b = await body(request);
  const base = int(b && b.base);
  if (base === null || base < 0 || base > 10000000) return fail(400, "fields", "Tutar geçersiz.");
  const cr = await codeDiscount(env, b.code, base);
  if (cr.invalid || !cr.code) return json({ ok: false, error: "code", message: "Bu indirim kodu geçerli değil." });
  const c = await env.DB.prepare("SELECT data FROM codes WHERE code = ?").bind(cr.code).first();
  const d = safeJson(c && c.data, {});
  return json({ ok: true, code: cr.code, amount: cr.amount, tur: d.tur === "yuzde" ? "yuzde" : "tl", deger: d.deger, label: d.tur === "yuzde" ? "%" + d.deger : d.deger + " ₺" });
}

async function adminMembers(env) {
  const { results } = await env.DB.prepare(
    "SELECT u.id, u.mail, u.ad, u.soyad, u.tel, u.role, u.ts, (SELECT COUNT(*) FROM orders o WHERE o.user_id = u.id) AS siparis FROM users u ORDER BY u.ts DESC LIMIT 500"
  ).all();
  return json({ ok: true, members: results });
}

// Üye olmayan müşteri: sipariş no + e-posta ile takip
async function trackOrder(url, env) {
  const no = str(url.searchParams.get("no"), 20).toUpperCase();
  const mail = str(url.searchParams.get("mail"), 120).toLowerCase();
  const o = await env.DB.prepare("SELECT * FROM orders WHERE no = ? AND mail = ?").bind(no, mail).first();
  if (!o) return fail(404, "not_found", "Bu bilgilerle sipariş bulunamadı.");
  const [full] = await ordersWithItems(env, [o]);
  return json({ ok: true, order: full });
}

// ---------- yönetici ----------
async function requireAdmin(request, env) {
  const u = await currentUser(request, env);
  return u && u.role === "admin" ? u : null;
}

async function adminOrders(url, env) {
  const limit = Math.min(Math.max(parseInt(url.searchParams.get("limit") || "100", 10) || 100, 1), 300);
  const offset = Math.max(parseInt(url.searchParams.get("offset") || "0", 10) || 0, 0);
  const { results } = await env.DB.prepare("SELECT * FROM orders ORDER BY ts DESC LIMIT ? OFFSET ?").bind(limit, offset).all();
  return json({ ok: true, orders: await ordersWithItems(env, results) });
}

async function adminSetStatus(request, env) {
  const b = await body(request);
  const no = str(b && b.no, 20), durum = str(b && b.durum, 40);
  if (!no || !DURUM.includes(durum)) return fail(400, "fields", "Sipariş no veya durum geçersiz.");
  const o = await env.DB.prepare("SELECT durum, hist, mail, ad, tot FROM orders WHERE no = ?").bind(no).first();
  if (!o) return fail(404, "not_found", "Sipariş bulunamadı.");
  if (o.durum === durum) return json({ ok: true, unchanged: true });
  const hist = safeJson(o.hist, []);
  hist.push({ d: durum, ts: now() });
  const stmts = [env.DB.prepare("UPDATE orders SET durum = ?, hist = ? WHERE no = ?").bind(durum, JSON.stringify(hist), no)];
  // iptale geçince stoğu iade et; iptalden çıkınca tekrar düş (eksiye inerse tetikleyici durdurur)
  if (durum === "İptal") {
    stmts.push(env.DB.prepare(
      "UPDATE product_state SET stock = stock + (SELECT SUM(qty) FROM order_items WHERE order_no = ? AND product_id = product_state.id) WHERE stock IS NOT NULL AND id IN (SELECT product_id FROM order_items WHERE order_no = ?)"
    ).bind(no, no));
  } else if (o.durum === "İptal") {
    stmts.push(env.DB.prepare(
      "UPDATE product_state SET stock = stock - (SELECT SUM(qty) FROM order_items WHERE order_no = ? AND product_id = product_state.id) WHERE stock IS NOT NULL AND id IN (SELECT product_id FROM order_items WHERE order_no = ?)"
    ).bind(no, no));
  }
  try {
    await env.DB.batch(stmts);
    dropStateCache();
  } catch (e) {
    if (String(e.message).includes("stok_yetersiz")) return fail(409, "stock", "İptal geri alınamadı: stok yetersiz.");
    throw e;
  }
  const MSG = {
    "Hazırlanıyor": ["Hazırlanıyor", "Siparişin hazırlanıyor", "Siparişini özenle hazırlamaya başladık. Kargoya verildiğinde yine haber vereceğiz.", 1],
    "Kargoda": ["Yolda", "Siparişin yola çıktı", "Siparişin kargoya verildi. Kısa süre içinde kapında olacak.", 2],
    "Teslim edildi": ["Teslim edildi", "Siparişin teslim edildi", "Keyfini çıkarmanı dileriz. Elinle yaptığın şeylerde bol şans!", 3],
    "İptal": ["İptal edildi", "Siparişin iptal edildi", "Bir yanlışlık olduğunu düşünüyorsan sitedeki iletişim bölümünden bize yaz.", -1],
  }[durum];
  if (MSG && o.mail) {
    const inner =
      `<table role="presentation" width="100%" cellpadding="0" cellspacing="0"><tr>` +
      box("Sipariş no", `<b>${esc(no)}</b>`) + box("Toplam", `<b>${TL(o.tot)}</b>`) + `</tr></table>` +
      `<p style="margin:20px 0 0;font:400 13.5px/1.6 ${FONT};color:${C.mute};text-align:center">Sipariş detayını her zaman hesabından ya da takip sayfasından görebilirsin.</p>`;
    const html = mailLayout({
      pre: `${MSG[1]} · ${no}`, tag: MSG[0], title: MSG[1], lead: `Merhaba ${esc(o.ad)}, ${MSG[2]}`, stage: MSG[3],
      hero: durum === "İptal" ? "#5b6b63" : C.green, inner, cta: ["Siparişimi takip et", `${SITE}/#siparis-takip`],
    });
    mailBg(env, o.mail, `${MSG[1]} · ${no}`, html, `Merhaba ${o.ad}, ${MSG[2]}\nSipariş no: ${no}\nToplam: ${TL(o.tot)}\nTakip: ${SITE}/#siparis-takip`);
  }
  return json({ ok: true });
}

async function adminSetProduct(request, env) {
  const b = await body(request);
  const id = str(b && b.id, 80);
  if (!id) return fail(400, "fields", "Ürün kimliği gerekli.");
  // undefined = dokunma, null = boşalt (yalnızca was/stock), tam sayı = ayarla
  const opt = (v, { nullable, min, max }) => {
    if (v === undefined) return { skip: true };
    if (v === null) return nullable ? { value: null } : { bad: true };
    if (!Number.isInteger(v) || v < min || v > max) return { bad: true };
    return { value: v };
  };
  const P = opt(b.price, { nullable: false, min: 0, max: 1000000 });
  const W = opt(b.was, { nullable: true, min: 0, max: 1000000 });
  const S = opt(b.stock, { nullable: true, min: 0, max: 1000000 });
  if (P.bad) return fail(400, "price", "Fiyat geçersiz.");
  if (W.bad) return fail(400, "was", "Eski fiyat geçersiz.");
  if (S.bad) return fail(400, "stock", "Stok geçersiz.");
  const price = P.skip ? undefined : P.value;
  const was = W.skip ? undefined : W.value;
  const stock = S.skip ? undefined : S.value;
  const active = b.active === undefined ? undefined : b.active ? 1 : 0;
  const ex = await env.DB.prepare("SELECT id FROM product_state WHERE id = ?").bind(id).first();
  const ts = now();
  if (ex) {
    const sets = [], vals = [];
    if (price !== undefined) { sets.push("price = ?"); vals.push(price); }
    if (was !== undefined) { sets.push("was = ?"); vals.push(was); }
    if (stock !== undefined) { sets.push("stock = ?"); vals.push(stock); }
    if (active !== undefined) { sets.push("active = ?"); vals.push(active); }
    if (b.data !== undefined) { sets.push("data = ?"); vals.push(JSON.stringify(b.data).slice(0, 30000)); }
    if (!sets.length) return json({ ok: true, unchanged: true });
    sets.push("updated = ?"); vals.push(ts);
    await env.DB.prepare(`UPDATE product_state SET ${sets.join(", ")} WHERE id = ?`).bind(...vals, id).run();
  } else {
    const kind = str(b.kind, 20);
    if (!kind || price === undefined) return fail(400, "fields", "Yeni ürün için tür ve fiyat gerekli.");
    await env.DB.prepare(
      "INSERT INTO product_state (id, kind, kod, title, price, was, stock, active, data, updated) VALUES (?,?,?,?,?,?,?,?,?,?)"
    ).bind(id, kind, str(b.kod, 40) || null, str(b.title, 200) || null, price, was ?? null, stock ?? null, active ?? 1,
      b.data === undefined ? null : JSON.stringify(b.data).slice(0, 30000), ts).run();
  }
  dropStateCache();
  return json({ ok: true });
}

async function adminStats(env) {
  const [byDurum, rev, low] = await Promise.all([
    env.DB.prepare("SELECT durum, COUNT(*) AS n FROM orders GROUP BY durum").all(),
    env.DB.prepare("SELECT COUNT(*) AS n, COALESCE(SUM(tot),0) AS ciro FROM orders WHERE durum != 'İptal'").first(),
    env.DB.prepare("SELECT id, kod, stock FROM product_state WHERE stock IS NOT NULL AND stock <= 3 AND active = 1 ORDER BY stock ASC LIMIT 50").all(),
  ]);
  return json({ ok: true, durum: byDurum.results, siparis: rev.n, ciro: rev.ciro, dusukStok: low.results });
}

async function adminCodes(request, env, method) {
  if (method === "GET") {
    const { results } = await env.DB.prepare(
      "SELECT c.code, c.data, c.active, (SELECT COUNT(*) FROM orders o WHERE o.code = c.code AND o.durum != 'İptal') AS kul FROM codes c ORDER BY c.code"
    ).all();
    return json({ ok: true, codes: results.map((c) => ({ ...safeJson(c.data, {}), code: c.code, active: c.active, kul: c.kul })) });
  }
  const b = await body(request);
  const code = str(b && b.code, 40).toUpperCase().replace(/\s/g, "");
  if (!code) return fail(400, "fields", "Kod gerekli.");
  if (method === "DELETE") {
    await env.DB.prepare("DELETE FROM codes WHERE code = ?").bind(code).run();
    return json({ ok: true });
  }
  const tur = b.tur === "yuzde" ? "yuzde" : b.tur === "sabit" || b.tur === "tl" ? "sabit" : null;
  const deger = int(b.deger);
  if (!tur || deger === null || deger <= 0 || (tur === "yuzde" && deger > 90)) return fail(400, "fields", "Tür veya değer geçersiz.");
  await env.DB.prepare("INSERT INTO codes (code, data, active) VALUES (?,?,?) ON CONFLICT(code) DO UPDATE SET data = excluded.data, active = excluded.active")
    .bind(code, JSON.stringify({ tur, deger, not: str(b.not, 80) }), b.active === false ? 0 : 1).run();
  return json({ ok: true });
}

// ---------- yönlendirme ----------
export default {
  async fetch(request, env, ctx) {
    CTX = ctx || null;
    const url = new URL(request.url);
    if (!url.pathname.startsWith("/api/")) {
      if ((request.method === "GET" || request.method === "HEAD") && (url.pathname === "/" || url.pathname === "/index.html")) return await servePage(request, env, url);
      const res = await env.ASSETS.fetch(request);
      const h = new Headers(res.headers);
      h.set("X-Content-Type-Options", "nosniff");
      h.set("Referrer-Policy", "strict-origin-when-cross-origin");
      return new Response(res.body, { status: res.status, headers: h });
    }
    const method = request.method;
    const path = url.pathname.replace(/\/+$/, "");

    // durum değiştiren isteklerde aynı site kökeni şartı (CSRF)
    if (method !== "GET" && method !== "HEAD") {
      const origin = request.headers.get("origin");
      if (origin && new URL(origin).host !== url.host) return fail(403, "origin", "İstek reddedildi.");
    }

    try {
      if (method === "GET" && path === "/api/state") return await state(env);
      if (method === "POST" && path === "/api/register") return await register(request, env);
      if (method === "POST" && path === "/api/login") return await login(request, env);
      if (method === "POST" && path === "/api/logout") return await logout(request, env);
      if (method === "GET" && path === "/api/me") {
        const u = await currentUser(request, env);
        return json({ ok: true, user: u ? publicUser(u) : null });
      }
      if (method === "PUT" && path === "/api/me") return await updateMe(request, env);
      if (method === "POST" && path === "/api/me/password") return await changePassword(request, env);
      if (method === "POST" && path === "/api/forgot") return await forgot(request, env);
      if (method === "POST" && path === "/api/reset") return await resetPassword(request, env);
      if (method === "POST" && path === "/api/code") return await previewCode(request, env);
      if (method === "POST" && path === "/api/orders") return await createOrder(request, env);
      if (method === "GET" && path === "/api/me/orders") return await myOrders(request, env);
      if (method === "GET" && path === "/api/orders/track") return await trackOrder(url, env);
      if (method === "POST" && path === "/api/admin/setup") return await adminSetup(request, env);

      if (path.startsWith("/api/admin/")) {
        if (!(await requireAdmin(request, env))) return fail(403, "admin", "Yönetici girişi gerekli.");
        if (method === "GET" && path === "/api/admin/orders") return await adminOrders(url, env);
        if (method === "POST" && path === "/api/admin/orders/status") return await adminSetStatus(request, env);
        if (method === "PUT" && path === "/api/admin/product") return await adminSetProduct(request, env);
        if (method === "GET" && path === "/api/admin/stats") return await adminStats(env);
        if (method === "GET" && path === "/api/admin/members") return await adminMembers(env);
        if (path === "/api/admin/codes" && ["GET", "PUT", "DELETE"].includes(method)) return await adminCodes(request, env, method);
      }
      return fail(404, "not_found", "Bulunamadı.");
    } catch (e) {
      console.error("api_error", path, e && e.message);
      return fail(500, "server", "Beklenmeyen bir hata oluştu.");
    }
  },
};
