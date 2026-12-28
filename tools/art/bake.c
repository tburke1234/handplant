// Path-traces real bounced light into the park. Same shapes as game/park.js.
// ./bake sky.raw out/ [samples] : reads out/geom.h values compiled in, out/verts.f32 (x y z nx ny nz)
// writes plan.f32 (irradiance rgb, seen from above), sun.u8 (soft sun visibility), verts.out.f32 (rgb + sun)
#include <math.h>
#include <stdio.h>
#include <stdlib.h>
#include <string.h>
#include <stdint.h>
#include "geom.h"
#define PI 3.14159265358979f
#define MAX(a,b) ((a)>(b)?(a):(b))
#define MIN(a,b) ((a)<(b)?(a):(b))
typedef struct { float x,y,z; } V; static inline V v(float x,float y,float z){V r={x,y,z};return r;} static inline V add(V a,V b){return v(a.x+b.x,a.y+b.y,a.z+b.z);} static inline V sub(V a,V b){return v(a.x-b.x,a.y-b.y,a.z-b.z);} static inline V mul(V a,float k){return v(a.x*k,a.y*k,a.z*k);} static inline V mv(V a,V b){return v(a.x*b.x,a.y*b.y,a.z*b.z);} static inline float dot(V a,V b){return a.x*b.x+a.y*b.y+a.z*b.z;} static inline V norm(V a){return mul(a,1/sqrtf(dot(a,a)+1e-20f));} static inline V cross(V a,V b){return v(a.y*b.z-a.z*b.y,a.z*b.x-a.x*b.z,a.x*b.y-a.y*b.x);}
static inline float cl(float x,float a,float b){return x<a?a:x>b?b:x;} static inline float hyp(float a,float b){return sqrtf(a*a+b*b);} static inline float ss(float t){t=cl(t,0,1);return t*t*(3-2*t);}
static inline float box(float x,float y,float z,float hx,float hy,float hz,float r){float qx=fabsf(x)-hx+r,qy=fabsf(y)-hy+r,qz=fabsf(z)-hz+r,ox=MAX(qx,0),oy=MAX(qy,0),oz=MAX(qz,0);return sqrtf(ox*ox+oy*oy+oz*oz)+MIN(MAX(MAX(qx,qy),qz),0)-r;}
static inline float smin(float a,float b,float k){float h=cl(.5f+.5f*(b-a)/k,0,1);return b+(a-b)*h-k*h*(1-h);}

// ---- the ten kinds of shape, exactly as in game/park.js
static inline float quarterD(float t,float y,float h,float r,float l){return MAX(MAX(MAX(fabsf(t-l/2)-l/2,fabsf(y-h/2)-h/2),-1),r-hyp(t,y-r));}
static inline float waveq(float a,float b,float c){return a<c&&b<c?MAX(0,c-hyp(c-a,c-b)):MIN(a,b);}
static float shape(int k,const float*p,float x,float y,float z){switch(k){
 case 0:x-=p[0];z-=p[2];return box(x*p[7]+z*p[8],y-p[1],z*p[7]-x*p[8],p[3],p[4],p[5],p[6]);
 case 1:x-=p[0];z-=p[1];return MAX(quarterD(x*p[2]+z*p[3],y-p[8],p[5],p[6],p[7]),fabsf(z*p[2]-x*p[3])-p[4]);
 case 2:{x-=p[0];z-=p[1];float t=(x*p[2]+z*p[3])/p[6],f=p[7]+p[5]*ss(t),s=t>0&&t<1?p[5]*6*t*(1-t)/p[6]:0;return MAX(MAX((y-f)/sqrtf(1+s*s),MAX(-t*p[6],(t-1)*p[6])),fabsf(z*p[2]-x*p[3])-p[4]);}
 case 3:{float d=hyp(x-p[0],z-p[1])/p[2];return (y-(d<1?p[3]*(1-ss(d)):0))/1.05f;}
 case 4:{float a=(x-p[0])*p[2],b=(z-p[1])*p[3];return MAX(quarterD(p[9]-waveq(a,b,p[4]),y,p[7],p[8],p[9]),MAX(a-p[5],b-p[6]));}
 case 5:{x-=p[0];z-=p[1];float q=-(x*p[2]+z*p[3]),h=p[5],r=p[6],c=y>r?hyp(MAX(q,0),y-r):MAX(MAX(q-r,-y),r-hyp(q-r,y-r));return MAX(MAX(MIN(c,MAX(q,y-h)),MAX(-q-p[7],y-h)),fabsf(z*p[2]-x*p[3])-p[4]);}
 case 6:{x-=p[0];z-=p[2];float s=z*p[3]-x*p[4];return MAX(fabsf(hyp(s,y-p[1])-p[5]-p[6]/2)-p[6]/2,fabsf(x*p[3]+z*p[4])-p[7]);}
 case 7:{float bx=p[3]-p[0],by=p[4]-p[1],bz=p[5]-p[2],ax=x-p[0],ay=y-p[1],az=z-p[2],t=cl((ax*bx+ay*by+az*bz)/(bx*bx+by*by+bz*bz),0,1);ax-=bx*t;ay-=by*t;az-=bz*t;return sqrtf(ax*ax+ay*ay+az*az)-p[6]-(p[7]-p[6])*t;}
 case 8:{float a=hyp(x-p[0],z-p[2])-p[3]+p[5],b=fabsf(y-p[1])-p[4]+p[5];return hyp(MAX(a,0),MAX(b,0))+MIN(MAX(a,b),0)-p[5];}
 default:{x-=p[0];y-=p[1];z-=p[2];float u=x*p[6]+z*p[7],w=z*p[6]-x*p[7],A=u/p[3],B=y/p[4],C=w/p[5],k=sqrtf(A*A+B*B+C*C),g=sqrtf(A*A/p[3]/p[3]+B*B/p[4]/p[4]+C*C/p[5]/p[5]);return k<.05f?-MIN(p[3],MIN(p[4],p[5])):k*(k-1)/g*.92f;}}}
