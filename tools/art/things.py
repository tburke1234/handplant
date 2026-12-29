# Sculpts the hand and the duck: smooth blended volumes, meshed, thinned and shaded.
# python tools/art/things.py hand assets/hand.bin     python tools/art/things.py duck assets/duck.bin
import sys, json, numpy as np, bpy
from skimage.measure import marching_cubes
A=lambda *v: np.array(v,np.float32); ln=lambda a: np.sqrt((a*a).sum(-1)); ss=lambda a,b,x: (lambda t:t*t*(3-2*t))(np.clip((x-a)/(b-a),0,1))
def ell(p,c,r): q=(p-A(*c))/A(*r); k=ln(q); g=ln(q/A(*r)); return k*(k-1)/np.maximum(g,1e-5)
def cap(p,a,b,ra,rb): a=A(*a);ab=A(*b)-a; t=np.clip(((p-a)@ab)/(ab@ab),0,1); return ln(p-a-t[...,None]*ab)-(ra+(rb-ra)*t)
def path(p,P,R): d=None; return [d:=cap(p,P[i],P[i+1],R[i],R[i+1]) if d is None else np.minimum(d,cap(p,P[i],P[i+1],R[i],R[i+1])) for i in range(len(P)-1)][-1]
def sm(a,b,k): h=np.clip(.5+.5*(b-a)/k,0,1); return b+(a-b)*h-k*h*(1-h)
def cut(a,b,k): return -sm(-a,b,k)
def rbox(p,c,h,r): q=np.abs(p-A(*c))-A(*h)+r; return ln(np.maximum(q,0))+np.minimum(q.max(-1),0)-r
def turn(p,c,ax,deg): # look at p as if the thing at c were turned
    ax=A(*ax)/ln(A(*ax)); r=p-A(*c); a=-np.radians(deg); return A(*c)+r*np.cos(a)+np.cross(ax,r)*np.sin(a)+ax*(r@ax)[...,None]*(1-np.cos(a))
hexc=lambda s: (np.array([int(s[i:i+2],16) for i in (0,2,4)],np.float32)/255.)**2.2
def both(p): q=p.copy(); q[...,0]=np.abs(q[...,0]); return q
def grad(f,p,e): n=np.stack([f(p+d*e)-f(p-d*e) for d in np.eye(3,dtype=np.float32)],-1); return n/(ln(n)[:,None]+1e-9)
def mesh(f,lo,hi,h,tris):
    g=[np.arange(lo[i],hi[i]+h,h,dtype=np.float32) for i in range(3)]; D=np.stack([f(np.stack(np.meshgrid(g[0][i:i+1],g[1],g[2],indexing='ij'),-1))[0] for i in range(len(g[0]))]); v,t,_,_=marching_cubes(D,0,spacing=(h,)*3); v=v+A(*lo)
    me=bpy.data.meshes.new('m'); me.from_pydata(v.tolist(),[],t[:,::-1].tolist()); o=bpy.data.objects.new('m',me); bpy.context.collection.objects.link(o); m=o.modifiers.new('d','DECIMATE'); m.ratio=min(1,tris/len(t)); e=o.evaluated_get(bpy.context.evaluated_depsgraph_get()).to_mesh(); e.calc_loop_triangles()
    v=np.empty(len(e.vertices)*3); e.vertices.foreach_get('co',v); v=v.reshape(-1,3).astype(np.float32); t=np.empty(len(e.loop_triangles)*3,int); e.loop_triangles.foreach_get('vertices',t); return v,t.reshape(-1,3)
def facing(v,t,n): k=np.cross(v[t[:,1]]-v[t[:,0]],v[t[:,2]]-v[t[:,0]]); return t[:,::-1] if (k*n[t[:,0]]).sum()<0 else t
def occl(f,v,n,steps): ao=np.ones(len(v)); [ao.__isub__(w*np.clip(s-f(v+n*s),0,s)/s*.42) for s,w in steps]; return np.clip(ao,.2,1)
def build(f,lo,hi,h,tris,around=None,e=.0009,steps=((.004,.7),(.010,1),(.022,.8),(.05,.55))):
    v,t=mesh(f,lo,hi,h,tris); n=grad(f,v,e); v=v-n*(f(v)*.9)[:,None]; n=grad(f,v,e); return dict(v=v,n=n,t=facing(v,t,n),ao=occl(around or f,v,n,steps))
