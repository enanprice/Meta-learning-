# finishing pass on simulated coats: draws the neck in to the wearer, presses out pleats that fold through themselves.  finish.py [key ...]   coats/ -> coats2/
import sys,os,glob,bpy,numpy as np,coat
bpy.ops.wm.read_factory_settings(use_empty=True)
RIG={}
with bpy.data.libraries.load('people.blend') as (a,b): b.collections=[n for n in a.collections if n.startswith('P_')]
for c in b.collections: RIG[c.name[2:7].split('.')[0]]=[o for o in c.objects if o.type=='ARMATURE'][0].data.bones['neck_01']
def rot(A,B):   # best rigid turn A->B
    U,_,V=np.linalg.svd((A-A.mean(0)).T@(B-B.mean(0))); D=np.diag([1,1,np.sign(np.linalg.det(V.T@U.T))]); return V.T@D@U.T
def run(k):
    src=k[:2]; dress=src[0]=='f'; me,z=coat.load(f'coats/{k}.npz'); P=coat.arr(me).astype('f8'); L=np.load(f'coats/{k}.npy').astype('f8'); n=len(P); neck=float(z['neck']); nb=RIG[src]
    E=np.array([e.vertices for e in me.edges]); B=np.array(coat.edgeof(me)); isb=np.bincount(B.ravel(),minlength=n)>0
    def adj(e): i=np.r_[e[:,0],e[:,1]]; j=np.r_[e[:,1],e[:,0]]; return i,j,np.maximum(np.bincount(i,minlength=n),1)[:,None]
    ai,bi=adj(E),adj(B)
    def lap(X,a): i,j,d=a; return np.stack([np.bincount(i,X[j,q],n) for q in range(3)],1)/d-X
    ring=np.array([i for i in np.where(isb)[0] if P[i,2]>neck-.09 and abs(P[i,0])<.17]); A0,B0=(np.array(v) for v in(nb.head_local,nb.tail_local)); D=np.zeros((len(ring),3)); rn=.068 if dress else .078
    for t,i in enumerate(ring):
        q=P[i]; u=np.clip((q[2]+.01-A0[2])/(B0[2]-A0[2]),0,1.2); m=A0+(B0-A0)*u; d=np.array((q[0]-m[0],q[1]-m[1])); r=np.hypot(*d); d/=r+1e-9; a=abs(np.arctan2(d[0],d[1])); w=1-np.clip((a-1.55)/.65,0,1); D[t]=np.array((*(-d*max(0,r-rn)),min(.018,max(0,r-rn)*.4)))*w
    ds=np.linalg.norm(P[:,None]-P[ring][None],axis=2); wt=1/(ds+.012)**3; DD=(wt[...,None]*D[None]).sum(1)/wt.sum(1)[:,None]; f=np.clip(1-ds.min(1)/.115,0,1); f=f*f*(3-2*f); DD*=f[:,None]
    for _ in range(3): DD+=lap(DD,ai)*.5
    me.calc_loop_triangles(); T=np.array([t.vertices for t in me.loop_triangles]); u=np.clip((P[:,2]-(float(z['waist'])+.02))/.20,0,1); slim=(.010 if dress else .019)*u*u*(3-2*u)
    def nor(X): c=np.cross(X[T[:,1]]-X[T[:,0]],X[T[:,2]]-X[T[:,0]]); N=np.stack([sum(np.bincount(T[:,k],c[:,q],n) for k in range(3)) for q in range(3)],1); return N/(np.linalg.norm(N,axis=1,keepdims=True)+1e-12)
    sg=np.sign((nor(P)*(P-P.mean(0))).sum(1).mean()); P=P-(sg*slim*(1-f))[:,None]*nor(P)   # less padding through chest, shoulder and sleeve
    P2=P+DD; me.vertices.foreach_set('co',P2.astype('f').ravel()); near=np.where((f>.05))[0]; sharp=0
    sl=z['sleeve']; pit=np.clip(np.exp(-((sl-.5)/.3)**2)*1.6-.2,0,.55)*(P[:,2]<neck-.10)
    for _ in range(4): pit=np.maximum(pit,np.clip(pit+lap(np.repeat(pit[:,None],3,1),ai)[:,0],0,.55))   # the seam where arm meets back folds hardest
    for i in range(len(L)):
        X=L[i]; X=X-(sg*slim*(1-f))[:,None]*nor(X); X=X+DD@rot(P[near],X[near]).T
        for it in range(26):
            l=lap(X,ai); s=np.linalg.norm(l,axis=1); w=np.where(it<2,.45,np.maximum(np.clip((s-.0035)/.003,0,.6),pit)); sharp+=(w>.01).sum() if it==25 else 0; X=X+np.where(isb,0,w)[:,None]*l; X=X+(isb*.35)[:,None]*lap(X,bi)
        L[i]=X
    o=dict(z); o['v']=P2.astype('f'); np.savez(f'coats2/{k}.npz',**o); np.save(f'coats2/{k}.tmp.npy',L.astype('f4')); os.rename(f'coats2/{k}.tmp.npy',f'coats2/{k}.npy'); assert np.isfinite(L).all()
    print(k,'neck drawn in %.0f mm, sharp left %.2f%%, step %.3f'%(np.linalg.norm(D,axis=1).max()*1e3,100*sharp/L.shape[0]/n,np.abs(np.diff(L,axis=0)).max()),flush=True)
os.makedirs('coats2',exist_ok=True)
for k in sys.argv[1:] or [os.path.basename(f)[:-4] for f in sorted(glob.glob('coats/*.npz'))]:
    if sys.argv[1:] or not os.path.exists(f'coats2/{k}.npy'): run(k)
