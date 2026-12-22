import os
D=os.path.dirname(os.path.abspath(__file__))
# 从静态图脚本里取出小屋部分，改造成可导出的场景
s=open(os.path.join(D,'cottage_still.py'),encoding='utf8').read()
a=s.index('# 地面\n');head=s[:a]
def r(x,y):
    global head
    assert x in head,x
    head=head.replace(x,y)
r("SC=float(sys.argv[1]);SM=int(sys.argv[2]);OUT=sys.argv[3]","SPP=int(sys.argv[1]);OUT=sys.argv[2]")
r("subdivisions=4","subdivisions=3")
# 收集器：额外记录木纹坐标和材质编号
i=head.index('class Bag:');j=head.index('def cube(')
head=head[:i]+'''MID={'wall':0,'stones':1,'under':2,'beams':2,'shingles':3,'panes':4,'props':5,'iron':6,'ground':7,'wood2':2,'cloth':5}
ALL=[]
class Bag:
    def __init__(s,name,m):s.n=name;s.m=m;s.V=[];s.F=[];s.C=[];s.G=[];s.k=0
    def add(s,V,F,c,g=None):
        s.V.append(np.asarray(V,float))
        for f in np.asarray(F).tolist():
            f=[q+s.k for q in f];s.F.append(f[:3])
            if len(f)==4:s.F.append([f[0],f[2],f[3]])
        s.k+=len(V);c=np.asarray(c,float);s.C.append(np.broadcast_to(c,(len(V),3)) if c.ndim==1 else c)
        s.G.append(np.stack([V[:,0]+V[:,1]*.7,V[:,2]],1) if g is None else g)
    def done(s,mods=()):
        ALL.append((s.n,np.concatenate(s.V),np.array(s.F),np.concatenate(s.C),np.concatenate(s.G)))
'''+head[j:]
r("sd[0]+=1;V=wob(V,.028,2.2,sd[0]*3.1);","sd[0]+=1;gg=np.stack([V[:,0]+V[:,1]+sd[0]*.37,V[:,2]+sd[0]*1.7],1);V=wob(V,.028,2.2,sd[0]*3.1);")
r("b.add(V@np.stack([x,y,z])+(p+q)/2,F,c*U(.8,1.2))","b.add(V@np.stack([x,y,z])+(p+q)/2,F,c*U(.8,1.2),gg)")
r("sd=[0],nn=9","sd=[0],nn=6")
# 右墙也开一扇窗
r("window(.52,.90,.42,.46,'l')","window(.52,.90,.42,.46,'l');window(-.12,.92,.42,.46,'r')")
r("    if face=='l':\n","    if face=='r':\n        for i in range(n0,len(b.V)):P=b.V[i];b.V[i]=np.stack([-P[:,1]-.12,P[:,0],P[:,2]],1)\n    if face=='l':\n")
r("b.add(V+[-1.04,-.52,.90],F,[1,1,1])","b.add(V+[-1.04,-.52,.90],F,[1,1,1]);b.add(V+[1.04,-.12,.92],F,[1,1,1])")
r("beam((-1.04,-.05,.1),(-1.04,-.05,1.4),.12,.1)","beam((-1.04,-.05,.1),(-1.04,-.05,1.4),.12,.1);beam((1.04,.42,.1),(1.04,.42,1.4),.12,.1)")
r("for i in range(12):k+=1;st((-1.05,","for i in range(12):\n      for wx in(-1.05,1.05):k+=1;st((wx,")
# 小路换成一条能走的长路
i=head.index('path=[]\n');j=head.index("st((dx,-1.36,.05)")
head=head[:i]+'''path=[]
PX=lambda y:dx+.95*np.sin((-1.4-y)*.74)*np.clip((-1.4-y)/2.2,0,1)
yy=-1.72;kk=0
while yy>-9.6:
    kk+=1;w_=[(-.21,.21),(-.02,),(-.24,.16)][kk%3]
    for sx in w_:
        X=PX(yy)+sx+U(-.05,.05);Y=yy+U(-.06,.06);path.append((X,Y));k+=1;big=1.28 if len(w_)==1 else 1
        st((X,Y,gz(X,Y)+.008),(.205*big*U(.88,1.1),.165*U(.9,1.12),.05),k,.7,rot(0,0,U(-.5,.5)),hexc('a39aa6')*U(.85,1.1))
    yy-=.37
'''+head[j:]
r("for x,y,s in((1.55,-1.5,.2),(1.85,-1.35,.13),(-1.75,-1.2,.17),(2.9,-2.6,.26),(-2.9,-.6,.3))","ROCKS=[(1.75,-1.55,.2),(2.02,-1.4,.13),(-1.85,-1.35,.17),(-5.3,-6.4,.42),(5.6,-7.3,.38),(-2.6,-7.4,.2),(1.6,-3.0,.15),(-5.6,-3.0,.3),(5.4,-2.0,.36),(2.3,-7.6,.17)]\nfor x,y,s in ROCKS")
r("b.done();path=np.array(path)","POND=(3.55,-5.0,1.55,1.15)\nfor i in range(30):\n    q=i/30*6.2832+U(-.05,.05);e=1+.10*math.sin(q*3+1)+.06*math.sin(q*5);X=POND[0]+POND[2]*1.05*e*math.cos(q);Y=POND[1]+POND[3]*1.06*e*math.sin(q);z=U(.10,.21);k+=1;st((X,Y,gz(X,Y)-.02),(z*1.25,z,z*.72),k,.78,rot(0,0,U(0,3)))\nb.done();path=np.array(path)")
r("gz=lambda x,y:-.035*(np.hypot(x,y+.3)/2.2)**2.3*np.clip(1.4-np.hypot(x,y)/14,0.3,1)+.05*np.sin(x*1.3+1)*np.cos(y*1.1)",
"gz=lambda x,y:(-.055*(1-np.exp(-(np.hypot(x,y+.3)/3.)**2))+.07*np.sin(x*.62+1)*np.cos(y*.55)*np.clip((np.hypot(x,y)-1.2)/2,0,1)+.03*np.sin(x*1.7)*np.sin(y*1.5+2)*np.clip((np.hypot(x,y)-1.2)/2,0,1))")
tail='''
# ---------- 新道具 ----------
b=Bag('wood2',Mwd)
LAN=[]
for y,s in((-7.0,-1),(-5.1,1),(-3.3,-1)):
    X=float(PX(y))+s*.86;z=float(gz(X,y));le=s*-.05
    beam((X,y,z-.1),(X+le,y+.02,z+1.42),.10,.10,hexc('6d4630'));beam((X+le-s*.06,y,z+1.36),(X+le-s*.40,y,z+1.43),.065,.065,hexc('6d4630'));beam((X+le,y,z+1.12),(X+le-s*.25,y,z+1.37),.045,.045,hexc('6d4630'))
    LAN.append((X+le-s*.34,y,z+1.19))
# 长椅
bx,by=-3.35,-4.6;bz=float(gz(bx,by));Rb=rot(0,0,1.05);tb=lambda p:tuple(Rb@np.array(p,float)+[bx,by,bz])
for i in range(3):beam(tb((-.72,-.13+i*.14,.40)),tb((.72,-.13+i*.14,.40)),.125,.05,hexc('8d5e3e'))
for i in range(2):beam(tb((-.72,.24+i*.03,.62+i*.17)),tb((.72,.24+i*.03,.62+i*.17)),.05,.135,hexc('8d5e3e'))
for s in(-.6,.6):beam(tb((s,-.12,-.05)),tb((s,-.12,.39)),.08,.08);beam(tb((s,.18,-.05)),tb((s,.27,.88)),.08,.08);beam(tb((s,-.16,.35)),tb((s,.22,.35)),.07,.06)
# 篱笆
FEN=[]
def fence(pts):
    for (x0,y0),(x1,y1) in zip(pts[:-1],pts[1:]):
        n=max(1,int(math.hypot(x1-x0,y1-y0)/.21))
        for i in range(n):
            t=(i+.5)/n;x=x0+(x1-x0)*t;y=y0+(y1-y0)*t;z=float(gz(x,y));h=.60+.05*math.sin(i*2.3)+U(-.04,.05);FEN.append((x,y));beam((x,y,z-.06),(x+U(-.03,.03),y+U(-.03,.03),z+h),.115,.035,hexc('b9a48c')*U(.8,1.1),nn=4)
        for zz in(.20,.44):beam((x0,y0,float(gz(x0,y0))+zz),(x1,y1,float(gz(x1,y1))+zz+U(-.02,.02)),.03,.075,hexc('a08a72'),nn=6)
fence([(-5.9,-8.2),(-6.15,-6.7),(-6.2,-5.2),(-6.05,-3.7),(-5.8,-2.2),(-5.3,-.8)]);fence([(5.9,-8.4),(6.25,-6.8),(6.3,-5.2),(6.1,-3.6),(5.8,-2.1),(5.2,-.6)])
# 柴堆、木桶、树桩
for r_ in range(4):
    for i in range(6-r_):
        y=-.05+.95+(i+.5*r_)*.165-.2;L=U(.40,.5);x=1.34;z=.09+r_*.142;R_=U(.07,.083);q=np.linspace(0,6.2832,15)[:-1];V=[];cc=[];gg=[]
        rad=R_*(1+.08*np.sin(q*3+i));
        for u,(rr,xx) in enumerate(((0,-1),(.55,-1),(.93,-1),(1,-.93),(1.02,-.3),(1,.3),(1,.93),(.93,1),(.55,1),(0,1))):
            for a_,q_ in zip(rad,q):V.append([x+xx*L/2,y+a_*rr*math.cos(q_),z+a_*rr*math.sin(q_)]);cc.append(hexc('d9b27c')*(1-.25*(u in(1,8))) if u<3 or u>6 else hexc('6b4a36'));gg.append([q_*.12+i,xx*L])
        F=[[u*14+j_,u*14+(j_+1)%14,(u+1)*14+(j_+1)%14,(u+1)*14+j_] for u in range(9) for j_ in range(14)];b.add(np.array(V),F,np.array(cc)*U(.85,1.1),np.array(gg))
def barrel(X,Y,R_,H,c):
    z0=float(gz(X,Y));V=[];C_=[];G_=[];n=40
    for u,t in enumerate(np.linspace(0,1,14)):
        for j_ in range(n):q_=j_/n*6.2832;st_=.985 if j_%4==0 else 1;rr=R_*(.84+.16*math.sin(t*math.pi))*st_;V.append([X+rr*math.cos(q_),Y+rr*math.sin(q_),z0+t*H]);C_.append(hexc('3a3a42') if u in(2,11) else c*(.62 if j_%4==0 else 1));G_.append([q_*R_,t*H])
    F=[[u*n+j_,u*n+(j_+1)%n,(u+1)*n+(j_+1)%n,(u+1)*n+j_] for u in range(13) for j_ in range(n)];b.add(np.array(V),F,np.array(C_),np.array(G_))
    V=[[X,Y,z0+H*.965]]+[[X+R_*.83*math.cos(j_/n*6.2832),Y+R_*.83*math.sin(j_/n*6.2832),z0+H*.965] for j_ in range(n)];b.add(np.array(V),[[0,1+j_,1+(j_+1)%n] for j_ in range(n)],hexc('7a5236'))
barrel(1.42,-.92,.235,.56,hexc('8a5b3a'))
b.done()
b=Bag('iron',Mmisc)
def lant(p,sc_=1.):
    p=np.array(p)
    for q_,s_ in(((0,0,.13),(.15,.15,.03)),((0,0,.165),(.09,.09,.05)),((0,0,-.115),(.14,.14,.025)),((.062,.062,0),(.014,.014,.23)),((-.062,.062,0),(.014,.014,.23)),((.062,-.062,0),(.014,.014,.23)),((-.062,-.062,0),(.014,.014,.23)),((0,0,.215),(.016,.016,.07))):V,F=cube(*[v*sc_ for v in s_],.006,2);b.add(V+p+np.array(q_)*sc_,F,hexc('33313a'))
for p in LAN:lant(p)
lp=np.array([dx-.60,f-.20,1.22]);lant(lp,.9);V,F=cube(.03,.24,.03,.008,3);b.add(V+lp+[0,.10,.215],F,hexc('33313a'));b.add(rock((dx+.17,f-.10,.60),(.028,.022,.028),5,1,0)[0],IF,hexc('c79a4a'))
b.done()
# 蘑菇、茶杯、信箱口
b=Bag('props',Mmisc)
MUS=[]
def mush(X,Y,s,tl):
    z=float(gz(X,Y));Rm=rot(tl,tl*.6,0);V=IV*[.34,.34,.75]*s;V[:,:2]*=1+.35*np.clip(-V[:,2:]/s,0,1);b.add(V@Rm.T+[X,Y,z+.5*s],IF,hexc('efe3cf'));V=IV*[1.,1.,.74]*s;V[:,2]=np.where(V[:,2]<0,V[:,2]*.16,V[:,2]);b.add(V@Rm.T+[X,Y,z+1.02*s],IF,hexc('c8402f'));MUS.append((X,Y,s))
    for i in range(9):q_=i*2.4;e=.25+.62*(i/9);n_=np.array([math.sin(e*1.45)*math.cos(q_),math.sin(e*1.45)*math.sin(q_),math.cos(e*1.45)]);b.add((n_*[1.,1.,.74]*s*1.0+IV[:, :]*[.13,.13,.06]*s*U(.7,1.2)@rot(0,e*1.3,q_).T)@Rm.T+[X,Y,z+1.02*s],IF,hexc('f7ead8'))
for m in((-2.35,-2.5,.15,.1),(-2.12,-2.68,.10,-.2),(-2.52,-2.75,.075,.2),(4.9,-3.4,.13,-.1),(5.08,-3.62,.085,.2),(-4.9,-5.9,.12,.15),(1.95,-6.7,.09,-.1),(2.1,-6.55,.06,.2)):mush(*m)
V,F=cube(.24,.02,.07,.008,4);b.add(V+[dx,f-.105,.66],F,hexc('c79a4a'));V,F=cube(.18,.02,.022,.004,3);b.add(V+[dx,f-.115,.66],F,hexc('2a211d'))
b.done()
# ---------- 合并、清理、烘焙 ----------
TREES=[(-2.75,1.0,3.9,1.25),(2.75,.9,3.5,1.15),(4.2,1.9,4.7,1.45),(-4.3,2.4,5.0,1.5),(-7.3,-.6,4.6,1.4),(-7.7,-3.4,5.2,1.5),(-7.5,-6.6,4.4,1.35),(7.2,-.4,4.9,1.45),(7.8,-3.0,4.3,1.35),(7.7,-6.2,5.1,1.5)]
P=[];T=[];C=[];G=[];M=[];k0=0
for n_,V,F,c,g_ in ALL:P.append(V);T.append(F+k0);C.append(c);G.append(g_);M.append(np.full(len(V),MID[n_]));k0+=len(V)
P=np.concatenate(P);T=np.concatenate(T);C=np.concatenate(C);G=np.concatenate(G);M=np.concatenate(M)
me=bpy.data.meshes.new('all');me.from_pydata(P.tolist(),[],T.tolist());
# 每个封闭壳自己校正朝向
from scipy.sparse import coo_matrix
from scipy.sparse.csgraph import connected_components
E_=np.concatenate([T[:,[0,1]],T[:,[1,2]]]);nc,lab=connected_components(coo_matrix((np.ones(len(E_)),(E_[:,0],E_[:,1])),shape=(len(P),)*2),False)
tl=lab[T[:,0]];a_,b_,c_=P[T[:,0]],P[T[:,1]],P[T[:,2]];cen=np.stack([np.bincount(lab,P[:,i],nc)/np.maximum(np.bincount(lab,minlength=nc),1) for i in range(3)],1)
vol=np.bincount(tl,np.einsum('ij,ij->i',a_-cen[tl],np.cross(b_-cen[tl],c_-cen[tl])),nc);fl=vol[tl]<0
isw=M[T[:,0]]==0 # 墙是开口面，按离屋心方向判断
fn=np.cross(b_-a_,c_-a_);fl=np.where(isw,np.einsum('ij,ij->i',fn,(a_+b_+c_)/3-[0,0,.8])<0,fl);T[fl]=T[fl][:,[0,2,1]]
fn=np.cross(P[T[:,1]]-P[T[:,0]],P[T[:,2]]-P[T[:,0]]);Nn=np.stack([sum(np.bincount(T[:,j_],fn[:,i],len(P)) for j_ in range(3)) for i in range(3)],1);Nn/=np.linalg.norm(Nn,axis=1,keepdims=True)+1e-12
Ee=np.concatenate([T[:,[0,1]],T[:,[1,2]],T[:,[2,0]]]);Ee=np.concatenate([Ee,Ee[:,::-1]]);dv=P[Ee[:,1]]-P[Ee[:,0]];ln=np.linalg.norm(dv,axis=1)+1e-9;cv=np.einsum('ij,ij->i',dv/ln[:,None],Nn[Ee[:,0]]);deg=np.bincount(Ee[:,0],minlength=len(P));cv=np.bincount(Ee[:,0],cv,len(P))/np.maximum(deg,1);edge=np.clip(.5-cv*1.6,0,1)
smooth=lambda A,n=1:A if n==0 else smooth((A+np.stack([np.bincount(Ee[:,0],A[Ee[:,1],i],len(P)) for i in range(A.shape[1])],1)/np.maximum(deg,1)[:,None])/2,n-1)
edge=smooth(edge[:,None],1)[:,0]
print('VERT',len(P),'TRI',len(T))
def mk(name,V,F,c):
    me=bpy.data.meshes.new(name);me.from_pydata(V.tolist(),[],F.tolist());me.shade_smooth()
    a=me.color_attributes.new('Col','FLOAT_COLOR','POINT');a.data.foreach_set('color',np.c_[c,np.ones(len(V))].astype('f').ravel())
    me.color_attributes.new('bk','FLOAT_COLOR','POINT');me.color_attributes.active_color_index=1;me.color_attributes.render_color_index=1
    m=bpy.data.materials.new(name);m.use_nodes=True;n=m.node_tree.nodes;l=m.node_tree.links;a=n.new('ShaderNodeAttribute');a.attribute_name='Col';d=n.new('ShaderNodeBsdfDiffuse');l.new(a.outputs['Color'],d.inputs[0]);l.new(d.outputs[0],n['Material Output'].inputs[0]);me.materials.append(m);o=bpy.data.objects.new(name,me);col.objects.link(o);return o
o1=mk('all',P,T,C)
# 地面：方格，之后直接当光照贴图
NG=220;LX0,LX1,LY0,LY1=-10.,10.,-13.,5.;gx=np.linspace(LX0,LX1,NG);gy=np.linspace(LY0,LY1,NG);Xg,Yg=np.meshgrid(gx,gy);GV=np.stack([Xg.ravel(),Yg.ravel(),gz(Xg,Yg).ravel()-.0],1);GF=np.array([[j*NG+i,j*NG+i+1,(j+1)*NG+i+1,(j+1)*NG+i] for j in range(NG-1) for i in range(NG-1)])
o2=mk('ground',GV,GF,np.tile(hexc('4d7a3d'),(len(GV),1)))
for X,Y,H,W in TREES:
    V=[];n=24
    for h_,w_ in((.12,1.),(.45,.72),(.75,.38),(1.,.02)):
        for j_ in range(n):V.append([X+W*w_*.92*math.cos(j_/n*6.2832),Y+W*w_*.92*math.sin(j_/n*6.2832),float(gz(X,Y))+H*h_])
    mk('t',np.array(V),np.array([[u*n+j_,u*n+(j_+1)%n,(u+1)*n+(j_+1)%n,(u+1)*n+j_] for u in range(3) for j_ in range(n)]),np.tile(hexc('2a5a4a'),(len(V),1)))
S.render.engine='CYCLES';S.cycles.device='CPU';S.cycles.samples=SPP;S.cycles.use_denoising=False;S.cycles.max_bounces=5;S.cycles.sample_clamp_indirect=4
w=bpy.data.worlds.new('w');S.world=w;w.use_nodes=True;bg=w.node_tree.nodes['Background'];bg.inputs[0].default_value=(1,1,1,1)
Ls={}
def light(g_,t,loc,tgt,e,s):
    d=bpy.data.lights.new('l',t);d.energy=e
    if t=='SUN':d.angle=s
    else:d.shadow_soft_size=s
    o=bpy.data.objects.new('l',d);o.location=loc;o.rotation_euler=(Vector(tgt)-Vector(loc)).to_track_quat('-Z','Y').to_euler();col.objects.link(o);Ls.setdefault(g_,[]).append(o)
light('moon','SUN',(-7,2.2,6.5),(0,-.6,0),3.14159,.05)
light('win','POINT',(.5,f-.40,.95),(0,0,0),26,.16);light('win','POINT',(-1.46,-.5,.92),(0,0,0),18,.16);light('win','POINT',(1.46,-.12,.94),(0,0,0),18,.16);light('win','POINT',(0,f-.35,1.93),(0,0,0),6,.12)
light('lamp','POINT',tuple(lp+[0,-.11,-.02]),(0,0,0),34,.05)
S.render.bake.use_pass_color=False
def bake(on,wd,flt):
    for g_,v in Ls.items():
        for o in v:o.hide_render=g_ not in on
    bg.inputs[1].default_value=wd;R=[]
    for o in(o1,o2):
        for q in bpy.data.objects:q.select_set(False)
        o.select_set(True);bpy.context.view_layer.objects.active=o;t0=time.time()
        bpy.ops.object.bake(type='DIFFUSE',pass_filter=flt,target='VERTEX_COLORS');A=np.zeros(len(o.data.vertices)*4,'f');o.data.color_attributes['bk'].data.foreach_get('color',A);R.append(A.reshape(-1,4)[:,:3].copy());print(on,o.name,'mean',R[-1].mean(),round(time.time()-t0),'s',flush=True)
    return R
sky=bake([],1.0,{'DIRECT','INDIRECT'});mi=bake(['moon'],0,{'INDIRECT'});win=bake(['win'],0,{'DIRECT','INDIRECT'});lam=bake(['lamp'],0,{'DIRECT','INDIRECT'})
np.savez(OUT,P=P,T=T,C=C,G=G,M=M,N=Nn,E=edge,sky=smooth(sky[0],2),mi=smooth(mi[0],2),win=smooth(win[0],1),lam=smooth(lam[0],1),gsky=sky[1].reshape(NG,NG,3),gmi=mi[1].reshape(NG,NG,3),gwin=win[1].reshape(NG,NG,3),glam=lam[1].reshape(NG,NG,3),gext=np.array([LX0,LX1,LY0,LY1]),path=path,fence=np.array(FEN),lan=np.array(LAN),lp=lp,rocks=np.array(ROCKS),pond=np.array(POND),trees=np.array(TREES),mus=np.array(MUS))
print('SAVED')
'''
open(os.path.join(D,'scene_generated.py'),'w',encoding='utf8').write(head+tail)
