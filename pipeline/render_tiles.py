"""Make the tile pictures of the catalog pieces that are built from simple shapes.

Those pieces have no Blender model, so their picture is taken from the app's own
3D shapes: pipeline/tiles.html draws one piece, and this script saves it.

    npm run dev -- --port 5199        (in one terminal)
    python3 pipeline/render_tiles.py  (in another)

It writes public/furniture/<type>.png, 320 by 320 with a see-through background,
for every catalog entry that has no `model`, and for every size of a piece that
comes in several sizes.
"""
import re
import sys
from pathlib import Path
from playwright.sync_api import sync_playwright

ROOT = Path(__file__).resolve().parent.parent
PORT = sys.argv[1] if len(sys.argv) > 1 else "5199"
CHROME = sys.argv[2] if len(sys.argv) > 2 else None  # path to Chrome, if Playwright's own is not installed

# Two kinds of entry get their picture here. The ones without a model file are built
# from shapes. The ones that come in several sizes (a sofa and a loveseat share one
# model, stretched) get a picture each, so their tiles do not all look the same.
catalog = (ROOT / "src/data/catalog.js").read_text()
lines = [m.group(0) for m in re.finditer(r"\{ type: '(\w+)',[^\n]*\},", catalog)]
kind_of = lambda line: re.search(r"type: '(\w+)'", line).group(1)
base_of = lambda line: (re.search(r"baseType: '(\w+)'", line) or re.search(r"type: '(\w+)'", line)).group(1)
sized = {base_of(line) for line in lines if "baseType:" in line}
types = [kind_of(line) for line in lines if "model:" not in line or base_of(line) in sized]

with sync_playwright() as p:
    browser = p.chromium.launch(executable_path=CHROME, args=["--use-gl=swiftshader", "--enable-unsafe-swiftshader", "--ignore-gpu-blocklist"])
    page = browser.new_page(viewport={"width": 320, "height": 320})
    for kind in types:
        page.goto(f"http://localhost:{PORT}/pipeline/tiles.html?type={kind}")
        page.wait_for_function("window.tileReady === true")
        page.wait_for_timeout(2500)  # a moment for a model file to load and the first frames to be drawn
        page.locator("canvas").screenshot(path=str(ROOT / "public/furniture" / f"{kind}.png"), omit_background=True)
        print("saved", kind)
    browser.close()
