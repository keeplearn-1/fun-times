import numpy as np,sys,json,base64
from scipy.sparse import coo_matrix
from scipy.sparse.csgraph import connected_components
d=np.load(sys.argv[1]);P,T,C,G,M,N,E=[d[k] for k in 'PTCGMNE'];n=len(P)
e=np.concatenate([T[:,[0,1]],T[:,[1,2]]]);nc,l=connected_components(coo_matrix((np.ones(len(e)),(e[:,0],e[:,1])),shape=(n,n)),False)
# 第三盏灯挪到小路另一侧
px=lambda y:-.3+.95*np.sin((-1.4-y)*.74)*np.clip((-1.4-y)/2.2,0,1)
ox=px(-3.3)-.86;nx=px(-3.3)+.92;P=P.copy();N=N.copy();c0=np.maximum(np.bincount(l,minlength=nc),1);cx,cy=[np.bincount(l,P[:,i],nc)/c0 for i in(0,1)]
s3=((np.abs(cx-ox-.15)<.42)&(np.abs(cy+3.3)<.16)&np.isin(np.round(np.bincount(l,M,nc)/c0),[2,6]))[l];print('post3 verts',s3.sum());P[s3,0]=nx-(P[s3,0]-ox);N[s3,0]*=-1
LN=d['lan'].copy();LN[2,0]=nx-(LN[2,0]-ox)
cnt=np.maximum(np.bincount(l,minlength=nc),1);G=G-np.stack([np.round(np.bincount(l,G[:,i],nc)/cnt)[l] for i in(0,1)],1);G=G+np.stack([(l*.37)%1,(l*.61)%1],1)*(M==2)[:,None]
enc=lambda v:np.clip(np.sqrt(np.clip(v,0,None)/4)*255+.5,0,255).astype('u1')
lum=lambda a:a.mean(-1)
arr={}
arr['pos']=np.c_[np.round(P/12*32767),np.zeros(n)].astype('<i2');arr['nor']=np.c_[np.round(N*127),M].astype('i1')
srgb=lambda c:np.where(c<=.0031308,12.92*c,1.055*np.clip(c,1e-9,1)**(1/2.4)-.055)
arr['col']=np.c_[np.clip(srgb(np.clip(C,0,1))*255+.5,0,255),np.clip(E*255,0,255)].astype('u1')
arr['bk']=np.c_[enc(lum(d['sky'])),enc(lum(d['win'])),enc(lum(d['lam'])),enc(lum(d['mi']))].astype('u1')
arr['g']=np.clip(np.round(G/4*32767),-32767,32767).astype('<i2')
arr['idx']=T.astype('<u4');arr['gl']=np.stack([enc(lum(d['g'+k])) for k in('sky','win','lam','mi')],-1).astype('u1')
off=0;h={};B=b''
for k,a in arr.items():
    b=a.tobytes();b+=b'\0'*(-len(b)%8);h[k]=[off,int(a.size),a.dtype.str[1:]];off+=len(b);B+=b
import gzip
z=gzip.compress(B,6)
h.update(n=n,ng=int(d['gsky'].shape[0]),gext=d['gext'].tolist())
for k in('path','fence','lan','lp','rocks','pond','trees','mus'):h[k]=np.round(LN if k=='lan' else d[k],3).tolist()
open(sys.argv[2],'w').write('window.__H='+json.dumps(h)+';window.__B="'+base64.b64encode(z).decode()+'";');print(n,len(B)>>20,'MB raw',len(z)>>20,'MB gz')
