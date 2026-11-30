import worker from "../worker.js";
import { makeDB } from "./shim.mjs";
import fs from "node:fs";
const db = makeDB();
db.raw.exec(fs.readFileSync(new URL("./schema.sql", import.meta.url), "utf8"));
const sent = [];
const env = { DB: db, ASSETS: { fetch: async () => new Response("<html><head><!--MV_BOOT--></head>site</html>", { headers: { "content-type": "text/html" } }) }, ADMIN_SETUP_TOKEN: "kurulum-anahtari-test", EMAIL: { send: async (m) => { sent.push(m); } } };
let pass = 0, failn = 0;
const ok = (c, m) => { if (c) { pass++; console.log("  ok  ", m); } else { failn++; console.log("  FAIL", m); } };
let jar = {};
async function call(method, path, body, { cookie, origin } = {}) {
  const headers = { "content-type": "application/json" };
  if (cookie !== null) { const c = cookie ?? Object.entries(jar).map(([k, v]) => `${k}=${v}`).join("; "); if (c) headers.cookie = c; }
  if (origin) headers.origin = origin;
  const res = await worker.fetch(new Request("https://mavoraofficial.com" + path, { method, headers, body: body === undefined ? undefined : JSON.stringify(body) }), env);
  const sc = res.headers.get("set-cookie"); if (sc) { const [kv] = sc.split(";"); const [k, v] = kv.split("="); if (v) jar[k] = v; else delete jar[k]; }
  let j = null; try { j = await res.json(); } catch {}
  return { s: res.status, j, res };
}
const cust = { ad: "Ayşe", soyad: "Yılmaz", mail: "ayse@example.com", tel: "05320000000", il: "İstanbul", ilce: "Kadıköy", adr: "Örnek Mah. Deneme Sok. No:1", pay: "kart", ship: "std" };

console.log("state / statik");
let r = await call("GET", "/api/state"); ok(r.s === 200 && r.j.p.k001[0] === 212, "state fiyatı döndürüyor");
r = await call("GET", "/"); ok(r.res.status === 200 && r.res.headers.get("x-content-type-options") === "nosniff", "statik dosya + güvenlik başlığı");
{ const res = await worker.fetch(new Request("https://mavoraofficial.com/"), env); const h = await res.text(); const m = /window\.MV_BOOT=(\{.*?\});<\/script>/s.exec(h); ok(m && JSON.parse(m[1]).p.k001[0] === 212 && JSON.parse(m[1]).me === null, "ana sayfaya katalog durumu gömülüyor (misafir)"); ok(res.headers.get("cache-control") === "no-store", "ana sayfa önbelleğe alınmıyor"); }

console.log("üyelik");
let t0 = Date.now(); r = await call("POST", "/api/register", { mail: "Ayse@Example.com", password: "uzunsifre123", ad: "Ayşe", soyad: "Yılmaz" });
console.log("   (kayıt süresi ms):", Date.now() - t0);
ok(r.s === 200 && r.j.user.mail === "ayse@example.com" && r.j.user.role === "customer", "kayıt + otomatik giriş");
ok(!JSON.stringify(r.j).includes("hash") && !JSON.stringify(r.j).includes("salt"), "yanıtta hash/salt yok");
r = await call("GET", "/api/me"); ok(r.j.user && r.j.user.mail === "ayse@example.com", "/me oturumu tanıyor");
r = await call("POST", "/api/register", { mail: "ayse@example.com", password: "uzunsifre123" }); ok(r.s === 409, "aynı e-posta ikinci kez kaydolamaz");
r = await call("POST", "/api/register", { mail: "x@example.com", password: "kisa" }); ok(r.s === 400, "kısa şifre reddedilir");
await call("POST", "/api/logout"); r = await call("GET", "/api/me"); ok(r.j.user === null, "çıkış sonrası oturum yok");
r = await call("POST", "/api/login", { mail: "ayse@example.com", password: "yanlis" }); ok(r.s === 401, "yanlış şifre 401");
r = await call("POST", "/api/login", { mail: "yok@example.com", password: "yanlis" }); ok(r.s === 401, "olmayan kullanıcı 401");
r = await call("POST", "/api/login", { mail: "ayse@example.com", password: "uzunsifre123" }); ok(r.s === 200, "doğru şifre giriş");