static float pools(float x,float y,float z){float o=9;for(int i=0;i<NPOOL;i++){const float*b=POOLB[i];if(x<b[0]||x>b[1]||z<b[2]||z>b[3])continue;float d=0;for(int j=0;j<POOLN[i];j++){const float*q=BASIN[i][j];float e=box(x-q[0],y-(4-q[4])/2,z-q[1],q[2],(4+q[4])/2,q[3],q[5]);d=j?smin(d,e,b[4]):e;}o=MIN(o,d);}return o;}
#define CS 3.f
#define REACH 1.7f
#define CX 44
#define CZ 36
static short*LST[CX*CZ];static int LN[CX*CZ];
static void lists(void){for(int k=0;k<CZ;k++)for(int i=0;i<CX;i++){short t[NSHAPE];int n=0;float x=X0-12+i*CS,z=Z0-12+k*CS;for(int s=0;s<NSHAPE;s++){const float*b=SB[s];if(x>b[1]+REACH||x+CS<b[0]-REACH||z>b[4]+REACH||z+CS<b[3]-REACH)continue;t[n++]=s;}LN[k*CX+i]=n;LST[k*CX+i]=malloc(2*n+2);memcpy(LST[k*CX+i],t,2*n);}}
// ground only: what the map seen from above is painted on. id: which shape is nearest, -1 floor, -2 pool
static float park_(V p,int ground,int*id){float d=p.y,o;int I=-1;int i=(int)floorf((p.x-X0+12)/CS),k=(int)floorf((p.z-Z0+12)/CS),c=i<0||k<0||i>=CX||k>=CZ?-1:k*CX+i;
 if(c>=0)for(int j=0;j<LN[c];j++){int s=LST[c][j];if(SK[s]!=3)continue;o=shape(3,SP[s],p.x,p.y,p.z);if(o<d)d=o;}
 if(p.y<1.7f){o=pools(p.x,p.y,p.z);if(-o>d){d=-o;I=-2;}}
 if(c>=0)for(int j=0;j<LN[c];j++){int s=LST[c][j];if(SK[s]==3||(ground&&!SG[s])||p.y>SB[s][2]+REACH)continue;o=shape(SK[s],SP[s],p.x,p.y,p.z);if(o<d){d=o;I=s;}}
 if(id)*id=I;return MIN(d,REACH);}
