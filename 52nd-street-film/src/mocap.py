# BVH -> looped, heading-normalised clips, retargeted onto the MPFB game_engine rig
import numpy as np, math, os
from mathutils import Matrix, Vector, Quaternion
B=os.path.join(os.path.dirname(os.path.abspath(__file__)),'../dl/style/100STYLE/')
def _R(a,ax):
    c,s=np.cos(a),np.sin(a);o=np.ones_like(a);z=np.zeros_like(a)
    m={'X':[[o,z,z],[z,c,-s],[z,s,c]],'Y':[[c,z,s],[z,o,z],[-s,z,c]],'Z':[[c,-s,z],[s,c,z],[z,z,o]]}[ax]
    return np.moveaxis(np.array(m),2,0)
def load(name,step=2):
    st=name.rsplit('_',1)[0]; L=open(f'{B}{st}/{name}.bvh').read().split('MOTION')
    J=[];stack=[];off={};par={}
    for l in L[0].splitlines():
        t=l.split()
        if not t: continue
        if t[0] in('ROOT','JOINT'): par[t[1]]=stack[-1] if stack else None; stack.append(t[1]); J.append(t[1])
        elif t[0]=='End': stack.append('_end')
        elif t[0]=='OFFSET' and stack[-1]!='_end': off[stack[-1]]=np.array(list(map(float,t[1:])))
        elif t[0]=='}': stack.pop()
    D=np.array([list(map(float,l.split())) for l in L[1].strip().splitlines()[2:]])[::step]
    W={};P={};i=0
    for j in J:
        if par[j] is None: pos=D[:,:3];i=3
        a=np.radians(D[:,i:i+3]);i+=3
        r=_R(a[:,0],'Y')@_R(a[:,1],'X')@_R(a[:,2],'Z')
        if par[j] is None: W[j]=r;P[j]=pos
        else: W[j]=W[par[j]]@r; P[j]=P[par[j]]+np.einsum('nij,j->ni',W[par[j]],off[j])
    return J,W,P,60/step
C=np.array([[1,0,0],[0,0,-1],[0,1,0.]])  # y-up,+z fwd -> z-up,-y fwd
def _yaw(R):
    f=R[:,:,2]; return np.arctan2(f[:,0],f[:,2])
def _ortho(R):
    u,_,v=np.linalg.svd(R); return u@v
_cache={}
def gaze(res,to=-4.):   # performers watched the floor; tip neck+head so the average gaze is 4 degrees below level
    g=(res['Head']@np.array([0,-1.,0])).mean(0); e=math.degrees(math.atan2(g[2],math.hypot(g[0],g[1]))); k=math.radians(to-e)
    for j,f in(('Neck',.45),('Head',1.)): c,q=math.cos(-k*f),math.sin(-k*f); res[j]=np.array([[1,0,0],[0,c,-q],[0,q,c]])@res[j]
    print('gaze %.1f -> %.1f deg'%(e,to))
