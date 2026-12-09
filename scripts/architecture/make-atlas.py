"""Original AE Studio architectural texture atlas, deterministic (Pillow + numpy)."""
from pathlib import Path
import numpy as np
from PIL import Image,ImageFilter
N=256
rng=np.random.default_rng(4917)
y,x=np.mgrid[0:N,0:N]/N

def noise(n):
    return np.asarray(Image.fromarray(np.uint8(rng.random((n,n))*255)).resize((N,N),Image.Resampling.BICUBIC))/255-.5

def tex(base,grain,variation=0):
    result=np.zeros((N,N,3),dtype=np.float64)
    for i,b in enumerate(base):result[:,:,i]=b+grain+variation*noise(7)
    return Image.fromarray(np.uint8(np.clip(result,0,255)))

fine=noise(128); coarse=noise(12); medium=noise(42)
woodwave=np.sin(2*np.pi*(x*18+1.1*noise(5)+.18*np.sin(y*6)))
# Long wood grain; knots and irregular hairline streaks are represented by warped fibers.
wood=tex([222,211,193],12*woodwave+17*noise(28)+26*coarse+15*fine,6)
plaster=tex([235,229,218],28*coarse+18*medium+22*fine+8*noise(6),7)
stone=tex([222,221,212],44*coarse+38*medium+33*fine+12*noise(6),5)
roof=tex([217,214,205],18*noise(9)+20*noise(32)+14*fine+10*np.sin(2*np.pi*(x*6+noise(8)))+9*y,4)
copper=tex([224,232,219],44*noise(7)+25*medium+14*fine+9*np.sin(2*np.pi*x*4),7)
# Reflected sky gradient on opaque panes (not dynamic glass reflection).
edge=np.minimum(np.minimum(x,1-x),np.minimum(y,1-y));glass=tex([224,230,224],-55*y+16*np.sin((x+y*.45)*np.pi)+15*np.exp(-((x+y*.5-.42)/.042)**2)-45*np.maximum(0,.12-edge)/.12,2)
iron=tex([208,204,196],27*noise(9)+20*medium+23*fine,4)
moss=tex([190,212,163],55*noise(14)+48*noise(39)+23*fine,8)
atlas=Image.new('RGB',(N*4,N*2))
for i,im in enumerate([wood,plaster,stone,roof,copper,glass,iron,moss]):
    atlas.paste(im,((i%4)*N,(i//4)*N))
out=Path(__file__).resolve().parents[2]/'public/woodland/architecture';out.mkdir(parents=True,exist_ok=True)
atlas.save(out/'landmarks.jpg',quality=91,subsampling=0,optimize=True)
# Separate linear-data bump map; isolate the tile borders to avoid atlas bleed.
bump=Image.new('L',atlas.size)
for i,im in enumerate([wood,plaster,stone,roof,copper,glass,iron,moss]):
    a=np.asarray(im.convert('L'),dtype=float);h=np.clip(128+(a-a.mean())*1.65,0,255).astype('uint8')
    if i==5:h[:]=128
    bump.paste(Image.fromarray(h),((i%4)*N,(i//4)*N))
bump.save(out/'landmarks-bump.jpg',quality=90,optimize=True)
