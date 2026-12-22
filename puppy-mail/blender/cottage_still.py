import bpy,math,sys,time,numpy as np
from mathutils import noise as mn, Vector
SC=float(sys.argv[1]);SM=int(sys.argv[2]);OUT=sys.argv[3]
rg=np.random.default_rng(7);U=rg.uniform
bpy.ops.wm.read_factory_settings(use_empty=True);S=bpy.context.scene
col=S.collection
def hexc(h):
    c=np.array([int(h[i:i+2],16)/255 for i in(0,2,4)]);return np.where(c<=.04045,c/12.92,((c+.055)/1.055)**2.4)
def nz(P,f,seed=0):return np.array([mn.noise(Vector((p[0]*f+seed,p[1]*f+seed*1.7,p[2]*f-seed))) for p in P])
def rot(ax,ay,az):
    cx,sx,cy,sy,cz,sz=math.cos(ax),math.sin(ax),math.cos(ay),math.sin(ay),math.cos(az),math.sin(az)
    return np.array([[cz,-sz,0],[sz,cz,0],[0,0,1]])@np.array([[cy,0,sy],[0,1,0],[-sy,0,cy]])@np.array([[1,0,0],[0,cx,-sx],[0,sx,cx]])
# ---------- 材质 ----------
def mat(name,rough=.75,scale=6,var=.5,edge=.55,bump=.25,sheen=0,bscale=None,sub=0,grain=None):
    m=bpy.data.materials.new(name);m.use_nodes=True;n=m.node_tree.nodes;l=m.node_tree.links;b=n['Principled BSDF']
    at=n.new('ShaderNodeAttribute');at.attribute_name='Col'
    tc=n.new('ShaderNodeTexCoord');mp=n.new('ShaderNodeMapping');l.new(tc.outputs['Object'],mp.inputs[0])
    if grain:mp.inputs['Scale'].default_value=grain
    n1=n.new('ShaderNodeTexNoise');n1.inputs['Scale'].default_value=scale;n1.inputs['Detail'].default_value=7;n1.inputs['Roughness'].default_value=.62;n1.inputs['Distortion'].default_value=.7;l.new(mp.outputs[0],n1.inputs['Vector'])
    r=n.new('ShaderNodeMapRange');r.inputs[1].default_value=.32;r.inputs[2].default_value=.68;r.inputs[3].default_value=1-var;r.inputs[4].default_value=1+var*.75;l.new(n1.outputs[0],r.inputs[0])
    g=n.new('ShaderNodeNewGeometry');p=n.new('ShaderNodeMapRange');p.inputs[1].default_value=.44;p.inputs[2].default_value=.57;p.inputs[3].default_value=1-edge;p.inputs[4].default_value=1+edge;l.new(g.outputs['Pointiness'],p.inputs[0])
    mu=n.new('ShaderNodeMath');mu.operation='MULTIPLY';l.new(r.outputs[0],mu.inputs[0]);l.new(p.outputs[0],mu.inputs[1])
    vm=n.new('ShaderNodeVectorMath');vm.operation='SCALE';l.new(at.outputs['Color'],vm.inputs[0]);l.new(mu.outputs[0],vm.inputs['Scale']);l.new(vm.outputs[0],b.inputs['Base Color'])
    b.inputs['Roughness'].default_value=rough
    if bump:
        n2=n.new('ShaderNodeTexNoise');n2.inputs['Scale'].default_value=bscale or scale*3;n2.inputs['Detail'].default_value=8;l.new(mp.outputs[0],n2.inputs['Vector'])
        bp=n.new('ShaderNodeBump');bp.inputs['Strength'].default_value=bump;bp.inputs['Distance'].default_value=.03;l.new(n2.outputs[0],bp.inputs['Height']);l.new(bp.outputs[0],b.inputs['Normal'])
    if sheen:b.inputs['Sheen Weight'].default_value=sheen
    return m
def hairmat(name,rough=.55,trans=.35,lo=.32):
    m=bpy.data.materials.new(name);m.use_nodes=True;n=m.node_tree.nodes;l=m.node_tree.links;b=n['Principled BSDF'];o=n['Material Output']
    at=n.new('ShaderNodeAttribute');at.attribute_name='Col';hi=n.new('ShaderNodeHairInfo');r=n.new('ShaderNodeMapRange');r.inputs[3].default_value=lo;r.inputs[4].default_value=1.3;l.new(hi.outputs['Intercept'],r.inputs[0])
    vm=n.new('ShaderNodeVectorMath');vm.operation='SCALE';l.new(at.outputs['Color'],vm.inputs[0]);l.new(r.outputs[0],vm.inputs['Scale']);l.new(vm.outputs[0],b.inputs['Base Color']);b.inputs['Roughness'].default_value=rough
    t=n.new('ShaderNodeBsdfTranslucent');l.new(vm.outputs[0],t.inputs[0]);mx=n.new('ShaderNodeMixShader');mx.inputs[0].default_value=trans;l.new(b.outputs[0],mx.inputs[1]);l.new(t.outputs[0],mx.inputs[2]);l.new(mx.outputs[0],o.inputs[0]);return m
def emi(name,c,s):
    m=bpy.data.materials.new(name);m.use_nodes=True;n=m.node_tree.nodes;l=m.node_tree.links;e=n.new('ShaderNodeEmission');e.inputs[0].default_value=(*c,1);e.inputs[1].default_value=s;l.new(e.outputs[0],n['Material Output'].inputs[0]);return m,e