def pack(parts,extra,out):
    meta=[]; blob=b''
    def put(a):
        nonlocal blob
        while len(blob)%4: blob+=b'\0'
        o=len(blob); blob+=a.tobytes(); return o
    for p in parts:
        k=len(p['v']); z=np.zeros(k,int); d=dict(name=p['name'],verts=k,tris=len(p['t']),pos=put(np.c_[np.round(p['v']/.5*32767),z].astype('<i2')),nor=put(np.c_[np.round(np.clip(p['n'],-1,1)*127),z].astype('i1')),col=put(np.round(np.clip(np.c_[p['c']**(1/2.2),p['ao']],0,1)*255).astype('u1')),idx=put(p['t'].astype('<u2')))
        for q in ('si','sw','x'):
            if q in p: d[q]=put(p[q].astype('u1'))
        meta.append(d); print(p['name'],k,len(p['t']))
    j=json.dumps([meta,extra]).encode(); j+=b' '*(-(len(j)+4)%4); open(out,'wb').write(len(j).to_bytes(4,'little')+j+blob); print('bytes',len(j)+len(blob))

# ================================================================ right hand, palm down on y=0, fingers to -z, wrist at (0,.049,.094)
FING=[(-.0405,-.115,.098),(-.0138,-.030,.109),(.0133,.055,.101),(.0385,.165,.081)]; MCP=-.044; FR=[(.0150,.0126),(.0155,.0128),(.0149,.0124),(.0130,.0110)]
def chain(i): x,a,l=FING[i]; n=np.hypot(1,a); ux,uz=a/n,-1/n; P=lambda s,y:(x+ux*s*l,y,MCP+(0,-.002,.002,.009)[i]+uz*s*l); return [P(0,.0318),P(.45,.0290),P(.76,.0195),P(1.0,.0122)],A(ux,0,uz)
THUMB=[(-.036,.0300,.038),(-.0685,.0275,.006),(-.0900,.0200,-.026),(-.1000,.0142,-.050)]; TR=[.0215,.0178,.0158,.0130]
def nailframe(i):
    if i<4: P,u=chain(i); return A(*P[3]),u,(.0112,.0084) if i<3 else (.0098,.0074)
    u=A(*THUMB[3])-A(*THUMB[2]); u=A(u[0],0,u[2])/np.hypot(u[0],u[2]); return A(*THUMB[3]),u,(.0122,.0098)
def nail(f,p,i): # a curved plate set into the last joint
    t,u,(rz,rx)=nailframe(i); s=np.cross(A(0,1,0),u); r=p-t; a,b,h=r@u,r@s,r[...,1]; n=np.maximum(ln(np.stack([(a-.0010)/rz,b/rx],-1))-1,-1)*.009; hi=.0107 if i<3 else .0094 if i==3 else .0113; top=h-(hi-.40*b*b/.011-.5*np.maximum(a,0)-.10*np.maximum(-a,0)); f=np.where(n<.004,sm(f,np.maximum(np.maximum(n,top-.0010),-(h-.002)),.0010),f); return f+.0009*np.exp(-(n/.0011)**2)*(h>.002)
def fingers(p):
    out=None
    for i in range(4):
        P,u=chain(i); r0,r1=FR[i]; f=path(p,P,[r0*1.04,r0*.97,r1*1.02,r1*.92]); f=sm(f,ell(p,(P[0][0],P[0][1]+.002,P[0][2]),(.0160,.0150,.0170)),.012); f=sm(f,ell(p,(P[1][0],P[1][1]+.0012,P[1][2]),(r0*1.07,r0*1.04,r0*1.05)),.006)
        f=sm(f,ell(p,(P[3][0]-u[0]*.003,.0108,P[3][2]-u[2]*.003),(r1*1.02,.0104,r1*1.10)),.006); f=sm(f,ell(p,(P[1][0]*.5+P[2][0]*.5,.0185,P[1][2]*.5+P[2][2]*.5),(r0*.86,.0110,.0150)),.008)
        for j,(am,ww,wl) in {1:(.00026,.0062,.0046),2:(.00020,.0045,.0040)}.items(): s=(p-A(*P[j]))@u; f=f+am*np.cos(s*2*np.pi/wl)*np.exp(-(s/ww)**2)*ss(P[j][1]-.002,P[j][1]+.008,p[...,1])
        for j in (1,2): s=(p-A(*P[j]))@u; f=f+.0011*np.exp(-(s/.0012)**2)*ss(P[j][1]-.004,P[j][1]-.010,p[...,1])      # the fold underneath
        f=nail(f,p,i); out=f if out is None else np.minimum(out,f)
    return out