console.log("güvenlik");
r = await call("POST", "/api/orders", { ...cust, items: [{ id: "k001", qty: 1 }] }, { origin: "https://evil.example" }); ok(r.s === 403, "yabancı Origin reddedilir");
r = await call("GET", "/api/admin/orders"); ok(r.s === 403, "müşteri yönetici ucuna giremez");
r = await call("GET", "/api/admin/orders", undefined, { cookie: null }); ok(r.s === 403, "girişsiz yönetici ucuna giremez");
r = await call("POST", "/api/admin/setup", { token: "yanlis", mail: "a@b.co", password: "cokuzunsifre123" }); ok(r.s === 403, "yanlış kurulum anahtarı");

console.log("sipariş / fiyat / kargo");
r = await call("POST", "/api/orders", { ...cust, items: [{ id: "k001", qty: 2, price: 1, title: "x" }] });
ok(r.s === 200 && r.j.order.sub === 424, "istemci fiyatı yok sayıldı (2×212=424)");
ok(r.j.order.sh === 89 && r.j.order.tot === 424 + 89, "800 altı standart kargo 89 ₺");
r = await call("POST", "/api/orders", { ...cust, items: [{ id: "foto-100x140", qty: 1 }] }); ok(r.j.order.sh === 0 && r.j.order.tot === 5290, "800 üzeri standart kargo ücretsiz");
r = await call("POST", "/api/orders", { ...cust, ship: "hiz", items: [{ id: "foto-100x140", qty: 1 }] }); ok(r.j.order.sh === 149, "hızlı kargo ücretsiz değil (149)");
r = await call("POST", "/api/orders", { ...cust, pay: "kapida", items: [{ id: "k001", qty: 1 }] }); ok(r.j.order.cod === 35 && r.j.order.tot === 212 + 89 + 35, "kapıda ödeme +35 ₺");
const ordNo = r.j.order.no;
r = await call("POST", "/api/orders", { ...cust, items: [{ id: "yok-boyle-urun", qty: 1 }] }); ok(r.s === 409, "olmayan ürün reddedilir");
r = await call("POST", "/api/orders", { ...cust, items: [{ id: "k001", qty: 0 }] }); ok(r.s === 400, "adet 0 reddedilir");
r = await call("POST", "/api/orders", { ...cust, items: [{ id: "k001", qty: 1 }], adr: "" }); ok(r.s === 400, "eksik adres reddedilir");
r = await call("POST", "/api/orders", { ...cust, items: [{ id: "k001", qty: 1 }], code: "OLMAYAN" }); ok(r.s === 400, "geçersiz indirim kodu reddedilir");

console.log("yönetici kurulumu");
r = await call("POST", "/api/admin/setup", { token: "kurulum-anahtari-test", mail: "admin@mavoraofficial.com", password: "kisa" }); ok(r.s === 400, "kısa yönetici şifresi reddedilir");
r = await call("POST", "/api/admin/setup", { token: "kurulum-anahtari-test", mail: "admin@mavoraofficial.com", password: "cok-guclu-yonetici-sifresi" }); ok(r.s === 200, "ilk yönetici kuruldu");
r = await call("POST", "/api/admin/setup", { token: "kurulum-anahtari-test", mail: "baska@mavoraofficial.com", password: "cok-guclu-yonetici-sifresi" }); ok(r.s === 409, "ikinci yönetici kurulamaz");
jar = {}; r = await call("POST", "/api/login", { mail: "admin@mavoraofficial.com", password: "cok-guclu-yonetici-sifresi" }); ok(r.j.user.role === "admin", "yönetici girişi");
r = await call("POST", "/api/login", { mail: "admin@mavora.com", password: "Admin123!" }); ok(r.s === 401, "eski demo admin şifresi çalışmıyor");
jar = {}; await call("POST", "/api/login", { mail: "admin@mavoraofficial.com", password: "cok-guclu-yonetici-sifresi" });

