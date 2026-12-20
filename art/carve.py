# Pixel profiles. Coordinates centred across X, Y from ground, Z toward nose.
import numpy as np, sys,json
from PIL import Image
palette='171938 6e2033 c51d32 ff3b36 ff7361 fff5d5 c1dbed ffbc83 e4784d 93512a 4d2630 e79537 ffd24e fff098 193773 386dba 94c6ff 51518d 433267 8c50ae 48dfea'.split()
parts=[]
def rig():parts.append([])
def block(x,y,z,w,h,d,c,r=False):
 # aligned top, side, front and back masks, cropped to each joint
 a,b,e=[(np.arange(n)+.5)*2/n-1 for n in (w,h,d)]
 def mask(i,j):return (i[:,None]**2+j**2<=1.055) if r else np.ones((len(i),len(j)),bool)
 parts[-1].append((x-w//2,y,z-d//2,w,h,d,c,mask(a,e),mask(b,e),mask(b,a),mask(b,-a[::-1])))
def ball(*a):block(*a,True)
palette += '075258 009577 62df8f 34203b fffff5 93b4db ff9a40 741942 074367 f18375 773944 2bbdb7 bdf8ff'.split()
# The courier holds a gold crossbar attached to swept runners.
def courier(elf):
 rig()
 trim=22 if elf else 2
 for s in [-1,1]:
  if not elf:
   block(s*6,0,0,2,2,28,1)
   block(s*6,1,1,2,1,28,11)
   block(s*6,2,14,2,2,4,12)
   block(s*6,4,16,2,2,3,12)
   block(s*6,6,17,2,1,2,13)
   for u in [-1,1]:block(s*6,2,u*8,2,3,3,2)
   block(s*6,2,-13,2,2,3,11)
  else:
   block(s*6,1,0,2,3,22,21)
   block(0,0,s*12,11,4,4,11)
   block(0,1,s*14,9,3,2,12)
 block(0,3,0,16,3,23,11 if elf else 1)
 block(0,4,0,17,2,24,12)
 block(0,5,0,16,1,23,27 if elf else 2)
 block(0,5,0,3,2,25,2 if elf else 12)
 if elf:block(0,4,1,18,3,3,2)
 for s in [-1,1]:
  block(s*7,6,0,2,2,22,trim)
  block(s*7,7,0,2,1,19,13)
  for z in [-8,0,8]:block(s*8,5,z,2,1,2,13)
  if not elf:
   block(s*7,8,10,2,6,2,11)
   block(s*7,8,9,2,5,1,10)
   block(s*6,13,10,2,1,2,12)
   block(s*6,4,-13,3,3,2,11)
   block(s*6,5,-14,2,2,1,3)
  block(s*3,6,5,5,5,8,14 if elf else 2)
  block(s*3,7,8,5,3,3,5)
  block(s*3,6,11,5,5,5,24)
  block(s*3,6,11,5,1,6,0)
  block(s*3,9,11,5,1,4,14)
  block(s*3,10,10,4,1,4,15)
 block(0,7,0,13,10,11,trim)
 block(0,8,0,14,2,12,5)
 block(0,11,0,14,2,12,0)
 block(0,11,6,4,2,1,12)
 for s in [-1,1]:
  block(s*7,13,2,5,5,6,22 if elf else 3)
  block(s*8,13,6,4,4,4,5)
  block(s*8,11,9,4,5,4,3 if elf else 14)
  block(s*6,13,9,2,2,3,2 if elf else 15)
  block(s*8,15,10,3,1,2,4 if elf else 16)
 if not elf:block(0,12,10,15,1,1,12)
 # sculpted windburnt face, curls and down-filled fur
 block(0,17,1,15,10,13,7)
 block(0,18,-4,16,8,7,9 if elf else 6)
 block(0,18,7,13,8,3,7)
 for s in [-1,1]:
  block(s*7,18,0,3,7,12,9 if elf else 6)
  block(s*7,19,5,2,6,3,11 if elf else 5)
  block(s*5,18,8,3,2,2,30)
  if elf:
   block(s*9,20,2,4,4,4,7);block(s*11,22,1,2,3,3,7)
   block(s*10,21,4,2,1,1,30);block(s*9,19,4,2,2,2,12)
  else:
   block(s*7,17,6,3,3,4,5)
   block(s*6,15,7,3,3,4,6)
 if not elf:
  block(0,13,8,10,5,4,6);block(0,14,9,11,4,3,5)
  block(0,12,8,7,3,4,5);block(0,11,8,3,2,4,25)
  block(0,16,10,4,2,3,10)
  for s in [-1,1]:
   block(s*3,17,10,5,2,5,25);block(s*5,16,10,3,2,4,25)
   block(s*3,13,11,2,3,2,25)
 else:
  block(0,16,1,16,3,14,2);block(0,17,1,17,1,15,3)
  block(0,18,9,4,1,1,10);block(0,18,10,2,1,1,5)
 block(0,19,10,4,2,4,8);block(0,20,11,3,1,2,7)
 # aviator goggles. Reflected peaks and a line of light over the lens.
 block(0,21,0,18,3,13,0)
 block(0,21,-7,15,3,2,14);block(0,21,-8,5,3,1,11)
 block(0,22,-9,3,1,1,12);block(0,22,9,4,2,3,12)
 for s in [-1,1]:
  block(s*8,21,3,3,3,4,12)
  block(s*4,20,8,7,6,5,0)
  block(s*4,21,10,7,5,2,12)
  block(s*4,20,11,5,5,2,29)
  block(s*4,22,12,5,3,1,15)
  block(s*4,23,12,5,2,1,32 if elf else 20)
  block(s*4+1,23,12,1,2,1,33);block(s*4,22,12,1,1,1,25)
  block(s*4-1,21,12,1,1,1,16)
  block(s*4,25,11,4,1,1,13)
 # Hat with a long turned tip, gathered brim, and a holly sprig.
 cap=22 if elf else 3
 dark=21 if elf else 2
 block(0,25,0,18,3,16,21 if elf else 6)
 block(0,26,0,19,2,15,23 if elf else 25)
 block(0,26,0,16,2,18,23 if elf else 25)
 if elf:
  block(0,28,0,16,1,15,12)
  for j in range(7):
   w=14-2*j
   block(-j//2,29+j,-j,w,1,w,cap if j<5 else dark)
  block(-4,34,-9,4,2,6,dark)
  ball(-4,31,-12,5,5,5,12)
  block(-4,31,-14,1,2,1,10)
 else:
  block(0,28,0,17,3,15,dark)
  block(0,29,0,15,3,14,cap)
  block(1,31,-1,13,2,11,cap)
  block(2,33,-3,11,1,9,cap)
  block(4,32,-6,9,2,6,dark)
  block(6,29,-9,6,4,4,dark)
  block(7,28,-11,4,4,4,cap)
  ball(8,24,-12,6,6,6,5)
  block(8,27,-13,4,3,4,25)
  block(-4,31,6,5,1,1,4)
  block(-5,30,7,3,1,1,4)
  for x,y in [(5,27),(8,28)]:block(x,y,8,3,2,3,22)
  block(7,26,9,3,2,2,2);block(7,27,10,2,1,1,3)
 rig()
 if elf:
  # candy-striped ribbon blowing off the board
  block(4,15,-8,5,3,6,3)
  for j,c in enumerate([5,3,2,5,3,2]):
   block(4,15+j//3,-11-2*j,5,2,2,c)
  for i in [2,4,6]:block(i,16,-22,1,2,2,3)
 else:
  # Two wrapped boxes project from a leather postbag
  block(-2,6,-10,14,11,10,9)
  block(-2,7,-10,16,8,10,11)
  block(-2,8,-11,14,6,10,11)
  block(-2,13,-10,16,3,11,27)
  block(-2,12,-16,13,1,1,12)
  block(-2,15,-10,16,2,12,10)
  block(-2,16,-10,16,1,12,12)
  for x in [-7,3]:
   block(x,7,-16,2,9,1,9);block(x,11,-17,2,2,1,13)
  for j,w in enumerate([1,3,5,3,1]):block(-2,8+j,-16,w,1,1,5)
  for x,y,z,c,r in [(-5,16,-11,15,13),(2,16,-12,22,3)]:
   h=7 if c==15 else 5
   block(x,y,z,6,h,6,c);block(x,y+h-2,z,7,2,7,c)
   block(x,y,z,2,h+1,8,r);block(x,y+h,z,7,1,2,r)
   for s in [-1,1]:block(x+s*2,y+h+1,z,2,1,2,r)
courier(False)
courier(True)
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
 # split ivory tips, warm ears, highlight under the eyes
 block(s*7,33,8,2,3,2,11);block(s*10,34,8,2,2,2,13)
 block(s*8,25,10,3,2,1,30);block(s*4,24,15,1,1,1,25)
 block(s*5,21,14,2,1,1,30)
 block(s*4,25,13,3,1,2,10)
 block(s*5,14,-2,2,2,12,2)
 for z in [-6,0,5]:
  block(s*6,13,z,2,2,2,12)
  block(s*6,12,z,1,1,1,10)
 block(s*3,12,-9,2,2,1,5)
 block(s*4,15,-7,1,1,1,5)
block(0,22,19,3,1,1,4)
block(0,17,16,4,1,3,10)
block(0,16,0,11,2,14,2)
block(0,17,-1,9,2,13,14)
block(0,15,-7,10,3,2,12)
block(0,15,-8,8,4,2,2)
for z,w in enumerate([1,3,7,3,1]):
 block(0,19,-3+z,w,1,1,13)
block(0,18,-9,10,3,4,2)
block(0,20,-13,10,2,4,3)
block(0,20,-15,10,2,2,5)
block(0,19,-17,10,2,2,2)
block(0,19,-14,3,3,9,12)
block(0,19,-17,3,2,2,11)
block(0,13,-11,4,5,5,5)
for s in [-1,1]:
 rig()
 for i in [-1,1]:
  block(i*3,2,s*6,3,8,4,9);block(i*3,0,s*6+1,4,3,5,10)
  block(i*3,3,s*6,3,2,4,5)
out=Image.new('RGB',(4*50,3*44),'white')
data=[]
for n,ids in enumerate([[0,1],[2,3],[4,5,6]]):
 pieces=set()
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
  pieces.update(map(tuple,np.argwhere(vox)))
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
 while pieces:
  todo=[pieces.pop()]; count=0
  while todo:
   y,x,z=todo.pop()
   count+=1
   for v in [(y-1,x,z),(y+1,x,z),(y,x-1,z),(y,x+1,z),(y,x,z-1),(y,x,z+1)]:
    if v in pieces:
     pieces.remove(v);todo.append(v)
  print('Rider',n,'connected voxels',count,'ending at',(x-24,y,z-24))
out.resize((1000,660),0).save('views.png')
if data:
 print(list(map(len,data)))
 open('data','w').write('const palette = ['+', '.join('0x'+c for c in palette)+']\nconst stacks = [\n'+',\n'.join('  '+json.dumps(v) for v in data)+'\n]\n')
