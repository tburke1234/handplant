# Sculpts the gorilla as smooth blended volumes, then meshes, thins and shades him.
# Every part comes out twice: the skin, and a lighter sheet the fur grows from.
# python tools/art/rider.py assets/rider.bin
import sys, json, numpy as np, bpy
from skimage.measure import marching_cubes
V=lambda *a: np.array(a[0] if len(a)==1 else a,np.float32); ln=lambda a: np.sqrt((a*a).sum(-1))
ss=lambda a,b,x: (lambda t:t*t*(3-2*t))(np.clip((x-a)/(b-a),0,1)); mix=lambda a,b,t: a+(b-a)*t
def ell(p,c,r): r=V(r); return (ln((p-V(c))/r)-1)*r.min()
def cap(p,a,b,ra,rb=None): a=V(a);b=V(b);rb=ra if rb is None else rb; ab=b-a; t=np.clip(((p-a)@ab)/(ab@ab),0,1); return ln(p-a-t[...,None]*ab)-(ra+(rb-ra)*t)
def path(p,pts,rs): # a chain of capsules
    d=cap(p,pts[0],pts[1],rs[0],rs[1])
    for i in range(1,len(pts)-1): d=np.minimum(d,cap(p,pts[i],pts[i+1],rs[i],rs[i+1]))
    return d
def sm(a,b,k): h=np.clip(.5+.5*(b-a)/k,0,1); return b+(a-b)*h-k*h*(1-h)
cut=lambda a,b,k: -sm(-a,b,k)
def rbox(p,c,h,r): q=np.abs(p-V(c))-V(h)+r; return ln(np.maximum(q,0))+np.minimum(q.max(-1),0)-r
def ab(p): q=p.copy(); q[...,0]=np.abs(q[...,0]); return q
hexc=lambda s: (V([int(s[i:i+2],16) for i in (0,2,4)])/255.)**2.2
blend=lambda a,b,t: a+(b-a)*np.clip(t,0,1)[...,None]
wob=lambda p,s=1.: (np.sin(p[...,0]*71*s+1.3)*np.sin(p[...,1]*63*s+.4)*np.sin(p[...,2]*67*s+2.1)+.5*np.sin(p[...,0]*139*s+p[...,1]*51*s)*np.sin(p[...,2]*121*s-p[...,1]*93*s))
SKIN,SKIN2,NOSE,LIP,LID,NAIL=map(hexc,['655a60','7e7073','544a4e','5c4c50','5a4d51','a89a92'])
COAL,TIP,RUST,SILVER,CORAL,CREAM=map(hexc,['5f5c68','55525a','7d5542','cfd0d8','f0553a','fff1dc'])

# ---- head: eyes on the origin line, face to -z
EYE=(.0335,.002,-.0775); ER=.0165; MOUTH=[(0,-.0865,-.1255),(.026,-.0850,-.1190),(.048,-.0805,-.0985),(.0625,-.0705,-.074)]
def head0(p):
    q=ab(p); d=ell(p,(0,.036,.036),(.094,.088,.108)); d=sm(d,ell(p,(0,-.030,.060),(.098,.100,.088)),.05)
    d=sm(d,path(p,[(0,.074,-.030),(0,.108,.028),(0,.116,.080),(0,.066,.128)],[.030,.040,.046,.054]),.062)      # crest
    d=sm(d,ell(q,(.074,.05,.02),(.03,.05,.05)),.03)                                                             # chewing muscles up the skull
    d=sm(d,ell(q,(.062,-.032,-.044),(.036,.030,.038)),.026)                                                        # cheek bones
    d=sm(d,ell(p,(0,-.064,-.066),(.073,.050,.060)),.030); d=sm(d,ell(p,(0,-.108,-.048),(.064,.036,.054)),.024)       # muzzle, jaw
    d=sm(d,path(q,[(0,.034,-.085),(.036,.0375,-.087),(.068,.030,-.064),(.086,.008,-.028)],[.0175,.0190,.0170,.011]),.013) # brow
    return d
