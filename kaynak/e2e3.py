from playwright.sync_api import sync_playwright
B="http://localhost:8078/"
with sync_playwright() as p:
    b=p.chromium.launch(executable_path="/usr/bin/google-chrome",args=["--no-sandbox"])
    pg=b.new_context().new_page(); errs=[]
    pg.route("**/*",lambda r: r.continue_() if r.request.url.startswith("http://localhost") else r.abort())
    pg.on("pageerror",lambda e: errs.append("PAGEERR "+str(e)[:300]))
    pg.goto(B); pg.wait_for_timeout(1000)
    pg.evaluate("mvApi('POST','/admin/setup',{token:'dev-kurulum',mail:'yonetici@mavoraofficial.com',password:'cok-guclu-sifre-123'})")
    pg.evaluate("mvApi('POST','/login',{mail:'yonetici@mavoraofficial.com',password:'cok-guclu-sifre-123'})")
    pg.goto(B+"?a=1#admin"); pg.wait_for_timeout(2500)
    print("me:",pg.evaluate("window.mvUser()&&window.mvUser().role"),"hash:",pg.evaluate("location.hash"))
    print("adv html:",pg.evaluate("document.querySelector('#adv').innerHTML.slice(0,200)"), "| hidden:",pg.evaluate("document.querySelector('#adv').closest('[hidden]')!==null"))
    print(errs)
    b.close()