def walk(name,secs=4.0):
    """periodic clip: (Wdict N,3,3 in blender axes), hips offset N,3 (m), speed m/s, N, fps"""
    if name in _cache: return _cache[name]
    J,W,P,fps=load(name); n=len(P['Hips']); y=np.unwrap(_yaw(W['Hips']))
    k=int(fps); ys=np.convolve(y,np.ones(k)/k,'same')
    feat=np.concatenate([np.einsum('nij->nji',_R(ys,'Y'))[:, :,:]@(P[j]-P['Hips'])[:,:,None] for j in('LeftAnkle','RightAnkle','LeftWrist','RightWrist','LeftKnee','RightKnee')],1)[:,:,0]
    vel=np.gradient(feat,axis=0)*8; feat=np.hstack([feat,vel])
    bad=np.cumsum(np.min([P[S+'Shoulder'][:,1]-P[S+'Wrist'][:,1] for S in('Left','Right')],0)<25)   # arms out: the calibration T-pose, never part of a walk
    best=(1e9,)
    for a in range(2*k,n-int(7*k),3):
        for L in range(int(secs*k*.8),int(secs*k*1.4),1):
            b=a+L
            if b>=n-k: break
            if bad[b]>bad[a-11]: continue   # a-11: the blend borrows ten frames before a
            if np.hypot(*(P['Hips'][b]-P['Hips'][a])[[0,2]])/100/(L/fps)<.35: continue
            turn=np.ptp(ys[a:b])
            d=np.linalg.norm(feat[a]-feat[b])+60*turn
            if d<best[0]: best=(d,a,b)
    _,a,b=best;N=b-a; bl=min(10,N//4)
    res={}
    path=P['Hips'][a:b+1]; g=path[-1]-path[0]; g[1]=0; dist=np.linalg.norm(g)/100; yaw=math.atan2(g[0],g[2])
    dr=ys[a:b]-ys[a]-(ys[b]-ys[a])*0; drift=ys-ys[a]; Hs=_R(-drift-ys[a],'Y')
    H=_R(np.array([-yaw]),'Y')[0]
    w=np.clip((np.arange(N)-(N-bl))/bl,0,1)[:,None,None]
    for j in J:
        R=Hs[a:b]@W[j][a:b]; pre=Hs[a-bl:a]@W[j][a-bl:a]
        R2=R.copy(); R2[-bl:]=_ortho(R[-bl:]*(1-w[-bl:])+pre*w[-bl:]); res[j]=C@R2@C.T
    h=(H@(path[:N]-path[0]).T).T/100; t=np.arange(N)/N
    h[:,2]-=t*dist; h[:,0]-=np.linspace(0,h[-1,0],N); hy=P['Hips'][a:b,1]/100; hy=hy-hy.mean(); hy-=np.linspace(0,hy[-1]-hy[0],N)
    off=np.stack([h[:,0],-h[:,2],hy],1)
    gaze(res)
    _cache[name]=(res,off,dist/(N/fps),N,fps); print(name,'cost %.1f loop %.2fs speed %.2f'%(best[0],N/fps,dist/(N/fps))); return _cache[name]
CALM=dict(HandsInPockets_ID=(6.5,29),Neutral_ID=(7.5,27),ArmsFolded_ID=(6.8,25),Elated_ID=(6,19.5))   # seconds where the actor is just standing; outside it they walk on or strike the calibration T-pose
def contrapposto(res,start):
    """standing people rest on one leg: feet slide under one hip, the free knee gives and its heel lifts"""
    k=int(start*7.3); s=1 if k%2 else -1; stand,free=('Left','Right') if s>0 else ('Right','Left'); r=math.radians
    def turn(j,ax,a):
        if j in res: res[j]=_R(np.array([a]),ax)[0]@res[j] if False else (M(ax,a)@res[j])
    def M(ax,a): c,q=math.cos(a),math.sin(a); return np.array([[c,0,q],[0,1,0],[-q,0,c]]) if ax=='Y' else np.array([[1,0,0],[0,c,-q],[0,q,c]])
    x=res[stand+'Hip']; lean=r(2.4+k%3*.4)
    for S in('Left','Right'):
        for j in('Hip','Knee'): turn(S+j,'Y',s*lean)
    b=r(5+k%4*1.2); turn(free+'Hip','X',-b); turn(free+'Knee','X',b*1.05); turn(free+'Ankle','X',b*.75)
def idle(name,T,start=3.0):
    """T-second standing loop: half the loop forwards through a calm stretch, half back, easing through both turns"""
    key=(name,T,start)
    if key in _cache: return _cache[key]
    J,W,P,fps=load(name); N=int(T*fps); lo,hi=CALM[name]; room=hi-lo-T/2; assert room>0,(name,room)
    v=np.clip(3.5*np.sin(2*np.pi*(np.arange(N)/N+start*.37)),-1,1); x=np.cumsum(v-v.mean())/fps; x=x-x.min()+lo+(start*.618%1)*room; x*=fps; i=x.astype(int); u=(x-i)[:,None]
    G=lambda A:A[i]*(1-u)+A[i+1]*u; y=_yaw(W['Hips'])[i].mean(); H=_R(np.array([-y]),'Y')[0]
    res={j:C@_ortho(H@(W[j][i]*(1-u[...,None])+W[j][i+1]*u[...,None]))@C.T for j in J}
    for S in('Left','Right'): d=(G(P[S+'Shoulder'])-G(P[S+'Wrist']))[:,1]; assert d.min()>12,(name,start,S,d.min())
    gaze(res); q=G(P['Hips'])/100; q=(H@(q-q.mean(0)).T).T; assert np.abs(q).max()<.2,(name,np.abs(q).max())
    contrapposto(res,start)
    _cache[key]=(res,np.stack([q[:,0],-q[:,2],q[:,1]],1),0,N,fps); return _cache[key]
MAP=dict(pelvis='Hips',spine_01='Chest',spine_02='Chest2',spine_03='Chest4',neck_01='Neck',head='Head')
for s,S in(('l','Left'),('r','Right')):
    MAP.update({f'clavicle_{s}':S+'Collar',f'upperarm_{s}':S+'Shoulder',f'lowerarm_{s}':S+'Elbow',f'hand_{s}':S+'Wrist',f'thigh_{s}':S+'Hip',f'calf_{s}':S+'Knee',f'foot_{s}':S+'Ankle',f'ball_{s}':S+'Toe'})
def bind(rig):
    """rest world rotations, and rest re-aim so limb directions match the mocap T-pose"""
    A={}
    for s,x in(('l',1),('r',-1)):
        for b in('upperarm_','lowerarm_','hand_'): A[b+s]=Vector((x,0,0))
        for b in('thigh_','calf_'): A[b+s]=Vector((0,0,-1))
    r={}
    for b in rig.data.bones:
        m=b.matrix_local.to_3x3(); d=(b.tail_local-b.head_local).normalized()
        q=d.rotation_difference(A[b.name]).to_matrix() if b.name in A else Matrix.Identity(3)
        r[b.name]=q@m
    return r
def pose(rig,rest,clip,f,hip_z=0):
    """set pose from periodic clip at float frame index f"""
    res,off,_,N,_=clip; f%=N; i=int(f);j=(i+1)%N;u=f-i
    done={}
    for pb in rig.pose.bones:   # parents first
        b=pb.bone; par=pb.parent
        pr=done[par.name] if par else Matrix.Identity(3)
        loc=(par.bone.matrix_local.to_3x3().inverted()@b.matrix_local.to_3x3()) if par else b.matrix_local.to_3x3()
        if b.name in MAP:
            s=res[MAP[b.name]]; R=_ortho(s[i]*(1-u)+s[j]*u); w=Matrix(R.tolist())@rest[b.name]
        elif b.name.startswith(('index','middle','ring','pinky')): w=pr@loc@Matrix.Rotation(-.35 if False else .35,3,'X')
        else: w=pr@loc
        done[b.name]=w; pb.rotation_mode='QUATERNION'; pb.rotation_quaternion=((pr@loc).inverted()@w).to_quaternion()
        if b.name=='pelvis':
            o=Vector((off[i]*(1-u)+off[j]*u).tolist())+Vector((0,0,hip_z)); pb.location=b.matrix_local.to_3x3().inverted()@o
# ---- physics: the planted foot drives the body
SOLE={}
def fk(rig,rest,clip,f):
    """bone world rotations + joint positions for clip frame f (root at origin)"""
    res,off,_,N,_=clip; f%=N; i=int(f); j=(i+1)%N; u=f-i; Rw={};P={}
    for b in rig.data.bones:
        p=b.parent; M=b.matrix_local.to_3x3()
        if b.name in MAP: s=res[MAP[b.name]]; w=Matrix(_ortho(s[i]*(1-u)+s[j]*u).tolist())@rest[b.name]
        else: w=(Rw[p.name]@(p.matrix_local.to_3x3().inverted()@M)) if p else M.copy()
        if p: P[b.name]=P[p.name]+Rw[p.name]@(p.matrix_local.to_3x3().inverted()@(b.head_local-p.head_local))
        else: P[b.name]=b.head_local.copy()
        if b.name=='pelvis': P[b.name]=P[b.name]+Vector((off[i]*(1-u)+off[j]*u).tolist())
        Rw[b.name]=w
    return Rw,P
def soles(rig,rest,Rw,P):
    out=[]
    for s in'lr':
        F=rig.data.bones['foot_'+s]; B=rig.data.bones['ball_'+s]; h=F.head_local
        L=F.matrix_local.to_3x3(); al=rest['foot_'+s]@L.inverted()
        D=Rw['foot_'+s]@L.inverted()   # total rotation from bind pose
        for q in(Vector((h.x,h.y+.055,.0)),Vector((B.head_local.x,B.head_local.y,.0))): out.append(P['foot_'+s]+D@(q-h))
        D=Rw['ball_'+s]@B.matrix_local.to_3x3().inverted(); q=Vector((B.tail_local.x,B.tail_local.y,.005)); out.append(P['ball_'+s]+D@(q-B.head_local))
    return out
def ground(rig,rest,clip):
    """per-frame root travel (forward = -y) and height so that the weight-bearing foot never slips or floats"""
    N=clip[3]; S=[]
    for f in range(N): Rw,P=fk(rig,rest,clip,f); S.append(np.array([list(p) for p in soles(rig,rest,Rw,P)]))
    S=np.array(S); z=S[:,:,2]; lo=z.min(1); w=np.exp(-(z-lo[:,None])/.008); w/=w.sum(1,keepdims=True)
    k=np.array([.1,.2,.4,.2,.1]); hz=-np.array([sum(lo[(i+j-2)%N]*k[j] for j in range(5)) for i in range(N)])
    d=np.roll(S,-1,0)-S; ww=(w+np.roll(w,-1,0))/2; step=(ww[:,:,None]*d).sum(1); fwd=step[:,1]; lat=-(step[:,0]-step[:,0].mean())
    X=np.concatenate([[0],np.cumsum(fwd)]); Y=np.concatenate([[0],np.cumsum(lat)])
    # audit: residual slip of the loaded contact point, m/s
    slip=np.abs((ww[:,:,None]*(d-step[:,None,:]))[:,:,:2]).sum((1,2))*clip[4]
    return dict(X=X,Y=Y,D=X[-1],hz=hz,slip=float(np.median(slip)),N=N,v=X[-1]/(N/clip[4]))
def at(a,f,N):
    f%=N; i=int(f); u=f-i; b=a[i+1] if len(a)>N else a[(i+1)%N]; return a[i]*(1-u)+b*u
# ---- stance-foot lock: residual creep of each planted foot is cancelled with 2-bone leg IK
def lock(rig,rest,clip,g):
    N=g['N']; S=[]
    for f in range(N): Rw,P=fk(rig,rest,clip,f); S.append(np.array([list(p) for p in soles(rig,rest,Rw,P)]))
    S=np.array(S); W=S.copy(); W[:,:,0]+=g['Y'][:N,None]; W[:,:,1]-=g['X'][:N,None]; W[:,:,2]+=g['hz'][:,None]
    out=np.zeros((N,2,3))
    for s in(0,1):
        P=W[:,3*s:3*s+3]; z=P[:,:,2]; w=np.exp(-np.maximum(z-z.min(1,keepdims=True),0)/.006); w/=w.sum(1,keepdims=True)
        nx=np.roll(P,-1,0).copy(); nx[-1,:,1]-=g['D']; nx[-1,:,0]+=g['Y'][N]; d=((nx-P)*((w+np.roll(w,-1,0))/2)[:,:,None]).sum(1)[:,:2]
        sp=np.hypot(d[:,0],d[:,1])*clip[4]; on=(z.min(1)<.022)&(sp<.75)
        for _ in range(3): on=on|(np.roll(on,1)&np.roll(on,-1))
        if on.all() or not on.any(): continue
        st=[i for i in range(N) if on[i] and not on[i-1]]
        for a in st:
            L=1
            while on[(a+L)%N]: L+=1
            if L<5: continue
            idx=[(a+i)%N for i in range(L)]; c=np.vstack([[0,0],np.cumsum(d[idx[:-1]],0)]); c-=c[L//2]
            for i,q in enumerate(idx): out[q,s,:2]=-c[i]; out[q,s,2]=0
            e=6 # ease the correction away during swing
            for i in range(1,e+1):
                k=1-i/(e+1); k=k*k*(3-2*k); q0=(a-i)%N; q1=(a+L-1+i)%N
                if not on[q0]: out[q0,s,:2]=out[idx[0],s,:2]*k
                if not on[q1]: out[q1,s,:2]=out[idx[-1],s,:2]*k
    return out
def leg_ik(H,K,A,T):
    """rotations (thigh, calf) taking ankle A to T with hinge preserved"""
    a=(K-H).length; b=(A-K).length; d=min((T-H).length,(a+b)*.9995); ax=(K-H).cross(A-K)
    if ax.length<1e-6: return None
    ax.normalize(); cur=(K-H).angle(A-K); c=(d*d-a*a-b*b)/(2*a*b); new=math.acos(max(-1,min(1,c))); r=Matrix.Rotation(new-cur,3,ax); A2=K+r@(A-K); q=(A2-H).rotation_difference(T-H).to_matrix(); return q,q@r
_pose0=pose
def pose(rig,rest,clip,f,dl=None):
    _pose0(rig,rest,clip,f)
    if dl is None: return
    N=clip[3]; f%=N; i=int(f); u=f-i; d=dl[i]*(1-u)+dl[(i+1)%N]*u; Rw,P=fk(rig,rest,clip,f)
    for k,s in enumerate('lr'):
        if abs(d[k]).max()<1e-5: continue
        r=leg_ik(P['thigh_'+s],P['calf_'+s],P['foot_'+s],P['foot_'+s]+Vector(d[k].tolist()))
        if not r: continue
        nt=r[0]@Rw['thigh_'+s]; nc=r[1]@Rw['calf_'+s]; B=rig.data.bones
        def loc(a,b): return B[a].matrix_local.to_3x3().inverted()@B[b].matrix_local.to_3x3()
        for n,pw,w in(('thigh_'+s,Rw[B['thigh_'+s].parent.name],nt),('calf_'+s,nt,nc),('foot_'+s,nc,Rw['foot_'+s])):
            rig.pose.bones[n].rotation_quaternion=((pw@loc(B[n].parent.name,n)).inverted()@w).to_quaternion()