static inline float walls(V p){float d=1e9f;for(int i=0;i<NBOX;i++){const float*b=BOXES[i];d=MIN(d,box(p.x-b[0],p.y-b[1],p.z-b[2],b[3],b[4],b[5],.015f));}return d;}
static inline float park(V p){return MIN(park_(p,0,0),walls(p));}
static inline float seg(V p,V a,V b,float r){V ab=sub(b,a),ap=sub(p,a);float t=cl(dot(ap,ab)/dot(ab,ab),0,1);V q=sub(ap,mul(ab,t));return sqrtf(dot(q,q))-r;}
static float palms(V p){float d=1e9f;for(int i=0;i<NPALM;i++){const float*q=PALM[i];float bd=hyp(p.x-q[0],p.z-q[1]);if(bd>4.6f){d=MIN(d,bd-4.2f);continue;}V top=v(q[0]+q[3],q[2]-.42f,q[1]+q[4]);d=MIN(d,seg(p,v(q[0],-1,q[1]),top,.15f));if(p.y<q[2]-4.2f)continue;
  for(int k=0;k<17;k++){float a=k*2.39996f+i,len=2.5f+.5f*sinf(k*3.1f+i),lift=.95f-.1f*k;V dir=v(cosf(a),0,sinf(a)),m=add(top,add(mul(dir,len*.5f),v(0,lift,0))),e=add(top,add(mul(dir,len),v(0,lift-1.25f-.05f*k,0)));V w=norm(sub(m,top)),s=norm(cross(w,v(0,1,0)));V q2=sub(p,top);float u=dot(q2,s);V flat=sub(p,mul(s,u*.62f));d=MIN(d,MIN(seg(flat,top,m,.11f),seg(flat,m,e,.07f))*.8f);}}return d;}
static inline int inside(V p){return p.x>X0-.3f&&p.x<X1+.3f&&p.z>Z0-.3f&&p.z<Z1+.3f;}
static float all(V p){float d=inside(p)?park_(p,0,0):MIN(MIN(p.y+.42f,REACH),park_(v(cl(p.x,X0-3,X1+3),MAX(p.y,.5f),cl(p.z,Z0-3,Z1+3)),0,0)+.1f);d=inside(p)?d:MIN(p.y+.42f,REACH);return MIN(MIN(d,walls(p)),palms(p));}
#define GS .2f
#define GX 580
#define GY 84
#define GZ 470
static float*GR;static unsigned char*GF;static const float OX=X0-13,OY=-3.8f,OZ=Z0-13;
static void cache(void){size_t N=(size_t)GX*GY*GZ;GR=malloc(sizeof(float)*N);GF=malloc(N);
 #pragma omp parallel for schedule(dynamic,2)
 for(int k=0;k<GZ;k++)for(int j=0;j<GY;j++)for(int i=0;i<GX;i++){V p=v(OX+i*GS,OY+j*GS,OZ+k*GS);size_t c=((size_t)k*GY+j)*GX+i;GR[c]=all(p);GF[c]=0;for(int q=0;q<NLEAF;q++){const float*l=LEAF[q];float a=(p.x-l[0])/(l[3]+.4f),b=(p.y-l[1])/(l[4]+.4f),e=(p.z-l[2])/(l[3]+.4f);if(a*a+b*b+e*e<1){GF[c]=1;break;}}}}
// clouds of leaves: one little ball per cell, so the sun comes through in dapples
static float leaves(V p){float d=.4f;int in=0;for(int q=0;q<NLEAF;q++){const float*l=LEAF[q];float a=(p.x-l[0])/l[3],b=(p.y-l[1])/l[4],e=(p.z-l[2])/l[3];float r=sqrtf(a*a+b*b+e*e);if(r<1){in=1;break;}d=MIN(d,(r-1)*l[4]+.02f);}if(!in)return d;
 const float S=.36f;int i=(int)floorf(p.x/S),j=(int)floorf(p.y/S),k=(int)floorf(p.z/S);uint32_t h=(i*73856093u)^(j*19349663u)^(k*83492791u);h^=h>>13;h*=0x5bd1e995u;h^=h>>15;float fx=p.x/S-i,fy=p.y/S-j,fz=p.z/S-k,edge=MIN(MIN(MIN(fx,1-fx),MIN(fy,1-fy)),MIN(fz,1-fz))*S+.02f;if((h&255)>150)return edge;float r=.1f+.07f*((h>>8)&255)/255.f;V c=v(.5f+((h>>16)&15)/60.f-.12f,.5f,.5f+((h>>20)&15)/60.f-.12f);float D=S*sqrtf((fx-c.x)*(fx-c.x)+(fy-c.y)*(fy-c.y)*2.f+(fz-c.z)*(fz-c.z))-r;return MIN(D*.7f,edge);}