# ---------- 网格收集 ----------
class Bag:
    def __init__(s,name,m):s.n=name;s.m=m;s.V=[];s.F=[];s.C=[];s.k=0
    def add(s,V,F,c):
        s.V.append(V);s.F.append(np.asarray(F)+s.k);s.k+=len(V);c=np.asarray(c);s.C.append(np.broadcast_to(c,(len(V),3)) if c.ndim==1 else c)
    def done(s,mods=()):
        me=bpy.data.meshes.new(s.n);me.from_pydata(np.concatenate(s.V).tolist(),[],[q for f in s.F for q in f.tolist()]);C=np.concatenate(s.C)
        a=me.color_attributes.new('Col','FLOAT_COLOR','POINT');a.data.foreach_set('color',np.c_[C,np.ones(len(C))].astype('f').ravel());me.shade_smooth();me.materials.append(s.m)
        o=bpy.data.objects.new(s.n,me);col.objects.link(o);return o
def cube(sx,sy,sz,r,n=4):
    s=np.array([sx,sy,sz])/2;r=min(r,s.min()*.98);ax=[np.unique(np.concatenate([[-a,-a+r*.3,-a+r*.65],np.linspace(-a+r,a-r,n),[a-r*.65,a-r*.3,a]])) for a in s];V=[];F=[]
    for d in range(3):
        u,v=(d+1)%3,(d+2)%3
        for sg in(-1,1):
            A,B=np.meshgrid(ax[u],ax[v],indexing='ij');P=np.zeros((A.size,3));P[:,u]=A.ravel();P[:,v]=B.ravel();P[:,d]=sg*s[d];k=sum(len(x) for x in V);V.append(P);a,b=A.shape
            for i in range(a-1):
                for j in range(b-1):
                    q=[k+i*b+j,k+(i+1)*b+j,k+(i+1)*b+j+1,k+i*b+j+1];F.append(q if sg>0 else q[::-1])
    V=np.concatenate(V);q=np.clip(V,-(s-r),s-r);d=V-q;d/=np.linalg.norm(d,axis=1,keepdims=True)+1e-9;V=q+d*r
    # 焊接重复点
    _,i,inv=np.unique(np.round(V,5),axis=0,return_index=True,return_inverse=True);inv=inv.ravel();return V[i],inv[np.array(F)]
def wob(V,a,f,seed):return V+np.stack([nz(V,f,seed+9*i) for i in range(3)],1)*a
_i=bpy.data.meshes.new('i');import bmesh;bm=bmesh.new();bmesh.ops.create_icosphere(bm,subdivisions=4,radius=1);bm.to_mesh(_i);bm.free()
IV=np.array([v.co[:] for v in _i.vertices]);IF=np.array([p.vertices[:] for p in _i.polygons])
def rock(c,s,seed,pw=.7,a=.16,R=None):
    V=np.sign(IV)*np.abs(IV)**pw;V=wob(V,a,1.5,seed)*np.array(s)
    if R is not None:V=V@R.T
    return V+np.array(c),IF
def hair(name,P,rad,C,m):  # P:(n,k,3)
    n,k,_=P.shape;h=bpy.data.hair_curves.new(name);h.add_curves([k]*n);h.position_data.foreach_set('vector',P.astype('f').ravel());h.points.foreach_set('radius',np.broadcast_to(rad,(n,k)).astype('f').ravel())
    a=h.attributes.new('Col','FLOAT_COLOR','CURVE');a.data.foreach_set('color',np.c_[C,np.ones(n)].astype('f').ravel());h.materials.append(m);o=bpy.data.objects.new(name,h);col.objects.link(o)
mix=lambda a,b,t:a+(b-a)*np.asarray(t)[...,None]
Mpl=mat('plaster',.9,2.2,.30,.25,.35,bscale=14);Mst=mat('stone',.85,4,.38,.5,.4);Mwd=mat('wood',.7,5,.45,.7,.5,grain=(6,6,.8));Mrf=mat('roof',.62,7,.35,.75,.4);Mmisc=mat('misc',.6,5,.2,.4,.12);Mgr=mat('ground',.95,3,.4,.1,.5)
gz=lambda x,y:-.035*(np.hypot(x,y+.3)/2.2)**2.3*np.clip(1.4-np.hypot(x,y)/14,0.3,1)+.05*np.sin(x*1.3+1)*np.cos(y*1.1)
# ---------- 小屋：山墙朝镜头，屋顶带弧度和塌腰 ----------
def roofp(s,y,v,lift=0):
    sag=.20*(1-(y/1.5)**2);x=s*(1.62*v);z=3.42-3.05*v+.86*v*v-sag+.05*np.sin(y*2.1+s)
    dz=-3.05+1.72*v;L=np.hypot(1.62,dz);nx=-dz/L*s;nzv=1.62/L
    return np.stack([x+nx*lift,y+0*v,z+nzv*lift],-1),np.stack([nx,0*v,nzv],-1),np.stack([s*1.62/L,0*v,dz/L],-1)
b=Bag('wall',Mpl);xs=np.linspace(-1.02,1.02,70);V=[];F=[]
top=np.array([roofp(1,0,abs(x)/1.62)[0][2]+.10 for x in xs]);NZ=60
for yy,sg in((-1.12,1),(1.12,-1)):
    k=len(V)*1
    G=np.array([[x,yy,t*(tp-.15)] for x,tp in zip(xs,top) for t in np.linspace(0,1,NZ)]);k=sum(map(len,V)) if V else 0;V.append(G)
    for i in range(69):
        for j in range(NZ-1):q=[k+i*NZ+j,k+(i+1)*NZ+j,k+(i+1)*NZ+j+1,k+i*NZ+j+1];F.append(q if sg>0 else q[::-1])
for xx,sg in((-1.02,-1),(1.02,1)):
    G=np.array([[xx,y,z] for y in np.linspace(-1.12,1.12,60) for z in np.linspace(0,top[0]-.12,40)]);k=sum(map(len,V));V.append(G)
    for i in range(59):
        for j in range(39):q=[k+i*40+j,k+(i+1)*40+j,k+(i+1)*40+j+1,k+i*40+j+1];F.append(q if sg>0 else q[::-1])
