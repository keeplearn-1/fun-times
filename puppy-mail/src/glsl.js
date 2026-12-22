export const COMMON=/*glsl*/`
precision highp float;precision highp int;precision highp sampler2D;precision highp sampler2DShadow;
uniform mat4 uPV;uniform float uT,uWin,uLamp,uMir,uWz;uniform vec3 uCam,uDog;uniform sampler2D uBr,uGL;uniform vec4 uGE;uniform vec4 uPond;
uniform sampler2DShadow uS0,uS1;uniform mat4 uM0,uM1;uniform vec4 uLan[4];
const vec3 L=normalize(vec3(-7.,2.8,6.5));
const vec3 MOON=vec3(.70,.84,1.12)*1.02;const vec3 SKYC=vec3(.115,.155,.36);const vec3 GRDC=vec3(.050,.075,.11);
const vec3 WARM=vec3(1.,.49,.17);const vec3 LAMPC=vec3(1.,.57,.24)*.78;
float h1(vec2 p){p=fract(p*vec2(123.34,456.21));p+=dot(p,p+45.32);return fract(p.x*p.y);}
float vn(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h1(i),h1(i+vec2(1,0)),f.x),mix(h1(i+vec2(0,1)),h1(i+vec2(1,1)),f.x),f.y);}
float fbm(vec2 p){float a=.5,s=0.;for(int i=0;i<4;i++){s+=a*vn(p);p=mat2(1.6,1.2,-1.2,1.6)*p;a*=.5;}return s;}
vec4 sq(vec4 b){return b*b*4.;}
vec4 gl(vec2 p){return sq(texture(uGL,(p-uGE.xz)*uGE.yw));}
float hz_(vec2 p){float r=length(p+vec2(0.,.3))/3.,k=clamp((length(p)-1.2)*.5,0.,1.);return -.055*(1.-exp(-r*r))+.07*sin(p.x*.62+1.)*cos(p.y*.55)*k+.03*sin(p.x*1.7)*sin(p.y*1.5+2.)*k;}
float pondK(vec2 p){vec2 q=(p-uPond.xy)/uPond.zw;float a=atan(q.y,q.x);return length(q)/(1.+.10*sin(a*3.+1.)+.06*sin(a*5.));}
vec4 clip(vec3 w){if(uMir>.5)w.z=2.*uWz-w.z;return projectionMatrix*viewMatrix*vec4(w,1.);}
vec3 wind(vec3 p){float g=texture(uBr,p.xy*.035+vec2(uT*.018,uT*.007)).b;float s=sin(uT*1.5+p.x*1.3+p.y*.9)*.35+sin(uT*2.7+p.x*2.9-p.y*2.)*.15;return vec3(.55,.22,0.)*(g*1.5-.35+s*.55);}
`.replace(/projectionMatrix\*viewMatrix/g,'uPV');
export const LIGHT=/*glsl*/`
float shad(vec3 p,float b){vec3 c=(uM0*vec4(p,1.)).xyz*.5+.5;float s=1.;
 if(all(greaterThan(c.xy,vec2(.003)))&&all(lessThan(c.xy,vec2(.997)))){s=0.;const float r=1.5/4096.;float a=h1(gl_FragCoord.xy)*6.283;vec2 e=vec2(cos(a),sin(a))*r,f=vec2(-e.y,e.x);
  c.z-=b;s=texture(uS0,c)*.2+(texture(uS0,vec3(c.xy+e,c.z))+texture(uS0,vec3(c.xy-e,c.z))+texture(uS0,vec3(c.xy+f*2.,c.z))+texture(uS0,vec3(c.xy-f*2.,c.z)))*.2;}
 c=(uM1*vec4(p,1.)).xyz*.5+.5;if(all(greaterThan(c.xy,vec2(.01)))&&all(lessThan(c.xy,vec2(.99)))&&c.z<1.){const float r=2.2/1024.;c.z-=.006;float t=0.;for(int i=0;i<6;i++){float a=float(i)*1.047;t+=texture(uS1,vec3(c.xy+vec2(cos(a),sin(a))*r,c.z));}s*=t/6.;}
 return s;}
vec3 lan(vec3 P,vec3 N,float w,int n){vec3 E=vec3(0.);for(int i=0;i<n;i++){if(uLan[i].w<.01)continue;vec3 d=uLan[i].xyz-P;float r2=dot(d,d);E+=LAMPC*.62*uLan[i].w/(r2+.09)*max((dot(N,d)/sqrt(r2)+w)/(1.+w),0.)*smoothstep(20.,3.,r2);}return E;}
vec3 lit(vec3 a,vec3 N,vec3 P,vec4 k,float w,float s,int n){float nl=max((dot(N,L)+w)/(1.+w),0.);
 vec3 E=MOON*nl*s+mix(GRDC,SKYC,N.z*.5+.5)*k.x+MOON*k.w*1.3+WARM*k.y*uWin+LAMPC*k.z*uLamp+lan(P,N,w,n);return a*E;}
bool veil(vec3 P){vec3 a=uDog+vec3(0,0,.55)-uCam,b=P-uCam;float l=dot(a,a),h=dot(b,a)/l;if(h>.86||h<0.)return false;float d=length(b-a*h);float k=smoothstep(.62,.34,d)*smoothstep(.86,.74,h);k=max(k,smoothstep(1.1,.55,length(b)));
 return fract(52.9829189*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715))))<k*1.03-.02;}
vec3 fog(vec3 c,vec3 P){float d=distance(P,uCam);float f=1.-exp(-max(d-7.,0.)*.021);float m=exp(-max(P.z+.05,0.)*2.6)*smoothstep(5.,20.,d)*(.25+.5*texture(uBr,P.xy*.05+vec2(uT*.006,0.)).b);
 return mix(c,mix(vec3(.060,.085,.21),vec3(.13,.16,.34),clamp(P.z*.10,0.,1.)),clamp(f+m*.5,0.,.93));}
vec3 sheen(vec3 N,vec3 V,vec3 P,float r,float s){vec3 H=normalize(L+V);float p=mix(180.,8.,r);float q=pow(max(dot(N,H),0.),p)*(p+8.)*.02*s;vec3 o=MOON*q;for(int i=0;i<4;i++){if(uLan[i].w<.01)continue;vec3 d=uLan[i].xyz-P;float r2=dot(d,d);o+=LAMPC*.4*uLan[i].w/(r2+.1)*pow(max(dot(N,normalize(normalize(d)+V)),0.),p)*(p+8.)*.03;}return o;}
`;
// ---------- 静态模型 ----------
export const staticVS=/*glsl*/`in vec4 aN,aC,aB;in vec2 aG;out vec3 P,N;out vec4 C,B;out vec2 G;flat out int M;
void main(){P=position*12.;N=aN.xyz;M=int(aN.w*127.+.5);C=aC;B=sq(aB);G=aG*4.;gl_Position=clip(P);}`;
export const staticFS=/*glsl*/`in vec3 P,N;in vec4 C,B;in vec2 G;flat in int M;out vec4 o;
vec4 tri(vec3 p,vec3 w){return texture(uBr,p.yz)*w.x+texture(uBr,p.xz)*w.y+texture(uBr,p.xy)*w.z;}
void main(){if(uMir>.5){if(P.z<uWz-.02)discard;}else if((M==2||M==6)&&P.z>.12&&(distance(P.xy,vec2(-3.35,-4.6))>1.||distance(P,uCam)<1.2)&&veil(P))discard;vec3 n=normalize(N),V=normalize(uCam-P);
 vec3 al=pow(C.rgb,vec3(2.2));
 if(M==4){vec3 r=-V;float dn=max(-dot(r,n),.25);vec3 t=normalize(cross(vec3(0,0,1),n));vec2 q=vec2(dot(P,t),P.z)+vec2(dot(r,t),r.z)/dn*.55;
  float bl=texture(uBr,q*.42+.13).b;float lampy=exp(-dot(q-vec2(dot(P,t),P.z)*.6-vec2(0.,.42),q-vec2(dot(P,t),P.z)*.6-vec2(0.,.42))*2.2);
  float shelf=smoothstep(.03,.0,abs(fract(q.y*2.3+.1)-.5)-.03)*.55;float book=step(.45,h1(floor(vec2(q.x*17.,q.y*2.3+.6))))*step(fract(q.y*2.3+.6),.55+.3*h1(floor(vec2(q.x*17.,9.))))*.35;
  vec3 c=mix(vec3(.62,.17,.035),vec3(1.,.58,.20),clamp(bl*.9+lampy*.6,0.,1.))*(1.-shelf)*(1.-book);c*=(.75+1.9*lampy)*(1.+.05*sin(uT*7.+3.*sin(uT*3.1)));
  c*=mix(1.,.55,smoothstep(.09,.0,abs(fract(G.x*2.+.5)-.5)));o=vec4(fog(c*(.55+1.5*uWin),P),1.);return;}
 vec3 w=pow(abs(n),vec3(3.));w/=w.x+w.y+w.z;float e=smoothstep(.36,.66,C.a);vec4 t,u;float rough=.8,sp=.25,bump=.5;
 vec3 q=P;
 if(M==2){t=texture(uBr,vec2(G.x*1.5,G.y*.16)).aaaa*.7+texture(uBr,vec2(G.x*3.7,G.y*.42)).aaaa*.3;u=texture(uBr,G*vec2(2.,.5));al=mix(al,vec3(dot(al,vec3(.3,.6,.1)))*vec3(1.25,.98,.76),.42);al*=.42+1.12*t.r;al*=.78+.44*u.b;al*=mix(.62,1.75,e);rough=.6;bump=1.1;}
 else if(M==0){t=tri(q*.55,w);u=tri(q*1.7,w);al*=.66+.42*t.r+.26*u.r;al*=mix(.75,1.25,e);bump=.55;}
 else if(M==1){t=tri(q*1.1,w);u=tri(q*2.9,w);al*=.40+.72*t.r+.5*u.g;al*=mix(.50,1.62,e);rough=.7;bump=.9;}
 else if(M==3){t=tri(q*1.6,w);u=tri(q*4.3,w);al*=.42+.72*t.r+.42*u.g;al*=mix(.40,2.0,e);rough=.45;sp=.55;bump=.9;}
 else if(M==6){t=tri(q*3.,w);u=t;al*=.7+.6*t.r;al*=mix(.7,2.2,e);rough=.32;sp=1.6;bump=.3;}
 else {t=tri(q*2.4,w);u=t;al*=.80+.40*t.r;al*=mix(.7,1.3,e);rough=.35;sp=.7;bump=.25;}
 float hh=t.r*.7+u.g*.3;vec3 dx=dFdx(P),dy=dFdy(P);vec3 r1=cross(dy,n),r2=cross(n,dx);float det=dot(dx,r1);vec3 g=sign(det)*(dFdx(hh)*r1+dFdy(hh)*r2);float fade=smoothstep(14.,3.,distance(uCam,P));n=normalize(abs(det)*n-g*bump*.022*fade);
 float s=shad(P+n*.02,.0012);vec3 c=lit(al,n,P,B,0.,s,3);c+=sheen(n,V,P,rough,s)*sp*.35*(.4+t.r)*mix(vec3(1.),al*3.,.4);
 c+=SKYC*B.x*pow(clamp(1.-dot(n,V),0.,1.),4.)*.5*sp;o=vec4(fog(c,P),1.);}`;
