# Pixel profiles. Coordinates centred across X, Y from ground, Z toward nose.
import numpy as np, sys,json
from PIL import Image
palette='171938 6e2033 c51d32 ff3b36 ff7361 fff5d5 c1dbed ffbc83 e4784d 93512a 4d2630 e79537 ffd24e fff098 075258 009577 62df8f 51518d 433267 8c50ae 48dfea'.split()
parts=[]
def rig():parts.append([])
def block(x,y,z,w,h,d,c,r=False):
 # aligned top, side, front and back masks, cropped to each joint
 a,b,e=[(np.arange(n)+.5)*2/n-1 for n in (w,h,d)]
 def mask(i,j):return (i[:,None]**2+j**2<=1.055) if r else np.ones((len(i),len(j)),bool)
 parts[-1].append((x-w//2,y,z-d//2,w,h,d,c,mask(a,e),mask(b,e),mask(b,a),mask(b,-a[::-1])))
def ball(*a):block(*a,True)
def person(elf=False,gob=False):
 rig()
 coat,light,trim,face=(18,19,12,16) if gob else (14,15,12,7) if elf else (2,3,5,7)
 if not gob:
  for s in [-1,1]:
   block(s*5,0,0,2,2,24,10);block(s*5,1,12,2,3,3,11);block(s*5,3,14,2,2,2,12)
   block(s*5,2,0,2,2,16,1)
  block(0,3,0,14,3,21,2 if not elf else 11)
  block(0,5,0,15,1,22,12)
  block(0,4,0,3,3,22,3)
  if elf:block(0,5,0,15,2,3,3)
 for s in [-1,1]:
  block(s*3,6,5,5,4,9,coat);ball(s*3,6,10,5,5,5,0)
 ball(0,6,-1,14,12,12,coat)
 ball(0,7,-1,15,2,13,trim)
 block(0,10,-1,14,2,12,0);block(0,10,5,4,2,1,12)
 for s in [-1,1]:
  ball(s*7,11,2,4,5,8,light);block(s*7,11,6,4,4,2,trim);ball(s*7,10,8,4,4,4,14 if not elf else 2)
 ball(0,15,1,14,11,13,face)
 ball(0,15,-2,14,11,10,9 if elf else 6)
 if not elf:
  ball(0,13,6,13,7,6,5);ball(0,12,7,7,5,4,5)
 else:
  block(0,15,0,15,3,14,3)
 for s in [-1,1]:
  block(s*3,20,8,2,3,2,0);block(s*3,22,9,1,1,1,5);block(s*5,19,6,2,1,2,4)
  if elf:
   block(s*7,19,1,4,3,3,face);block(s*9,21,1,2,3,3,face)
  else:block(s*3,23,7,4,1,1,5)
 ball(0,18,8,4,3,4,8)
 if gob:
  block(0,21,6,14,3,3,0)
  for s in [-1,1]:block(s*3,21,8,4,2,2,12)
 block(0,23,0,16,3,15,trim)
 for i,w in enumerate([14,12,10,8,6,4]):block(i//2,26+i,1-i,w,1,w,light if i<4 else coat)
 block(3,29,-6,4,2,6,coat)
 ball(3,27,-10,5,5,5,trim)
 if not elf:
  rig();ball(-3,6,-9,13,11,10,11);block(-3,15,-9,7,2,6,1);ball(-3,17,-9,9,3,7,12)
  block(-3,10,-14,6,1,1,12);block(-3,9,-14,2,4,1,12)
 else:
  rig();block(4,15,-11,4,2,10,3);block(4,15,-13,4,2,2,12);block(4,14,-17,4,2,4,2)
person();person(True)
rig()
ball(0,7,0,11,11,20,9);ball(0,7,1,9,6,18,11);ball(0,11,-10,5,6,6,5)
ball(0,12,7,10,13,9,9);block(0,14,7,11,3,10,2)
block(0,11,12,4,4,3,12);block(0,11,14,2,1,1,0)
ball(0,18,9,13,10,11,11);ball(0,17,14,10,6,7,5);ball(0,20,17,6,4,5,3)
for s in [-1,1]:
 block(s*4,22,14,2,3,2,0);block(s*4,24,14,1,1,1,5)
 block(s*7,24,8,5,3,3,9);block(s*9,26,8,3,2,3,9)
 block(s*4,27,8,2,5,2,10);block(s*7,30,8,7,2,2,10)
 for i in [6,10]:block(s*i,32,8,2,3,2,10)
 block(s*6,15,6,2,2,3,12)
for s in [-1,1]:
 rig()
 for i in [-1,1]:block(i*3,2,s*6,3,8,4,9);block(i*3,0,s*6+1,4,3,5,10)
person(True,True)
rig()
ball(0,6,0,11,12,15,0);ball(0,6,4,10,10,10,5);ball(0,13,5,12,11,11,0)
block(0,15,12,8,3,7,11);block(0,17,12,9,2,8,12)
for i in [-1,1]:
 block(i*3,19,10,3,3,2,6);block(i*3,19,11,2,2,2,0)
 block(i*3,4,2,2,3,4,11);block(i*3,3,4,3,2,5,12)
block(0,8,-10,6,2,14,17)
for i in [-1,1]:
 rig();block(i*8,12,0,8,3,10,17);block(i*10,12,0,3,3,11,5);block(i*15,13,-2,8,2,8,0)
for k in [7,8]:print(k,len(parts[k]))
out=Image.new('RGB',(4*50,5*44),'white')
data=[]
for n,ids in enumerate([[0,1],[2,3],[4,5,6],[7,8],[9,10,11]]):
 for id in ids:
  vox=np.zeros((40,48,48),int)
  depths=depth if id!=ids[0] else np.full((50,200),-50);depth=depths
  for x,y,z,w,h,d,c,top,side,front,back in parts[id]:
   # render orthographic art into the source sheets
   for i,(mask,xx,yy) in enumerate([(top.T,x+24,z+22),(side[:,::-1],24-z-d,38-y-h),(front[:,::-1],24-x-w,38-y-h),(back,x+24,38-y-h)]):
    for v,u in zip(*np.where(mask if i==0 else mask[::-1])):
     px=50*i+xx+int(u);py=yy+int(v);near=[y+h,-x,z+d,-z][i]
     if near>=depths[py,px]:depths[py,px]=near;out.putpixel((50*i+xx+int(u),44*n+yy+int(v)),tuple(bytes.fromhex(palette[c])))
   if 'pack' in sys.argv:
    hull=top[None]&side[:,None]&front[:,:,None]&back[:,::-1,None]
    vox[y:y+h,x+24:x+24+w,z+24:z+24+d][hull]=c+1
  if 'pack' not in sys.argv:continue
  # merge identical runs between adjacent rows and slices
  stream=''
  for y,x,z in np.argwhere(vox):
   c=vox[y,x,z]
   if c==0:continue
   w=h=d=1
   while vox[y,x+w,z]==c:w+=1
   while np.all(vox[y,x:x+w,z+d]==c):d+=1
   while np.all(vox[y+h,x:x+w,z:z+d]==c):h+=1
   vox[y:y+h,x:x+w,z:z+d]=0
   stream+=''.join(chr(48+int(v)) for v in [x,y,z,w,h,d,c-1])
  data.append(stream)
out.resize((800,880),0).save('views.png')
if data:
 print(list(map(len,data)))
 open('data','w').write('const palette = ['+', '.join('0x'+c for c in palette)+']\nconst stacks = [\n'+',\n'.join('  '+json.dumps(v) for v in data)+'\n]\n')