def head(p):
    q=ab(p); x,y,z=q[...,0],p[...,1],p[...,2]; d=head0(p)
    d=cut(d,ell(q,(.0350,.000,-.1085),(.0250,.0160,.026)),.012)                                                   # sockets
    d=sm(d,cap(p,(0,.018,-.084),(0,-.014,-.1015),.0125,.0165),.013); d=sm(d,ell(p,(0,-.0275,-.1095),(.0225,.0150,.0145)),.009)
    d=sm(d,path(q,[(.012,-.0180,-.1115),(.0285,-.0180,-.1035),(.0385,-.0300,-.0960),(.0335,-.0435,-.0995),(.016,-.0445,-.1105)],[.0082,.0098,.0104,.0090,.0072]),.0085)   # nostril wings
    d=cut(d,path(q,[(.0115,-.0325,-.1255),(.0205,-.0320,-.1190),(.0270,-.0345,-.1095)],[.0058,.0076,.0064]),.0045)
    d=sm(d,path(q,[(0,-.0670,-.1125),(.028,-.0665,-.1060),(.047,-.066,-.088)],[.0145,.0130,.009]),.016)           # long upper lip
    d=cut(d,path(q,MOUTH,[.0022,.0026,.0025,.0014]),.006); d=sm(d,path(q,[(0,-.0975,-.1105),(.026,-.0960,-.1050),(.046,-.0910,-.0865)],[.0112,.0100,.007]),.008)
    d=cut(d,path(q,[(.050,-.034,-.094),(.060,-.050,-.087),(.066,-.062,-.078)],[.0006,.0014,.0002]),.014)          # smile lines
    # eyelids: flesh round the ball, with an almond cut in it
    d=sm(d,ell(q,EYE,(ER+.0040,)*3),.0075); u,v=(x-EYE[0])/.0152,y-EYE[1]+.10*(x-EYE[0]); d=cut(d,np.maximum(np.maximum(v-.0074*(1-u*u),-v-.0066*(1-u*u))*.85,z-EYE[2]),.0018)
    lid=np.hypot(x-EYE[0],(y-EYE[1])*1.08); d=cut(d,np.maximum(np.abs(lid-.0212)-.0004,-(ell(q,EYE,(ER-.002,)*3)))+np.where(y<EYE[1]+.004,0,1),.0045)
    # ears, small and tucked in
    e=ell(q,(.100,.010,.026),(.013,.023,.018)); e=cut(e,ell(q,(.113,.010,.020),(.009,.0145,.0110)),.005); d=sm(d,e,.008)
    # folds: bags under the eyes, lines on the bridge, brow and lip
    r=np.hypot(x-.0335,(y-.002)*1.15)+.0012*wob(p,.9); w=.0009*np.cos((r-.0275)*2*np.pi/.0100)*ss(.022,.026,r)*(1-ss(.032,.042,r))*ss(-.002,-.014,y)*ss(.022,.036,x)
    w=w+.0013*np.cos((y-9*x*x+.001*wob(p,1.1))*2*np.pi/.0105)*np.exp(-(x/.020)**2)*ss(.002,.010,y)*(1-ss(.034,.046,y))
    w=w+.0008*np.cos((y+x*.30+.0015*wob(p,.8))*2*np.pi/.0115)*ss(.040,.048,y)*(1-ss(.058,.070,y))*(1-ss(.045,.075,x))
    w=w+.0005*np.cos((x+.0012*wob(p,1.4))*2*np.pi/.0105)*ss(-.084,-.076,y)*(1-ss(-.062,-.052,y))*(1-ss(.03,.055,x)); w=w+.0005*wob(p,1.5)*ss(-.02,-.05,z)
    return d+np.where(z<.0,w,0)
def bare(p): # below zero is naked skin
    q=ab(p); b=np.minimum(ell(p,(0,-.064,-.092),(.088,.066,.082)),ell(q,(.036,.012,-.088),(.060,.040,.056))); return np.minimum(b,ell(q,(.108,.010,.024),(.011,.020,.016)))
