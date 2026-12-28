# Sculpts the rider as smooth blended volumes, then meshes, thins and shades them.
# python tools/art/rider.py assets/rider.bin
import sys, json, numpy as np, bpy
from skimage.measure import marching_cubes
V=np.array; ln=lambda a: np.sqrt((a*a).sum(-1))
def ell(p,c,r): q=(p-V(c))/V(r); k=ln(q); return (k-1)*min(r)*np.where(k>1e-6,1,1)
def cap(p,a,b,ra,rb=None): a=V(a,float);b=V(b,float);rb=ra if rb is None else rb; ab=b-a; t=np.clip(((p-a)@ab)/(ab@ab),0,1); return ln(p-a-t[...,None]*ab)-(ra+(rb-ra)*t)
def sm(a,b,k): h=np.clip(.5+.5*(b-a)/k,0,1); return b+(a-b)*h-k*h*(1-h)
def rbox(p,c,h,r): q=np.abs(p-V(c))-V(h)+r; return ln(np.maximum(q,0))+np.minimum(q.max(-1),0)-r
hexc=lambda s: (V([int(s[i:i+2],16) for i in (0,2,4)])/255.)**2.2
FUR,FACE,CREAM,CORAL,MUST,DARK,PALM=map(hexc,['37406b','e2b48c','fff1dc','f0553a','f5b02e','1b2036','c98f6b'])
blend=lambda a,b,t: a+(b-a)*np.clip(t,0,1)[...,None]
# ---- head: eyes at the origin line, face to -z
def head(p):
    d=ell(p,(0,.012,.035),(.118,.128,.128)); d=sm(d,ell(p,(0,-.058,-.055),(.074,.05,.062)),.045); d=sm(d,cap(p,(-.052,.03,-.068),(.052,.03,-.068),.026),.03)
    q=p.copy(); q[...,0]=np.abs(q[...,0]); d=sm(d,ell(q,(.122,-.01,.03),(.022,.036,.03)),.014); d=np.maximum(d,-ell(q,(.139,-.01,.018),(.014,.022,.018)))
    d=np.maximum(d,-(ell(q,(.041,.006,-.098),(.027,.03,.02)))) ; d=np.maximum(d,-cap(p,(-.03,-.078,-.112),(.03,-.078,-.112),.0045)); return np.maximum(d,-ell(q,(.013,-.042,-.116),(.006,.005,.008)))
def headc(p):
    q=p.copy(); q[:,0]=np.abs(q[:,0]); f=np.minimum(ell(p,(0,-.058,-.07),(.09,.062,.075)),ell(q,(.042,.006,-.1),(.052,.044,.07))); c=blend(np.tile(FUR,(len(p),1)),FACE,.5-f/.008); e=ell(q,(.14,-.01,.018),(.02,.03,.024)); c=blend(c,FACE*.8,.5-e/.006); m=cap(p,(-.03,-.078,-.112),(.03,-.078,-.112),.006); return blend(c,FACE*.25,.5-m/.003)
def helmet(p):
    o=ell(p,(0,.03,.04),(.142,.146,.152)); i=ell(p,(0,.024,.04),(.128,.132,.138)); cut=.052-p[...,1]-.32*np.maximum(p[...,2]-.03,0)*1.1; d=np.maximum(np.maximum(o,-i),cut)
    lip=np.abs(cut)-.007; d=sm(d,np.maximum(np.maximum(ell(p,(0,.03,.04),(.149,.152,.159)),-i),lip),.004)
    q=p.copy(); q[...,0]=np.abs(q[...,0]);
    for x,z in [(.034,-.02),(.034,.055),(.085,.02)]: d=np.maximum(d,-cap(q,(x,.1,z),(x*1.1,.24,z*1.1-.0),.0105))
    return d
def helmc(p):
    c=np.tile(CORAL,(len(p),1)); cut=.052-p[:,1]-.352*np.maximum(p[:,2]-.03,0); c=blend(c,DARK,.5+(cut+.007)/.003); x=np.abs(p[:,0]); c=blend(c,CREAM,(.5-(x-.013)/.0025)*(cut<-.009)); i=ell(p,(0,.024,.04),(.1295,.1335,.1395)); return blend(c,DARK,.5-i/.002)