V=np.concatenate(V);V=V+np.stack([nz(V,1.6,3),nz(V,1.6,5),0*V[:,0]],1)*.05
low=np.clip(1-V[:,2]/.8,0,1)*.6+np.clip(nz(V,2.2,8),0,1)*.35;b.add(V,F,mix(hexc('f3dcb4'),hexc('b98f68'),low));b.done()
# 屋顶底板 + 一片片瓦
b=Bag('under',Mwd)
for s in(-1,1):
    ys=np.linspace(-1.5,1.5,30);vs=np.linspace(0,1.03,30);Y,Vv=np.meshgrid(ys,vs,indexing='ij');T=roofp(s,Y.ravel(),Vv.ravel(),.0)[0];B=roofp(s,Y.ravel(),Vv.ravel(),-.09)[0];F=[]
    for i in range(29):
        for j in range(29):a=i*30+j;F+= [[a,a+30,a+31,a+1],[900+a+1,900+a+31,900+a+30,900+a]]
    for i in range(29):
        for a,c in((i*30+29,(i+1)*30+29),):F.append([a,c,900+c,900+a])
    for j in range(29):F+= [[j,j+1,901+j,900+j],[870+j,1770+j,1771+j,871+j]]
    b.add(np.concatenate([T,B]),F,hexc('4a2c22'))
b.done()
b=Bag('shingles',Mrf);pal=[hexc(c) for c in('b4503c','c4614a','9c4139','a8493f','cf7655','8a3b3f','b75f4e')]
sh=[];w=.5
for q in np.linspace(math.pi,2*math.pi,11):sh.append([w*math.cos(q),.0+.42*math.sin(q)])
sh=np.array(sh+[[.5,.62],[.25,.62],[0,.62],[-.25,.62],[-.5,.62]]);nS=len(sh)
def shingle(o,t,n,c,wd,ln,th,curl):
    side=np.cross(t,n);ring=[]
    for k,(ins,h) in enumerate(((.90,0),(1,.25),(1,.75),(.88,1),(.5,1.06),(.0,1.08))):
        for x,y in sh:
            yy=(y-.1)*ins+.1;up=h*th+curl*max(-y,0)**2*.5+.012*math.cos(x*3);ring.append(o+side*x*ins*wd-t*yy*ln+n*up)
    F=[[k*nS+i,k*nS+(i+1)%nS,(k+1)*nS+(i+1)%nS,(k+1)*nS+i] for k in range(5) for i in range(nS)]
    b.add(np.array(ring),F,c)
rows=15
for s in(-1,1):
    for r in range(rows):
        v=(r+.55)/rows*1.02;n=15;off=.5*(r%2)
        for i in range(-1,n+1):
            y=-1.52+(i+off+.25+U(-.08,.08))*3.04/n
            if abs(y)>1.56:continue
            P,N,T=roofp(s,np.array(y),np.array(min(v+U(-.012,.012),1.03)),.012+U(0,.012));a=U(-.09,.09);T2=T*math.cos(a)+np.array([0,1,0])*math.sin(a);N2=N+T*U(.10,.20)*-1*0+T*(-.0);N2=N2-T*.0
            tilt=.16+U(-.03,.05);Nn=N*math.cos(tilt)+T*math.sin(tilt);Tt=T2*math.cos(tilt)-N*math.sin(tilt)*-0-N*0
            c=pal[rg.integers(len(pal))]*U(.78,1.18);moss=max(0,mn.noise(Vector((y*1.1,v*2.2+s*3,4)))-.12)*2.4;c=mix(c,hexc('6f8a4a'),min(moss,.75))
            shingle(P+N*.035,Tt,Nn,c,.225*U(.92,1.06),.27*U(.95,1.1),.034*U(.8,1.3),.05*U(.2,1.4))
for i in range(13):
    y=-1.52+i*.252;z=roofp(1,np.array(y),np.array(0.))[0][2];V,F=cube(.34,.30,.07,.03,5);V[:,2]-=np.abs(V[:,0])*1.25;V=wob(V,.02,3,i)@rot(U(-.05,.05)+.08,U(-.05,.05),U(-.06,.06)).T;b.add(V+[0,y,z+.16],F,pal[i%7]*U(.8,1.1))
b.done()
# 木梁
b=Bag('beams',Mwd);wc=hexc('6a3f2a')
def beam(p,q,w,t,c=wc,sd=[0],nn=9,yaw=0):
    p=np.array(p,float);q=np.array(q,float);L=np.linalg.norm(q-p);V,F=cube(w,t,L,min(w,t)*.28,nn);sd[0]+=1;V=wob(V,.028,2.2,sd[0]*3.1);z=(q-p)/L;x=np.cross([0,1,0] if abs(z[1])<.9 else [1,0,0],z);x/=np.linalg.norm(x);y=np.cross(z,x);b.add(V@np.stack([x,y,z])+(p+q)/2,F,c*U(.8,1.2))
f=-1.16
for x in(-1.0,1.0):beam((x,f,0),(x,f,1.52),.17,.15);beam((x,1.12,0),(x,1.12,1.5),.17,.15)
beam((-1.12,f-.02,1.5),(1.12,f-.02,1.5),.16,.17);beam((0,f,2.42),(0,f,3.05),.12,.12);beam((-.62,f,1.55),(-.40,f,2.15),.11,.11);beam((.62,f,1.55),(.40,f,2.15),.11,.11);beam((-.52,f,2.36),(.52,f,2.36),.12,.12)
for s in(-1,1):
    vs=np.linspace(.0,1.03,8)
    for i in range(7):beam(roofp(s,np.array(-1.50),np.array(vs[i]),-.10)[0],roofp(s,np.array(-1.50),np.array(vs[i+1]+.012),-.10)[0],.12,.17,hexc('7a4a30'))
    beam((s*1.03,-1.1,1.42),(s*1.03,1.1,1.42),.14,.12)
