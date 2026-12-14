import sys,os
from PIL import Image
root=sys.argv[1];tot=0;trim=0;n=0
for dp,dn,fn in os.walk(root):
    for f in fn:
        if f.endswith('.png'):
            im=Image.open(os.path.join(dp,f));w,h=im.size;tot+=w*h;n+=1
            if im.mode!='RGBA':im=im.convert('RGBA')
            bb=im.getchannel('A').getbbox()
            if bb:trim+=(bb[2]-bb[0])*(bb[3]-bb[1])
print(n,'frames','full MPx',tot/1e6,'trimmed MPx',trim/1e6)