export const depthFS=`out vec4 o;void main(){o=vec4(1.);}`;
// ---------- 地面 ----------
export const groundVS=/*glsl*/`out vec3 P;void main(){vec2 p=position.xy;P=vec3(p,hz_(p));float k=pondK(p);P.z-=.42*smoothstep(1.02,.55,k);gl_Position=clip(P);}`;
export const groundFS=/*glsl*/`in vec3 P;out vec4 o;uniform sampler2D uPath;
void main(){if(uMir>.5)discard;vec3 n=normalize(cross(dFdx(P),dFdy(P)));if(n.z<0.)n=-n;vec4 t=texture(uBr,P.xy*.33),u=texture(uBr,P.xy*1.3);float pa=texture(uPath,(P.xy-uGE.xz)*uGE.yw).r;
 vec3 g=mix(vec3(.030,.075,.030),vec3(.062,.135,.045),t.b)*(.55+.8*u.r);vec3 e=mix(vec3(.075,.048,.034),vec3(.15,.105,.075),u.r)*(.7+.5*t.g);
 vec3 a=mix(g,e,smoothstep(.35,.75,pa+(u.b-.5)*.5));a=mix(a,vec3(.018,.035,.04),smoothstep(1.03,.8,pondK(P.xy)));
 vec4 k=gl(P.xy);if(distance(P.xy,vec2(0.,-4.))>9.)k=vec4(max(k.x,.55),k.yzw);
 o=vec4(fog(lit(a,normalize(n+vec3(u.gb-.5,0.)*.5),P,k,0.,shad(P+vec3(0,0,.01),.0012),3),P),1.);}`;