beam((-1.04,-.05,.1),(-1.04,-.05,1.4),.12,.1)
beam((0,f-.03,1.75),(0,f-.03,2.11),.03,.05,hexc('7d4d32'));beam((-.18,f-.03,1.93),(.18,f-.03,1.93),.03,.05,hexc('7d4d32'))
# 门：竖木板，拱顶
dx=-.30
for i in range(5):
    x=dx+(i-2)*.128;h=.98+.24*math.sqrt(max(0,1-((i-2)*.128/.36)**2));beam((x,f-.03,.10),(x,f-.03,h),.122,.09,hexc('3f7a72')*U(.8,1.15),nn=10)
for z in(.36,.92):beam((dx-.29,f-.09,z),(dx+.2,f-.09,z),.055,.03,hexc('2b2a30'))
# 窗框
def window(cx,cz,w,h,face='f'):
    n0=len(b.V);y=f-.02
    for a,c in(((cx-w/2,cz-h/2),(cx-w/2,cz+h/2)),((cx+w/2,cz-h/2),(cx+w/2,cz+h/2)),((cx-w/2-.05,cz+h/2),(cx+w/2+.05,cz+h/2)),((cx-w/2-.10,cz-h/2-.02),(cx+w/2+.10,cz-h/2-.02))):beam((a[0],y,a[1]),(c[0],y,c[1]),.08,.13,hexc('7d4d32'))
    beam((cx,y,cz-h/2),(cx,y,cz+h/2),.035,.06,hexc('7d4d32'));beam((cx-w/2,y,cz+.02),(cx+w/2,y,cz+.02),.035,.06,hexc('7d4d32'))
    for sg in(-1,1):
        for i in range(3):x=cx+sg*(w/2+.10+i*.085);beam((x,y-.02,cz-h/2),(x,y-.02,cz+h/2+U(-.01,.02)),.082,.05,hexc('3f7a72')*U(.85,1.2))
        x=cx+sg*(w/2+.185)
        for z in(-.13,.13):beam((x-.13,y-.055,cz+z),(x+.13,y-.055,cz+z),.045,.025,hexc('356860'))
    if face=='l':
        for i in range(n0,len(b.V)):P=b.V[i];b.V[i]=np.stack([P[:,1]+.12,-P[:,0],P[:,2]],1)
window(.50,.92,.40,.46);window(.52,.90,.42,.46,'l')
beam((.18,f-.17,.58),(.82,f-.17,.58),.14,.17,hexc('8a5636'));b.done()
g,_=emi('glow',(1,.50,.16),2.7);n=_.id_data.nodes;l=_.id_data.links;tc=n.new('ShaderNodeTexCoord');no=n.new('ShaderNodeTexNoise');no.inputs['Scale'].default_value=2.6;l.new(tc.outputs['Object'],no.inputs[0]);cr=n.new('ShaderNodeValToRGB');cr.color_ramp.elements[0].position=.36;cr.color_ramp.elements[0].color=(.95,.26,.05,1);cr.color_ramp.elements[1].position=.62;cr.color_ramp.elements[1].color=(1,.66,.25,1);l.new(no.outputs[0],cr.inputs[0]);l.new(cr.outputs[0],_.inputs[0])
b=Bag('panes',g);V,F=cube(.40,.02,.46,.005,2);b.add(V+[.50,f+.02,.92],F,[1,1,1]);V,F=cube(.02,.42,.46,.005,2);b.add(V+[-1.04,-.52,.90],F,[1,1,1])
V,F=rock((0,f+.0,1.93),(.19,.03,.19),1,1,0);b.add(V,F,[1,1,1]);b.done()
# 石头：墙脚、门拱、圆窗圈、烟囱、小路
b=Bag('stones',Mst);sc=[hexc(c) for c in('8d8794','a39a9c','756f82','b3a698','8a7f7d')]
def st(c,s,sd,pw=.62,R=None,cc=None):V,F=rock(c,s,sd*1.37,pw,.15,R);b.add(V,F,(sc[sd%5] if cc is None else cc)*U(.8,1.15))
k=0
for r in range(2):
    for i in range(12):
        x=-1.08+(i+.5*(r%2))*.2
        if abs(x-dx)<.42 or x>1.12:continue
        k+=1;st((x,f+.0,.07+r*.15),(.115*U(.85,1.1),.10,.082*U(.85,1.15)),k)
    for i in range(12):k+=1;st((-1.05,-1.02+(i+.5*(r%2))*.195,.07+r*.15),(.10,.112*U(.85,1.1),.082*U(.85,1.15)),k)
for i in range(3):
    for s in(-1,1):k+=1;st((dx+s*.42,f-.02,.13+i*.27),(.095,.12,.135),k)
for q in np.linspace(.08,math.pi-.08,8):k+=1;st((dx+.42*math.cos(q),f-.02,.90+.40*math.sin(q)),(.115,.12,.085),k,.62,rot(0,-q,0))
for q in np.linspace(0,2*math.pi,12,False):k+=1;st((.245*math.cos(q),f-.02,1.93+.245*math.sin(q)),(.055,.085,.07),k,.62,rot(0,-q,0))
for r in range(10):
    for i in range(8):q=i*math.pi/4+.39*(r%2);k+=1;R=.225-.004*r;st((-.78+R*math.cos(q),.35+R*math.sin(q),2.0+r*.135),(.075,.10,.072),k,.65,rot(0,0,q))
for i in range(9):q=i*.7;k+=1;st((-.78+.27*math.cos(q),.35+.27*math.sin(q),3.37),(.09,.115,.055),k,.6,rot(0,0,q))
path=[]
for i in range(11):
    t=i/10;x=dx-.05+.55*math.sin(t*3.0)*t-1.0*t*t*.2;y=-1.45-t*4.3
    for s in((-.0,) if i<1 else(-.2,.2)):X=x+s+U(-.05,.05);Y=y+U(-.1,.1);path.append((X,Y));k+=1;st((X,Y,gz(X,Y)+.012),(.20*U(.8,1.15),.17*U(.8,1.15),.05),k,.7,rot(0,0,U(0,3)),hexc('9b93a0'))
