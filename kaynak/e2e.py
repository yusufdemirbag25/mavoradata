from playwright.sync_api import sync_playwright
B="http://localhost:8078/"
with sync_playwright() as p:
    b=p.chromium.launch(executable_path="/usr/bin/google-chrome",args=["--no-sandbox"])
    ctx=b.new_context(viewport={"width":1280,"height":900})
    pg=ctx.new_page(); errs=[]
    pg.route("**/*",lambda r: r.continue_() if r.request.url.startswith("http://localhost") else r.abort())
    pg.on("pageerror",lambda e: errs.append("PAGEERR "+str(e)[:200]))
    pg.on("console",lambda m: errs.append("CONSOLE "+m.text[:160]) if m.type=="error" and "ERR_FAILED" not in m.text else None)
    pg.goto(B); pg.wait_for_timeout(1500)
    print("misafir mvUser:",pg.evaluate("window.mvUser()"))
    r=pg.evaluate("""mvApi('POST','/register',{mail:'test@example.com',password:'Deneme1234',ad:'Ali',soyad:'Veli',tel:'05320000000',addrs:[{baslik:'Ev',ad:'Ali',soyad:'Veli',tel:'05320000000',adr:'Örnek Mah. Sok. 1',il:'İstanbul',ilce:'Kadıköy',pk:'34710',def:1}]})""")
    print("kayıt:",r.get("ok"),r.get("status"))
    pg.reload(); pg.wait_for_timeout(1500)
    u=pg.evaluate("window.mvUser()"); print("giriş sonrası:",u and u["mail"], len(u["addrs"]) if u else None)
    # sepete ekle: kozmetik ürün sayfasına git
    pg.goto(B+"#k001"); pg.wait_for_timeout(1500)
    btn=pg.locator("[data-add='k001']").first
    print("ekle düğmesi:",btn.count())
    btn.click(); pg.wait_for_timeout(600)
    pg.goto(B+"#odeme"); pg.wait_for_timeout(1500)
    print("kapıda seçili:",pg.evaluate("document.querySelector('#ckpt [aria-selected=true]')?.textContent"))
    print("kart devre dışı:",pg.evaluate("document.querySelector('#ckpt [data-pay=kart]').disabled"))
    for n,v in [("mail","test@example.com"),("tel","05320000000"),("ad","Ali"),("soyad","Veli"),("adr","Örnek Mah. Sok. 1"),("il","İstanbul"),("ilce","Kadıköy"),("pk","34710")]:
        pg.fill(f"#ckf [name={n}]",v)
    pg.click("#ckf button.ckpay"); pg.wait_for_timeout(2500)
    print("sonuç:",pg.evaluate("document.querySelector('#ckv')?.innerText.slice(0,160)"))
    pg.screenshot(path="/tmp/e2e1.png")
    print("hatalar:",errs[:6])
    b.close()
