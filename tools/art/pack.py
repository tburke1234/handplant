# python tools/art/pack.py <bake dir> assets : light maps -> small images the game can load. Stored as (E/12)^(1/2.2)
import sys, numpy as np; from PIL import Image; from scipy.ndimage import gaussian_filter
d,o=sys.argv[1],sys.argv[2]; W,H=map(int,open(d+'/size.txt').read().split()); p=np.fromfile(d+'/plan.f32',np.float32).reshape(H,W,3); s=np.fromfile(d+'/sun.u8',np.uint8).reshape(H*3//2,W*3//2)
# places hidden under something solid borrow the light next to them
from scipy.ndimage import distance_transform_edt
hid=p[...,0]<0; j,i=distance_transform_edt(hid,return_distances=False,return_indices=True); p=np.maximum(p[j,i],1e-4)
# edge-keeping smooth: average neighbours whose light is similar
L=np.log(p); g=np.dstack([gaussian_filter(L[...,c],1.6) for c in range(3)]); out=np.zeros_like(p); wt=np.zeros((H,W,1)); R=4
for y in range(-R,R+1):
    for x in range(-R,R+1):
        k=np.exp(-(x*x+y*y)/7.); q=np.roll(np.roll(g,y,0),x,1); r=np.roll(np.roll(p,y,0),x,1); w=(k*np.exp(-((q-g)**2).sum(2)/.03))[...,None]; out+=r*w; wt+=w
e=lambda a:(np.clip(a/12.,0,1)**(1/2.2)*255+.5).astype(np.uint8)
Image.fromarray(e(out/wt)).save(o+'/light.jpg',quality=93,subsampling=0); f=s.astype(np.float32)/255; a=gaussian_filter(f,.7); b=gaussian_filter(f,2.4); m=gaussian_filter(((b>.04)&(b<.96)&(np.abs(a-b)<.22)).astype(np.float32),1.); f=a+(b-a)*m   # soft edges get smoothed, crisp ones stay
Image.fromarray((np.clip(f,0,1)*255+.5).astype(np.uint8)).save(o+'/sun.jpg',quality=92)
v=np.fromfile(d+'/verts.out.f32',np.float32).reshape(-1,4); np.c_[e(v[:,:3]),(np.clip(v[:,3],0,1)*255+.5).astype(np.uint8)].astype('u1').tofile(o+'/light.bin'); print(len(v))
