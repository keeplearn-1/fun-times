import os
os.chdir(os.path.dirname(os.path.abspath(__file__)))
import subprocess,base64,re,glob,os
from fontTools.ttLib import TTFont
from fontTools import subset
from fontTools.merge import Merger
subprocess.run('npx esbuild src/main.js --bundle --minify --format=iife --target=es2020 --outfile=out.js --log-level=warning',shell=True,check=True)
pg=open('src/page.html',encoding='utf8').read();s=set(pg+open('src/main.js',encoding='utf8').read());key=''.join(sorted(c for c in s if ord(c)>0x2e80))+'0123456789 WASD'
if not os.path.exists('font.txt') or open('font.txt').read()!=key:
    need=set(key);out=[]
    for f in sorted(glob.glob('node_modules/@fontsource/noto-serif-sc/files/noto-serif-sc-*-500-normal.woff2')):
        t=TTFont(f);h=need&{chr(c) for c in t.getBestCmap()}
        if not h:continue
        need-=h;o=subset.Options();o.layout_features=[];x=subset.Subsetter(o);x.populate(text=''.join(h));x.subset(t)
        for k in('vhea','vmtx','VORG','GSUB','GPOS','GDEF','BASE','STAT'):
            if k in t:del t[k]
        t.flavor=None;p=f'/tmp/ps{len(out)}.ttf';t.save(p);out.append(p)
    m=Merger().merge(out);m.flavor='woff2';m.save('pup.woff2');open('font.txt','w').write(key);print('font missing',need)
js=open('out.js',encoding='utf8').read().replace('</script','<\\/script')
h=pg.replace('__FONT__',base64.b64encode(open('pup.woff2','rb').read()).decode()).replace('__DATA__',open('scene-data.js').read()).replace('__JS__',js)
open('index.html','w',encoding='utf8').write(h);print('html',len(h)>>20,'MB')
