// Paints the sunset: ray-marched clouds, sea, hills and a lit-up town, as one HDR panorama.
// gcc -O3 -march=native -fopenmp sky.c -lm -o sky && ./sky out.raw 4096
#include <math.h>
#include <stdio.h>
#include <stdlib.h>
#include <stdint.h>
typedef struct { float x, y, z; } V;
static V v(float x,float y,float z){V r={x,y,z};return r;} static V add(V a,V b){return v(a.x+b.x,a.y+b.y,a.z+b.z);} static V mul(V a,float k){return v(a.x*k,a.y*k,a.z*k);} static V mv(V a,V b){return v(a.x*b.x,a.y*b.y,a.z*b.z);}
static float dot(V a,V b){return a.x*b.x+a.y*b.y+a.z*b.z;} static V mix(V a,V b,float t){return add(mul(a,1-t),mul(b,t));} static V norm(V a){return mul(a,1/sqrtf(dot(a,a)));}
static float cl(float x,float a,float b){return x<a?a:x>b?b:x;} static float ss(float a,float b,float x){x=cl((x-a)/(b-a),0,1);return x*x*(3-2*x);}
static float hsh(int x,int y,int z){uint32_t h=(uint32_t)x*374761393u+(uint32_t)y*668265263u+(uint32_t)z*2147483647u;h=(h^(h>>13))*1274126177u;h^=h>>16;return (h&0xffffff)/16777215.f;}
static float ns(V p){int X=floorf(p.x),Y=floorf(p.y),Z=floorf(p.z);float x=p.x-X,y=p.y-Y,z=p.z-Z;x=x*x*x*(x*(x*6-15)+10);y=y*y*y*(y*(y*6-15)+10);z=z*z*z*(z*(z*6-15)+10);
#define L(a,b,t) ((a)+((b)-(a))*(t))
 return L(L(L(hsh(X,Y,Z),hsh(X+1,Y,Z),x),L(hsh(X,Y+1,Z),hsh(X+1,Y+1,Z),x),y),L(L(hsh(X,Y,Z+1),hsh(X+1,Y,Z+1),x),L(hsh(X,Y+1,Z+1),hsh(X+1,Y+1,Z+1),x),y),z);}
static float fbm(V p,int o){float a=.5,s=0,n=0;for(int i=0;i<o;i++){s+=a*ns(p);n+=a;a*=.5;p=add(mul(p,2.03f),v(17.1,3.7,9.2));}return s/n;}
static V SUN;
static V air(V d){ // gradient sky, warm around the sun, lavender opposite
  float e=fmaxf(d.y,0),c=dot(norm(v(d.x,0.001,d.z)),norm(v(SUN.x,0,SUN.z)))*.5f+.5f; V zen=v(.030,.115,.27),mid=mix(v(.20,.20,.43),v(.46,.31,.40),c),low=mix(v(.74,.27,.38),v(1.55,.50,.17),c*c),hor=mix(v(.98,.40,.34),v(2.5,.92,.22),c*c*c);
  V r=mix(hor,low,ss(0,.09,e)); r=mix(r,mid,ss(.05,.30,e)); r=mix(r,zen,ss(.18,.85,e)); float s=fmaxf(dot(d,SUN),0); return add(r,mul(v(1.9,.86,.32),powf(s,7)*.45f+powf(s,40)*1.1f+powf(s,350)*3.f)); }