def headc(p):
    q=ab(p); x,y,z=q[:,0],p[:,1],p[:,2]; c=np.tile(SKIN,(len(p),1)); c=blend(c,SKIN2,ss(.0,.016,-ell(q,(.044,-.036,-.09),(.04,.034,.045)))*.55+.5*ss(.02,.034,y)*ss(-.05,-.08,z)); c=blend(c,SKIN2*1.12,ss(.0,.02,-ell(p,(0,-.066,-.11),(.056,.03,.034)))*.7)
    c=blend(c,NOSE,ss(.003,-.003,np.minimum(ell(p,(0,-.031,-.110),(.046,.0175,.026)),1))); c=blend(c,LID,1-ss(.019,.026,np.hypot(x-.0335,(y-.002)*1.25)))
    mth=path(q,MOUTH,[.002]*4); c=blend(c,LIP,1-ss(.001,.007,mth)); c=blend(c,LIP*.25,1-ss(-.0006,.0014,mth)); c=c*(1+.10*wob(p,1.3))[:,None]
    fur=ss(.006,.020,bare(p)); return blend(c,COAL*.22,fur), np.where(y<-.0,.42,.36)*0+mix(.54,.46,ss(.003,-.003,ell(p,(0,-.031,-.110),(.046,.0175,.026)))), fur
def headfur(p):
    q=ab(p); x,y,z=q[:,0],p[:,1],p[:,2]; b=bare(p); L=mix(.004,.021,ss(.0,.035,b))*ss(.002,.007,b); L=L+.010*ss(.10,.15,y); L=L*mix(1,.72,ss(.03,.07,y)*ss(-.02,-.06,z)); L=L+.008*ss(-.04,-.09,y)*ss(-.06,.0,z)
    D=np.c_[p[:,0]*2.2,np.where(y>.03,.25,-.55)+0*y,np.where(y>.03,1.0,.75)+0*z]; D[:,1]-=ss(.05,.0,y)*.35; c=np.tile(COAL,(len(p),1)); c=blend(c,RUST,ss(.045,.12,y)*.85*(1-ss(.10,.17,z))); return L,D,c*(1+.12*wob(p,.6))[:,None]
# ---- body: neck at the origin. A barrel chest that ends in a round furry point: no legs
def body0(p):
    q=ab(p); d=ell(p,(0,-.140,.016),(.200,.160,.146)); d=sm(d,ell(p,(0,-.290,.000),(.158,.140,.136)),.07); d=sm(d,ell(p,(0,-.365,.008),(.118,.082,.105)),.05)
    d=sm(d,path(q,[(0,.052,.040),(.075,.022,.034),(.185,-.045,.016)],[.064,.062,.055]),.06); d=sm(d,ell(q,(.196,-.078,.010),(.080,.084,.080)),.045)     # traps, shoulders
    d=sm(d,ell(q,(.150,-.170,.052),(.066,.110,.080)),.05); return d                                                                                  # lats
def body1(p): return sm(body0(p),ell(ab(p),(.078,-.112,-.098),(.092,.070,.046)),.040)
def body(p):
    q=ab(p); d=body1(p); d=cut(d,cap(p,(0,-.05,-.180),(0,-.165,-.176),.008,.006),.030)
    x,y=q[...,0],p[...,1]; w=.0006*wob(p,1.2); return d+np.where(p[...,2]<-.06,w,0)
def bareb(p): q=ab(p); return np.minimum(ell(q,(.052,-.108,-.150),(.074,.044,.070)),ell(p,(0,-.150,-.150),(.062,.060,.050)))+.007*wob(p,.55)
def bodyc(p): c=np.tile(SKIN*.92,(len(p),1)); q=ab(p); c=blend(c,SKIN2*1.05,ss(.0,.03,-ell(q,(.08,-.108,-.14),(.08,.055,.05)))*.7);  c=c*(1+.1*wob(p,.9))[:,None]; f=ss(-.004,.040,bareb(p)); return blend(c,COAL*.22,f),np.full(len(p),.55,np.float32),f
def bodyfur(p):
    q=ab(p); x,y,z=q[:,0],p[:,1],p[:,2]; b=bareb(p); L=.0040+.0040*ss(-.045,-.005,b)+.024*ss(-.012,.060,b); sad=ss(.015,.075,z+.02*wob(p,.35))*ss(-.045,-.10,y+.012*wob(p,.5))*(1-ss(.13,.19,x)); L=L*mix(1,.62,sad)+.014*ss(-.30,-.40,y)
    D=np.c_[p[:,0]*1.6,-1.0+0*y,np.where(z<0,-.12,.12)+0*z]; c=np.tile(COAL,(len(p),1)); c=blend(c,SILVER,sad*(.86+.12*wob(p,.8))); return L,D,c*(1+.12*wob(p,.6))[:,None]
