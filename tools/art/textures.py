# python tools/art/textures.py <dir with sky.raw> <assets dir>
# seamless concrete: R mottling, G roughness, B aggregate/pits; plus a normal map. Also the sky jpeg.
import sys, os, numpy as np; from PIL import Image; from scipy.ndimage import gaussian_filter
rng=np.random.default_rng(5); n=1024
def band(s,seed=None): a=gaussian_filter(rng.standard_normal((n,n)),s,mode='wrap'); return (a-a.mean())/a.std()
cloud=sum(band(s)*w for s,w in [(90,.5),(40,.34),(16,.22),(6,.12)]); cloud/=cloud.std()
trowel=gaussian_filter(rng.standard_normal((n,n)),(1.2,38),mode='wrap'); trowel/=trowel.std(); t2=gaussian_filter(rng.standard_normal((n,n)),(30,1.4),mode='wrap'); t2/=t2.std()
grain=band(.7); pits=np.clip(band(1.6)-2.75,0,1)*1.6; pits=gaussian_filter(pits,.7,mode='wrap')
R=np.clip(.5+.13*cloud+.008*trowel+.006*t2+.022*grain-.30*pits,0,1); G=np.clip(.5+.12*cloud+.015*trowel+.012*t2+.04*grain+.3*pits,0,1); B=np.clip(.5+.16*grain-.5*pits,0,1)
out=sys.argv[2]+'/'; os.makedirs(out,exist_ok=True)
Image.fromarray((np.dstack([R,G,B])*255).astype(np.uint8)).save(out+'concrete.jpg',quality=86)
h=.03*trowel+.10*band(5)+.10*grain*.35-1.5*pits; gx=np.roll(h,-1,1)-np.roll(h,1,1); gy=np.roll(h,-1,0)-np.roll(h,1,0); N=np.dstack([-gx*1.6,-gy*1.6,np.ones_like(h)]); N/=np.linalg.norm(N,axis=2,keepdims=True)
Image.fromarray(((N*.5+.5)*255).astype(np.uint8)).save(out+'concrete_n.jpg',quality=88)
d=sys.argv[1]+'/'; a=np.fromfile(d+'sky.raw',np.float32).reshape(2048,4096,3)
# stored as c/(c+1) so highlights survive; the game undoes it
e=np.clip(a/(a+1.),0,1)**(1/2.2); Image.fromarray((e[:1100]*255+rng.random((1100,4096,1))*.9).clip(0,255).astype(np.uint8)).save(out+'sky.jpg',quality=88)