console.log("stok");
r = await call("PUT", "/api/admin/product", { id: "k001", stock: 3 }); ok(r.s === 200, "stok 3 yapıldı");
r = await call("POST", "/api/orders", { ...cust, items: [{ id: "k001", qty: 2 }] }); const o2 = r.j.order.no; ok(r.s === 200, "2 adet sipariş");
r = await call("GET", "/api/state"); ok(r.j.p.k001[2] === 1, "stok 3→1 düştü");
r = await call("POST", "/api/orders", { ...cust, items: [{ id: "k001", qty: 2 }] }); ok(r.s === 409 && r.j.error === "stock", "stok yetmeyince 409");
r = await call("GET", "/api/state"); ok(r.j.p.k001[2] === 1, "reddedilen siparişte stok değişmedi");
r = await call("POST", "/api/admin/orders/status", { no: o2, durum: "İptal" }); ok(r.s === 200, "sipariş iptal");
r = await call("GET", "/api/state"); ok(r.j.p.k001[2] === 3, "iptalde stok iade (1→3)");
r = await call("POST", "/api/admin/orders/status", { no: o2, durum: "Hazırlanıyor" }); ok(r.s === 200, "iptal geri alındı");
r = await call("GET", "/api/state"); ok(r.j.p.k001[2] === 1, "iptal geri alınınca stok tekrar düştü");
await call("POST", "/api/admin/orders/status", { no: o2, durum: "İptal" }); r = await call("PUT", "/api/admin/product", { id: "k001", stock: 0 });
r = await call("POST", "/api/admin/orders/status", { no: o2, durum: "Kargoda" }); ok(r.s === 409, "stok yokken iptal geri alınamaz");
r = await call("GET", "/api/state"); ok(r.j.p.k001[2] === 0, "başarısız geri almada stok bozulmadı");
r = await call("PUT", "/api/admin/product", { id: "k001", stock: null }); r = await call("GET", "/api/state"); ok(r.j.p.k001[2] === null, "stok takibi kapatılabiliyor (null)");
r = await call("PUT", "/api/admin/product", { id: "k001", price: -5 }); ok(r.s === 400, "negatif fiyat reddedilir");
r = await call("PUT", "/api/admin/product", { id: "k001", price: "12" }); ok(r.s === 400, "metin fiyat reddedilir");
r = await call("PUT", "/api/admin/product", { id: "k001", price: 230 }); r = await call("GET", "/api/state"); ok(r.j.p.k001[0] === 230, "fiyat güncellendi");
r = await call("PUT", "/api/admin/product", { id: "yeni-1", kind: "koz", price: 99, stock: 5, title: "Yeni", data: { t: "Yeni ürün" } }); ok(r.s === 200, "yeni ürün eklendi");
r = await call("GET", "/api/state"); ok(r.j.extra.some((e) => e.id === "yeni-1"), "yeni ürün state'te görünüyor");

console.log("indirim kodu");
r = await call("PUT", "/api/admin/codes", { code: "yaz 10", tur: "yuzde", deger: 10 }); ok(r.s === 200, "kod oluşturuldu");
r = await call("POST", "/api/orders", { ...cust, items: [{ id: "dolunay", qty: 1 }], code: "yaz10" }); ok(r.s === 200 && r.j.order.cd === 149 && r.j.order.sub === 1490, "%10 kod: 149 ₺ indirim");
r = await call("PUT", "/api/admin/codes", { code: "YAZ10", tur: "yuzde", deger: 10, active: false });
r = await call("POST", "/api/orders", { ...cust, items: [{ id: "dolunay", qty: 1 }], code: "YAZ10" }); ok(r.s === 400, "pasif kod reddedilir");

