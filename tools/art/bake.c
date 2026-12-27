// Path-traces real bounced light into the park. Same shapes as game/park.js.
// ./bake sky.raw out/ : reads out/geom.h values compiled in, out/verts.f32 (x y z nx ny nz)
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
static inline float basin(float bx,float bz,float hx,float hz,float dp,float r,float x,float y,float z){return box(x-bx,y-(4-dp)/2,z-bz,hx,(4+dp)/2,hz,r);}
static float pool(float x,float y,float z){return smin(basin(-9,-1,5.6f,5.2f,2.5f,2.72f,x,y,z),basin(1,-1,5.5f,3.7f,1.5f,1.72f,x,y,z),1.5f);}
static inline float pipe_(float t,float y,float h,float r,float l){return MAX(MAX(MAX(fabsf(t-l/2)-l/2,fabsf(y-h/2)-h/2),-1),r-hyp(t,y-r));}
static inline float waveQ(float x,float z){float a=x+AX,b=z+AZ,c=7;return a<c&&b<c?MAX(0,c-hyp(c-a,c-b)):MIN(a,b);}
static float terrain(float x,float y,float z){
  float dh=hyp(x-18.5f,z-2.6f)/3.4f,f=dh<1?.62f*(1-ss(dh)):0,d=MAX(MIN(y,(y-f)/1.04f),-pool(x,y,z));
  if(x<10&&(x<-14||z<-8))d=MIN(d,MAX(MAX(pipe_(WAVE_L-waveQ(x,z),y,1.9f,2.2f,WAVE_L),x-9),z-9));
  if(z>11){d=MIN(d,MAX(MAX(pipe_(z-FRONT_TOE,y,1.5f,1.9f,FRONT_L),-13-x),x-3)); float q=AZ-.5f-z,c=y>1.25f?hyp(MAX(q,0),y-1.25f):MAX(MAX(q-1.25f,-y),1.25f-hyp(q-1.25f,y-1.25f)); d=MIN(d,MAX(MAX(MIN(c,MAX(q,y-3.1f)),8-x),x-22));}
  if(x>7&&x<12)d=MIN(d,MAX(pipe_(10.6f-x,y,.72f,5,KICK_L),fabsf(z+1)-1.6f));
  if(x>13&&z<-4){float t=1-(z+9)/4,g=ss(t),s=t>0&&t<1?6*t*(1-t)/4:0; d=MIN(d,MAX(MAX(MAX((y-g)/sqrtf(1+s*s),18.6f-x),-9.2f-z),z+5)); d=MIN(d,box(x-(13.5f+AX+1)/2,y-.5f,z-(-9-AZ-1)/2,(AX+1-13.5f)/2,.5f,(-9+AZ+1)/2,.03f));}
  return d; }
static float park(V p){float d=terrain(p.x,p.y,p.z);for(int i=0;i<NBOX;i++){const float*b=BOXES[i];float k=box(p.x-b[0],p.y-b[1],p.z-b[2],b[3],b[4],b[5],.015f);d=MIN(d,k);}return d;}
static inline float seg(V p,V a,V b,float r){V ab=sub(b,a),ap=sub(p,a);float t=cl(dot(ap,ab)/dot(ab,ab),0,1);V q=sub(ap,mul(ab,t));return sqrtf(dot(q,q))-r;}
static float palms(V p){float d=1e9f;for(int i=0;i<NPALM;i++){const float*q=PALM[i];float bd=hyp(p.x-q[0],p.z-q[1]);if(bd>4.6f){d=MIN(d,bd-4.2f);continue;}V top=v(q[0]+q[3],q[2]-.42f,q[1]+q[4]);d=MIN(d,seg(p,v(q[0],-1,q[1]),top,.15f));if(p.y<q[2]-4.2f)continue;
  for(int k=0;k<17;k++){float a=k*2.39996f+i,len=2.5f+.5f*sinf(k*3.1f+i),lift=.95f-.1f*k;V dir=v(cosf(a),0,sinf(a)),m=add(top,add(mul(dir,len*.5f),v(0,lift,0))),e=add(top,add(mul(dir,len),v(0,lift-1.25f-.05f*k,0)));V w=norm(sub(m,top)),s=norm(cross(w,v(0,1,0)));V q2=sub(p,top);float u=dot(q2,s);V flat=sub(p,mul(s,u*.62f));d=MIN(d,MIN(seg(flat,top,m,.11f),seg(flat,m,e,.07f))*.8f);}}return d;}
