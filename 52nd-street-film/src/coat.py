# One-piece 1950s overcoat, cut around the wearer: a torso hung from the shoulders plus sleeves, fused, opened at collar, cuffs, front and hem
import bpy,bmesh,math,numpy as np
from mathutils import Vector,Matrix
from mathutils.kdtree import KDTree
VOX=.019
def arr(me): a=np.empty(len(me.vertices)*3,'f'); me.vertices.foreach_get('co',a); return a.reshape(-1,3)
def weights(o):
    names=[g.name for g in o.vertex_groups]; return [{names[g.group]:g.weight for g in v.groups} for v in o.data.vertices]
ARM=('upperarm','lowerarm','hand','index','middle','ring','pinky','thumb')
def isarm(w): return sum(v for k,v in w.items() if k.startswith(ARM))>.5
def parts(c,dress):
    body=[q for q in c.objects if q.type=='MESH' and len(q.data.vertices)==19158][0]; suit=[o for o in c.objects if o.get('part')=='suit'][0]; arm=[m for m in suit.modifiers if m.type=='ARMATURE'][0].object
    return body,suit,arm
def shell(c,dress):
    """fitting points (rest pose) with weights: the jacket for men, the figure for women"""
    body,suit,arm=parts(c,dress); o=body if dress else suit; W=weights(o); P=arr(o.data); keep=[i for i in range(len(P)) if (not dress or 'helper-tights' in W[i])]
    B={b.name for b in arm.data.bones}; return P[keep],[{k:v for k,v in W[i].items() if k in B} for i in keep],arm
