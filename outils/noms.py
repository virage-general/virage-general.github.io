import asyncio,base64,os
from playwright.async_api import async_playwright
async def main():
    async with async_playwright() as p:
        b=await p.chromium.launch(); q=await b.new_page(viewport={'width':1180,'height':900}); q.on('pageerror',lambda e:print('ERR',e)); await q.goto('file:///home/claude/noms/noms.html'); r=await q.evaluate('go()'); os.makedirs('noms',exist_ok=True)
        for i,u in enumerate(r): open(f'noms/n{i}.webp','wb').write(base64.b64decode(u.split(',')[1]))
        await q.wait_for_timeout(300); await q.screenshot(path='tout.png',full_page=True); await b.close()
asyncio.run(main())