# ---- right hand, palm down on y=0, fingers to -z, wrist at (0,.049,.094)
FING=[(-.0450,-.170,.083),(-.0150,-.045,.095),(.0150,.075,.088),(.0440,.215,.070)]; MCP=-.046; FR=[(.0168,.0148),(.0174,.0150),(.0168,.0145),(.0152,.0132)]
def chain(i): x,a,l=FING[i]; n=np.hypot(1,a); ux,uz=a/n,-1/n; P=lambda s,y:(x+ux*s*l,y,MCP+.006*(i in (0,3))+uz*s*l); return [P(0,.0350),P(.46,.0345),P(.77,.0225),P(1.0,.0135)],V(ux,0,uz)
THUMB=[(-.043,.031,.030),(-.0745,.0275,.002),(-.0945,.0185,-.026),(-.1035,.0140,-.042)]
def nail(p,tip,u,w): # a flat plate on top of the last joint
    s=np.cross(V(0,1,0),u); r=p-V(tip); a,b,h=r@u,r@s,r[...,1]; return a,b,h
def hand0(p):
    d=rbox(p,(0,.0290,.018),(.0585,.0265,.062),.0235); d=sm(d,ell(p,(0,.041,-.002),(.054,.020,.056)),.018); d=sm(d,cap(p,(0,.044,.052),(0,.049,.106),.037,.040),.03)
    d=sm(d,ell(p,(-.036,.019,.036),(.030,.0185,.036)),.014); d=sm(d,ell(p,(.040,.018,.040),(.022,.018,.040)),.014); return d
def fingers(p,detail=1):
    out=None
    for i in range(4):
        P,u=chain(i); r0,r1=FR[i]; f=path(p,P,[r0*1.02,r0*.98,r1*1.0,r1*.93]); f=sm(f,ell(p,(P[0][0],P[0][1]+.0035,P[0][2]),(.0185,.0165,.0185)),.010); f=sm(f,ell(p,(P[1][0],P[1][1]+.002,P[1][2]),(r0*1.12,r0*1.08,r0*1.1)),.006)
        f=sm(f,ell(p,(P[3][0]-u[0]*.004,.0115,P[3][2]-u[2]*.004),(r1*1.04,.0112,r1*1.12)),.006)
        if detail:
            for j,(am,ww,wl) in {1:(.00085,.0095,.0042),2:(.0006,.0065,.0036)}.items(): s=(p-V(P[j]))@u; f=f+am*np.cos(s*2*np.pi/wl)*np.exp(-(s/ww)**2)*ss(P[j][1]-.002,P[j][1]+.008,p[...,1])
            a,b,h=nail(p,P[3],u,0); n=np.maximum(ln(np.stack([(a-.0015)/.0118,b/.0094],-1))-1,-1)*.009; top=h-(.0118-.42*b*b/.012-.55*np.maximum(a,0)); f=np.where(n<.004,sm(f,np.maximum(np.maximum(n,top-.0012),-(h-.002)),.0012),f); f=f+.0010*np.exp(-(n/.0011)**2)*(h>.002)
        out=f if out is None else np.minimum(out,f)
    return out
def thumb(p,detail=1):
    f=path(p,THUMB,[.0215,.0185,.0165,.0142]); f=sm(f,ell(p,V(THUMB[1])+V(0,.002,0),(.0200,.0195,.0200)),.006)
    if detail:
        u=V(THUMB[3])-V(THUMB[2]); u/=ln(u); u=V(u[0],0,u[2])/np.hypot(u[0],u[2]); s=(p-V(THUMB[2]))@u; f=f+.0007*np.cos(s*2*np.pi/.0040)*np.exp(-(s/.008)**2)*ss(.018,.028,p[...,1])
        a,b,h=nail(p,THUMB[3],u,0); n=np.maximum(ln(np.stack([(a-.001)/.0125,b/.0104],-1))-1,-1)*.010; top=h-(.0125-.36*b*b/.012-.5*np.maximum(a,0)); f=np.where(n<.004,sm(f,np.maximum(np.maximum(n,top-.0012),-(h-.002)),.0012),f); f=f+.0010*np.exp(-(n/.0011)**2)*(h>.002)
    return f