{ const res = await worker.fetch(new Request("https://mavoraofficial.com/", { headers: { cookie: Object.entries(jar).map(([k, v]) => `${k}=${v}`).join("; ") } }), env); const h = await res.text(); const m = /window\.MV_BOOT=(\{.*?\});<\/script>/s.exec(h); ok(m && JSON.parse(m[1]).me && JSON.parse(m[1]).me.mail === "admin@mavoraofficial.com" && !h.includes("hash"), "giriş yapmış kullanıcı sayfaya gömülüyor"); }
console.log("takip / liste");
jar = {}; r = await call("GET", `/api/orders/track?no=${ordNo}&mail=ayse@example.com`, undefined, { cookie: null }); ok(r.s === 200 && r.j.order.items.length === 1, "misafir sipariş takibi (no+mail)");
r = await call("GET", `/api/orders/track?no=${ordNo}&mail=baska@example.com`, undefined, { cookie: null }); ok(r.s === 404, "yanlış e-posta ile takip yok");
await call("POST", "/api/login", { mail: "ayse@example.com", password: "uzunsifre123" });
r = await call("GET", "/api/me/orders"); ok(r.s === 200 && r.j.orders.length >= 1, "üye kendi siparişlerini görür");
jar = {}; await call("POST", "/api/login", { mail: "admin@mavoraofficial.com", password: "cok-guclu-yonetici-sifresi" });
r = await call("GET", "/api/admin/orders"); ok(r.s === 200 && r.j.orders.length >= 5, "yönetici tüm siparişleri görür");
r = await call("GET", "/api/admin/stats"); ok(r.s === 200 && r.j.siparis >= 1, "istatistikler çalışıyor");
r = await call("POST", "/api/admin/orders/status", { no: ordNo, durum: "saçma" }); ok(r.s === 400, "geçersiz durum reddedilir");
r = await call("GET", "/api/yok"); ok(r.s === 404, "bilinmeyen uç 404");


console.log("ebat / kişiye özel fiyat");
jar = {};
r = await call("POST", "/api/orders", { ...cust, items: [{ id: "dolunay|50x65", qty: 1, price: 1 }] }); ok(r.s === 200 && r.j.order.sub === 1990, "kit ebat fiyatı sunucuda (50×65 = 1990)");
r = await call("POST", "/api/orders", { ...cust, items: [{ id: "dolunay|65x50", qty: 1 }] }); ok(r.s === 200 && r.j.order.sub === 1990, "yatay ebat (65×50) aynı fiyat");
r = await call("POST", "/api/orders", { ...cust, items: [{ id: "dolunay|11x11", qty: 1 }] }); ok(r.s === 409, "olmayan ebat reddedilir");
r = await call("POST", "/api/orders", { ...cust, items: [{ id: "fotografindan-tuval|40x50|18|cer,rot", qty: 1 }] }); ok(r.s === 200 && r.j.order.sub === 1490 + 290 + 199, "kişiye özel: ebat + çerçeve + rötuş");
r = await call("POST", "/api/orders", { ...cust, items: [{ id: "fotografindan-tuval|40x50|18|bedava", qty: 1 }] }); ok(r.s === 409, "bilinmeyen seçenek reddedilir");
r = await call("POST", "/api/orders", { ...cust, items: [{ id: "k001|50x65", qty: 1 }] }); ok(r.s === 409, "kozmetiğe ebat eklenemez");