static inline float near_(V p){int i=(int)((p.x-OX)/GS+.5f),j=(int)((p.y-OY)/GS+.5f),k=(int)((p.z-OZ)/GS+.5f);if((unsigned)i<GX&&(unsigned)j<GY&&(unsigned)k<GZ){size_t c=((size_t)k*GY+j)*GX+i;float d=GR[c]-.175f;if(d<=.1f)d=all(p);return GF[c]?MIN(d,leaves(p)):d;}return MIN(p.y+.42f,REACH*2);}
static V nrm(V p){float e=.003f;float a=park(v(p.x+e,p.y-e,p.z-e)),b=park(v(p.x-e,p.y-e,p.z+e)),c=park(v(p.x-e,p.y+e,p.z-e)),d=park(v(p.x+e,p.y+e,p.z+e));return norm(v(a-b-c+d,-a-b+c+d,-a+b-c+d));}
static float*SKY;
static V sky(V d){float u=(atan2f(d.z,d.x)/(2*PI)+.5f)*512,w=(.5f-asinf(cl(d.y,-1,1))/PI)*256;int x=((int)u)&511,y=cl((int)w,0,255);float*q=SKY+3*(y*512+x);return v(q[0],q[1],q[2]);}
static inline uint32_t rn(uint32_t*s){uint32_t x=*s;x^=x<<13;x^=x>>17;x^=x<<5;return *s=x;} static inline float rf(uint32_t*s){return (rn(s)&0xffffff)/16777216.f;}
static int march(V o,V d,float far,V*hit){float t=.02f;for(int i=0;i<110;i++){V p=add(o,mul(d,t));if(p.y>12.8f&&d.y>0)return 0;float h=near_(p);if(h<.004f+t*.0008f){*hit=p;return 1;}t+=MAX(h*.96f,.008f);if(t>far)return 0;}return 0;}
static void onb(V n,V*a,V*b){*a=norm(fabsf(n.y)<.9f?cross(n,v(0,1,0)):cross(n,v(1,0,0)));*b=cross(n,*a);}
static V SUN;static float sunv(V p,V n,uint32_t*s){V a,b;onb(SUN,&a,&b);float r=SUN_R*sqrtf(rf(s)),t=2*PI*rf(s);V d=norm(add(SUN,add(mul(a,r*cosf(t)),mul(b,r*sinf(t))))),h;if(dot(n,d)<=0)return 0;return march(add(p,mul(n,.012f)),d,60,&h)?0:1;}
static V albedo(V p){if(!inside(p))return p.y>.5f?v(.2f,.22f,.1f):v(.5f,.38f,.26f);int id;float d=park_(p,0,&id);if(d>.2f)return v(.10f,.16f,.05f);if(id==-2)return v(.30f,.60f,.62f);if(id<0)return p.x>JX0&&p.x<JX1&&p.z>JZ0?v(.17f,.21f,.08f):v(.55f,.52f,.48f);return v(SC[id][0],SC[id][1],SC[id][2]);}
static V cosd(V n,uint32_t*s){V a,b;onb(n,&a,&b);float r=sqrtf(rf(s)),t=2*PI*rf(s);return norm(add(add(mul(a,r*cosf(t)),mul(b,r*sinf(t))),mul(n,sqrtf(MAX(0,1-r*r)))));}
static const V SE={SUN_E}; 
static V irr(V p,V n,int N,uint32_t*s){V sum=v(0,0,0);for(int i=0;i<N;i++){V o=add(p,mul(n,.012f)),nn=n,w=v(1,1,1);for(int b=0;b<4;b++){V d=cosd(nn,s),h;if(!march(o,d,70,&h)){V k=sky(d);if(b||1){k.x=MIN(k.x,5);k.y=MIN(k.y,5);k.z=MIN(k.z,5);}sum=add(sum,mv(w,k));break;}
      V hn=nrm(h);if(dot(hn,d)>0)hn=mul(d,-1);V al=albedo(h);w=mv(w,al);float c=MAX(0,dot(hn,SUN));if(c>0){float q=sunv(h,hn,s);if(q>0)sum=add(sum,mv(w,mul(SE,c/PI)));}o=add(h,mul(hn,.012f));nn=hn;}}return mul(sum,PI/N);}