st((dx,-1.36,.05),(.42,.2,.07),3)
for x,y,s in((1.55,-1.5,.2),(1.85,-1.35,.13),(-1.75,-1.2,.17),(2.9,-2.6,.26),(-2.9,-.6,.3)):k+=1;st((x,y,gz(x,y)+s*.35),(s*1.2,s,s*.8),k,.8)
b.done();path=np.array(path)
# 地面
b=Bag('ground',Mgr);gs=np.linspace(-1,1,150);gs=np.sign(gs)*np.abs(gs)**1.5*26;X,Y=np.meshgrid(gs,gs+4,indexing='ij');V=np.stack([X.ravel(),Y.ravel(),gz(X,Y).ravel()-.01],1);F=[[i*150+j,(i+1)*150+j,(i+1)*150+j+1,i*150+j+1] for i in range(149) for j in range(149)]
b.add(V,F,mix(hexc('33502f'),hexc('4a4030'),np.clip(nz(V,.6),0,1)));b.done()
# 草
Hg=hairmat('grass',.6,.42)
def free(x,y):
    d=np.min(np.hypot(x[:,None]-path[:,0],(y[:,None]-path[:,1])*1.1),1);return (d>.19)&~((np.abs(x)<1.07)&(np.abs(y)<1.2))&~((np.abs(x-dx)<.4)&(y>-1.56)&(y<-1))
N=330000;r=np.sqrt(U(0,1,N));q=U(0,2*math.pi,N);x=r*np.cos(q)*6.5;y=-1.2+r*np.sin(q)*6.;m=free(x,y);x,y=x[m],y[m];n=len(x)
cl=nz(np.stack([x,y,0*x],1),1.1,2);cl2=nz(np.stack([x,y,0*x],1),.45,6);h=(.10+.085*U(0,1,n)**2)*(1+1.1*np.clip(cl,-.4,1));h*=1+1.0*(np.clip(nz(np.stack([x,y,0*x],1),3.2,11)-.18,0,1)*3);h*=np.clip(.45+np.min(np.hypot(x[:,None]-path[:,0],y[:,None]-path[:,1]),1)*1.6,.5,1);a=U(0,2*math.pi,n);bd=U(.2,.9,n)*h
def blades(x,y,h,a,bd,k=5):
    t=np.linspace(0,1,k);return np.stack([x[:,None]+np.cos(a)[:,None]*bd[:,None]*t**2+.18*h[:,None]*t**2,y[:,None]+np.sin(a)[:,None]*bd[:,None]*t**2,gz(x,y)[:,None]-.01+h[:,None]*(t-.18*t**2)],-1)
C=mix(hexc('4f8a45'),hexc('9cc25a'),np.clip(.35+cl2*1.2+U(-.35,.35,n),0,1));C=mix(C,hexc('2f7a68'),np.clip(-cl2*1.6+U(-.15,.2,n),0,.8))
hair('grass',blades(x,y,h,a,bd),np.array([.0065,.006,.005,.003,.0004]),C,Hg)
# 野花
b=Bag('petals',Mmisc);cols=[hexc(c) for c in('f7f1e4','f2c14e','e58aa5','b79be8','f7f1e4')];SX=[];SY=[];SH=[]
for i in range(330):
    q=U(0,6.28);rr=U(1.5,5.4);X=rr*math.cos(q);Y=-1.2+rr*math.sin(q)*.95
    if i>=210:X=U(-3.6,1.2);Y=U(-5.2,-3.2)
    if i<70:X=U(-1.5,1.5);Y=-1.2-U(.18,.75);
    if not free(np.array([X]),np.array([Y]))[0] or Y>1.5:continue
    H=U(.17,.31);SX.append(X);SY.append(Y);SH.append(H);c=cols[int((mn.noise(Vector((X*.8,Y*.8,3)))+1)*4.5)%5];ti=rot(U(-.6,.1),U(-.4,.4),U(0,6));z=gz(X,Y)+H*.82;sz=U(.022,.036)
    for p in range(6):
        e=p*math.pi/3;V=IV[:, :]*[.62,.36,.10];V=V+[.72,0,.14];V=V@rot(0,0,e).T@ti.T*sz;b.add(V+[X+.18*H,Y,z],IF,c)
    b.add(IV*[.30,.30,.22]@ti.T*sz+[X+.18*H,Y,z+sz*.15],IF,hexc('e8a33a'))
# 窗台花箱
for i in range(26):
    X=.20+U(0,.60);Y=f-.18+U(-.05,.05);Z=.68+U(0,.12);c=cols[[2,2,0,1][i%4]];sz=U(.028,.042);ti=rot(-1.0+U(-.4,.4),U(-.5,.5),0)
    for p in range(5):V=(IV*[.6,.42,.12]+[.62,0,.12])@rot(0,0,p*1.257).T@ti.T*sz;b.add(V+[X,Y,Z],IF,c)
    b.add(IV*[.26]*3*sz+[X,Y-.012,Z],IF,hexc('f0b63c'))