// ---------- 草 ----------
export const grassVS=/*glsl*/`in vec3 iP;in vec4 iS;in vec4 iK;uniform float uGW;out vec3 P,N;out float t_;flat out vec4 K;
void main(){float t=position.y;t_=t;K=iK;float h=iS.x,a=iS.y,b=iS.z;vec2 d=vec2(cos(a),sin(a));vec3 w=wind(iP)*(.5+iK.w*.7);vec2 dd=iP.xy-uDog.xy;float dl=length(dd);float ps=smoothstep(.40,.08,dl)*step(dl,.5);
 vec2 lean=d*b*h+w.xy*h*.62+dd/max(dl,.01)*ps*h*1.1;float t2=t*t;h*=1.-.62*ps;
 vec3 p=iP+vec3(lean*t2,h*(t-.20*t2*min(length(lean)/h,1.6)));vec3 T=normalize(vec3(lean*2.*t,h));vec3 V=normalize(uCam-p);vec3 s=normalize(cross(T,V));s=normalize(mix(s,vec3(-d.y,d.x,0.)*sign(dot(s,vec3(-d.y,d.x,0.))+1e-4),.35));
 p+=s*position.x*iS.w*uGW*(1.-t*t*.96);P=p;N=normalize(vec3(lean/h*-.35+s.xy*position.x*.5,1.));gl_Position=clip(p);}`;
