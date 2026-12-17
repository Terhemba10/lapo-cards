# Second browser (Microsoft Edge, driven by Playwright) for the open-table notice test. Keeps running; takes commands from a folder.
import sys, time, json, os
from playwright.sync_api import sync_playwright
D = sys.argv[1]; os.makedirs(D, exist_ok=True)
with sync_playwright() as p:
    b = p.chromium.launch(channel="msedge", headless=True)
    ctx = b.new_context(viewport={"width": 1280, "height": 800})
    page = ctx.new_page()
    page.on("console", lambda m: m.type == "error" and print("console error:", m.text[:150], flush=True))
    page.goto("https://lapocards.vercel.app/#cashier")
    page.wait_for_selector('a[href*="explorer.solana.com/address"]')
    addr = page.eval_on_selector('a[href*="explorer.solana.com/address"]', "e => e.href.split('/address/')[1].split('?')[0]")
    open(f"{D}/addr.txt", "w").write(addr); print("B address", addr, flush=True)
    print("UA", page.evaluate("navigator.userAgent"), flush=True)
    n = 0
    while True:  # commands: <n>.js files, results in <n>.out
        f = f"{D}/{n}.js"
        if os.path.exists(f):
            src = open(f).read()
            try:
                r = page.evaluate("async () => {" + src + "}") if not src.startswith("@shot") else None
                if src.startswith("@shot"):
                    page.screenshot(path=f"{D}/{n}.png"); r = "shot"
                open(f"{D}/{n}.out", "w").write(json.dumps(r, default=str))
            except Exception as e:
                open(f"{D}/{n}.out", "w").write("ERR " + str(e)[:400])
            n += 1
        elif os.path.exists(f"{D}/quit"): break
        time.sleep(0.4)
    b.close()