console.log("profil / adres / şifre");
jar = {}; await call("POST", "/api/login", { mail: "ayse@example.com", password: "uzunsifre123" });
const addr = { baslik: "Ev", ad: "Ayşe", soyad: "Yılmaz", tel: "05320000000", adr: "Örnek Mah. Deneme Sok. 1", il: "İstanbul", ilce: "Kadıköy", pk: "34710", def: 1 };
r = await call("PUT", "/api/me", { ad: "Ayşe", soyad: "Demir", tel: "05321112233", addrs: [addr, { ...addr, id: "x2", baslik: "İş", def: 1 }] });
ok(r.s === 200 && r.j.user.soyad === "Demir" && r.j.user.addrs.length === 2, "profil + adresler kaydedildi");
ok(r.j.user.addrs.filter((a) => a.def).length === 1, "tek varsayılan adres");
r = await call("GET", "/api/me"); ok(r.j.user.addrs.length === 2 && r.j.user.tel === "05321112233", "/me adresleri döndürüyor");
r = await call("PUT", "/api/me", { ad: "", soyad: "x" }); ok(r.s === 400, "boş ad reddedilir");
r = await call("POST", "/api/me/password", { old: "yanlis", password: "yeniSifre123" }); ok(r.s === 401, "eski şifre yanlışsa değişmez");
r = await call("POST", "/api/me/password", { old: "uzunsifre123", password: "kisa" }); ok(r.s === 400, "kısa yeni şifre reddedilir");
r = await call("POST", "/api/me/password", { old: "uzunsifre123", password: "yeniSifre123" }); ok(r.s === 200, "şifre değişti");
r = await call("GET", "/api/me"); ok(r.j.user !== null, "şifre değişince bu oturum açık kalır");
r = await call("POST", "/api/login", { mail: "ayse@example.com", password: "uzunsifre123" }); ok(r.s === 401, "eski şifre artık geçmez");
r = await call("POST", "/api/login", { mail: "ayse@example.com", password: "yeniSifre123" }); ok(r.s === 200, "yeni şifre geçer");

console.log("kod önizleme / üyeler");
await call("PUT", "/api/admin/codes", { code: "x", tur: "tl", deger: 5 }, { cookie: null });
jar = {}; await call("POST", "/api/login", { mail: "admin@mavoraofficial.com", password: "cok-guclu-yonetici-sifresi" });
r = await call("PUT", "/api/admin/codes", { code: "MAVORA100", tur: "tl", deger: 100, not: "Instagram" }); ok(r.s === 200, "tl türünde kod kabul");
r = await call("GET", "/api/admin/codes"); const mc = r.j.codes.find((c) => c.code === "MAVORA100"); ok(mc && mc.not === "Instagram" && mc.kul === 0, "kod listesinde not ve kullanım sayısı");
jar = {}; r = await call("POST", "/api/code", { code: "mavora100", base: 500 }); ok(r.j.ok && r.j.amount === 100, "kod önizleme (giriş gerekmeden)");
r = await call("POST", "/api/code", { code: "yok", base: 500 }); ok(r.j.ok === false, "geçersiz kod önizleme");
r = await call("POST", "/api/orders", { ...cust, items: [{ id: "dolunay", qty: 1 }], code: "MAVORA100" }); ok(r.j.order.cd === 100, "sipariş koduyla 100 ₺ indirim");
jar = {}; await call("POST", "/api/login", { mail: "admin@mavoraofficial.com", password: "cok-guclu-yonetici-sifresi" });
r = await call("GET", "/api/admin/codes"); ok(r.j.codes.find((c) => c.code === "MAVORA100").kul === 1, "kullanım sayısı arttı");
r = await call("GET", "/api/admin/members"); ok(r.s === 200 && r.j.members.length >= 2 && !JSON.stringify(r.j).includes("hash"), "üye listesi (hash yok)");
jar = {}; await call("POST", "/api/login", { mail: "ayse@example.com", password: "yeniSifre123" });
r = await call("GET", "/api/admin/members"); ok(r.s === 403, "müşteri üye listesini göremez");