def thumb(p):
    f=path(p,THUMB,TR); f=sm(f,ell(p,A(*THUMB[1])+A(0,.001,0),(.0188,.0182,.0188)),.006); f=sm(f,ell(p,A(*THUMB[3])+A(.001,-.0015,.004),(.0136,.0118,.0150)),.006)
    u=A(*THUMB[3])-A(*THUMB[2]); u/=ln(u); s=(p-A(*THUMB[2]))@u; f=f+.0002*np.cos(s*2*np.pi/.0040)*np.exp(-(s/.007)**2)*ss(.018,.028,p[...,1]); return nail(f,p,4)
def palm(p):
    d=rbox(p,(0,.0285,.016),(.0540,.0245,.0600),.0225); d=sm(d,ell(p,(0,.039,-.004),(.050,.018,.052)),.018); d=sm(d,cap(p,(0,.044,.052),(0,.049,.106),.0345,.0370),.03)
    d=sm(d,ell(p,(-.034,.018,.034),(.0285,.0180,.038)),.014); d=sm(d,ell(p,(.036,.018,.036),(.0215,.0178,.040)),.014); return cut(d,ell(p,(.002,-.006,.004),(.026,.0125,.030)),.010)
def band(p): q=np.stack([palm(p)-.0062+.004,np.abs(p[...,2]-.0800)-.0205+.004],-1); return ln(np.maximum(q,0))+np.minimum(q.max(-1),0)-.004+.0005*np.cos(p[...,2]*2*np.pi/.0051)*ss(.004,.0055,palm(p))
def skin(p):
    d=sm(palm(p),fingers(p),.013); d=sm(d,thumb(p),.015)
    for i in range(4): P,_=chain(i); d=sm(d,path(p,[(P[0][0]*.45,.0515,.050),(P[0][0]*.8,.0500,.0),(P[0][0],.0455,MCP)],[.0040,.0044,.0034]),.012)     # tendons
    return d
LINES=[[(.050,.004,-.028),(.018,.003,-.024),(-.012,.003,-.034),(-.028,.003,-.050)],[(-.054,.006,-.006),(-.020,.004,-.004),(.018,.005,.012),(.038,.003,.030)],[(-.054,.006,-.004),(-.026,.004,.006),(-.013,.003,.026),(-.011,.002,.050)]]
hand=lambda p: np.minimum(skin(p),band(p))
def tones(v): # how the skin's own colour changes over the hand: redder knuckles and tips, paler palm. 1/1.25 = plain skin
    c=np.tile(A(1,1,1),(len(v),1)); mixc=lambda t,k: c.__iadd__((A(*k)-c)*np.clip(t,0,1)[:,None]); mixc(ss(.020,.006,v[:,1])*.7,(1.10,1.02,.98))
    for i in range(5):
        P=chain(i)[0] if i<4 else THUMB
        for j,r,k in ((0,.018,.6),(1,.014,.95),(2,.012,.7),(3,.016,.95)): mixc(np.exp(-(ln(v-A(*P[j])-A(0,.010 if j<3 else 0,0))/r)**2)*k,(1.06,.74,.64))
    for pts in LINES: mixc(np.exp(-(np.maximum(path(v,pts,[.0006]*4),0)/.0019)**2)*.8,(.80,.60,.52))      # lines of the palm
    return c/1.25
def joints():
    J=[]
    for i in range(4):
        P,u=chain(i); ax=-np.cross(A(0,1,0),-u)
        for j in range(3): J.append(dict(p=[P[j][0],P[j][1]-(.004 if j==0 else .003),P[j][2]],a=ax.tolist(),up=[0,1,0],l=float(ln(A(*P[j+1])-A(*P[j])))))
    u=A(*THUMB[2])-A(*THUMB[0]); u/=ln(u); c=-np.cross(A(0,1,0),-u); ax=[A(0,-.62,.80)*1.0,c*.62+A(0,-.78,0),c*.62+A(0,-.78,0)]
    for j in range(3): a=ax[j]/ln(ax[j]); J.append(dict(p=list(THUMB[j]),a=a.tolist(),up=[0,1,0],l=float(ln(A(*THUMB[j+1])-A(*THUMB[j])))))
    for q,t in zip(J[2::3],[chain(i)[0][3] for i in range(4)]+[THUMB[3]]): q['tip']=list(map(float,t))
    return [{k:[round(float(x),5) for x in v] if isinstance(v,(list,tuple)) else round(v,5) for k,v in q.items()} for q in J]