export const grassFS=/*glsl*/`in vec3 P,N;in float t_;flat in vec4 K;out vec4 o;
void main(){float t=clamp(t_,0.,1.);vec3 a=mix(vec3(.060,.185,.050),vec3(.285,.46,.085),K.x);a=mix(a,vec3(.025,.165,.120),K.y);a=mix(a,vec3(.42,.40,.16),step(.955,K.z)*.7);a*=(.75+.5*K.w)*mix(.16,1.28,pow(t,.85));
 vec4 k=gl(P.xy);k.x*=mix(.35,1.05,t);k.yz*=1.7;float s=shad(P,.0015);vec3 V=normalize(uCam-P);vec3 c=lit(a,normalize(N),P,k,.45,s,3);c+=a*MOON*s*pow(max(dot(V,-L),0.),3.)*1.1*t;c+=MOON*s*pow(max(dot(normalize(N+vec3(0,0,.2)),normalize(L+V)),0.),26.)*.10*t*t;o=vec4(fog(c,P),1.);}`;
// ---------- 枝叶（一根根弯曲的带子） ----------
export const strandVS=/*glsl*/`in vec4 iA,iB,iC;in vec4 iK;uniform float uSW;out vec3 P,N;out float t_;out float sd;flat out vec4 K;flat out float ty;
void main(){float t=position.y;t_=t;sd=position.x;K=iK;ty=iB.w;vec3 a=iA.xyz,b=iB.xyz,c=iC.xyz;float amp=iC.w;vec3 w=wind(c)*amp;w.z+=sin(uT*2.1+c.x*3.+c.y*2.)*amp*.10;b+=w*.35;c+=w;
 vec3 p=mix(mix(a,b,t),mix(b,c,t),t);vec3 T=normalize(mix(b-a,c-b,t)+1e-5);vec3 V=normalize(uCam-p);vec3 s=normalize(cross(T,V));
 float wd=ty<.5?mix(.55,1.,smoothstep(0.,.3,t))*(1.-pow(t,3.)*.97):ty<1.5?pow(max(sin(3.1416*min(t*.92+.06,1.)),0.),.75):(1.-t*t*.9);
 P=p+s*position.x*iA.w*uSW*wd;vec3 O=normalize(iC.xyz-iA.xyz+vec3(0.,0.,ty<.5?.55*length(iC.xyz-iA.xyz):.25*length(iC.xyz-iA.xyz)));N=normalize(O+s*position.x*.55);gl_Position=clip(P);}`;
export const strandFS=/*glsl*/`in vec3 P,N;in float t_;in float sd;flat in vec4 K;flat in float ty;out vec4 o;
void main(){float t=clamp(t_,0.,1.);if(uMir>.5){if(P.z<uWz)discard;}else if(P.z>.2&&veil(P))discard;vec3 V=normalize(uCam-P);vec3 a=pow(K.rgb,vec3(2.2))*(.72+.6*K.a);a*=ty<.5?mix(.20,1.45,pow(t,1.2)):mix(.55,1.2,t);if(ty>.5&&ty<1.5)a*=1.-.35*smoothstep(.35,0.,abs(sd));
 vec4 k=gl(P.xy);k.x=ty<.5?mix(.25,.95,t):mix(.45,.95,K.a);float hh=exp(-max(P.z-.4,0.)*.55);k.yz*=1.9*hh;float s=shad(P+N*.03,.002);vec3 n=normalize(N);vec3 c=lit(a,n,P,k,.35,s,3);c+=a*MOON*s*pow(max(dot(V,-L)*.5+.5,0.),4.)*.55;c+=MOON*s*pow(max(dot(n,normalize(L+V)),0.),18.)*.09*t;o=vec4(fog(c,P),1.);}`;