int main(int ac,char**av){SUN=norm(v(SUNX,SUNY,SUNZ));char path[512];int spp=ac>3?atoi(av[3]):128;
  {float*b=malloc(4096*2048*12);FILE*f=fopen(av[1],"rb");if(!f||fread(b,12,4096*2048,f)!=4096*2048)return 1;fclose(f);SKY=calloc(512*256*3,4);for(int y=0;y<2048;y++)for(int x=0;x<4096;x++)for(int c=0;c<3;c++)SKY[3*((y/8)*512+x/8)+c]+=MIN(b[3*(y*4096+x)+c],6)/64;free(b);}
  lists();cache();fprintf(stderr,"ready\n");
  int W=PW,H=PH;float*out=malloc(W*H*12);const float LX=X1-X0,LZ=Z1-Z0;
  #define DROP(p) for(int k_=0;k_<90;k_++){float h_=park_(p,1,0);if(h_<.0015f)break;p.y-=h_;}
  #define GN(n,p) {float e=.003f,a=park_(v(p.x+e,p.y-e,p.z-e),1,0),b=park_(v(p.x-e,p.y-e,p.z+e),1,0),c=park_(v(p.x-e,p.y+e,p.z-e),1,0),d=park_(v(p.x+e,p.y+e,p.z+e),1,0);n=norm(v(a-b-c+d,-a-b+c+d,-a+b-c+d));if(n.y<.02f)n=v(0,1,0);}
  #pragma omp parallel for schedule(dynamic,4)
  for(int j=0;j<H;j++)for(int i=0;i<W;i++){uint32_t s=(j*7919u+i*104729u)*2654435761u|1;V p=v(cl(X0+(i+.5f)/W*LX,X0+.02f,X1-.02f),6,cl(Z0+(j+.5f)/H*LZ,Z0+.02f,Z1-.02f)),n;DROP(p) GN(n,p) float*q=out+3*(j*W+i);if(park(add(p,mul(n,.04f)))<.004f){q[0]=q[1]=q[2]=-1;continue;}V e=irr(p,n,spp,&s);q[0]=e.x;q[1]=e.y;q[2]=e.z;}
  snprintf(path,512,"%s/plan.f32",av[2]);FILE*f=fopen(path,"wb");fwrite(out,12,W*H,f);fclose(f);fprintf(stderr,"plan done\n");
  int SW=W*3/2,SH=H*3/2;uint8_t*sv=malloc(SW*SH);
  #pragma omp parallel for schedule(dynamic,4)
  for(int j=0;j<SH;j++)for(int i=0;i<SW;i++){uint32_t s=(j*6271u+i*15731u)*2654435761u|1;float t=0;for(int k=0;k<SUNN;k++){V p=v(cl(X0+(i+rf(&s))/SW*LX,X0+.02f,X1-.02f),6,cl(Z0+(j+rf(&s))/SH*LZ,Z0+.02f,Z1-.02f)),n;DROP(p) GN(n,p) if(dot(n,SUN)<.02f)n=norm(add(n,mul(SUN,.2f)));t+=sunv(add(p,mul(n,.006f)),n,&s);if(k==7&&(t==0||t==8)){t*=SUNN/8.f;break;}}sv[j*SW+i]=(uint8_t)(t/SUNN*255+.5f);}
  snprintf(path,512,"%s/sun.u8",av[2]);f=fopen(path,"wb");fwrite(sv,1,SW*SH,f);fclose(f);fprintf(stderr,"sun done\n");
  snprintf(path,512,"%s/verts.f32",av[2]);f=fopen(path,"rb");fseek(f,0,2);int n=ftell(f)/24;rewind(f);float*in=malloc(n*24),*vo=malloc(n*16);if(fread(in,24,n,f)!=n)return 1;fclose(f);
  #pragma omp parallel for schedule(dynamic,32)
  for(int i=0;i<n;i++){uint32_t s=(i+11)*2654435761u|1;V p=v(in[i*6],in[i*6+1],in[i*6+2]),m=v(in[i*6+3],in[i*6+4],in[i*6+5]);p=add(p,mul(m,.03f));for(int k=0;k<6;k++){float d=park(p);if(d>.025f)break;V g=nrm(p);p=add(p,mul(g,.03f-d));}if(park(p)<.008f){vo[i*4]=vo[i*4+1]=vo[i*4+2]=-1;vo[i*4+3]=0;continue;}V e=irr(p,m,spp*3,&s);float t=0;for(int k=0;k<64;k++)t+=sunv(p,m,&s);vo[i*4]=e.x;vo[i*4+1]=e.y;vo[i*4+2]=e.z;vo[i*4+3]=t/64;}
  snprintf(path,512,"%s/verts.out.f32",av[2]);f=fopen(path,"wb");fwrite(vo,16,n,f);fclose(f);return 0;}