def weights(v):
    D=np.stack([path(v,chain(i)[0],[.015]*4) for i in range(4)]+[path(v,THUMB,[.017]*4)],1); w=np.exp(-(D-D.min(1,keepdims=True))/.0022); w/=w.sum(1,keepdims=True); W=np.zeros((len(v),16)); W[:,0]=0
    for i in range(5):
        P=[A(*q) for q in (chain(i)[0] if i<4 else THUMB)]; k=[]
        for j in range(3):
            a=P[max(0,j-1)]; u=P[j+1]-a; u[1]=0; u/=ln(u); s=(v-P[j])@u; b=(.015,.0085,.0075)[j] if i<4 else (.028,.012,.009)[j]; k.append(ss(-b-(.002 if j==0 else 0),b,s))
        if i==4: k[0]=k[0]*ss(-.012,-.052,v[:,0])
        k[1]*=k[0]; k[2]*=k[1]; W[:,0]+=w[:,i]*(1-k[0]); W[:,1+3*i]+=w[:,i]*(k[0]-k[1]); W[:,2+3*i]+=w[:,i]*(k[1]-k[2]); W[:,3+3*i]+=w[:,i]*k[2]
    o=np.argsort(-W,1)[:,:4]; q=np.take_along_axis(W,o,1); q/=q.sum(1,keepdims=True); q=np.round(q*255).astype(int); q[:,0]+=255-q.sum(1); return o,q
def make_hand(out):
    parts=[]
    for name,h,tris in (('hand',.0015,8000),('far',.0026,1500)):
        d=build(hand,(-.130,-.006,-.172),(.080,.100,.110),h,tris); d['name']=name; d['c']=tones(d['v']); d['si'],d['sw']=weights(d['v']); parts.append(d)
    pack(parts,dict(joints=joints(),nails=[[round(float(x),5) for x in (*t,u[0],u[2],*r)] for t,u,r in map(nailframe,range(5))]),out)

# ================================================================ rubber duck, facing -z, middle of the body at the origin
YEL,DEEP,ORG,BLUSH=hexc('ffdc26'),hexc('ffbb12'),hexc('ff7a1c'),hexc('ff9a3a')
def feathers(p,k0=0):
    q=both(p); d=None
    for k in range(4): c=(.121-.004*k,.050-.026*k,.052-.017*k); f=ell(turn(turn(q,c,(1,0,0),-7+3*k),c,(0,1,0),-9),c,(.021,.0235,.088-.010*k)); d=f if d is None else sm(d,f,.0045)
    return sm(d,ell(turn(q,(.110,.018,-.022),(0,1,0),-10),(.110,.018,-.022),(.032,.060,.062)),.016)
def torso(p):
    d=ell(p,(0,-.004,.022),(.128,.098,.160)); d=sm(d,ell(p,(0,.012,-.058),(.112,.104,.104)),.05); d=sm(d,cap(p,(0,.03,.10),(0,.082,.172),.060,.030),.05)
    for x,l in ((0,1.),(-.030,.86),(.030,.86)): c=(x,.106,.186); d=sm(d,ell(turn(turn(p,c,(1,0,0),-47),c,(0,1,0),x*500),c,(.0215,.0125,.056*l)),.007)
    d=sm(d,cap(p,(0,.05,-.066),(0,.13,-.080),.076,.070),.045); return d
def skull(p):
    q=both(p); d=ell(p,(0,.170,-.082),(.0985,.0940,.0985)); d=sm(d,ell(q,(.044,.148,-.112),(.050,.044,.050)),.030); return sm(d,ell(p,(0,.225,-.075),(.060,.042,.062)),.03)
def tuft(p):
    d=None
    for x,y,z,b in ((0,.302,-.066,.0085),(-.017,.292,-.052,.0072),(.018,.290,-.050,.0072)): f=path(p,[(x*.3,.252,-.088),(x*.7,(.252+y)/2+.010,-.094),(x,y,z+.004),(x*1.25,y-.004,z+.018)],[.0125,.0105,b*.8,.0030]); d=f if d is None else sm(d,f,.004)
    return d