// ---------- 花 ----------
export const flowerVS=/*glsl*/`in vec4 iP,iQ;in vec3 iC;in vec3 aT;out vec3 P,N,C;out float c0;
void main(){vec3 p=position*iQ.w;vec3 z=normalize(iQ.xyz),x=normalize(cross(vec3(0.,1.,.01),z)),y=cross(z,x);float ca=cos(iP.w),sa=sin(iP.w);p.xy=mat2(ca,sa,-sa,ca)*p.xy;vec3 n=normal;n.xy=mat2(ca,sa,-sa,ca)*n.xy;P=iP.xyz+x*p.x+y*p.y+z*p.z+wind(iP.xyz)*.12*step(iP.z,.45);vec2 dd=iP.xy-uDog.xy;P.z-=smoothstep(.35,.05,length(dd))*.12*step(iP.z,.45);N=x*n.x+y*n.y+z*n.z;C=iC;c0=aT.x;gl_Position=clip(P);}`;
export const flowerFS=/*glsl*/`in vec3 P,N,C;in float c0;out vec4 o;void main(){if(uMir>.5)discard;vec3 a=pow(C,vec3(2.2));a=mix(a*(.72+.45*fract(c0)),vec3(.80,.36,.04),step(1.5,c0));vec4 k=gl(P.xy);k.yz*=1.8;k.x=max(k.x,.6);vec3 n=normalize(N);if(dot(n,uCam-P)<0.)n=-n;float s=shad(P+vec3(0,0,.03),.002);o=vec4(fog(lit(a*1.15,normalize(n+vec3(0,0,.6)),P,k,.5,s,3),P),1.);}`;
// ---------- 小狗 ----------
export const DOG=/*glsl*/`uniform mat4 uB[16];`;
export const furVS=DOG+/*glsl*/`in vec4 iR,iD;in vec4 iN,iK;uniform float uFW;uniform vec3 uVel;out vec3 P,N;out float t_;flat out vec4 K;
void main(){float t=position.y;t_=t;K=iK;mat4 b=uB[int(iR.w+.5)];vec3 r=(b*vec4(iR.xyz,1.)).xyz;mat3 m=mat3(b);vec3 n=m*iN.xyz,d=m*iD.xyz;float len=iD.w*1.15;vec3 w=(wind(r)*.35-uVel*.16);w.z*=.3;
 vec3 q=r+(n*(t*(1.-.45*t))*.72+d*pow(t,1.25)*.78+vec3(0,0,-.20)*t*t+w*t*t*.6)*len;float e=.12;float u=min(t+e,1.),v=u-e;vec3 T=normalize((n*(u*(1.-.45*u)-v*(1.-.45*v))*.72+d*(pow(u,1.25)-pow(v,1.25))*.78+(vec3(0,0,-.20)+w*.6)*(u*u-v*v)));
 vec3 V=normalize(uCam-q);vec3 s=normalize(cross(T,V));P=q+s*position.x*iN.w*127.*.0001*uFW*(1.-t*t*.88);N=normalize(n*.85+d*.25+s*position.x*.35);gl_Position=clip(P);}`;
export const furFS=/*glsl*/`in vec3 P,N;in float t_;flat in vec4 K;out vec4 o;
void main(){float t=clamp(t_,0.,1.);vec3 n=normalize(N),V=normalize(uCam-P);vec3 a=pow(K.rgb,vec3(2.2))*(.80+.34*K.a)*mix(.30,1.06,pow(t,.8));vec4 k=gl(P.xy);k.x=.42+.42*n.z;k.yz=vec2(k.y*2.0,0.);float s=shad(P+n*.05,.003);s=mix(s,1.,.12);
 vec3 c=lit(a,n,P,k,.55,s,4);float rim=pow(clamp(1.-dot(n,V),0.,1.),2.6);c+=a*(MOON*.45*s*(.35+.65*max(dot(n,L),0.))+SKYC*1.1)*rim*(.4+.9*t);c+=a*vec3(.12,.088,.070)*max(dot(n,V),0.);o=vec4(fog(c,P),1.);}`;
