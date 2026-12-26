# Aperçus animés : un tour complet de chaque circuit, filmé image par image. python3 film.py v41 0 1 2…
import asyncio,subprocess,sys,base64,json,time,os
from playwright.async_api import async_playwright
V=sys.argv[1];L=[int(x) for x in sys.argv[2:-1]];MAX=int(sys.argv[-1]);PORT=8030+L[0];OUT='/home/claude/films2';os.makedirs(OUT,exist_ok=True)
async def main():
    srv=subprocess.Popen(['python3','-m','http.server',str(PORT),'-d','/home/claude/'+V],stdout=subprocess.DEVNULL,stderr=subprocess.DEVNULL); await asyncio.sleep(1)
    try:
      async with async_playwright() as p:
        b=await p.chromium.launch(args=['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader','--ignore-gpu-blocklist']); c=await b.new_context(viewport={'width':640,'height':448},has_touch=True,is_mobile=True); q=await c.new_page(); q.on('pageerror',lambda e:print('ERR',e)); await q.goto(f'http://localhost:{PORT}/'); await q.tap('#gSolo'); await q.wait_for_function('window.__vg&&__vg.W',timeout=60000)
        for i in L:
            T0=time.time()
            await q.evaluate("""async i=>{const v=__vg;window.__pause=1;if(window.__raf)window.requestAnimationFrame=window.__raf;await new Promise(r=>v.setTrack(i,1,r));await new Promise(r=>setTimeout(r,2500));window.__raf=window.__raf||requestAnimationFrame;window.requestAnimationFrame=()=>0;await new Promise(r=>setTimeout(r,120));v.S.ph='garage';v.S.bots=3;v.S.laps=9;for(const p of v.players.values()){p.c=0;p.m=0}v.depart();v.S.ph='race';v.S.t=9;v.S.cam=1;v.S.view=1;v.S.plan=.28;{const r=v.gl.getPixelRatio();v.gl.setSize(640/r,448/r,false)}
              for(const c of v.cars){c.bot=1;if(c.tag)c.tag.visible=false}const h=v.cars.find(c=>c.key==='x')||v.cars[v.cars.length-1];window.H=v.cars.find(c=>c.tag)||h;H.sk=1;
              window.pas=n=>{for(let k=0;k<n;k++){v.S.t+=1/120;v.step(1/120)}v.mix(1)};
              // mise en route : jusqu'au passage de la ligne
              for(let k=0;k<120*20&&H.prog<v.T.N*.02;k++)pas(1);v.views().length=0;window.P0=H.prog;const R=v.gl.render;v.gl.render=()=>{};for(let k=0;k<20;k++)v.render(.02);v.gl.render=R}""",i)
            ff=subprocess.Popen(['ffmpeg','-y','-loglevel','error','-f','image2pipe','-framerate','24','-c:v','mjpeg','-i','-','-vf','format=yuv420p','-c:v','libx264','-crf','14','-preset','veryfast',f'{OUT}/brut{i}.mp4'],stdin=subprocess.PIPE); K=[]
            n=0
            while n<MAX:
                r=await q.evaluate("""()=>{const o=[],k=[];for(let j=0;j<8;j++){pas(6);__vg.render(6/120);k.push((H.prog-P0)/__vg.T.N);o.push(document.getElementById('cv').toDataURL('image/jpeg',.93).split(',')[1])}return[o,k]}""")
                fin=0
                for d,k in zip(*r):
                    if k>=1: fin=1;break
                    ff.stdin.write(base64.b64decode(d));K.append(k);n+=1
                if fin: break
            ff.stdin.close();ff.wait();st=await q.evaluate("(P0%__vg.T.N)/__vg.T.N"); json.dump([st,K],open(f'{OUT}/k{i}.json','w')); print(i,n,'images',round(time.time()-T0),'s',flush=True)
        await b.close()
    finally: srv.kill()
asyncio.run(main())
