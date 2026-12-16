# Bouwt ../index.html uit de bronbestanden:  python3 src/build.py
import os
D=os.path.dirname(os.path.abspath(__file__))
sh=open(os.path.join(D,'shell.html'),encoding='utf-8').read()
man=open(os.path.join(D,'manifest.json'),encoding='utf-8').read()
js='\n'.join(open(os.path.join(D,f),encoding='utf-8').read() for f in ['assets.js','sim.js','ai.js','render.js','ui.js','net.js','main.js'])
out=sh.replace('/*MANIFEST*/',man).replace('/*GAME*/','const LOCAL=true,HOSTIP=window.__HOSTIP||"";\n'+js)
out=out.replace('<script src="https://cdnjs.cloudflare.com/ajax/libs/jszip/3.10.1/jszip.min.js"></script>','<script src="/hostip.js"></script>')
open(os.path.join(D,'..','index.html'),'w',encoding='utf-8').write(out);print('index.html gebouwd')