static float all(V p){float d=MIN(park(p),palms(p));d=MIN(d,p.y+.6f>0?MAX(p.y+.42f,-1e9f)+(fabsf(p.x)<AX+.2f&&fabsf(p.z)<AZ+.2f?1e9f:0):0);return d;}
#define GS .16f
#define GX 512
#define GY 96
#define GZ 368
static float*GR;static uint32_t*GM;static void cache(void){GR=malloc(sizeof(float)*GX*GY*GZ);GM=malloc(4*GX*GY*GZ);
 #pragma omp parallel for schedule(dynamic,2)
 for(int k=0;k<GZ;k++)for(int j=0;j<GY;j++)for(int i=0;i<GX;i++){V p=v((i-GX/2)*GS,j*GS-3.2f,(k-GZ/2)*GS);int c=(k*GY+j)*GX+i;GR[c]=all(p);uint32_t m=0;for(int b=0;b<NBOX;b++){const float*q=BOXES[b];if(box(p.x-q[0],p.y-q[1],p.z-q[2],q[3],q[4],q[5],0)<.7f)m|=1u<<b;}if(palms(p)<.7f)m|=1u<<31;if(pool(p.x,p.y,p.z)<1.2f)m|=1u<<30;GM[c]=m;}}
static float quick(V p,uint32_t m){float d=terrain(p.x,p.y,p.z);for(uint32_t q=m&0x3fffffff;q;q&=q-1){const float*b=BOXES[__builtin_ctz(q)];float k=box(p.x-b[0],p.y-b[1],p.z-b[2],b[3],b[4],b[5],.015f);d=MIN(d,k);}if(m>>31)d=MIN(d,palms(p));if(fabsf(p.x)>AX+.2f||fabsf(p.z)>AZ+.2f)d=MIN(d,p.y+.42f);return MIN(d,.6f);}
static inline float near_(V p){int i=(int)(p.x/GS+GX/2+.5f),j=(int)((p.y+3.2f)/GS+.5f),k=(int)(p.z/GS+GZ/2+.5f);if((unsigned)i<GX&&(unsigned)j<GY&&(unsigned)k<GZ){int c=(k*GY+j)*GX+i;float d=GR[c]-.14f;if(d>.1f)return d;return quick(p,GM[c]);}return all(p);}
static V nrm(V p){float e=.003f;float a=park(v(p.x+e,p.y-e,p.z-e)),b=park(v(p.x-e,p.y-e,p.z+e)),c=park(v(p.x-e,p.y+e,p.z-e)),d=park(v(p.x+e,p.y+e,p.z+e));return norm(v(a-b-c+d,-a-b+c+d,-a+b-c+d));}
static float*SKY;
static V sky(V d){float u=(atan2f(d.z,d.x)/(2*PI)+.5f)*512,w=(.5f-asinf(cl(d.y,-1,1))/PI)*256;int x=((int)u)&511,y=cl((int)w,0,255);float*q=SKY+3*(y*512+x);return v(q[0],q[1],q[2]);}
static inline uint32_t rn(uint32_t*s){uint32_t x=*s;x^=x<<13;x^=x>>17;x^=x<<5;return *s=x;} static inline float rf(uint32_t*s){return (rn(s)&0xffffff)/16777216.f;}
static int march(V o,V d,float far,V*hit){float t=.02f;for(int i=0;i<110;i++){V p=add(o,mul(d,t));if(p.y>11.5f&&d.y>0)return 0;float h=near_(p);if(h<.004f+t*.0008f){*hit=p;return 1;}t+=MAX(h*.96f,.008f);if(t>far)return 0;}return 0;}
static void onb(V n,V*a,V*b){*a=norm(fabsf(n.y)<.9f?cross(n,v(0,1,0)):cross(n,v(1,0,0)));*b=cross(n,*a);}
static V SUN;static float sunv(V p,V n,uint32_t*s){V a,b;onb(SUN,&a,&b);float r=SUN_R*sqrtf(rf(s)),t=2*PI*rf(s);V d=norm(add(SUN,add(mul(a,r*cosf(t)),mul(b,r*sinf(t))))),h;if(dot(n,d)<=0)return 0;return march(add(p,mul(n,.012f)),d,60,&h)?0:1;}
static V albedo(V p){if(p.y<-.02f&&fabsf(p.x)<AX&&fabsf(p.z)<AZ)return v(.30f,.60f,.62f);if(fabsf(p.x)>AX+.3f||fabsf(p.z)>AZ+.3f)return p.y>.5f?v(.2f,.22f,.1f):v(.5f,.38f,.26f);return v(.63f,.60f,.56f);}
static V cosd(V n,uint32_t*s){V a,b;onb(n,&a,&b);float r=sqrtf(rf(s)),t=2*PI*rf(s);return norm(add(add(mul(a,r*cosf(t)),mul(b,r*sinf(t))),mul(n,sqrtf(MAX(0,1-r*r)))));}
static const V SE={SUN_E}; 
static V irr(V p,V n,int N,uint32_t*s){V sum=v(0,0,0);for(int i=0;i<N;i++){V o=add(p,mul(n,.012f)),nn=n,w=v(1,1,1);for(int b=0;b<4;b++){V d=cosd(nn,s),h;if(!march(o,d,70,&h)){V k=sky(d);if(b||1){k.x=MIN(k.x,5);k.y=MIN(k.y,5);k.z=MIN(k.z,5);}sum=add(sum,mv(w,k));break;}
      V hn=nrm(h);if(dot(hn,d)>0)hn=mul(d,-1);V al=albedo(h);w=mv(w,al);float c=MAX(0,dot(hn,SUN));if(c>0){float q=sunv(h,hn,s);if(q>0)sum=add(sum,mv(w,mul(SE,c/PI)));}o=add(h,mul(hn,.012f));nn=hn;}}return mul(sum,PI/N);}
