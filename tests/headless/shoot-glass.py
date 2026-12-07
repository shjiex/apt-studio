# Round of 6 Dec: glass on the sections, dialogs and login card, a piece turned to
# any angle, Realistic off at the start, and no disc for a ceiling light.
# Run "npx vite preview --port 4173 --strictPort" first.
import asyncio, json, io, re
from playwright.async_api import async_playwright
from PIL import Image
ARGS=['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader','--ignore-gpu-blocklist']
SEEN="localStorage.setItem('apt-studio-welcomed','yes'); localStorage.setItem('apt-studio-toured','yes');"
def lum(rgb):
    lin=lambda c: (c/255)/12.92 if c/255<=0.03928 else ((c/255+0.055)/1.055)**2.4
    return 0.2126*lin(rgb[0])+0.7152*lin(rgb[1])+0.0722*lin(rgb[2])
def contrast(a,b):
    la,lb=lum(a),lum(b); return round((max(la,lb)+0.05)/(min(la,lb)+0.05),2)
def parse(colour):
    return tuple(int(float(n)) for n in re.findall(r'[\d.]+', colour)[:3])
async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(args=ARGS); r={}; logs=[]
        pg = await b.new_page(viewport={'width':1440,'height':900})
        await pg.add_init_script(SEEN)
        pg.on('pageerror', lambda e: logs.append('PAGEERROR '+str(e)[:200]))
        await pg.goto('http://localhost:4173/'); await pg.wait_for_timeout(2500)

        # The words on a glass surface, measured against the surface near its bottom
        # left corner, where its sheen is thinnest. `paint` is a colour to put behind the
        # surface first, or None to measure the surface as it stands on the page.
        async def words(label, surface, text, paint=None):
            if paint:
                await pg.add_style_tag(content=f".scrim{{background:{paint} !important}}")
                await pg.wait_for_timeout(400)
            el = pg.locator(text).first
            if await el.count() == 0: r[label] = 'not found'; return
            box = await pg.locator(surface).first.bounding_box()
            # 20 px in from the left edge is inside the surface's padding, where nothing is drawn on it
            png = await pg.screenshot(clip={'x': box['x']+20, 'y': box['y']+box['height']-40, 'width': 4, 'height': 4})
            ink = parse(await el.evaluate('el => getComputedStyle(el).color'))
            r[label] = contrast(Image.open(io.BytesIO(png)).convert('RGB').getpixel((1,1)), ink)
        # The sections sit on the light page and nowhere else, so they are measured as they stand.
        await words('side section, grey label on the page', '.side', '.side__tabs button[aria-selected="false"]')
        await words('furniture card, group name on the page', '.strip-card', '.strip-group[aria-selected="false"]')
        await pg.locator('button[aria-label="Add a room"]').click(); await pg.wait_for_timeout(700)
        # A dialog sits over the darkened app, which can be anything: black and white are the two ends.
        await words('dialog, label over black', '.dialog', '.dialog label', '#000')
        await words('dialog, note over black', '.dialog', '.dialog p', '#000')
        await words('dialog, label over white', '.dialog', '.dialog label', '#fff')
        await words('dialog, note over white', '.dialog', '.dialog p', '#fff')
        await pg.keyboard.press('Escape')

        # A piece turned to 45 degrees keeps that angle, and its box on the floor grows.
        await pg.locator('.strip .tile').first.click(); await pg.wait_for_timeout(900)
        field = pg.locator('.measure', has_text='Turned').locator('input')
        await field.click(); await pg.keyboard.press('Control+a'); await pg.keyboard.type('45'); await pg.keyboard.press('Enter'); await pg.wait_for_timeout(1800)
        piece = await pg.evaluate("JSON.parse(localStorage.getItem('apt-studio-home')).rooms[0].pieces.at(-1)")
        r['turned_to'] = piece['rotation']
        await field.click(); await pg.keyboard.press('Control+a'); await pg.keyboard.type('370'); await pg.keyboard.press('Enter'); await pg.wait_for_timeout(1800)
        r['370_wraps_to'] = (await pg.evaluate("JSON.parse(localStorage.getItem('apt-studio-home')).rooms[0].pieces.at(-1)"))['rotation']
        await pg.screenshot(path='/tmp/turned.png')

        # The login card is glass too.
        await pg.goto('http://localhost:4173/login'); await pg.wait_for_timeout(1500)
        await words('login card, label on the page', '.auth__card', '.auth__card label')
        # Realistic starts off inside the room. Looked at on a fresh page, last, because
        # the inside view is slow on software graphics.
        pg = await b.new_page(viewport={'width':1440,'height':900}); await pg.add_init_script(SEEN)
        await pg.goto('http://localhost:4173/'); await pg.wait_for_timeout(2500)
        await pg.locator('.view-switch__option').nth(2).click(); await pg.wait_for_timeout(1500)
        r['realistic_off_at_start'] = await pg.get_by_role('button', name='Realistic').get_attribute('aria-pressed') == 'false'
        r['errors'] = logs
        numbers = [v for k, v in r.items() if (' over ' in k or ' on the page' in k) and isinstance(v, float)]
        r['all_AA'] = all(n >= 4.5 for n in numbers) and len(numbers) == 7
        print(json.dumps(r, indent=1)); await b.close()
asyncio.run(main())