def band(p,g=0): r=np.hypot(p[...,0]/1.06,p[...,1]-.0485); q=np.stack([np.abs(r-.0405)-.0085+.005,np.abs(p[...,2]-.0800)-.0205+.005],-1); return ln(np.maximum(q,0))+np.minimum(q.max(-1),0)-.005+.0006*np.cos(p[...,2]*2*np.pi/.0051)
def hand(p):
    d=sm(hand0(p),fingers(p),.013); d=sm(d,thumb(p),.014)
    for i in range(4): P,_=chain(i); d=sm(d,path(p,[(P[0][0]*.45,.0555,.050),(P[0][0]*.8,.0530,.0),(P[0][0],.0490,MCP)],[.0045,.0052,.004]),.010)     # tendons
    for pts in ([(.052,.001,-.030),(.018,.001,-.026),(-.012,.001,-.036),(-.030,.001,-.052)],[(-.058,.004,-.008),(-.020,.001,-.004),(.018,.001,.012),(.040,.002,.030)],[(-.058,.004,-.006),(-.030,.001,.004),(-.012,.001,.030),(-.010,.002,.058)]): d=cut(d,path(p,[(x,y-.0012,z) for x,y,z in pts],[.0010]*4),.0035)     # lines of the palm
    d=d+.0006*wob(p,2.1)*ss(.052,.04,p[...,2]); d=-sm(-d,-(-p[...,1]+.0004),.004); return np.minimum(d,band(p))
def furh(p): return ss(.010,.036,p[...,1]+.010*ss(-.02,.04,p[...,2]))*ss(-.068,-.044,p[...,2])*(1-ss(.058,.064,p[...,2]))*ss(-.078,-.058,p[...,0])
def handc(p):
    c=np.tile(SKIN,(len(p),1)); c=blend(c,SKIN2*.86,ss(.018,.006,p[:,1])*.7); c=blend(c,SKIN*.72,np.clip(sum(np.exp(-(((p-V(chain(i)[0][j]))@chain(i)[1])/.0075)**2)*ss(.024,.036,p[:,1]+(.012 if j==2 else 0)) for i in range(4) for j in (1,2)),0,1)*.6*(p[:,2]<-.05)); c=c*(1+.10*wob(p,1.7))[:,None]; g=np.full(len(p),.56,np.float32)
    for i in range(5):
        if i<4: P,u=chain(i); t,rx,rz=P[3],.0094,.0118
        else: t=THUMB[3]; u=V(THUMB[3])-V(THUMB[2]); u=V(u[0],0,u[2])/np.hypot(u[0],u[2]); rx,rz=.0104,.0125
        a,b,h=nail(p,t,u,0); n=(ln(np.stack([(a-.0015)/rz,b/rx],-1))-1)*.009; m=(h>.003); k=ss(.0003,-.0012,n)*m; c=blend(c,NAIL,k); c=blend(c,NAIL*1.35,k*ss(.006,.010,a)*.8); c=blend(c,SKIN*.45,np.exp(-((n-.0006)/.0011)**2)*m*.8); g=mix(g,.20,k)
    f=ss(.75,1.,furh(p)); c=blend(c,COAL*.34,f); b=band(p)<hand0(p)-.0004; b=b&(np.abs(p[:,2]-.080)<.0225); st=np.abs(p[:,2]-.080); cb=np.where((st<.0040)[:,None],CREAM*.7,CORAL*.6); c=np.where(b[:,None],cb,c); return c,np.where(b,.95,g),np.where(b,-1,f)
def handfur(p): f=furh(p); L=(.0085+.010*ss(-.05,.03,p[:,2]))*ss(.0,.80,f); D=np.c_[p[:,0]*1.5,-.15+0*p[:,1],-1.0+0*p[:,2]]; return L,D,np.tile(COAL,(len(p),1))*(1+.12*wob(p,.8))[:,None]
def rot(p,c,ax,a): # turn about an axis through c by a per-point angle
    ax=V(ax)/ln(V(ax)); r=p-V(c); ca,sa=np.cos(a)[:,None],np.sin(a)[:,None]; return V(c)+r*ca+np.cross(ax,r)*sa+ax*(r@ax)[:,None]*(1-ca)
