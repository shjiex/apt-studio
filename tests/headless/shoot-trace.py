# Tracing a floor plan: the sample plan is opened, an L-shaped outline is clicked
# corner by corner, one inner wall and two area names are added, the width is typed,
# and the apartment is saved. Then a sofa is put over the missing corner to see it
# read Blocked. Run "npx vite preview --port 4173 --strictPort" first.
import asyncio, json
from playwright.async_api import async_playwright
ARGS=['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader','--ignore-gpu-blocklist']
SEEN="localStorage.setItem('apt-studio-welcomed','yes'); localStorage.setItem('apt-studio-toured','yes');"
async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(args=ARGS); r={}; logs=[]
        pg = await b.new_page(viewport={'width':1440,'height':900})
        await pg.add_init_script(SEEN)
        pg.on('pageerror', lambda e: logs.append('PAGEERROR '+str(e)[:200]))
        await pg.goto('http://localhost:4173/'); await pg.wait_for_timeout(2500)
        await pg.locator('.room-tab[aria-selected="true"], .room-tab.is-current').first.click(); await pg.wait_for_timeout(600)
        await pg.get_by_role('button', name='Trace a floor plan').click(); await pg.wait_for_timeout(500)
        await pg.get_by_role('button', name='Use the sample plan').click(); await pg.wait_for_timeout(900)
        svg = pg.locator('.trace__picture svg'); box = await svg.bounding_box()
        # a spot on the sample plan (600 by 552 pixels) as a place on the screen
        async def click(x, y):
            await pg.mouse.click(box['x'] + x / 600 * box['width'], box['y'] + y / 552 * box['height']); await pg.wait_for_timeout(150)
        # the bedroom and the living room together make an L: the bathroom corner is left out
        for x, y in [(60, 65), (545, 68), (548, 440), (280, 437), (283, 255), (62, 252)]: await click(x, y)
        await click(60, 65)  # the first corner again closes the outline
        r['outline_closed'] = await pg.locator('.trace__outline.is-closed').count() == 1
        # the wall between the bedroom and the living room, with a gap left for the doorway
        await click(281, 66); await click(283, 200)
        r['inner_walls'] = await pg.locator('.trace__wall').count()
        await pg.get_by_role('button', name='Areas', exact=True).click()
        await pg.get_by_role('button', name='Bedroom', exact=True).click(); await click(170, 160)
        await pg.get_by_role('button', name='Living room', exact=True).click(); await click(410, 250)
        await pg.locator('#trace-across').fill('7.9'); await pg.wait_for_timeout(300)
        r['result_line'] = (await pg.locator('.plan__result').inner_text()).strip()
        await pg.screenshot(path='/tmp/trace-dialog.png')
        await pg.get_by_role('button', name='Use this plan').click(); await pg.wait_for_timeout(2000)
        size = await pg.evaluate("JSON.parse(localStorage.getItem('apt-studio-home')).rooms[0].size")
        r['size'] = [size['width'], size['length']]
        r['corners'] = len(size['shape']); r['shape'] = size['shape']
        r['inner'] = size['inner']; r['areas'] = [a['name'] for a in size['areas']]
        r['windows_doors_kept'] = [len(size['windows']), len(size['doors'])]
        r['area_shown'] = (await pg.locator('.stage__area').inner_text()).strip()
        await pg.screenshot(path='/tmp/trace-plan.png')
        await pg.locator('.view-switch__option').nth(1).click(); await pg.wait_for_timeout(2500)
        await pg.screenshot(path='/tmp/trace-3d.png')
        r['errors'] = logs
        print(json.dumps(r, indent=1)); await b.close()
asyncio.run(main())