console.log("e-posta");
sent.length = 0; jar = {};
r = await call("POST", "/api/orders", { ...cust, items: [{ id: "dolunay", qty: 1 }] });
ok(r.j.ok && sent.length === 1 && sent[0].to === "ayse@example.com" && sent[0].subject.includes(r.j.order.no) && sent[0].from.email === "siparis@mavoraofficial.com" && sent[0].html.includes("Dolunay"), "sipariş onayı maili gitti");
const mno = r.j.order.no;
jar = {}; await call("POST", "/api/login", { mail: "admin@mavoraofficial.com", password: "cok-guclu-yonetici-sifresi" });
sent.length = 0;
r = await call("POST", "/api/admin/orders/status", { no: mno, durum: "Kargoda" });
ok(r.j.ok && sent.length === 1 && sent[0].subject.includes("yola çıktı") && sent[0].to === "ayse@example.com", "durum maili gitti");
r = await call("POST", "/api/admin/orders/status", { no: mno, durum: "Kargoda" }); ok(sent.length === 1, "aynı duruma tekrar mail yok");
env.EMAIL.send = async () => { throw new Error("servis kapalı"); };
r = await call("POST", "/api/admin/orders/status", { no: mno, durum: "Teslim edildi" }); ok(r.j.ok, "mail servisi çökse de durum değişir");
env.EMAIL.send = async (m) => { sent.push(m); };

console.log("şifre sıfırlama");
jar = {}; sent.length = 0;
r = await call("POST", "/api/forgot", { mail: "yok@example.com" }); ok(r.j.ok && sent.length === 0, "kayıtsız e-postaya mail yok, cevap aynı");
r = await call("POST", "/api/forgot", { mail: "gecersiz" }); ok(r.s === 400, "geçersiz e-posta reddedilir");
r = await call("POST", "/api/forgot", { mail: "ayse@example.com" }); ok(r.j.ok && sent.length === 1, "kod maili gitti");
const code = (/>(\d{6})</.exec(sent[0].html) || [])[1];
ok(!!code && sent[0].text.includes(code), "6 haneli kod mailde");
r = await call("POST", "/api/forgot", { mail: "ayse@example.com" }); ok(sent.length === 1, "60 sn içinde ikinci kod gitmez");
r = await call("POST", "/api/reset", { mail: "ayse@example.com", code: code === "123456" ? "654321" : "123456", password: "sifirlaSifre1" }); ok(r.s === 400, "yanlış kod reddedilir");
r = await call("POST", "/api/reset", { mail: "ayse@example.com", code, password: "kisa" }); ok(r.s === 400, "kısa yeni şifre reddedilir");
r = await call("POST", "/api/reset", { mail: "ayse@example.com", code, password: "sifirlaSifre1" }); ok(r.j.ok, "doğru kodla şifre sıfırlandı");
r = await call("POST", "/api/reset", { mail: "ayse@example.com", code, password: "baskaSifre12" }); ok(r.s === 400, "kod tek kullanımlık");
r = await call("POST", "/api/login", { mail: "ayse@example.com", password: "sifirlaSifre1" }); ok(r.s === 200, "yeni şifreyle giriş");
r = await call("POST", "/api/login", { mail: "ayse@example.com", password: "yeniSifre123" }); ok(r.s === 401, "eski şifre geçmez");
jar = {}; sent.length = 0;
db.raw.prepare("DELETE FROM reset_codes").run();
await call("POST", "/api/forgot", { mail: "ayse@example.com" });
for (let i = 0; i < 5; i++) await call("POST", "/api/reset", { mail: "ayse@example.com", code: "000000", password: "x12345678A" });
const c2 = (/>(\d{6})</.exec(sent[0].html) || [])[1];
r = await call("POST", "/api/reset", { mail: "ayse@example.com", code: c2, password: "x12345678A" }); ok(r.s === 400, "5 yanlıştan sonra doğru kod da kilitli");

console.log(`\n${pass} geçti, ${failn} kaldı`);
process.exit(failn ? 1 : 0);
