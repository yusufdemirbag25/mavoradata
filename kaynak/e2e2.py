from playwright.sync_api import sync_playwright
B="http://localhost:8078/"
with sync_playwright() as p:
    b=p.chromium.launch(executable_path="/usr/bin/google-chrome",args=["--no-sandbox"])
    ctx=b.new_context(viewport={"width":1280,"height":900})
    pg=ctx.new_page(); errs=[]
    pg.route("**/*",lambda r: r.continue_() if r.request.url.startswith("http://localhost") else r.abort())
    pg.on("pageerror",lambda e: errs.append("PAGEERR "+str(e)[:200]))
    pg.on("console",lambda m: errs.append("CONSOLE "+m.text[:160]) if m.type=="error" and "ERR_FAILED" not in m.text else None)
    pg.goto(B); pg.wait_for_timeout(1200)
    print(pg.evaluate("mvApi('POST','/admin/setup',{token:'dev-kurulum',mail:'yonetici@mavoraofficial.com',password:'cok-guclu-sifre-123'}).then(r=>r.ok)"))
    print("giriş:",pg.evaluate("mvApi('POST','/login',{mail:'yonetici@mavoraofficial.com',password:'cok-guclu-sifre-123'}).then(r=>r.ok)"))
    pg.goto(B+"?a=1#admin"); pg.wait_for_timeout(2000)
    print("panel:",pg.evaluate("document.querySelector('#adv')?.innerText.slice(0,200).replace(/\\n/g,' | ')"))
    for tab in ["sip","urun","kod","uye","egilim","ekle","todo","ozet"]:
        pg.click(f"#adv [data-t={tab}]"); pg.wait_for_timeout(500)
        print(tab,"->",pg.evaluate("document.querySelector('#adv .pnc').innerText.slice(0,90).replace(/\\n/g,' | ')"))
    # stok ayarla k001 = 1
    pg.click("#adv [data-t=urun]"); pg.wait_for_timeout(400)
    pg.fill("#pq","MVR-CLT-001") if pg.evaluate("!!document.querySelector('#pq')") else None
    pg.wait_for_timeout(400)
    row=pg.locator("#pbody tr[data-pid='k001']")
    print("satır:",row.count())
    row.locator("[data-f=s]").fill("1"); pg.wait_for_timeout(200)
    row.locator("[data-pr]").click(); pg.wait_for_timeout(1200)
    print("durum:",pg.evaluate("fetch('/api/state').then(r=>r.json()).then(j=>j.p.k001)"))
    # kod ekle
    pg.click("#adv [data-t=kod]"); pg.wait_for_timeout(400)
    pg.fill("#cdf [name=code]","YAZ10"); pg.select_option("#cdf [name=tur]","yuzde"); pg.fill("#cdf [name=deger]","10"); pg.click("#cdf button[type=submit]"); pg.wait_for_timeout(1200)
    print("kodlar:",pg.evaluate("document.querySelector('#adv .pnc').innerText.slice(0,200).replace(/\\n/g,' | ')"))
    # sipariş durumu (önceki testten sipariş yok, yeni sipariş oluştur API ile)
    r=pg.evaluate("mvApi('POST','/orders',{mail:'a@b.co',ad:'A',soyad:'B',tel:'05320000000',il:'X',ilce:'Y',adr:'Deneme adres 12',pk:'34000',pay:'kapida',ship:'std',code:'yaz10',items:[{id:'k001',qty:2}]}).then(r=>[r.ok,r.error,r.message])"); print("stok yetmez:",r)
    r=pg.evaluate("mvApi('POST','/orders',{mail:'a@b.co',ad:'A',soyad:'B',tel:'05320000000',il:'X',ilce:'Y',adr:'Deneme adres 12',pk:'34000',pay:'kapida',ship:'std',code:'yaz10',items:[{id:'k001',qty:1}]}).then(r=>[r.ok,r.order&&r.order.cd,r.order&&r.order.tot])"); print("1 adet:",r)
    pg.click("#adv [data-t=sip]"); pg.wait_for_timeout(1200)
    pg.reload(); pg.wait_for_timeout(1500); pg.click("#adv [data-t=sip]"); pg.wait_for_timeout(500)
    sel=pg.locator("#adv select.dus").first; sel.select_option("Kargoda"); pg.locator("#adv [data-sv]").first.click(); pg.wait_for_timeout(1500)
    print("sipariş tablosu:",pg.evaluate("document.querySelector('#adv .pnc').innerText.slice(0,260).replace(/\\n/g,' | ')"))
    pg.screenshot(path="/tmp/e2e2.png")
    print("hatalar:",errs[:6])
    b.close()
