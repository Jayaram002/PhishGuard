"""Run with python tests/browser.py. Uses an isolated Chromium profile and loopback fixtures."""
import os
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from tempfile import TemporaryDirectory
from threading import Thread
import json
import shutil
from playwright.sync_api import sync_playwright

class Fixture(SimpleHTTPRequestHandler):
    def __init__(self,*args,**kwargs):
        super().__init__(*args,directory=str(ext),**kwargs)

    def do_POST(self):
        data = json.loads(self.rfile.read(int(self.headers["Content-Length"])))
        if self.path == "/api/chat":
            assert "?" not in data["context"]["url"]
            self.send_response(200)
            self.send_header("Content-Type", "application/x-ndjson")
            self.end_headers()
            self.wfile.write(b'{"text":"Test " }\n{"text":"complete"}\n{"done":true}\n')
            return
        self.send_error(404)

with TemporaryDirectory() as td, sync_playwright() as pw:
    server = ThreadingHTTPServer(("127.0.0.1",0),Fixture)
    Thread(target=server.serve_forever,daemon=True).start()
    ext = Path(td)/"extension"
    shutil.copytree(Path(__file__).resolve().parents[1]/"extension",ext)
    for file in [ext/"scan.js",ext/"manifest.json"]:
        file.write_text(file.read_text().replace("https://phishguard-jayaram-26.futurebarracuda16.chatgpt.site",f"http://127.0.0.1:{server.server_port}"))
    ctx = pw.chromium.launch_persistent_context(str(Path(td)/"profile"),executable_path=os.getenv("CHROMIUM") or shutil.which("chromium"),ignore_default_args=["--disable-extensions"],
        headless=True,args=["--no-sandbox",f"--disable-extensions-except={ext}",f"--load-extension={ext}"])
    ctx.set_default_timeout(5000)
    mock = os.getenv("MOCK_CHROME")
    if mock:
        ctx.add_init_script(path=Path(__file__).with_name("chrome_mock.js"))
        root=f"http://127.0.0.1:{server.server_port}"
    else:
        worker = (ctx.service_workers or [ctx.wait_for_event("serviceworker")])[0]
        root = worker.url.rsplit("/",1)[0]
    errors=[]
    ctx.on("weberror",lambda e:errors.append(str(e.error)))
    if not mock:
        ctx.new_page().goto(f"http://127.0.0.1:{server.server_port}/dashboard.html")
    page=ctx.pages[0]
    page.goto(root+"/dashboard.html")
    def click(label):
        page.get_by_role("button",name=label,exact=True).last.click()
    def see(label):
        page.get_by_text(label).first.wait_for()
    see("No scans yet")
    field=page.get_by_placeholder("https://example.org")
    field.fill("bad")
    click("Scan URL")
    see("Check the address")
    field.fill("http://example.org/?secret=1#token")
    click("Scan URL")
    see("ML probability")
    click("Why is this suspicious?")
    click("Break down the red flags")
    see("Open live dashboard" if mock else "Test complete")
    click("Close ×")
    click("Close ×")
    field.fill("http://offline.test")
    click("Scan URL")
    see("ML probability")
    see("Unencrypted HTTP")
    click("Close ×")
    click("Settings")
    page.get_by_placeholder("example.org",exact=True).fill("trusted.test")
    click("Trust domain")
    see("trusted.test")
    click("Close ×")
    page.route("https://paypal-login.example.org/**",lambda route:route.fulfill(body="Fixture",content_type="text/html"))
    if mock:
        page.evaluate("visit()")
    else:
        page.goto("https://paypal-login.example.org/")
    see("Potential phishing blocked")
    click("Proceed once anyway")
    see("Fixture")
    page.goto(root+"/popup.html")
    see("Browser-protected page")
    page.goto(root+"/dashboard.html")
    see("paypal-login.example.org")
    if os.getenv("SCREENSHOT"): page.screenshot(path=os.environ["SCREENSHOT"])
    page.get_by_placeholder("Search domain or URL").fill("offline")
    assert page.locator("tbody tr").count()==1
    click("Settings")
    page.on("dialog",lambda d:d.accept())
    click("Clear scan history")
    see("No scans yet")
    assert not errors,errors
    ctx.close()
    server.shutdown()
    print("Chromium checks passed")