# ---- body: neck at the origin, hangs down to a soft point. No legs
def body(p):
    d=ell(p,(0,-.12,.012),(.182,.142,.13)); d=sm(d,ell(p,(0,-.27,.012),(.142,.15,.112)),.07); d=sm(d,cap(p,(0,.03,.0),(0,-.06,.01),.068,.09),.05); q=p.copy(); q[...,0]=np.abs(q[...,0]); d=sm(d,ell(q,(.155,-.066,.012),(.082,.078,.08)),.06); d=sm(d,ell(q,(.07,-.12,-.095),(.074,.062,.036)),.05); return d
def bodyc(p):
    c=np.tile(FUR,(len(p),1)); x=np.abs(p[:,0]); y=p[:,1]; hem=-.292+.012*np.cos(p[:,0]*9); vest=np.maximum(y-(-.012-.55*np.maximum(.075-x,0)*(p[:,2]<0)-.12*np.maximum(.075-x,0)),hem-y); vest=np.maximum(vest,x-.163-.12*np.clip(-y-.09,0,.1)); c=blend(c,MUST,.5-vest/.004); rib=np.abs(vest+.007)-.0045; c=blend(c,CREAM,(.5-rib/.002)*(vest<.004))
    s=np.maximum(np.abs(y+.185)-.019,vest+.0); c=blend(c,CORAL,.5-s/.003); s2=np.maximum(np.abs(y+.225)-.008,vest); return blend(c,CREAM,.5-s2/.003)
# ---- right hand, palm down on y=0, fingers to -z, wrist at (0,.05,.085)
FING=[(-.041,.074,-.12),(-.0145,.088,-.03),(.0125,.083,.05),(.038,.064,.16)]
def hand(p):
    d=rbox(p,(0,.027,.012),(.054,.026,.056),.024); d=sm(d,ell(p,(0,.034,.005),(.05,.026,.052)),.02); d=sm(d,cap(p,(0,.043,.05),(0,.05,.1),.034,.036),.03)
    for x,l,a in FING: d=sm(d,cap(p,(x,.024,-.036),(x+a*l,.019,-.052-l),.0185,.0155),.012)
    return sm(d,cap(sm_pt(p),(-.045,.026,.02),(-.092,.018,-.034),.0205,.0165),.018)
sm_pt=lambda p:p
def handc(p):
    c=np.tile(FACE*.92,(len(p),1)); back=p[:,1]-.02; gl=np.maximum(-p[:,2]-.058,0)*0; g=np.maximum(-(p[:,2]+.062),-1); isf=np.where((p[:,0]<-.058)&(p[:,2]<.03),p[:,2]*-1+.0,-(p[:,2]+.06)); g=np.where((p[:,0]<-.06)&(p[:,2]<.03),.5+(-.004-p[:,2]*-1)*0+((p[:,2]+.012)/.003),.5+(p[:,2]+.064)/.003); c=blend(c,FUR*1.25,g); c=blend(c,CORAL,(p[:,2]-.064)/.003+.5); return blend(c,CREAM,.5-(np.abs(p[:,2]-.064)-.004)/.002)
def curl(p):  # wrap the fingers down and round, for gripping an edge
    q=p.copy(); f=(p[:,2]<-.036)&(p[:,0]>-.066); z=np.maximum(-p[:,2]-.036,0); R=.044; a=z/R*1.05; a=np.minimum(a,2.55); h=p[:,1]-.0-.0; pivY=-R+.004
    rr=R+h; y2=pivY+rr*np.cos(a); z2=-.036-rr*np.sin(a); q[:,1]=np.where(f,y2,p[:,1]); q[:,2]=np.where(f,z2,p[:,2])
    t=np.clip((-.05-p[:,0])/.05,0,1); q[:,1]-=t*t*.045; q[:,0]+=t*t*.018; return q
