import asyncio,base64,os,json
from playwright.async_api import async_playwright
async def main():
    async with async_playwright() as p:
        b=await p.chromium.launch(); q=await b.new_page(); q.on('pageerror',lambda e:print('ERR',e)); await q.goto('file://'+os.path.abspath('noms.html')); r=await q.evaluate('go()'); os.makedirs('noms',exist_ok=True)
        for i,(w,h,n,m) in enumerate(r):
            for k,u in (('c',n),('m',m)): open(f'noms/{k}{i}.webp','wb').write(base64.b64decode(u.split(',')[1]))
        print(json.dumps([[w,h] for w,h,_,_ in r])); await b.close()
asyncio.run(main())