export const dogVS=DOG+/*glsl*/`in vec4 aC;in vec2 aP;uniform float uBlink;out vec3 P,N,O;out vec4 C;
void main(){vec3 p=position;int i=int(aP.x+.5);O=p;if(aP.y>.5)p.z=.6320-.015+(p.z-.6320+.015)*mix(1.,.08,uBlink);mat4 b=uB[i];P=(b*vec4(p,1.)).xyz;N=mat3(b)*normal;C=aC;gl_Position=clip(P);}`;
export const dogFS=/*glsl*/`in vec3 P,N,O;in vec4 C;out vec4 o;
void main(){vec3 n=normalize(N),V=normalize(uCam-P);vec3 a=pow(C.rgb,vec3(2.2));vec4 k=gl(P.xy);k.x=.8;k.yz=vec2(k.y*2.,0.);float s=shad(P+n*.03,.003);
 if(C.a>.8){float b=texture(uBr,O.xz*9.).r;float an=O.z<.39&&O.y<-.33?O.x*3.1:atan(O.x,-(O.y+.195));float ph=an*30.;float rib=.5+.5*cos(ph);float st=.5+.5*sin(O.z*330.+abs(sin(ph*.5))*2.6);a*=(.30+.85*rib)*(.66+.50*st)*(.8+.35*b);n=normalize(n+normalize(cross(vec3(0,0,1),n)+1e-4)*sin(ph)*.45);}
 vec3 c=lit(a,n,P,k,.25,s,4);
 if(C.a<.3){vec3 r=reflect(-V,n);float up=smoothstep(-.2,.7,r.z);c=a*.5+mix(vec3(.004),vec3(.05,.065,.12),up*up)*.30;float h=smoothstep(.93,.955,dot(r,normalize(vec3(-.32,-.72,.62))));c+=vec3(1.5,1.6,1.8)*h;c+=WARM*uWin*smoothstep(.8,.98,dot(r,normalize(vec3(-P.x,-1.2-P.y,.9-P.z))))*.5;}
 else c+=sheen(n,V,P,.45,s)*.25*(C.a<.6?1.:.1);if(C.a>.60&&C.a<.66)c+=a*vec3(.34,.30,.24);o=vec4(fog(c,P),1.);}`;
// ---------- 天空 ----------
export const skyVS=`out vec2 q;void main(){q=position.xy;gl_Position=vec4(position.xy,1.,1.);}`;
export const skyFS=/*glsl*/`uniform vec3 uR,uU,uF;in vec2 q;out vec4 o;
float tree(float a,float n,float seed,float hb,float hv){float m=-1.;for(int j=-1;j<=1;j++){float u=a*n,i=floor(u)+float(j);float r=h1(vec2(i,seed)),x=(u-i-.5-(r-.5)*.7);float h=hb+hv*h1(vec2(i,seed+3.));float ax=abs(x)/.62;float tooth=.10*fract((1.-ax)*5.);m=max(m,h*(1.-ax*.98+tooth*step(ax,1.)));}return m;}
void main(){vec3 d=normalize(uF+q.x*uR+q.y*uU);if(uMir>.5)d.z=-d.z;float e=max(d.z,0.);float a=atan(d.x,d.y);
 vec3 c=mix(vec3(.205,.225,.50),vec3(.085,.125,.40),smoothstep(0.,.17,e));c=mix(c,vec3(.024,.044,.185),smoothstep(.12,.55,e));c=mix(c,vec3(.010,.018,.085),smoothstep(.45,1.,e));
 vec3 ML=normalize(vec3(-.37,.88,.292));float ang=acos(clamp(dot(d,ML),-1.,1.));
 float mw=exp(-pow((e-.52-a*.35)*3.4,2.));c+=vec3(.05,.055,.12)*mw*fbm(vec2(a,e)*7.);
 for(int k=0;k<2;k++){float s=k==0?34.:80.;vec2 g=vec2(a,d.z*1.1)*s,i=floor(g);float r=h1(i+float(k)*19.);if(r>(k==0?.87:.90)){vec2 p=fract(g)-.5-(vec2(h1(i+3.),h1(i+7.))-.5)*.6;float tw=.65+.35*sin(uT*(1.+2.*h1(i+1.))+r*90.);c+=mix(vec3(.75,.86,1.),vec3(1.,.86,.7),h1(i+5.))*smoothstep(k==0?.085:.10,0.,length(p))*tw*(k==0?1.5:.55)*smoothstep(.03,.14,e)*smoothstep(.09,.2,ang);}}
 float R=.072;vec3 mx=normalize(cross(vec3(0,0,1),ML)),my=cross(ML,mx);vec2 m=vec2(dot(d,mx),dot(d,my))/R;float cr=fbm(m*1.5+4.)*.65+fbm(m*4.+9.)*.35;float cra=0.;for(int i=0;i<5;i++){vec2 cc=vec2(h1(vec2(float(i),2.)),h1(vec2(float(i),5.)))*1.5-.75;float rr=.08+.13*h1(vec2(float(i),8.));float dd=length(m-cc)/rr;cra+=smoothstep(1.,.75,dd)*.10-smoothstep(.25,0.,abs(dd-1.))*.06;}
 vec3 mc=mix(vec3(1.42,1.34,1.14),vec3(.86,.86,.90),smoothstep(.34,.66,cr))*(1.-.20*dot(m,m))*(1.-cra);
 c+=vec3(.55,.60,.80)*exp(-ang*15.)*.42+vec3(.20,.27,.55)*exp(-ang*4.2)*.40;c=mix(c,mc*2.1,smoothstep(R*1.015,R*.975,ang));
 float cl=smoothstep(.46,.80,fbm(vec2(a*2.6+uT*.004,e*13.)))*smoothstep(.05,.14,e)*smoothstep(.50,.24,e);c=mix(c,vec3(.10,.13,.32)+vec3(.62,.66,.82)*exp(-ang*5.)*.62,cl*.55);
 float t3=tree(a,34.,1.,.040,.028),t2=tree(a,25.,2.,.022,.036),t1=tree(a,19.,3.,.0,.044);float w=fwidth(d.z)*1.2;
 c=mix(c,vec3(.135,.160,.375),smoothstep(w,-w,d.z-t3));c=mix(c,vec3(.095,.122,.300),smoothstep(w,-w,d.z-t2));c=mix(c,vec3(.058,.084,.210),smoothstep(w,-w,d.z-t1));
 c=mix(c,vec3(.05,.075,.18),smoothstep(.02,-.03,d.z));o=vec4(c,1.);}`;
