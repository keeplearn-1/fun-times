import sys,json
import os
from playwright.sync_api import sync_playwright as P
# 用法: shot.py 名字=JS ...
W,H=map(int,(sys.argv[1]).split('x'))
with P() as p:
    b=p.chromium.launch(args=['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader','--ignore-gpu-blocklist']);g=b.new_page(viewport=dict(width=W,height=H));g.set_default_timeout(280000)
    g.on('console',lambda m:'GPU stall' in m.text or print('C',m.text[:1500]));g.on('pageerror',lambda e:print('E',str(e)[:800],(e.stack or '')[:300]))
    g.add_init_script('window.__hold=1');g.goto('file://'+os.path.abspath(os.path.join(os.path.dirname(__file__),'..','index.html'))+'?q=2')
    g.wait_for_selector('body.ready',timeout=280000);g.wait_for_timeout(1900)
    for a in sys.argv[2:]:
        n,js=a.split('=',1);r=g.evaluate('()=>{'+js+';const t=performance.now();game.draw();return JSON.stringify(game.info)+" "+Math.round(performance.now()-t)+"ms"}');g.wait_for_timeout(250);g.screenshot(path=f'/tmp/{n}.png',timeout=280000);print(n,r)
