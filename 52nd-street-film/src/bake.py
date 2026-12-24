# cloth: every coat is simulated on its own wearer's motion.  bake.py src walkclip|idleclip:start [out]   -> coats/<key>.npy (frames,verts,3) in rig space
import sys,time,bpy,numpy as np,os,mocap,coat; from mathutils import Vector
src,clip,dress=sys.argv[1],sys.argv[2],sys.argv[1][0]=='f'; out=sys.argv[3] if len(sys.argv)>3 else 'coats'; mx=int(sys.argv[4]) if len(sys.argv)>4 else 10**9; t0=time.time()
bpy.ops.wm.read_factory_settings(use_empty=True)
with bpy.data.libraries.load('people.blend') as (a,b): b.collections=['P_'+src]
c=b.collections[0]; S=bpy.context.scene; S.collection.children.link(c); o=coat.build(c,dress); k=coat.collider(c,dress); rig=o.parent; rest=mocap.bind(rig)
if ':' in clip: n,s=clip.split(':'); C=mocap.idle(n,20.,float(s)); dl=None; walk=False
else: C=mocap.walk(clip); g=mocap.ground(rig,rest,C); dl=mocap.lock(rig,rest,C,g); walk=True
N,fps=C[3],C[4]; print(src,clip,'verts',len(o.data.vertices),'frames',N,'fps',fps,'build %.0fs'%(time.time()-t0),flush=True)
for q in list(c.objects):
    if q.type=='MESH' and q not in(o,k): bpy.data.objects.remove(q)
k.modifiers.new('col','COLLISION'); k.collision.thickness_outer=.022; k.collision.cloth_friction=2; k.collision.damping=.6
m=o.modifiers.new('cl','CLOTH'); q=m.settings; q.quality=10; q.mass=.35; q.tension_stiffness=q.compression_stiffness=18; q.shear_stiffness=8; q.bending_stiffness=1.2 if not dress else .7; q.tension_damping=q.compression_damping=6; q.shear_damping=6; q.bending_damping=.6; q.air_damping=2.0; q.vertex_group_mass='pin'; q.pin_stiffness=.9; q.shrink_min=-.02; q.shrink_max=-.02
m.collision_settings.collision_quality=4; m.collision_settings.distance_min=.010; m.collision_settings.use_self_collision=False
if walk: w=bpy.data.objects.new('air',None); S.collection.objects.link(w); bpy.context.view_layer.objects.active=w; w.select_set(True); bpy.ops.object.forcefield_toggle(); w.field.type='WIND'; w.field.strength=g['v']*.9; w.rotation_euler=(-1.5708,0,0)   # walking into still air
S.render.fps=int(fps); PRE=50; RAMP=20; T=PRE+(N*2 if walk else N+40); T=min(T,PRE+mx); S.frame_start=1; S.frame_end=T; m.point_cache.frame_start=1; m.point_cache.frame_end=T; B=rig.pose.bones; O=[]
f0=0 if walk else -40
for i in range(1,T+1):
    f=max(0,i-PRE-1)+f0; mocap.pose(rig,rest,C,f%N,dl)
    if i<=PRE:   # from the fitting pose into the first pose
        u=min(1,i/(PRE-12)); u=u*u*(3-2*u)
        for b in B: b.rotation_quaternion=b.rotation_quaternion.__class__().slerp(b.rotation_quaternion,u); b.location=b.location*u
    S.frame_set(i); e=o.evaluated_get(bpy.context.evaluated_depsgraph_get()); 
    if i>PRE: O.append(coat.arr(e.data).copy())
O=np.array(O)
# legs move fast: whatever still sits inside them is eased back out
from mathutils.bvhtree import BVHTree
nb=[np.array(e.vertices) for e in o.data.edges]; nb=np.array(nb); deg=np.bincount(nb.ravel(),minlength=O.shape[1])[:,None]; fixed=0
def smooth(d):
    a=np.zeros_like(d); np.add.at(a,nb[:,0],d[nb[:,1]]); np.add.at(a,nb[:,1],d[nb[:,0]]); return a/deg
for i in range(len(O)):
    f=i+f0; mocap.pose(rig,rest,C,f%N,dl); bpy.context.view_layer.update(); dg=bpy.context.evaluated_depsgraph_get(); t=BVHTree.FromObject(k,dg); low=np.where(O[i][:,2]<o['waist'])[0]
    for _ in range(4):
        D=np.zeros_like(O[i]); hit=0
        for v in low:
            p,nn,ix,ds=t.find_nearest(Vector(O[i][v]),.12)
            if p is None: continue
            sd=(Vector(O[i][v])-p).dot(nn)
            if sd<.008: D[v]=np.array(p+nn*.010)-O[i][v]; hit+=1
        if not hit: break
        fixed+=hit; m_=np.abs(D).max(1)>0; E=smooth(D); E=smooth(E); O[i]+=np.where(m_[:,None],D,E*1.5)
pn=np.zeros((O.shape[1],1)); gi=o.vertex_groups['pin'].index
for v in o.data.vertices: pn[v.index]=sum(g.weight for g in v.groups if g.group==gi)
bd=np.bincount(np.array(o.data.edges and [v for p in coat.edgeof(o.data) for v in p],int),minlength=O.shape[1])>0; pn[bd]=0; pn=np.clip(pn*1.6,0,1)
for i in range(len(O)):   # the carried parts lose their skinning lumps
    for _ in range(4): O[i]+=(smooth(O[i])-O[i])*pn*.6
print('pushed out',fixed,'of',O.shape[0]*len(low))
assert np.isfinite(O).all(),'cloth blew up'
if mx>N:
    if walk: L=O[N:2*N].copy(); n=min(12,N//5); w=np.linspace(0,1,n)[:,None,None]; L[-n:]=L[-n:]*(1-w)+O[N-n:N]*w
    else: L=O[40:].copy(); n=30; w=np.linspace(0,1,n)[:,None,None]; L[-n:]=L[-n:]*(1-w)+O[40-n:40]*w
else: L=O
j=np.abs(L[0]-L[-1]).max(); s=np.abs(np.diff(L,axis=0)).max((1,2)); os.makedirs(out,exist_ok=True); np.save(f'{out}/{src}_{clip.replace(":","_")}.npy',L.astype('f4')); coat.save(o,f'{out}/{src}_{clip.replace(":","_")}.npz'); print('DONE %.0fs'%(time.time()-t0),'biggest step %.3f m, join %.3f m'%(s.max(),j),'extent',L.min((0,1)).round(2),L.max((0,1)).round(2))