def build(name,f,col,lo,hi,h,tris):
    g=[np.arange(lo[i],hi[i]+h,h) for i in range(3)]; P=np.stack(np.meshgrid(*g,indexing='ij'),-1); D=f(P); v,t,_,_=marching_cubes(D,0,spacing=(h,)*3); v+=V(lo)
    me=bpy.data.meshes.new(name); me.from_pydata(v.tolist(),[],t[:,::-1].tolist()); o=bpy.data.objects.new(name,me); bpy.context.collection.objects.link(o); m=o.modifiers.new('d','DECIMATE'); m.ratio=min(1,tris/len(t)); dg=bpy.context.evaluated_depsgraph_get(); e=o.evaluated_get(dg).to_mesh(); e.calc_loop_triangles()
    v=np.empty(len(e.vertices)*3); e.vertices.foreach_get('co',v); v=v.reshape(-1,3); t=np.empty(len(e.loop_triangles)*3,int); e.loop_triangles.foreach_get('vertices',t); t=t.reshape(-1,3)
    grad=lambda p,e=.0012: np.stack([f(p+V(d)*e)-f(p-V(d)*e) for d in np.eye(3)],-1); n=grad(v); n/=ln(n)[:,None]+1e-9; v-=n*f(v)[:,None]*.9
    fn=np.cross(v[t[:,1]]-v[t[:,0]],v[t[:,2]]-v[t[:,0]]); 
    if (fn*n[t[:,0]]).sum()<0: t=t[:,::-1]
    ao=np.ones(len(v)); 
    for s,w in [(.01,1),(.022,.8),(.05,.6)]: ao-=w*np.clip(s-f(v+n*s),0,s)/s*.42
    return dict(name=name,v=v,n=n,c=col(v),ao=np.clip(ao,.25,1),t=t)
parts=[build('head',head,headc,(-.16,-.14,-.15),(.16,.16,.18),.0036,5200),build('helmet',helmet,helmc,(-.17,-.05,-.14),(.17,.2,.22),.0036,6500),build('body',body,bodyc,(-.27,-.45,-.17),(.27,.13,.17),.0055,5200),build('hand',hand,handc,(-.13,-.02,-.17),(.08,.1,.15),.003,4200)]
h=parts[-1]; m=curl(h['v']); fn=np.zeros_like(m); t=h['t']; k=np.cross(m[t[:,1]]-m[t[:,0]],m[t[:,2]]-m[t[:,0]]); [np.add.at(fn,t[:,i],k) for i in range(3)]; h['m']=m; h['mn']=fn/(ln(fn)[:,None]+1e-12)
meta=[]; blob=b''
def put(a):
    global blob
    while len(blob)%4: blob+=b'\0'
    o=len(blob); blob+=a.tobytes(); return o
for p in parts:
    q=lambda a:np.round(a/.5*32767).astype('<i2'); s=lambda a:np.round(np.clip(a,-1,1)*127).astype('i1'); c4=np.round(np.clip(np.c_[p['c']**(1/2.2),p['ao']],0,1)*255).astype('u1'); d=dict(name=p['name'],verts=len(p['v']),tris=len(p['t']),pos=put(np.c_[q(p['v']),np.zeros(len(p['v']),'<i2')].astype('<i2')),nor=put(np.c_[s(p['n']),np.zeros(len(p['v']),'i1')].astype('i1')),col=put(c4),idx=put(p['t'].astype('<u2')))
    if 'm' in p: d['mpos']=put(np.c_[q(p['m']),np.zeros(len(p['v']),'<i2')].astype('<i2')); d['mnor']=put(np.c_[s(p['mn']),np.zeros(len(p['v']),'i1')].astype('i1'))
    meta.append(d); print(p['name'],d['verts'],d['tris'])
j=json.dumps(meta).encode(); j+=b' '*(-(len(j)+4)%4); open(sys.argv[1],'wb').write(len(j).to_bytes(4,'little')+j+blob); print('bytes',len(j)+len(blob))