// ---------- 水 ----------
export const waterVS=`out vec3 P;void main(){P=vec3(position.xy*uPond.zw*1.35+uPond.xy,uWz);gl_Position=clip(P);}`;
export const waterFS=/*glsl*/`uniform sampler2D uRef;uniform vec2 uRes;in vec3 P;out vec4 o;
void main(){float k=pondK(P.xy);if(k>1.12)discard;vec3 V=normalize(uCam-P);vec2 g=(texture(uBr,P.xy*.42+vec2(uT*.012,uT*.007)).bg+texture(uBr,P.xy*.9-vec2(uT*.016,-.009*uT)).gb-1.)*.045;
 float r=length(P.xy-uDog.xy);vec3 n=normalize(vec3(g,1.));vec3 rf=texture(uRef,clamp(gl_FragCoord.xy/uRes+n.xy*vec2(.55,.9),.002,.998)).rgb;float f=.10+.90*pow(clamp(1.-dot(n,V),0.,1.),3.2);
 vec4 b=gl(P.xy);vec3 c=mix(vec3(.010,.040,.062)*(1.+.8*smoothstep(.6,1.,k)),rf,f);c+=MOON*pow(max(dot(n,normalize(L+V)),0.),240.)*1.2;c+=(WARM*b.y*uWin+LAMPC*b.z*uLamp)*.05;float ed=smoothstep(.90,1.03,k+(texture(uBr,P.xy*.8).b-.5)*.2);c+=vec3(.10,.15,.24)*ed*.35;o=vec4(fog(c,P),1.);}`;
// ---------- 光点 ----------
export const spriteVS=/*glsl*/`in vec4 iP,iC;in vec2 iE;out vec2 q;out vec4 C;out vec2 E;uniform vec3 uR,uU;void main(){q=position.xy;C=iC;E=iE;vec3 p=iP.xyz+(normalize(uR)*q.x+normalize(uU)*q.y)*iP.w;gl_Position=clip(p);}`;
export const spriteFS=/*glsl*/`in vec2 q;in vec4 C;in vec2 E;out vec4 o;void main(){float r=length(q);if(r>1.)discard;float a=E.x<.5?(pow(max(1.-r,0.),2.6)*.55+smoothstep(.24,.10,r)*1.6):E.x<1.5?pow(1.-r,2.2):smoothstep(1.,.1,r+(texture(uBr,q*.22+E.y).b-.5)*.9);o=vec4(C.rgb*a*C.a,E.x>1.5?a*C.a*.55:0.);}`;
// ---------- 后期 ----------
export const postVS=`out vec2 u;void main(){u=position.xy*.5+.5;gl_Position=vec4(position.xy,0.,1.);}`;
const PH=`precision highp float;precision highp sampler2D;in vec2 u;out vec4 o;`;
export const cocFS=PH+/*glsl*/`uniform sampler2D tC,tD;uniform vec4 uCF;uniform vec2 uN;float lz(float z){return 2.*uN.x*uN.y/(uN.y+uN.x-(z*2.-1.)*(uN.y-uN.x));}
void main(){float z=lz(texture(tD,u).r);float c=clamp((1.-uCF.x/z)*uCF.y,-uCF.w,uCF.z);if(z<uCF.x)c=clamp((1.-uCF.x/z)*uCF.y*1.2,-uCF.w,0.);if(z>120.)c=.05;vec3 k=texture(tC,u).rgb;if(any(isnan(k))||any(isinf(k))){k=texture(tC,u+vec2(.004,.004)).rgb;if(any(isnan(k)))k=vec3(.05);}k=min(k,vec3(9.));o=vec4(k,c);}`;
export const dofFS=PH+/*glsl*/`uniform sampler2D tC;uniform vec2 uPx;void main(){vec4 c=texture(tC,u);float a=2.39996;vec3 s=c.rgb;float w=1.;float R=max(abs(c.a),.0);
 for(int i=1;i<44;i++){float f=sqrt(float(i)/44.);vec2 d=vec2(cos(float(i)*a),sin(float(i)*a))*f*uPx*11.;vec4 t=texture(tC,u+d);float rr=f*11.;float tc=abs(t.a)*11.;if(t.a>c.a)tc=min(tc,abs(c.a)*11.);float m=smoothstep(rr-1.,rr+1.,tc);s+=t.rgb*m;w+=m;}o=vec4(s/w,c.a);}`;