def bill(p):
    q=both(p); d=ell(p,(0,.1480,-.186),(.0470,.0105,.060)); d=sm(d,ell(p,(0,.160,-.166),(.0250,.0235,.038)),.018); c=(0,.1495,-.236); d=sm(d,ell(turn(p,c,(1,0,0),20),c,(.0410,.0082,.027)),.016); d=sm(d,ell(q,(.041,.1555,-.156),(.0130,.0090,.018)),.012); return cut(d,ell(q,(.0105,.1705,-.200),(.0032,.0040,.0068)),.003)
def jaw(p): c=(0,.1345,-.176); return ell(turn(p,c,(1,0,0),-5),c,(.0330,.0085,.046))
EYE=(.0480,.1890,-.1530); EN=A(.43,.20,-.88)/ln(A(.43,.20,-.88))
def ball(c,r,col,nrm=(0,0,-1),n=22,cap_=1.): # an egg whose short side looks along nrm; cap_ < 1 keeps just the front
    f=-A(*nrm)/ln(A(*nrm)); s=np.cross(A(0,1,0),f); s/=ln(s); u=np.cross(f,s); m=max(3,int(n*cap_*.42)); th,ph=np.meshgrid(np.linspace(0,np.pi*cap_,m+1),np.arange(n)/n*2*np.pi,indexing='ij'); l=np.stack([np.sin(th)*np.cos(ph),np.sin(th)*np.sin(ph),-np.cos(th)],-1).reshape(-1,3).astype(np.float32); B=np.stack([s,u,f]); v=A(*c)+(l*A(*r))@B; nn=(l/A(*r))@B; nn/=ln(nn)[:,None]+1e-9
    t=[(a*n+b,a*n+(b+1)%n,(a+1)*n+b,(a+1)*n+b,a*n+(b+1)%n,(a+1)*n+(b+1)%n) for a in range(m) for b in range(n)]; t=facing(v,np.array(t).reshape(-1,3),nn); return dict(v=v,n=nn,t=t,c=np.tile(np.array(col,np.float32),(len(v),1)),ao=np.ones(len(v)))
def join(ps,name):
    o=0; T=[]
    for p in ps: T.append(p['t']+o); o+=len(p['v'])
    return dict(name=name,t=np.concatenate(T),**{k:np.concatenate([p[k] for p in ps]) for k in ('v','n','c','ao','x')})
