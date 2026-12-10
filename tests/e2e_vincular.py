"""Vincular por QR (kit de Tom · tom-pair), con tres dispositivos simulados y el relevo /pair de tom-push en memoria.
1) El celu activa la sincronización. 2) Una tablet abre el link del QR «sumar» y queda vinculada sola.
3) Una PC sin cámara muestra su QR; el celu lo «escanea» (abre el link) y la PC queda vinculada sola, sin copiar nada.
Correr: python3 tests/e2e_vincular.py"""
import functools, http.server, json, os, sys, threading
from playwright.sync_api import sync_playwright

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
class Q(http.server.SimpleHTTPRequestHandler):
    def log_message(self, *a): pass
srv = http.server.ThreadingHTTPServer(("127.0.0.1", 0), functools.partial(Q, directory=ROOT)); srv.handle_error = lambda *a: None
threading.Thread(target=srv.serve_forever, daemon=True).start()
URL = "http://127.0.0.1:%d/" % srv.server_port
relay, ok = {}, True

def check(name, cond, extra=""):
    global ok; ok = ok and bool(cond); print(("  ok   " if cond else "  FAIL ") + name + ("  " + str(extra) if not cond and extra else ""))

def red(route):
    u, req = route.request.url, route.request
    if "/pair/" in u:
        pid = u.split("/pair/")[1].split("?")[0]
        h = {"access-control-allow-origin": "*", "content-type": "application/json"}
        if req.method == "POST":
            relay[pid] = json.loads(req.post_data); return route.fulfill(status=200, headers=h, body='{"ok":true}')
        if req.method == "GET":
            v = relay.pop(pid, None)
            return route.fulfill(status=200 if v else 404, headers=h, body=json.dumps(dict(ok=True, **v) if v else {"ok": False}))
        return route.fulfill(status=204, headers={"access-control-allow-origin": "*", "access-control-allow-headers": "content-type", "access-control-allow-methods": "GET, POST"})
    if "/progreso" in u:
        return route.fulfill(status=200, headers={"access-control-allow-origin": "*", "content-type": "application/json"}, body='{"ok":true}')
    if "workers.dev" in u or "steamstatic" in u or "googleapis" in u:
        return route.abort()
    return route.continue_()

def key(pg):
    return pg.evaluate("Object.keys(localStorage).map(k=>{try{return JSON.parse(localStorage.getItem(k)).syncKey}catch(e){return null}}).filter(Boolean)[0] || null")

with sync_playwright() as p:
    b = p.chromium.launch()
    def device(**o):
        c = b.new_context(bypass_csp=True, **o); c.route("**/*", red); pg = c.new_page(); errs = []
        pg.on("pageerror", lambda e: errs.append(str(e))); return pg, errs
    cel, e1 = device(viewport={"width": 412, "height": 915}, is_mobile=True, has_touch=True)
    cel.goto(URL); cel.wait_for_function("window.TomPair")
    cel.evaluate("document.getElementById('btnSyncOn').click()"); cel.wait_for_timeout(500)
    k = key(cel)
    check("el celu activa la sincronización", k and len(k) >= 16, k)
    check("muestra el QR para sumar otro dispositivo", cel.locator("#qrSumar svg").count() == 1)
    link = cel.evaluate("TomPair.joinLink(%s)" % json.dumps(k))

    tab, e2 = device(viewport={"width": 1280, "height": 800}, has_touch=True)
    tab.goto(link); tab.wait_for_timeout(1200)
    check("la tablet abre el link del QR y queda vinculada sola", key(tab) == k)
    check("la clave no queda en la barra de direcciones", "#" not in tab.url, tab.url)

    pc, e3 = device(viewport={"width": 1440, "height": 900})
    pc.goto(URL); pc.wait_for_function("window.TomPair")
    pc.evaluate("const r = TomPair.request; TomPair.request = function () { const x = r(); window.__link = x.link; return x; }; document.getElementById('btnSyncPedir').click()")
    check("la PC sin cámara muestra su propio QR", pc.locator("#qrPedir svg").count() == 1 and not pc.evaluate("document.getElementById('qrPedir').hidden"))
    plink = pc.evaluate("window.__link")
    cam = cel.context.new_page(); cam.goto(plink); cam.wait_for_timeout(1500)   # la cámara del celu abre el link en una pestaña nueva
    check("el celu escanea y aprueba (la clave viaja cifrada)", any("ct" in v for v in relay.values()) or key(pc) == k)
    pc.wait_for_function("Object.keys(localStorage).some(k=>{try{return JSON.parse(localStorage.getItem(k)).syncKey}catch(e){return false}})", timeout=10000)
    check("la PC queda vinculada sola, sin copiar nada", key(pc) == k)
    check("el relevo no quedó con nada guardado", not relay)
    check("sin errores de JS", not (e1 + e2 + e3), e1 + e2 + e3)
    b.close()
srv.shutdown()
print("E2E VINCULAR OK" if ok else "E2E VINCULAR FALLÓ")
sys.exit(0 if ok else 1)