b.done();SX,SY,SH=map(np.array,(SX,SY,SH));hair('stems',blades(SX,SY,SH,0*SX,0*SX),np.full(5,.005),np.tile(hexc('5c8f47'),(len(SX),1)),Hg)
n=900;x=U(.18,.82,n);t=np.linspace(0,1,5);a=U(0,6.28,n);L=U(.08,.2,n);P=np.stack([x[:,None]+np.cos(a)[:,None]*L[:,None]*.5*t,f-.18+np.sin(a)[:,None]*L[:,None]*.5*t-.05*t,.62+L[:,None]*(t-.75*t**2)],-1);hair('box',P,np.array([.006,.012,.012,.007,.001]),mix(hexc('3f7a3d'),hexc('86b352'),U(0,1,n)),Hg)
# 爬藤
n=5200;v=U(0,1,n);side=U(0,1,n)<.62;x=np.where(side,-1.06+U(-.09,.09,n)*(1.2-v),1.02+U(-.10,.08,n)*(1.1-v));z=v*np.where(side,2.0,1.25);y=np.where(side,f-.06+U(-.05,.06,n),f-.08);x=x+.07*np.sin(z*7);x=np.where(z>1.45,x+(z-1.45)*.75,x);a=U(0,6.28,n);L=U(.035,.075,n);t=np.linspace(0,1,4)
P=np.stack([x[:,None]+np.cos(a)[:,None]*L[:,None]*t,y[:,None]-.05*t-L[:,None]*.5*t,z[:,None]+np.sin(a)[:,None]*L[:,None]*t-.03*t**2],-1);hair('ivy',P,np.array([.004,.017,.014,.001]),mix(hexc('2d6340'),hexc('7fae55'),U(0,1,n)**1.5),Hg)
# 松树：一根根下垂的枝
Hp=hairmat('pine',.7,.22);b=Bag('trunks',Mwd)
def pine(X,Y,H,W,n,tone=0.,fat=1):
    v=U(0,1,n)**1.35;tier=np.floor(v*9)/9;inn=v*9-np.floor(v*9);v=tier+inn*.6/9;q=U(0,2*math.pi,n);L=W*(1-v)**.85*(1.12-.62*inn)*U(.72,1.08,n)+.04;t=np.linspace(0,1,6);z0=gz(X,Y)+H*(.13+.85*v);dr=(.36+.22*inn)*L
    s0=U(.0,.45,n);tt=s0[:,None]+(1-s0[:,None])*t;q2=q[:,None]+U(-.22,.22,n)[:,None]*t
    P=np.stack([X+np.cos(q2)*L[:,None]*tt,Y+np.sin(q2)*L[:,None]*tt,z0[:,None]-dr[:,None]*(tt**1.5)+.10*L[:,None]*tt**5+U(-.03,.03,n)[:,None]*H*.4],-1)
    C=mix(hexc('1f5450'),hexc('5c9a68'),np.clip(U(0,1,n)**1.6+.12*(v),0,1));C=mix(C,hexc('5570a0'),np.full(n,tone));hair('pine',P,np.array([.010,.018,.019,.016,.010,.001])*fat*H/3.4,C,Hp)
    V,F=cube(.17*H/3,.17*H/3,H*.8,.05,6);V[:,:2]*=(1.15-.6*(V[:,2:]/H+.4));b.add(wob(V,.03,2,X)+[X,Y,H*.38],F,hexc('4d3226'))
pine(-2.45,1.0,3.9,1.25,17000);pine(2.35,.7,3.5,1.15,16000);pine(3.6,1.9,4.7,1.45,15000,.05);pine(-3.9,2.6,5.0,1.5,14000,.08)
for i,(X,Y,H) in enumerate(((4.9,3.6,3.6),(6.9,6.2,5.2),(9.4,9.5,6.),(-1.3,4.2,4.6),(1.6,4.8,5.2),(5.6,4.5,5.6),(-6.2,5.2,5.8),(-3.4,7.5,6),(3.4,8,6.2),(0,9,5.6),(7.8,8,6.4),(-8.5,9,6.6),(-5.5,11,6.5),(5.5,12,7),(1.8,13,6.4),(-1.8,14,6.8),(10.5,13,7),(-11,14,7.2),(8,16,7),(-7.5,17,7))):pine(X,Y,H,H*.29,6500,min(.16+Y*.036,.72),1.7)
b.done()
# 灌木
for X,Y,R in((1.35,-1.28,.34),(1.72,-.75,.42),(-1.48,-.35,.33),(-1.62,.45,.42),(3.0,-.9,.42)):
    n=5200;d=rg.normal(size=(n,3));d/=np.linalg.norm(d,axis=1,keepdims=True);d[:,2]=np.abs(d[:,2]);bl=1+.22*nz(d,2.4,X*5);c0=d*R*bl[:,None]*U(.80,1.02,n)[:,None]*[1,1,.85]+[X,Y,gz(X,Y)];w=d+rg.normal(size=(n,3))*.7;w/=np.linalg.norm(w,axis=1,keepdims=True);t=np.linspace(0,1,4);P=c0[:,None]+w[:,None]*(U(.05,.09,n)[:,None]*t)[...,None];hair('bush',P,np.array([.005,.019,.015,.001]),mix(hexc('2c6247'),hexc('8fba5c'),np.clip(d[:,2]*.6+U(-.2,.4,n),0,1)),Hg)
# ---------- 小狗邮差 ----------
D=np.array([-1.42,-3.0]);dz=gz(*D);parts=[((0,.05,.23),(.165,.19,.21)),((0,-.05,.33),(.135,.135,.17)),((0,-.10,.615),(.198,.18,.178)),((0,-.255,.560),(.088,.092,.066)),((-.075,-.13,.13),(.047,.05,.15)),((.075,-.13,.13),(.047,.05,.15)),((-.08,-.175,.03),(.058,.078,.038)),((.08,-.175,.03),(.058,.078,.038)),((-.15,-.02,.07),(.075,.15,.07)),((.15,-.02,.07),(.075,.15,.07))]
for i in range(8):q=i/7;parts.append(((.05*math.sin(q*3),.22+.10*math.sin(q*2.3),.14+.28*q),(.05*(1.1-.25*q),)*3))
me=bpy.data.meshes.new('dog');V=np.concatenate([IV*np.array(s)+np.array(c) for c,s in parts]);F=np.concatenate([IF+i*len(IV) for i in range(len(parts))]);me.from_pydata(V.tolist(),[],F.tolist());o=bpy.data.objects.new('dog',me);col.objects.link(o)
r=o.modifiers.new('r','REMESH');r.mode='VOXEL';r.voxel_size=.011;s=o.modifiers.new('s','SMOOTH');s.factor=.6;s.iterations=9
def freeze(o):
    dg=bpy.context.evaluated_depsgraph_get();e=o.evaluated_get(dg).to_mesh();V=np.array([v.co[:] for v in e.vertices]);e.calc_loop_triangles();F=np.array([t.vertices[:] for t in e.loop_triangles]);bpy.data.objects.remove(o);return V,F