def mark(d,head=0,wing=0,lid=0,kind=0): k=len(d['v']); f=lambda a: np.broadcast_to(np.asarray(a,float),(k,)); d['x']=np.round(np.stack([f(head),f(wing),f(lid),f(kind)],1)*255); return d
allof=lambda p: np.minimum(np.minimum(np.minimum(torso(p),skull(p)),feathers(p)),np.minimum(bill(p),jaw(p)))
def eyes(n):
    out=[]
    for s in (-1,1):
        nrm=EN*A(s,1,1); at=lambda x,y,z: tuple(A(EYE[0]*s,EYE[1],EYE[2])+nrm*z+np.cross(A(0,1,0),-nrm)/ln(np.cross(A(0,1,0),nrm))*x+A(0,1,0)*y)
        out+=[mark(ball(at(0,0,0),(.0265,.0325,.0150),(.93,.93,.93),nrm,n,.6),1,kind=.25),mark(ball(at(-s*.0025,-.0010,.0072),(.0195,.0245,.0105),hexc('1d78c4'),nrm,n,.5),1,kind=.25),mark(ball(at(-s*.0028,-.0008,.0092),(.0138,.0180,.0100),hexc('07070b'),nrm,n,.5),1,kind=.25),mark(ball(at(s*.0035-.0022,.0095,.0170),(.0056,.0066,.0026),(1,1,1),nrm,max(8,n//2)),1,kind=.5),mark(ball(at(s*.001+.0060,-.0090,.0166),(.0028,.0031,.0022),(1,1,1),nrm,max(8,n//2)),1,kind=.5)]
        l=ball(at(0,.0005,-.0012),(.0288,.0346,.0212),YEL,nrm,n); out.append(mark(l,1,0,1,0))     # the lid: a shell round the eye that the game slides down over it
    return out
def hats(q):
    tr=lambda n: max(120,int(n*q)); h=.0022 if q==1 else .0036; H=((-.13,.12,-.22),(.13,.345,.05)); P=lambda f,n,c,k=0.,lo=H[0],hi=H[1],hh=h: (lambda d: (d.__setitem__('c',np.tile(np.array(c,np.float32),(len(d['v']),1))),mark(d,1,kind=k))[1])(build(f,lo,hi,hh,tr(n),steps=((.006,.7),(.015,.8))))
    top=lambda p,g: ell(p,(0,.176,-.078),(.1040+g,.1010+g,.1050+g)); tilt=lambda p: p[...,1]-.206+.42*(p[...,2]+.10)
    def shell(p,a,b): return np.maximum(np.maximum(top(p,b),-top(p,a)),-tilt(p))
    def lid_(p):
        d=shell(p,.001,.013); z=both(p)
        for x,k in ((.036,-.12),(.036,-.055),(.078,-.085)): d=cut(d,cap(z,(x,.20,k),(x*1.25,.36,k),.0088,.0088),.003)
        return d
    lip=lambda p: (lambda r,y: ln(np.maximum(np.stack([np.abs(r)-.0035,np.abs(y)-.0035],-1),0))-.0042)(top(p,.0088),tilt(p)); stripe=lambda p: np.maximum(np.maximum(top(p,.0142),-top(p,.006)),np.maximum(np.abs(p[...,0])-.0125,-tilt(p)-.0))
    yield 'helmet',[P(lid_,1700,hexc('f0553a'),.25),P(lip,900,hexc('1b2036'),.25,hh=.0018 if q==1 else h),P(stripe,500,hexc('fff1dc'),.25)]
    lens=lambda p: (lambda z: ell(turn(z,(.049,.187,-.170),(0,1,0),-24),(.049,.187,-.170),(.0395,.0330,.0110)))(both(p)); rim=lambda p: (lambda z: (lambda y: np.hypot(np.hypot(y[...,0]-.049,(y[...,1]-.187)*1.2)-.0385,(y[...,2]+.172)*1.)-.0046)(turn(z,(.049,.187,-.170),(0,1,0),-24)))(both(p)); arms=lambda p: (lambda z: sm(cap(z,(0,.197,-.195),(.016,.197,-.193),.0042,.0042),path(z,[(.085,.195,-.152),(.1015,.198,-.105),(.1040,.196,-.045)],[.0046]*3),.004))(both(p))
    yield 'shades',[P(lens,600,hexc('0b0d18'),.75),P(lambda p: sm(rim(p),arms(p),.004),1100,hexc('ff3f7f'),.25)]
    def crown(p):
        r=np.hypot(p[...,0],p[...,2]+.072); a=np.arctan2(p[...,0],p[...,2]+.072); y=p[...,1]-.250; w=np.abs(((a/(2*np.pi)*7)%1)-.5)*2; hi=.018+.040*(1-w)**1.0; q=np.stack([np.abs(r-.060-.16*np.maximum(y,0))-.0042,np.maximum(y-hi,-y-.012)*.75],-1); return ln(np.maximum(q,0))+np.minimum(q.max(-1),0)-.0016
    gems=[mark(ball((np.sin(a)*(.0725),.254,-.072+np.cos(a)*.0725),(.0072,.0088,.0050),hexc(c),(np.sin(a),0,np.cos(a)),10),1,kind=.25) for i in range(7) for a,c in [((i+.5)/7*2*np.pi+np.pi*0,('e8364f','2fa7ff','35c97a')[i%3])]]; tips=[mark(ball((np.sin(a)*.0702,.3085,-.072+np.cos(a)*.0702),(.0066,)*3,hexc('ffd25a'),n=10),1,kind=1.) for i in range(7) for a in [(i+.5)/7*2*np.pi]]
    yield 'crown',[P(crown,1500,hexc('ffc23a'),1.,hh=.0017 if q==1 else h),*gems,*tips]
    rib=lambda p: .0016*np.cos(np.arctan2(p[...,0],p[...,2]+.078)*46); knit=lambda p: np.maximum(top(p,.013)+rib(p)*.7,-(tilt(p)-.004)); roll=lambda p: (lambda r,y: ln(np.maximum(np.stack([np.abs(r)-.004,np.abs(y)-.012],-1),0))-.0075+rib(p))(top(p,.0095),tilt(p)-.004); pom=lambda p: ln(p-A(0,.300,-.052))-.0275+.0030*np.sin(p[...,0]*420)*np.sin(p[...,1]*430)*np.sin(p[...,2]*410)
    yield 'beanie',[P(knit,1100,hexc('2fb5b0')),P(roll,1500,hexc('fff1dc')),P(pom,700,hexc('f0553a'))]
    mask=lambda p: (lambda d: np.maximum(d,-rbox(p,(0,.189,-.168),(.066,.027,.05),.018)))(np.maximum(np.maximum(ell(p,(0,.176,-.082),(.1160,.1100,.1180)),-ell(p,(0,.170,-.082),(.0960,.0920,.0960))),rbox(p,(0,.189,-.168),(.078,.039,.055),.022))); glass=lambda p: np.maximum(np.maximum(ell(p,(0,.176,-.082),(.1115,.1050,.1130)),-ell(p,(0,.176,-.082),(.1090,.1030,.1100))),rbox(p,(0,.189,-.168),(.070,.031,.055),.018)); strap=lambda p: np.maximum(np.maximum(ell(p,(0,.170,-.082),(.1035,.0990,.1030)),-ell(p,(0,.170,-.082),(.0960,.0910,.0960))),np.maximum(np.abs(p[...,1]-.189)-.0095,-(p[...,2]+.150))); pipe=lambda p: path(p,[(.040,.128,-.196),(.082,.128,-.180),(.112,.150,-.140),(.116,.215,-.095),(.112,.310,-.070)],[.0085]*5); tip_=lambda p: cap(p,(.1138,.286,-.077),(.1118,.316,-.068),.0108,.0108)
    yield 'snorkel',[P(mask,1300,hexc('f0553a'),.25,hh=.0018 if q==1 else h),P(strap,500,hexc('1b2036')),P(pipe,700,hexc('2fb5b0'),.25,hi=(.14,.345,.05)),P(tip_,160,hexc('ff8a1f'),.25,hi=(.14,.345,.05))]
def make_duck(out):
    parts=[]
    for tag,q,h in (('',1.,.0030),('far',.2,.0055)):
        tr=lambda n: int(n*q); neck=lambda v: ss(.055,.135,v[:,1])*ss(.02,-.03,v[:,2]); S=((.012,.6),(.03,.8),(.06,.6))
        whole=lambda p: sm(torso(p),skull(p),.026); b=build(whole,(-.15,-.115,-.20),(.15,.285,.245),h,tr(3900),allof,steps=S); v=b['v']; w=both(v); b['c']=YEL+(DEEP-YEL)*np.clip(ss(.02,-.10,v[:,1])*.7+ss(.12,.21,v[:,2])*.3,0,1)[:,None]; b['c']+=(BLUSH-b['c'])*(np.exp(-(ln((w-A(.070,.142,-.138)))/.020)**2)*.75)[:,None]; mark(b,neck(v))
        f=build(feathers,(-.16,-.10,-.10),(.16,.115,.165),h*.8,tr(2000),allof,steps=((.005,.8),(.014,.8),(.03,.6))); v=f['v']; f['c']=YEL+(DEEP-YEL)*np.clip(.35+ss(.03,.13,v[:,2])*.5,0,1)[:,None]; mark(f,0,ss(-.055,.06,v[:,2])*ss(.092,.116,np.abs(v[:,0])))
        B=build(bill,(-.065,.125,-.26),(.065,.20,-.11),h*.62,tr(1100),allof,steps=((.004,.8),(.012,.8))); B['c']=np.tile(ORG,(len(B['v']),1)); mark(B,1); J=build(jaw,(-.05,.10,-.235),(.05,.16,-.11),h*.7,tr(500),allof,steps=((.004,.8),(.012,.8))); J['c']=np.tile(ORG*A(.85,.62,.6),(len(J['v']),1)); mark(J,1)
        parts.append(join([b,f,B,J]+eyes(22 if q==1 else 10),'duck'+tag)); T=build(tuft,(-.05,.235,-.12),(.05,.325,-.01),h*.6,tr(700),allof,steps=((.006,.7),)); T['c']=np.tile(YEL,(len(T['v']),1)); parts.append(join([mark(T,1)],'tuft'+tag))
        for name,ps in hats(q): parts.append(join(ps,name+tag))
    pack(parts,dict(eye=[list(map(float,EYE)),EN.tolist()]),out)
dict(hand=make_hand,duck=make_duck)[sys.argv[1]](sys.argv[2])