int main(int ac,char**av){SUN=norm(v(SUNX,SUNY,SUNZ));char path[512];int spp=ac>3?atoi(av[3]):128;
  {float*b=malloc(4096*2048*12);FILE*f=fopen(av[1],"rb");if(!f||fread(b,12,4096*2048,f)!=4096*2048)return 1;fclose(f);SKY=calloc(512*256*3,4);for(int y=0;y<2048;y++)for(int x=0;x<4096;x++)for(int c=0;c<3;c++)SKY[3*((y/8)*512+x/8)+c]+=MIN(b[3*(y*4096+x)+c],6)/64;free(b);}
  cache();
  int W=PW,H=PH;float*out=malloc(W*H*12);
  #pragma omp parallel for schedule(dynamic,4)
  for(int j=0;j<H;j++)for(int i=0;i<W;i++){uint32_t s=(j*7919u+i*104729u)*2654435761u|1;V p=v(((i+.5f)/W*2-1)*AX,6,((j+.5f)/H*2-1)*AZ);p.x=cl(p.x,-AX+.02f,AX-.02f);p.z=cl(p.z,-AZ+.02f,AZ-.02f);for(int k=0;k<90;k++){float h=park(p);if(h<.0015f)break;p.y-=h;}V n=nrm(p);if(n.y<.02f)n=v(0,1,0);V e=irr(p,n,spp,&s);float*q=out+3*(j*W+i);q[0]=e.x;q[1]=e.y;q[2]=e.z;}
  snprintf(path,512,"%s/plan.f32",av[2]);FILE*f=fopen(path,"wb");fwrite(out,12,W*H,f);fclose(f);fprintf(stderr,"plan done\n");
  int SW=W*2,SH=H*2;uint8_t*sv=malloc(SW*SH);
  #pragma omp parallel for schedule(dynamic,4)
  for(int j=0;j<SH;j++)for(int i=0;i<SW;i++){uint32_t s=(j*6271u+i*15731u)*2654435761u|1;float t=0;for(int k=0;k<28;k++){V p=v(((i+rf(&s))/SW*2-1)*AX,6,((j+rf(&s))/SH*2-1)*AZ);p.x=cl(p.x,-AX+.02f,AX-.02f);p.z=cl(p.z,-AZ+.02f,AZ-.02f);for(int q=0;q<90;q++){float h=park(p);if(h<.0015f)break;p.y-=h;}V n=nrm(p);if(n.y<.02f)n=v(0,1,0);if(dot(n,SUN)<.02f)n=norm(add(n,mul(SUN,.2f)));t+=sunv(add(p,mul(n,.006f)),n,&s);}sv[j*SW+i]=(uint8_t)(t/28*255+.5f);}
  snprintf(path,512,"%s/sun.u8",av[2]);f=fopen(path,"wb");fwrite(sv,1,SW*SH,f);fclose(f);fprintf(stderr,"sun done\n");
  snprintf(path,512,"%s/verts.f32",av[2]);f=fopen(path,"rb");fseek(f,0,2);int n=ftell(f)/24;rewind(f);float*in=malloc(n*24),*vo=malloc(n*16);if(fread(in,24,n,f)!=n)return 1;fclose(f);
  #pragma omp parallel for schedule(dynamic,32)
  for(int i=0;i<n;i++){uint32_t s=(i+11)*2654435761u|1;V p=v(in[i*6],in[i*6+1],in[i*6+2]),m=v(in[i*6+3],in[i*6+4],in[i*6+5]);p=add(p,mul(m,.03f));for(int k=0;k<6;k++){float d=park(p);if(d>.025f)break;V g=nrm(p);p=add(p,mul(g,.03f-d));}V e=irr(p,m,spp*3,&s);float t=0;for(int k=0;k<64;k++)t+=sunv(p,m,&s);vo[i*4]=e.x;vo[i*4+1]=e.y;vo[i*4+2]=e.z;vo[i*4+3]=t/64;}
  snprintf(path,512,"%s/verts.out.f32",av[2]);f=fopen(path,"wb");fwrite(vo,16,n,f);fclose(f);return 0;}