BV,BF=freeze(o)
ears=[]
for s in(-1,1):
    V=IV*[.056,.034,.140];V[:,0]*=1+.35*np.clip(-V[:,2]/.12,-1,1);V=V@rot(.12,s*-.42,s*.2).T+[s*.205,-.085,.60];ears.append(V)
yaw=rot(0,0,-.10);place=lambda V:V@yaw.T*1.22+[D[0],D[1],dz]
Hf=hairmat('fur',.7,.3,.72);cream=hexc('fff4de');brown=hexc('c98850');b=Bag('dogskin',Mmisc)
def tint(P):
    c=np.tile(cream,(len(P),1));k=np.clip((P[:,2]-.70)*4+np.abs(P[:,0])*14-1.15,0,1)*(P[:,1]<.1);k2=np.clip(1-np.linalg.norm((P-[.06,.17,.33])/[.15,.13,.13],axis=1),0,1)*3;return mix(c,brown,np.clip(k+k2,0,1))
def fur(V,F,n,L,colr,rad=.0023):
    A,B,C=V[F[:,0]],V[F[:,1]],V[F[:,2]];N=np.cross(B-A,C-A);ar=np.linalg.norm(N,axis=1);N/=ar[:,None]+1e-12;i=rg.choice(len(F),n,p=ar/ar.sum());u,v=U(0,1,n),U(0,1,n);f_=u+v>1;u[f_],v[f_]=1-u[f_],1-v[f_];P=A[i]+(B-A)[i]*u[:,None]+(C-A)[i]*v[:,None];Nn=N[i]
    keep=~((np.abs(np.abs(P[:,0])-.080)<.034)&(np.abs(P[:,2]-.632)<.036)&(P[:,1]<-.18));P,Nn=P[keep],Nn[keep];n=len(P);clump=np.stack([nz(P,14,1),nz(P,14,5),nz(P,14,9)],1);dr=Nn*.75+clump*.55+rg.normal(size=(n,3))*.16+[0,.10,-.42];dr/=np.linalg.norm(dr,axis=1,keepdims=True);LL=L*U(.65,1.2,n)*np.where((P[:,1]<-.2)&(P[:,2]>.48),.45,1);t=np.linspace(0,1,5);Q=P[:,None]+(Nn[:,None]*(t*(1-.45*t))[None,:,None]*.7+dr[:,None]*(t**1.3)[None,:,None]*.75)*LL[:,None,None]+np.array([0,0,-.16])*(t**2)[None,:,None]*LL[:,None,None]
    q=place(Q.reshape(-1,3)).reshape(Q.shape);hair('fur',q,np.array([1,.95,.8,.5,.05])*rad,(colr(P) if callable(colr) else np.tile(colr,(n,1)))*U(.9,1.12,n)[:,None],Hf)
b.add(place(BV),BF,tint(BV)*.8);fur(BV,BF,95000,.058,tint)
for V in ears:b.add(place(V),IF,brown*.7);fur(V,IF,13000,.05,brown)
b.done()
Me=mat('eye',.06,1,0,0,0);b=Bag('eyes',Me);dk=hexc('1c1210')
for s in(-1,1):V=IV*.031+[s*.080,-.252,.632];b.add(place(V),IF,dk)
b.add(place(IV*[.036,.024,.027]+[0,-.350,.590]),IF,dk);b.done();
g2,_=emi('spark',(1,1,1),3);b=Bag('spark',g2)
for s in(-1,1):b.add(place(IV*.0078+[s*.080-.011,-.280,.645]),IF,[1,1,1])
b.done()
# 红围巾 + 邮差包 + 信
b=Bag('scarf',mat('cloth',.95,16,.18,.3,.5,.4,bscale=60));A=np.linspace(0,2*math.pi,60,False);B_=np.linspace(0,2*math.pi,14,False);V=[];red=hexc('c23b34')
for i in A:
    for j in B_:R=.150+.034*math.cos(j)+.006*math.sin(i*9+j*2);V.append([R*math.cos(i)*1.03,-.075+R*math.sin(i)*.98,.455+.042*math.sin(j)+.02*math.sin(i+1.6)*-1])