static float cum(V p,int o){ float h=(p.y-1100)/1500; if(h<0||h>1)return 0; float cov=fbm(mul(v(p.x+5200,0,p.z-900),1/5200.f),3); cov=ss(.40,.62,cov); if(cov<=0)return 0; float shp=ss(0,.12,h)*(1-ss(.25f+.6f*cov,1.f,h)); float n=fbm(mul(p,1/900.f),o); if(o>4){float e_=1-fabsf(ns(mul(p,1/170.f))*2-1),e2=1-fabsf(ns(mul(p,1/74.f))*2-1);n-=(.085f*e_+.045f*e2)*(1-.5f*cov);} return cl((n-(1-.66f*cov*shp))*4.2f,0,1); }
static float ridge(float a,float f,float k,int o){V p=v(cosf(a)*f+k,sinf(a)*f,k*1.7f);float s=0,am=.5,n=0;for(int i=0;i<o;i++){float q=1-fabsf(ns(p)*2-1);s+=am*q*q;n+=am;am*=.5;p=add(mul(p,2.1f),v(4,7,1));}return s/n;}
int main(int c,char**a){ int W=atoi(a[2]),H=W/2; float*o=malloc(sizeof(float)*3*W*H); SUN=norm(v(14.5,13.5,-28.6));
 V sunc=v(5.4,2.05,.62);
 #pragma omp parallel for schedule(dynamic,8)
 for(int y=0;y<H;y++)for(int x=0;x<W;x++){ float th=(y+.5f)/H*M_PI,ph=(x+.5f)/W*2*M_PI; // three.js equirect: u=0.5 looks to +x? handled when saving
  V d=v(-cosf(ph)*sinf(th),cosf(th),-sinf(ph)*sinf(th)); V col=air(d);
  float mu=dot(d,SUN);
  if(d.y>.012){ // cirrus
    V q=mul(v(d.x,0,d.z),1/(d.y+.09f)); float st=fbm(v(q.x*.55f+q.z*.9f,q.z*.22f-q.x*.16f,3),5),fi=fbm(v(q.x*2.2f+q.z*3.2f,q.z*.8f-q.x*.6f,9),5); float k=ss(.46,.78,st*.72f+fi*.34f)*ss(.03,.2,d.y)*.8f; V cc=mix(v(1.15,.40,.46),v(2.7,.98,.40),powf(mu*.5f+.5f,3)); col=mix(col,cc,k*.8f);
    // cumulus
    float t0=1100/d.y,t1=2600/d.y; if(t0<60000){ int N=72; float dt=(t1-t0)/N; if(dt>420)dt=420; float T=1,t=t0+dt*hsh(x,y,5); V acc=v(0,0,0); float g=.72f,ph1=.75f*(1-g*g)/powf(1+g*g-2*g*mu,1.5f)*.32f+.35f;
      for(int i=0;i<N&&T>.02f;i++,t+=dt){ V p=mul(d,t); p.y+=0; float dn=cum(p,6); if(dn>0.001f){ float od=0; for(int j=1;j<=6;j++){V l=add(p,mul(SUN,90.f*j*(1+j*.25f)));od+=cum(l,4)*(90.f+45*j);} float li=expf(-od*.0062f)*.95f+expf(-od*.0015f)*.13f; float hh=(p.y-1100)/1500; V amb=mix(v(.155,.10,.20),v(.24,.24,.42),hh); V L_=add(mul(sunc,li*ph1),amb); float a_=1-expf(-dn*dt*.0075f); acc=add(acc,mul(L_,T*a_)); T*=1-a_; } }
      float far=ss(9000,52000,t0); V cl_=add(acc,mul(col,T)); col=mix(cl_,col,far*.85f); } }
  // sea towards the sun, hills and town behind
  float az=atan2f(d.z,d.x),sa=atan2f(SUN.z,SUN.x),da=atan2f(sinf(az-sa),cosf(az-sa)),land=ss(.75,1.25,fabsf(da)),el=asinf(d.y);
  V haze=mix(v(.80,.36,.38),v(2.0,.76,.28),powf(mu*.5f+.5f,3));
  for(int L_=0;L_<4;L_++){ float dist[4]={1,.74f,.5f,.26f},hts[4]={.155f,.115f,.074f,.043f}; float h=hts[L_]*(.25f+1.05f*ridge(az,2.2f+L_*1.7f,L_*13.1f+2,7))*(L_<2?.35f+.65f*land:land)-.004f; if(L_==0)h*=.9f; float edge=ss(h+.0011f,h-.0011f,el); if(edge>0){ float r=.5f+.55f*(ridge(az,8+L_*3,el*7+L_,4)-.5f); V rock=mix(v(.10,.085,.13),v(.24,.13,.12),r); float lit=ss(.35,.75,r)*(.3f+.7f*ss(-.2,.9,cosf(da+2.2f))); rock=add(rock,mul(v(.62,.27,.12),lit*.55f)); float hz=dist[L_]*.80f+.12f*ss(h,0,el); V k=mix(rock,haze,cl(hz,0,1)); 
      if(L_==3&&land>.5f){ float gx=az*1500,gy=el*1500; int ix=floorf(gx),iy=floorf(gy); for(int ox=-1;ox<=1;ox++)for(int oy=-1;oy<=1;oy++){float hh=hsh(ix+ox,iy+oy,77);if(hh>.978f&&el<h-.006f&&fbm(v(ix*.02f,iy*.05f,4),3)>.47f){float px=ix+ox+.5f-gx,py=iy+oy+.5f-gy,dd=px*px+py*py;float b=expf(-dd*2.6f)*(1.5f+7*hsh(ix+ox,iy+oy,8));k=add(k,mul(hsh(ix+ox,iy+oy,31)>.3f?v(1.7,1.02,.45):v(.8,1.1,1.5),b));}} }
      col=mix(col,k,edge);} }
  if(el<0){ float k=ss(0,-.02,el),dst=1/fmaxf(-d.y,.002f); V q=v(d.x*dst*2.2f,0,d.z*dst*2.2f); float w=fbm(v(q.x*3,q.z*3,1),5); V sea=mix(v(.16,.24,.34),air(v(d.x,-d.y*.6f+.02f,d.z)),.55f); float gl=powf(fmaxf(cosf(da),0),60)*ss(.5,.74,w)*4; sea=add(sea,mul(v(2.6,1.3,.5),gl)); V sand=mix(v(.42,.28,.20),haze,ss(-.1,0,el)*.7f); col=mix(col,mix(sea,sand,ss(.55,.95,fabsf(da))),k); }
  float*q=o+3*(y*W+x); q[0]=col.x;q[1]=col.y;q[2]=col.z; }
 FILE*f=fopen(a[1],"wb");fwrite(o,4,3*W*H,f);fclose(f);return 0;}