export const downFS=PH+/*glsl*/`uniform sampler2D tC;uniform vec2 uPx;uniform float uTh;vec3 g(vec2 d){vec3 c=texture(tC,u+d*uPx).rgb;if(any(isnan(c))||any(isinf(c)))c=vec3(0.);if(uTh>0.){float l=max(c.r,max(c.g,c.b));c*=max(l-uTh,0.)/max(l,1e-3);c=min(c,vec3(6.));}return c;}
void main(){o=vec4(g(vec2(0))*.25+(g(vec2(1,1))+g(vec2(-1,1))+g(vec2(1,-1))+g(vec2(-1,-1)))*.125+(g(vec2(2,0))+g(vec2(-2,0))+g(vec2(0,2))+g(vec2(0,-2)))*.0625,1.);}`;
export const upFS=PH+/*glsl*/`uniform sampler2D tC,tB;uniform vec2 uPx;void main(){vec3 s=vec3(0.);for(int x=-1;x<=1;x++)for(int y=-1;y<=1;y++){float w=(x==0?2.:1.)*(y==0?2.:1.);s+=texture(tC,u+vec2(x,y)*uPx).rgb*w;}o=vec4(s/16.*.85+texture(tB,u).rgb,1.);}`;
export const outFS=PH+/*glsl*/`uniform sampler2D tC,tD,tF,tB;uniform float uT,uExp,uFade;uniform vec2 uRes;
#define saturate(a) clamp(a,0.,1.)
vec3 agxC(vec3 x){vec3 x2=x*x,x4=x2*x2;return 15.5*x4*x2-40.14*x4*x+31.96*x4-6.868*x2*x+.4298*x2+.1191*x-.00232;}
vec3 agx(vec3 c){const mat3 A=mat3(vec3(.6274,.0691,.0164),vec3(.3293,.9195,.0880),vec3(.0433,.0113,.8956));const mat3 B=mat3(vec3(1.6605,-.1246,-.0182),vec3(-.5876,1.1329,-.1006),vec3(-.0728,-.0083,1.1187));
 const mat3 I=mat3(vec3(.856627153315983,.137318972929847,.11189821299995),vec3(.0951212405381588,.761241990602591,.0767994186031903),vec3(.0482516061458583,.101439036467562,.811302368396859));const mat3 O=mat3(vec3(1.1271005818144368,-.1413297634984383,-.14132976349843826),vec3(-.11060664309660323,1.157823702216272,-.11060664309660294),vec3(-.016493938717834573,-.016493938717834257,1.2519364065950405));
 c=I*(A*c);c=clamp((log2(max(c,1e-10))+12.47393)/16.5,0.,1.);c=agxC(c);float l=dot(c,vec3(.2126,.7152,.0722));c=pow(max(c,0.),vec3(1.30));c=l+(c-l)*1.30;c=O*c;c=pow(max(c,0.),vec3(2.2));return clamp(B*c,0.,1.);}
void main(){vec4 s=texture(tC,u),f=texture(tF,u);if(any(isnan(s))||any(isinf(s)))s.rgb=f.rgb;vec3 c=mix(s.rgb,f.rgb,smoothstep(.06,.22,abs(f.a)));c+=texture(tB,u).rgb*.13;c=agx(c*uExp);c=pow(c,vec3(1./2.2));
 vec2 q=u-.5;c*=1.-dot(q,q)*.62;c=mix(c,c*c*(3.-2.*c),.14);float g=fract(sin(dot(gl_FragCoord.xy+fract(uT)*61.,vec2(12.9898,78.233)))*43758.5453);c+=(g-.5)*.012;o=vec4(c*uFade,1.);}`;