F=[[i*14+j,((i+1)%60)*14+j,((i+1)%60)*14+(j+1)%14,i*14+(j+1)%14] for i in range(60) for j in range(14)];b.add(place(np.array(V)),F,red)
V,F=cube(.085,.03,.17,.013,8);V[:,1]-=.02*np.sin(V[:,2]*22);b.add(place(wob(V,.014,7,2)@rot(-.12,.22,.1).T+[.055,-.245,.36]),F,red*.92);b.done()
b=Bag('bag',mat('leather',.5,9,.25,.7,.25));lt=hexc('8f5a33')
V,F=cube(.085,.17,.14,.028,7);bg=[-.215,.02,.24];b.add(place(wob(V,.012,8,4)+bg),F,lt);V,F=cube(.03,.18,.085,.014,7);b.add(place(V+[-.255,.02,.285]),F,lt*1.25);b.add(place(IV*.011+[-.275,.02,.252]),IF,hexc('e8c25a'))
for i in range(26):q=i/25*math.pi;V,F=cube(.022,.04,.03,.006,2);b.add(place(V@rot(0,-q+math.pi/2,0).T+[-.02+.195*math.cos(q),.0-.03*math.sin(q),.285+.165*math.sin(q)]),F,lt*.85)
b.done();b=Bag('letter',mat('paper',.85,8,.08,.3,.1));V,F=cube(.012,.12,.09,.004,3);b.add(place(V@rot(.2,.1,0).T+[-.222,.01,.335]),F,hexc('fbf3e0'));b.add(place(IV*[.006,.014,.014]+[-.234,.005,.352]),IF,hexc('c23b34'));b.done()
# 门灯 + 光尘
b=Bag('iron',mat('iron',.45,6,.2,.6,.1));lp=np.array([dx-.60,f-.20,1.22])
for p,s in(((0,.12,.16),(.03,.26,.03)),((0,0,.11),(.13,.13,.03)),((0,0,-.10),(.12,.12,.025)),((.05,.05,0),(.014,.014,.2)),((-.05,.05,0),(.014,.014,.2)),((.05,-.05,0),(.014,.014,.2)),((-.05,-.05,0),(.014,.014,.2))):V,F=cube(*s,.006,3);b.add(V+lp+p,F,hexc('2a2830'))
b.done();g3,_=emi('lamp',(1,.62,.22),40);b=Bag('lamp',g3);b.add(IV*[.026,.026,.045]+lp,IF,[1,1,1]);b.done()
g4,_=emi('fly',(1,.60,.14),9);b=Bag('fly',g4)
for i in range(40):b.add(IV*U(.008,.015)+[U(-3.4,3.2),U(-4.2,1.),U(.25,2.1)],IF,[1,1,1])
b.done()
# ---------- 天空、月亮、灯光 ----------
w=bpy.data.worlds.new('w');S.world=w;w.use_nodes=True;n=w.node_tree.nodes;l=w.node_tree.links;bgn=n['Background'];tc=n.new('ShaderNodeTexCoord');sx=n.new('ShaderNodeSeparateXYZ');l.new(tc.outputs['Generated'],sx.inputs[0]);cr=n.new('ShaderNodeValToRGB');e=cr.color_ramp.elements;e[0].position=0;e[0].color=(*hexc('8d8fc4'),1);e[1].position=.62;e[1].color=(*hexc('1a2350'),1)
for p,c in((.10,'7078b8'),(.26,'3d4a8e')):q=e.new(p);q.color=(*hexc(c),1)
l.new(sx.outputs[2],cr.inputs[0]);vo=n.new('ShaderNodeTexVoronoi');vo.inputs['Scale'].default_value=95;l.new(tc.outputs['Generated'],vo.inputs['Vector']);mr=n.new('ShaderNodeMapRange');mr.inputs[1].default_value=.10;mr.inputs[2].default_value=.03;mr.inputs[3].default_value=0;mr.inputs[4].default_value=1.1;l.new(vo.outputs['Distance'],mr.inputs[0])
ad=n.new('ShaderNodeVectorMath');ad.operation='ADD';l.new(cr.outputs[0],ad.inputs[0]);l.new(mr.outputs[0],ad.inputs[1]);l.new(ad.outputs[0],bgn.inputs[0]);bgn.inputs[1].default_value=.62
def light(t,loc,tgt,e,c,s):
    d=bpy.data.lights.new('l',t);d.energy=e;d.color=c
    if t=='SUN':d.angle=s
    elif t=='AREA':d.size=s
    else:d.shadow_soft_size=s
    o=bpy.data.objects.new('l',d);o.location=loc;o.rotation_euler=(Vector(tgt)-Vector(loc)).to_track_quat('-Z','Y').to_euler();col.objects.link(o)
light('SUN',(-7,2.2,6.5),(0,-.6,0),3.4,(.66,.78,1),.05);light('AREA',(5,-9,5),(0,-1,1),150,(.55,.62,1),6)
light('POINT',(.5,f-.45,.95),0*Vector((1,1,1)),26,(1,.50,.18),.18);light('POINT',(-1.5,-.5,.9),(0,0,0),12,(1,.50,.18),.18);light('POINT',tuple(lp+[0,-.10,0]),(0,0,0),34,(1,.56,.22),.06)
light('AREA',(-3.0,-5.4,1.5),(-1.42,-3.0,.6),40,(1,.82,.66),1.)
cp=Vector((-3.35,-9.3,1.75));tg=Vector((-.10,-.5,1.62));c=bpy.data.cameras.new('c');c.lens=45;c.dof.use_dof=True;c.dof.focus_distance=(Vector((-1.0,-2.6,.8))-cp).length;c.dof.aperture_fstop=.9;o=bpy.data.objects.new('c',c);o.location=cp;o.rotation_euler=(tg-cp).to_track_quat('-Z','Y').to_euler();col.objects.link(o);S.camera=o
fw=(tg-cp).normalized();R=o.rotation_euler.to_matrix();mp=cp+(fw+R@Vector((-.285,.205,0)))*60
m5,_=emi('moon',(1,.93,.76),1.25);n=m5.node_tree.nodes;l=m5.node_tree.links;tc=n.new('ShaderNodeTexCoord');no=n.new('ShaderNodeTexNoise');no.inputs['Scale'].default_value=.32;no.inputs['Detail'].default_value=6;l.new(tc.outputs['Object'],no.inputs[0]);cr=n.new('ShaderNodeValToRGB');cr.color_ramp.elements[0].position=.40;cr.color_ramp.elements[0].color=(.62,.62,.72,1);cr.color_ramp.elements[1].position=.60;cr.color_ramp.elements[1].color=(1,.93,.76,1);l.new(no.outputs[0],cr.inputs[0]);l.new(cr.outputs[0],_.inputs[0])
b=Bag('moon',m5);b.add(IV*3.0,IF,[1,1,1]);om=b.done();om.location=mp
S.render.engine='CYCLES';S.cycles.device='CPU';S.cycles.samples=SM;S.cycles.use_adaptive_sampling=True;S.cycles.adaptive_threshold=.03;S.cycles.use_denoising=True;S.cycles.max_bounces=5;S.cycles.sample_clamp_indirect=3
S.render.resolution_x=int(1500*SC);S.render.resolution_y=int(1125*SC);S.view_settings.view_transform='AgX';S.view_settings.look='AgX - Medium High Contrast';S.view_settings.exposure=.35;S.render.filepath=OUT
print('BUILD ok');t0=time.time();bpy.ops.render.render(write_still=True);print('RENDER',round(time.time()-t0))