def curl(p,amt): # close the hand: each joint turns, tip first, so knuckles stay round
    q=p.astype(np.float32).copy(); D=np.stack([path(p,chain(i)[0],[.016]*4) for i in range(4)]+[path(p,THUMB,[.018]*4)-.002],0); who=D.argmin(0)
    for i in range(4):
        P,u=chain(i); m=(who==i)&(p[:,2]<MCP+.022); ax=np.cross(V(0,1,0),u); s=(p-V(P[0]))@u
        for j,th in ((2,58),(1,98),(0,80)): sj=(V(P[j])-V(P[0]))@u; w=ss(sj-(.016 if j==0 else .009),sj+(.014 if j==0 else .009),s)*m; q=rot(q,V(P[j])-V(0,.006 if j else .010,0),ax,w*np.radians(th)*amt)
    m=(who==4)&(p[:,0]<-.045); u=V(THUMB[2])-V(THUMB[0]); u/=ln(u); s=(p-V(THUMB[0]))@u; ax=np.cross(V(0,1,0),u)
    w=ss(.020,.038,s)*m; q=rot(q,THUMB[1],ax-V(0,.9,0),w*np.radians(38)*amt); s0=ss(.002,.030,s)*m; q=rot(q,THUMB[0],(0,-.55,1.0),s0*np.radians(62)*amt); return q

def mesh(f,lo,hi,h,tris,name):
    g=[np.arange(lo[i],hi[i]+h,h,dtype=np.float32) for i in range(3)]; D=np.stack([f(np.stack(np.meshgrid(g[0][i:i+1],g[1],g[2],indexing='ij'),-1))[0] for i in range(len(g[0]))]); v,t,_,_=marching_cubes(D,0,spacing=(h,)*3); v=v+V(lo)
    me=bpy.data.meshes.new(name); me.from_pydata(v.tolist(),[],t[:,::-1].tolist()); o=bpy.data.objects.new(name,me); bpy.context.collection.objects.link(o); m=o.modifiers.new('d','DECIMATE'); m.ratio=min(1,tris/len(t)); dg=bpy.context.evaluated_depsgraph_get(); e=o.evaluated_get(dg).to_mesh(); e.calc_loop_triangles()
    v=np.empty(len(e.vertices)*3); e.vertices.foreach_get('co',v); v=v.reshape(-1,3).astype(np.float32); t=np.empty(len(e.loop_triangles)*3,int); e.loop_triangles.foreach_get('vertices',t); return v,t.reshape(-1,3)
def grad(f,p,e): n=np.stack([f(p+d*e)-f(p-d*e) for d in np.eye(3,dtype=np.float32)],-1); return n/(ln(n)[:,None]+1e-9)
def facing(v,t,n): k=np.cross(v[t[:,1]]-v[t[:,0]],v[t[:,2]]-v[t[:,0]]); return t[:,::-1] if (k*n[t[:,0]]).sum()<0 else t
def occl(f,v,n,steps): ao=np.ones(len(v)); [ao.__isub__(w*np.clip(s-f(v+n*s),0,s)/s*.42) for s,w in steps]; return np.clip(ao,.18,1)
def build(name,f,col,lo,hi,h,tris,e=.0009):
    v,t=mesh(f,lo,hi,h,tris,name); n=grad(f,v,e); v=v-n*(f(v)*.9)[:,None]; n=grad(f,v,e); t=facing(v,t,n); c,g,fur=col(v)
    return dict(name=name,v=v,n=n,c=c,ao=occl(f,v,n,[(.004,.7),(.010,1),(.022,.8),(.05,.55)]),t=t,x=np.c_[g,np.clip(fur*.5+.5,0,1)])