def build(c,dress):
    P,W,arm=shell(c,dress); B=arm.data.bones; W=[w if isarm(w) else ({k:v for k,v in w.items() if not k.startswith(('lowerarm','hand','index','middle','ring','pinky','thumb'))} or {'pelvis':1}) for w in W]; h0=lambda n:np.array(B[n].head_local); M={}   # cut with the arms raised, so sleeve and body never touch
    for s in 'lr':
        S,E=Vector(h0('upperarm_'+s)),Vector(h0('lowerarm_'+s)); X=np.array(Matrix.Translation(S)@(E-S).rotation_difference(Vector((1 if S.x>0 else -1,0,-.12))).to_matrix().to_4x4()@Matrix.Translation(-S))
        for b in B:
            if b.name.startswith(ARM) and b.name.endswith('_'+s): M[b.name]=X
    LB=lambda w:sum(v*M.get(k,np.eye(4)) for k,v in w.items())/max(1e-9,sum(w.values())); ap=lambda X,p:X[:3,:3]@p+X[:3,3]
    P=np.array([ap(LB(w),p) for w,p in zip(W,P)]); h=lambda n:ap(M.get(n,np.eye(4)),h0(n)); a_=np.array([isarm(w) for w in W]); T=P[~a_]; ease=.022 if dress else .030
    knee,hip,neck=h('calf_l')[2],h('thigh_l')[2],h('neck_01')[2]; hem=knee-(.10 if dress else .06); top=neck+.035; waist=hip+(neck-hip)*.38; na=72; an=np.linspace(-math.pi,math.pi,na,endpoint=False); Z=np.arange(top,hem-.03,-.02); R=np.zeros((len(Z),na)); cy=np.zeros(len(Z))
    hy=T[np.abs(T[:,2]-hip-.06)<.03][:,1]; ch=T[np.abs(T[:,2]-(neck-.18))<.03][:,1]
    for i,z in enumerate(Z):
        t=T[np.abs(T[:,2]-z)<.018]; u=np.clip((neck-.18-z)/(neck-.18-hip),0,1); cy[i]=(ch.min()+ch.max())/2*(1-u)+(hy.min()+hy.max())/2*u
        if len(t)<6: continue
        b=np.arctan2(t[:,1]-cy[i],t[:,0]); r=np.hypot(t[:,1]-cy[i],t[:,0])
        for k in range(na): d=np.abs((b-an[k]+math.pi)%(2*math.pi)-math.pi); s=d<.16; R[i,k]=r[s].max() if s.any() else 0
        f=R[i]>0; R[i]=np.interp(an,an[f],R[i][f],period=2*math.pi)
    LG=np.array([sum(np.roll(q,j) for j in range(-5,6))/11 for q in R])+.035; hi_=[i for i in range(len(Z)) if Z[i]>=hip-.02 and R[i].any()]; last=max(hi_); R[last+1:]=0; first=min(i for i in range(len(Z)) if R[i].any())
    for i in range(first): R[i]=R[first]
    R[:last+1]+=ease*(1 if dress else 1.15); sm=lambda q:(np.roll(q,1,1)+2*q+np.roll(q,-1,1))/4
    for i in range(1,len(Z)):   # cloth hangs from the widest thing above it
        g=.012 if dress and Z[i]>waist else (.0035 if not dress else .004); fl=(.0125 if dress else .0022) if Z[i]<(waist if dress else hip) else 0
        R[i]=np.maximum(R[i] if i<=last else 0,R[i-1]-g if i<=last else R[i-1])+0; 
        if i>last: R[i]=np.maximum(R[i-1]+fl,LG[i])
        elif fl: R[i]=np.maximum(R[i],R[i-1]+fl*.6)
    for _ in range(4): R=sm(R); R[1:-1]=(R[:-2]+2*R[1:-1]+R[2:])/4
    bm=bmesh.new(); rows=[[bm.verts.new((R[i,k]*math.cos(an[k]),cy[i]+R[i,k]*math.sin(an[k]),Z[i])) for k in range(na)] for i in range(len(Z))]
    for i in range(len(Z)-1):
        for k in range(na): bm.faces.new((rows[i][k],rows[i+1][k],rows[i+1][(k+1)%na],rows[i][(k+1)%na]))
    bm.faces.new(rows[0][::-1]); bm.faces.new(rows[-1])
    cuffs=[]
    for s in 'lr':
        S,E,H=h('upperarm_'+s),h('lowerarm_'+s),h('hand_'+s); A=P[a_&((P[:,0]>0)==(S[0]>0))]; d1=(E-S)/np.linalg.norm(E-S); d2=(H-E)/np.linalg.norm(H-E); cuffs.append((H-d2*.004,d2)); path=[S-d1*.03+i*(E-S)/9*1 for i in range(9)]+[E+i*(H+d2*.04-E)/9 for i in range(10)]; pr=None
        for j,q in enumerate(path):
            d=d1 if j<8 else (d1+d2)/2 if j<10 else d2; d=d/np.linalg.norm(d); t=(A-q)@d; near=A[np.abs(t)<.03]; rel=near-q; rel=rel-np.outer(rel@d,d); r=np.percentile(np.linalg.norm(rel,axis=1),85) if len(rel) else .05; r=(max(min(r,.066),.040)+.013) if dress else (max(min(r,.082),.05)+.016)
            c0=rel.mean(0)*.7 if len(rel) and j>1 else np.zeros(3); u=np.cross(d,(0,0,1)); u/=np.linalg.norm(u); v=np.cross(d,u); ring=[bm.verts.new(q+c0+r*(u*math.cos(x)+v*math.sin(x))) for x in np.linspace(0,2*math.pi,24,endpoint=False)]
            if pr: [bm.faces.new((pr[k],ring[k],ring[(k+1)%24],pr[(k+1)%24])) for k in range(24)]
            else: bm.faces.new(ring)
            pr=ring
        bm.faces.new(pr[::-1])
    bmesh.ops.recalc_face_normals(bm,faces=bm.faces); me=bpy.data.meshes.new('topcoat'); bm.to_mesh(me); bm.free(); o=bpy.data.objects.new('topcoat',me); bpy.context.scene.collection.objects.link(o)
    m=o.modifiers.new('r','REMESH'); m.mode='VOXEL'; m.voxel_size=VOX; m.use_smooth_shade=True; m=o.modifiers.new('s','SMOOTH'); m.iterations=10; m.factor=.5
    e=o.evaluated_get(bpy.context.evaluated_depsgraph_get()); me=bpy.data.meshes.new_from_object(e); bpy.data.objects.remove(o); o=bpy.data.objects.new('topcoat',me); c.objects.link(o)
    bm=bmesh.new(); bm.from_mesh(me); cut=lambda co,no,clear=True,fs=None:bmesh.ops.bisect_plane(bm,geom=(list(bm.verts)+list(bm.edges)+list(bm.faces)) if fs is None else fs,plane_co=co,plane_no=no,clear_outer=clear,dist=.002)
    cut((0,0,hem),(0,0,-1))
    for q,d in cuffs:   # only the arm's own end, not the skirt that the plane also crosses
        F=[f for f in bm.faces if (np.array(f.calc_center_median())-q)@d>-.05 and np.linalg.norm(np.array(f.calc_center_median())-q)<.16]; cut(q,d,True,list({v for f in F for v in f.verts})+list({x for f in F for x in f.edges})+F)
    vz=neck-(.20 if not dress else .13); wd=.062 if not dress else .055; nt=neck+(.012 if not dress else .018); cut((0,.02,nt),(0,.32,1))
    for s in(1,-1):   # V opening
        cut((0,0,vz),(s*(nt-vz),0,-wd),False)
    inV=lambda p:p.y<cy[5]-.01 and p.z>vz and abs(p.x)<(p.z-vz)/(nt-vz)*wd-1e-4
    bmesh.ops.delete(bm,geom=[f for f in bm.faces if inV(f.calc_center_median())],context='FACES')
    cut((.022,0,0),(1,0,0),False)
    bmesh.ops.split_edges(bm,edges=[x for x in bm.edges if all(abs(v.co.x-.022)<.0021 and v.co.y<cy[-10] and v.co.z<waist-.09 for v in x.verts)]); bmesh.ops.delete(bm,geom=[v for v in bm.verts if not v.link_faces],context='VERTS')
    # keep the coat, drop crumbs
    seen=set(); best=[]
    for v in bm.verts:
        if v in seen: continue
        st=[v]; seen.add(v); comp=[]
        while st: x=st.pop(); comp.append(x); [(seen.add(y),st.append(y)) for e in x.link_edges for y in(e.other_vert(x),) if y not in seen]
        if len(comp)>len(best): best=comp
    bs=set(best); bmesh.ops.delete(bm,geom=[v for v in bm.verts if v not in bs],context='VERTS'); bmesh.ops.triangulate(bm,faces=[f for f in bm.faces if len(f.verts)>4]); bm.to_mesh(me); bm.free(); [setattr(p,'use_smooth',True) for p in me.polygons]
    # weights: skin from the wearer, pins that let go below the chest
    kd=KDTree(len(P)); [kd.insert(p,i) for i,p in enumerate(P)]; kd.balance(); G={}; pin=o.vertex_groups.new(name='pin'); armpit=h('upperarm_l')[2]-.13; Q=arr(me); lim=[(h('upperarm_'+s),h('hand_'+s)) for s in'lr']; SL=np.zeros(len(Q))
    for i,q in enumerate(Q):
        acc={}; tot=0; arm_=False
        for p,j,d in kd.find_n(q,6):
            w=1/(d+.004)**2; tot+=w
            for k,v in W[j].items(): acc[k]=acc.get(k,0)+v*w
        aw=sum(v for k,v in acc.items() if k.startswith(ARM))/tot
        if aw>.3:   # sleeve: carried by upper arm and forearm only
            sd='l' if (q[0]>0)==(h0('upperarm_l')[0]>0) else 'r'; S_,E_,H_=h('upperarm_'+sd),h('lowerarm_'+sd),h('hand_'+sd); L1=np.linalg.norm(E_-S_); t=(q-S_)@(E_-S_)/L1-L1; e=np.clip((t+.045)/.09,0,1); e=e*e*(3-2*e); u=np.clip((t+L1-.05)/.07,0,1); acc={k:v/tot*(1-u) for k,v in acc.items()}; tot=1
            for k,v in(('upperarm_'+sd,(1-e)*u),('lowerarm_'+sd,e*u)): acc[k]=acc.get(k,0)+v
        SL[i]=aw
        if q[2]<hip and aw<.3: acc={'pelvis':1}; tot=1
        s=sum(acc.values()); me.vertices[i].co=ap(np.linalg.inv(LB(acc)),q)
        for k,v in acc.items():
            if v/s>.01: (G.get(k) or G.setdefault(k,o.vertex_groups.new(name=k))).add([i],v/s,'REPLACE')
        u=np.clip((q[2]-(armpit-.10))/.20,0,1); pw=.9*u*u*(3-2*u)
        if aw>.5: pw=max(pw*.8,.55)
        if dress: pw=max(pw,.75*math.exp(-((q[2]-waist)/.022)**2)*(aw<.3))   # belted
        if pw>.01: pin.add([i],float(pw),'REPLACE')
    o['waist']=float(waist); o['vz']=float(vz); o['neck']=float(neck); o['cy']=float(cy[len(cy)//2]); o['hem']=float(hem); at=me.attributes.new('sleeve','FLOAT','POINT'); at.data.foreach_set('value',SL.astype('f'))
    o.parent=arm; md=o.modifiers.new('Armature','ARMATURE'); md.object=arm; return o
def collider(c,dress):
    """what the cloth rests on: the wearer's smooth outline without arms (sleeves are carried by the arms)"""
    body,suit,arm=parts(c,dress); o=body.copy(); o.data=body.data.copy(); o.name='collider'; c.objects.link(o); w=weights(o); [o.modifiers.remove(m) for m in list(o.modifiers) if m.type!='ARMATURE']
    bm=bmesh.new(); bm.from_mesh(o.data); bm.verts.ensure_lookup_table(); bm.normal_update()
    for v in bm.verts: v.co=v.co+v.normal*(.002 if dress else .020)
    bmesh.ops.delete(bm,geom=[bm.verts[i] for i in range(len(w)) if isarm(w[i]) or 'helper-tights' not in w[i]],context='VERTS'); bm.to_mesh(o.data); bm.free(); return o
def strip(suit):
    """the jacket's sleeves go inside the coat's: only a shirt cuff's width is left at the wrist"""
    w=weights(suit); bm=bmesh.new(); bm.from_mesh(suit.data); bm.verts.ensure_lookup_table(); bmesh.ops.delete(bm,geom=[bm.verts[i] for i in range(len(w)) if sum(v for k,v in w[i].items() if k.startswith(('upperarm','lowerarm')))>.12],context='VERTS'); bm.to_mesh(suit.data); bm.free()
def cover(body,arm):
    """nothing under a coat can show through it: only head, neck, neckline, hands and legs are kept"""
    W=weights(body); P=arr(body.data); B=arm.data.bones; nz,hz=B['neck_01'].head_local.z,B['calf_l'].head_local.z; far={s:(B['hand_'+s].head_local-B['lowerarm_'+s].head_local) for s in'lr'}; g=body.vertex_groups.new(name='shown')
    def hid(p,w):
        if sum(v for k,v in w.items() if k.startswith(('hand','index','middle','ring','pinky','thumb','head')))>.4: return False
        for s in'lr':
            if w.get('lowerarm_'+s,0)>.5: return (Vector(p.tolist())-B['lowerarm_'+s].head_local).dot(far[s])/far[s].length_squared<.80
        if sum(v for k,v in w.items() if k.startswith('upperarm'))>.3: return True
        return hz+.05<p[2]<nz-.005 and not(p[1]<B['neck_01'].head_local.y-.01 and p[2]>nz-.17 and abs(p[0])<.085)
    g.add([i for i in range(len(P)) if not hid(P[i],W[i])],1,'REPLACE'); m=body.modifiers.new('shown','MASK'); m.vertex_group='shown'; body.modifiers.move(len(body.modifiers)-1,0)
def edgeof(me):
    n={}
    for p in me.polygons:
        for k in p.edge_keys: n[k]=n.get(k,0)+1
    return [k for k,v in n.items() if v==1]
def save(o,fn):
    """the cut itself goes with its simulation: vertex order is not repeatable between runs"""
    me=o.data; sl=np.empty(len(me.vertices),'f'); me.attributes['sleeve'].data.foreach_get('value',sl); np.savez(fn,v=arr(me),n=np.array([p.loop_total for p in me.polygons]),f=np.array([v for p in me.polygons for v in p.vertices]),sleeve=sl,**{k:o[k] for k in('waist','vz','neck','cy','hem')})
def load(fn):
    z=np.load(fn); i=np.r_[0,np.cumsum(z['n'])]; f=z['f'].tolist(); me=bpy.data.meshes.new('topcoat'); me.from_pydata(z['v'].tolist(),[],[f[a:b] for a,b in zip(i,i[1:])]); me.polygons.foreach_set('use_smooth',[True]*len(me.polygons)); return me,z
class Trim:
    """collar, lapels, front edge, buttons, pocket flaps, belt: cut on the coat in its fitting pose, then carried by the triangle each point sits on"""
    def __init__(s,me,z,dress,db=False,belt=False):
        from mathutils.bvhtree import BVHTree
        me.calc_loop_triangles(); s.T=np.array([t.vertices for t in me.loop_triangles]); P=arr(me); s.b=BVHTree.FromPolygons(P.tolist(),s.T.tolist()); s.v=[]; s.f=[]; s.k=[]; cy=float(z['cy']); vz,neck,waist,hem=(float(z[k]) for k in('vz','neck','waist','hem')); wd,nt=(.055,neck+.018) if dress else (.062,neck+.012); C=.0
        def front(x,h,l):
            p,n,_,_=s.b.ray_cast(Vector((x,C,h)),Vector((0,-1,0))); 
            if p is None: p,n,_,_=s.b.find_nearest(Vector((x,cy-.12,h)))
            return np.array(p)+np.array((0,-l,0))
        def round_(a,h,l):
            d=Vector((math.cos(a),math.sin(a),0)); p,_,_,_=s.b.ray_cast(Vector((0,cy,h)),d); return np.array(p)+np.array(d)*l if p else None
        for sd in(-1,1):   # notched lapels lie back from the opening
            G=[]
            for i in range(9):
                u=i/8; h=vz-.012+(nt-.055-vz)*u; e=wd*max(0,(h-vz)/(nt-vz)); w=.088*math.sin(min(1,u*1.15+.06)*math.pi*.5)**.8*(1 if u<.99 else .86)
                G.append([front(sd*(e-.006+w*j/4)+(.004 if sd>0 else 0),h-.030*j/4*(1-u)+.018*u*j/4,.006+.010*math.sin(j/4*math.pi)*.8) for j in range(5)])
            s.grid(G,0)
        E=sorted({i for k in edgeof(me) for i in k if P[i][2]>vz+.05 and abs(P[i][0])<.16 and P[i][2]>neck-.09},key=lambda i:0); Q=P[E]; c0=np.array((0,Q[:,1].mean())); A=np.arctan2(Q[:,0]-c0[0],Q[:,1]-c0[1]); G=[]   # 0 = nape
        for i in range(33):
            a=(i/32*2-1)*2.45; dd=np.abs((A-a+math.pi)%(2*math.pi)-math.pi); q=Q[np.argsort(dd)[:5]].mean(0); d=np.array((math.sin(a),math.cos(a),0)); fr=max(0,abs(a)-1.75)/.7; H=.026-.008*fr; w=.070+.018*fr; r=[]
            r=[q+np.array((0,0,-.010))+d*.002,q-d*.007+np.array((0,0,H)),q+d*.006+np.array((0,0,H+.003))]
            p=q+d*.004; v=d*.8+np.array((0,0,-.6))   # the fall is laid down the cloth itself, step by step, so it hugs back and shoulders
            for j in range(1,9):
                x,m,_,_=s.b.find_nearest(Vector(p+v*(w+.012)/8)); x=np.array(x); m=np.array(m); m*=1 if m@(d+np.array((0,0,.8)))>0 else -1; g=x-p; g=g/(np.linalg.norm(g)+1e-9)*.6+(d*.35+np.array((0,0,-.65)))*.4; v=g-m*(g@m); v/=np.linalg.norm(v)+1e-9; p=x
                if j in(3,5,8): r.append(x+m*(.013 if j==3 else .009 if j==5 else .0065))
            G.append(r)
        G=np.array(G)
        for _ in range(4): G[1:-1,1:]=(G[:-2,1:]+2*G[1:-1,1:]+G[2:,1:])/4   # one clean roll, not the ragged neck cut
        s.grid(G,0)
        top,bot=vz-.004,waist-.10; s.grid([[front(x,top+(bot-top)*i/12,.0055) for x in(-.040,-.018,.004,.026)] for i in range(13)],0)
        for i in range(4 if not dress else 5):
            for x in((-.012,) if not db else (-.075,.055)):
                h=vz-.035-i*(.105 if not dress else .085)
                if h<bot+.02 or(belt and abs(h-waist)<.035): continue
                c_=front(x,h,.011); n0=len(s.v); s.v+=[c_+np.array((.0135*math.cos(t),0,.0135*math.sin(t))) for t in np.linspace(0,2*math.pi,10,endpoint=False)]+[c_+np.array((0,-.003,0))]; s.f+=[(n0+j,n0+(j+1)%10,n0+10) for j in range(10)]; s.k+=[1]*10
        for sd in(-1,1):
            hz=waist-.17; G=[[round_(-math.pi/2+sd*(.55+.50*j/6),hz-.058*i/2-.012*j/6,.007+.003*i/2) for j in range(7)] for i in range(3)]
            if all(p is not None for r in G for p in r): s.grid(G,0)
        if belt:
            G=[[round_(t,waist+.022*(i-1),.007) for t in np.linspace(0,2*math.pi,73)] for i in range(3)]
            if all(p is not None for r in G for p in r): s.grid(G,2)
        V=np.array(s.v); s.t=[]; s.w=[]
        for v in V:
            p,n,i,_=s.b.find_nearest(Vector(v)); s.t.append(i); s.w.append(v-P[s.T[i]].mean(0))
        s.t=s.T[np.array(s.t)]; F=s.frames(P); s.w=np.einsum('nij,nj->ni',F.transpose(0,2,1),np.array(s.w)); m=bpy.data.meshes.new('trim'); m.from_pydata(V.tolist(),[],s.f); m.polygons.foreach_set('use_smooth',[k!=1 for k in s.k]); m.polygons.foreach_set('material_index',s.k); s.me=m; assert np.abs(s.carry(P)-V).max()<1e-3
    def grid(s,G,k):
        n0=len(s.v); w=len(G[0]); s.v+=[p for r in G for p in r]
        for i in range(len(G)-1):
            for j in range(w-1): a=n0+i*w+j; s.f.append((a,a+1,a+w+1,a+w)); s.k.append(k)
    def frames(s,P):
        a,b,c=(P[s.t[:,i]] for i in range(3)); e=b-a; e/=np.linalg.norm(e,axis=1,keepdims=True)+1e-9; n=np.cross(b-a,c-a); n/=np.linalg.norm(n,axis=1,keepdims=True)+1e-9; return np.stack([e,np.cross(n,e),n],2)
    def carry(s,P): return P[s.t].mean(1)+np.einsum('nij,nj->ni',s.frames(P),s.w)
