"""Original deterministic woodland textures. Requires Pillow and numpy, only for regeneration."""
from pathlib import Path
import math, random
import numpy as np
from PIL import Image, ImageDraw
OUT=Path(__file__).resolve().parents[2]/'public/woodland/forest'
OUT.mkdir(parents=True,exist_ok=True)
N=512; S=2

def leaf_atlas(pine=False):
    rng=random.Random(912 if pine else 678)
    # Paint on an alpha layer; keep transparent texels green to limit mip halos.
    image=Image.new('RGBA',(N*S,N*S),(46,80,33,0)); d=ImageDraw.Draw(image)
    def line(points,fill,width): d.line([(round(x*S),round(y*S)) for x,y in points], fill=fill,width=max(1,round(width*S)))
    def poly(points,fill): d.polygon([(round(x*S),round(y*S)) for x,y in points], fill=fill)
    def leaf(x,y,a,l,w):
        dx,dy=math.cos(a),math.sin(a); px,py=-dy,dx
        points=[]
        for side in (1,-1):
            for k in (range(9) if side==1 else range(8,-1,-1)):
                t=k/8; bulge=math.sin(math.pi*t)**.83*w*(1 if k%2==0 else .87)
                points.append((x+dx*l*t+px*bulge*side,y+dy*l*t+py*bulge*side))
        v=rng.uniform(.80,1.22); c=(int(69*v),int(106*v),int(37*v),255)
        poly(points,c)
        poly([points[0],points[2],points[4],points[6],points[8]],(int(c[0]*.82),int(c[1]*.87),int(c[2]*.80),255))
        line([(x,y),(x+dx*l*.84,y+dy*l*.84)],(int(c[0]*1.17),int(c[1]*1.14),int(c[2]*1.07),255),.8)
    # A branchlet, with secondary sprays in alternating directions.
    root=(256,474); top=(247,34)
    line([root,(251,310),(266,174),top],(91,66,42,255),5 if pine else 4)
    if pine:
        for i in range(11):
            t=(i+1)/13; y=456-407*t; x=254+math.sin(i*.8)*9
            for side in [-1,1]:
                length=(170*(1-t*.75)+rng.uniform(-12,12)); end=(x+side*length,y-36-rng.uniform(4,30));
                line([(x,y),end],(88,76,44,255),2.2)
                for j in range(19):
                    u=(j+.5)/20; bx=x+(end[0]-x)*u; by=y+(end[1]-y)*u
                    for k in [-1,1]:
                        for q in range(2):
                            nx=bx+side*(8+rng.random()*15); ny=by+k*(13+rng.random()*26)*(1-u*.42)-rng.uniform(0,9)
                            c=rng.choice([(44,79,44,255),(55,96,48,255),(71,115,56,255),(90,127,65,255)])
                            line([(bx,by),(nx,ny)],c,rng.uniform(1.7,2.8))
    else:
        for i in range(8):
            t=(i+1)/10; y=457-400*t; x=253+10*math.sin(i*1.25)
            for side in [-1,1]:
                length=(155*(1-t*.58)+rng.uniform(-15,15)); a=(math.pi if side<0 else 0)-side*(.35+rng.random()*.22)
                ex=x+math.cos(a)*length; ey=y+math.sin(a)*length
                line([(x,y),(ex,ey)],(99,76,43,255),2.0)
                for j in range(5):
                    u=(j+.4)/5; bx=x+(ex-x)*u; by=y+(ey-y)*u
                    for k in [-1,1]:
                        la=a+k*(.52+rng.random()*.65)
                        leaf(bx,by,la,rng.uniform(39,65)*(1-t*.25),rng.uniform(8,15))
                leaf(ex,ey,a,rng.uniform(33,50),rng.uniform(8,13))
        for i in range(6):
            y=410-i*62; leaf(254,y,-math.pi/2+rng.uniform(-.8,.8),rng.uniform(44,68),rng.uniform(10,14))
    image=image.resize((N,N),Image.Resampling.LANCZOS)
    # Replace fully transparent RGB with neighboring leaf-like colors, not black.
    a=np.array(image); transparent=a[:,:,3]==0; a[transparent,:3]=(53,86,39) if pine else (67,101,40)
    return Image.fromarray(a)

for name,pine in [('broadleaf',False),('needles',True)]:
    leaf_atlas(pine).save(OUT/(name+'.png'),optimize=True)
# Seamless bark, with periodic longitudinal fissures and fine grain.
y,x=np.mgrid[0:N,0:N]/N; tau=math.tau
rng=np.random.default_rng(72)
warp=.13*np.sin(tau*(y*2+x*3))+.09*np.sin(tau*(y*5-x*2))
long=np.sin(tau*(x*23+warp)); cracks=np.maximum(0,long)**11
ridge=.55*np.sin(tau*(x*43+warp*.9))+.25*np.sin(tau*(x*87-y*2))
noise=rng.normal(0,.065,(N,N)); grain=1+.12*ridge-.42*cracks+.11*np.sin(tau*(x*4+y))+noise
for name,col in [('bark',(109,83,59)),('birch',(181,168,139))]:
    rgb=np.clip(grain[:,:,None]*np.array(col),0,255)
    if name=='birch':
        marks=(np.sin(tau*(y*29+.13*np.sin(tau*x*3)))>.84)&(np.sin(tau*(x*5+y*2))>.38)
        rgb[marks]*=.44
    Image.fromarray(rgb.astype('uint8')).save(OUT/(name+'.jpg'),quality=88,subsampling=0)