def sheet(name,f,fur,lo,hi,h,tris,tile): # where the fur grows: coarser, only the furry part, uv laid flat from three sides
    v,t=mesh(f,lo,hi,h,tris,name); n=grad(f,v,h*.7); v=v-n*(f(v)*.9)[:,None]; n=grad(f,v,h*.7); t=facing(v,t,n); L,D,c=fur(v); t=t[(L[t]>.0012).any(1)]; k=np.abs(np.cross(v[t[:,1]]-v[t[:,0]],v[t[:,2]]-v[t[:,0]])).argmax(1)
    key=t*3+k[:,None]; u,inv=np.unique(key,return_inverse=True); i,a=u//3,u%3; t=inv.reshape(-1,3); v,n,L,D,c=v[i],n[i],L[i],D[i],c[i]; uv=np.where((a==0)[:,None],v[:,[2,1]],np.where((a==1)[:,None],v[:,[0,2]],v[:,[0,1]]))/(tile,tile*2.1)+a[:,None]*.37
    D=D-n*(D*n).sum(-1)[:,None]; D=D/(ln(D)[:,None]+1e-6); return dict(name=name,v=v,n=n,c=c,ao=occl(f,v,n,[(.02,.6),(.05,.8),(.09,.6)]),t=t,len=L,dir=D,uv=uv)
only=sys.argv[2].split(',') if len(sys.argv)>2 else None; TILE=.100
HB=((-.135,-.15,-.15),(.135,.215,.205)); BB=((-.29,-.47,-.19),(.29,.13,.18)); NB=((-.135,-.006,-.165),(.085,.105,.112))
parts=[build('head',head,headc,*HB,.0023,14000),build('body',body,bodyc,*BB,.0050,5200),build('hand',hand,handc,*NB,.0019,7600)]
parts+=[sheet('headfur',lambda p: head0(p)-.0008,headfur,*HB,.0070,1150,TILE),sheet('bodyfur',lambda p: body1(p)-.0014,bodyfur,*BB,.0110,1250,TILE),sheet('handfur',lambda p: sm(hand0(p),fingers(p,0),.013)-.0019,handfur,*NB,.0040,1900,TILE*.8)]
def bent(d): # two steps of closing, so the fingers travel round instead of straight through
    for k,a in (('m',.5),('m2',1.)): m=curl(d['v'],a); t=d['t']; g=np.cross(m[t[:,1]]-m[t[:,0]],m[t[:,2]]-m[t[:,0]]); fn=np.zeros((len(m),3)); [np.add.at(fn,t[:,i],g) for i in range(3)]; r=np.zeros((len(m),3)); o=np.cross(d['v'][t[:,1]]-d['v'][t[:,0]],d['v'][t[:,2]]-d['v'][t[:,0]]); [np.add.at(r,t[:,i],o) for i in range(3)]; q=fn/(ln(fn)[:,None]+1e-12)-r/(ln(r)[:,None]+1e-12)+d['n']; d[k]=m; d[k+'n']=q/(ln(q)[:,None]+1e-12)
for d in parts:
    if d['name'].startswith('hand'): bent(d)
meta=[]; blob=b''
def put(a):
    global blob
    while len(blob)%4: blob+=b'\0'
    o=len(blob); blob+=a.tobytes(); return o
q=lambda a:np.round(np.clip(a/.5,-1,1)*32767).astype('<i2'); s=lambda a:np.c_[np.round(np.clip(a,-1,1)*127),np.zeros(len(a))].astype('i1'); u1=lambda a:np.round(np.clip(a,0,1)*255).astype('u1'); pos=lambda a:put(np.c_[q(a),np.zeros(len(a),'<i2')].astype('<i2'))
for p in parts:
    d=dict(name=p['name'],verts=len(p['v']),tris=len(p['t']),pos=pos(p['v']),nor=put(s(p['n'])),col=put(np.c_[u1(np.clip(p['c'],0,1)**(1/2.2)),u1(p['ao'])]),idx=put(p['t'].astype('<u2')))
    if 'x' in p: d['aux']=put(np.c_[u1(p['x']),np.zeros((len(p['v']),2),'u1')])
    if 'len' in p: d['fur']=put(np.c_[s(p['dir'])[:,:3],np.round(np.clip(p['len']/.06,0,1)*127).astype('i1')]); d['uv']=put(np.round(p['uv']*4096).astype('<i2'))
    for k in ('m','m2'):
        if k in p: d[k+'pos']=pos(p[k]); d[k+'nor']=put(s(p[k+'n']))
    meta.append(d); print(p['name'],d['verts'],d['tris'])
j=json.dumps(meta).encode(); j+=b' '*(-(len(j)+4)%4); open(sys.argv[1],'wb').write(len(j).to_bytes(4,'little')+j+blob); print('bytes',len(j)+len(blob))
