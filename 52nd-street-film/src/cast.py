from scene import *
T=LOOP
DOOR=dict(ryan=6.02,deuces=17.72,suey=25.38,onyx=30.72,famous=44.12)
class Path:
    """polyline with rounded corners, sampled by arc length"""
    def __init__(s,pts,r=.55):
        P=[Vector(p) for p in pts]; o=[P[0]]
        for a,b,c in zip(P,P[1:],P[2:]):
            q=min(r,(b-a).length*.45,(c-b).length*.45); u=b+(a-b).normalized()*q; w=b+(c-b).normalized()*q
            for i in range(11): t=i/10; o.append(u*(1-t)**2+b*2*t*(1-t)+w*t*t)
        o.append(P[-1]); s.p=o; s.s=[0]
        for a,b in zip(o,o[1:]): s.s.append(s.s[-1]+(b-a).length)
        s.L=s.s[-1]
    def pos(s,d):
        d=min(max(d,0),s.L-1e-5); import bisect; i=min(bisect.bisect_right(s.s,d)-1,len(s.p)-2); u=(d-s.s[i])/max(1e-9,s.s[i+1]-s.s[i]); return s.p[i].lerp(s.p[i+1],u)
    def at(s,d):
        a,b=s.pos(d-.18),s.pos(d+.18); t=b-a; return s.pos(d),math.atan2(t.y,t.x)
def inside(d,side=1): return [(DOOR[d]+side*.95,YF+1.55),(DOOR[d],YF+1.5),(DOOR[d],YF-.7),(DOOR[d],14.9)]
WALK=[]
def cast():
    W=mocap.walk; I=mocap.idle
    def walker(src,clip,pts,t0,vt=None,tint=None,k=0,chain=False,lane=0):
        rig=person(src,W(clip),0,0,0,0,1,tint,k,key=f'{src}_{clip}'); p=PEOPLE[-1]; g=mocap.ground(rig,p['rest'],p['clip']); fps=p['clip'][4]
        rate=1.06 if vt is None else min(1.3,max(.85,vt/g['v'])); p.update(g=g,dl=mocap.lock(rig,p['rest'],p['clip'],g),rate=rate,path=Path(pts),t0=t0); 
        if chain: # clone relay: whole number of gait cycles per loop so hand-over is exact
            n=max(1,round(T*fps*rate/g['N'])); p['rate']=n*g['N']/(T*fps); p['chain']=n*g['D']
        need=p['path'].L/(g['v']*p['rate']); print('walk %s %-18s v=%.2f m/s cadence x%.2f slip=%.3f m/s  path %.1fm %.1fs from t=%.1f'%(src,clip,g['v']*p['rate'],p['rate'],g['slip'],p['path'].L,need,t0)); assert chain or need<=T,(src,need); return p
    IN=lambda d,s=1:inside(d,s)[::-1]
    D=DOOR; A,B=14.2,14.82   # two clear lanes between kerb furniture and the stoops
    walker('m1','Proud_FW',[(1.2,A),(D['deuces']-.9,A)]+IN('deuces'),1.0,1.08,None,0)
    walker('f1','Proud_FW',inside('deuces',-1)+[(D['deuces']-1.2,B),(D['ryan']+1.4,B)]+IN('ryan',1)[:-1],.6,1.02,None,1)
    walker('m3','Proud_FW',inside('onyx',-1)+[(D['onyx']-1.2,A),(D['deuces']+1.4,A)]+IN('deuces',1),13.0,1.12,None,3)
    walker('f4','Proud_FW',inside('deuces',-1)+[(D['deuces']+1.1,B),(D['suey']-1,B)]+IN('suey'),5.0,1.0,None,3)
    walker('m5','Proud_FW',inside('suey')+[(D['suey']+1.0,A),(D['onyx']-.8,A)]+IN('onyx'),1.0,1.0,None,2)
    walker('m7','Neutral_FW',[(1.0,B),(D['ryan']-.7,B)]+IN('ryan'),7.0,.68,None,0)
    walker('m2','LeanBack_FW',inside('ryan',-1)+[(D['ryan']-.8,A),(1.0,A)],16.5,.66,None,0)
    walker('m8','Proud_FW',inside('famous',-1)+[(D['famous']-1,A),(D['onyx']+1,A)]+IN('onyx',-1),4.0,1.16,(.16,.15,.14),1)
    walker('f5','Proud_FW',inside('famous',-1)[1:]+[(D['famous']-1.3,B),(D['onyx']+1.4,B)]+IN('onyx',-1)[:-1],5.2,1.24,(.30,.07,.08),1)
    walker('m2','Proud_FW',[(1.0,A),(D['deuces']-1.6,A)]+IN('deuces',-1),10.5,1.12,(.42,.35,.28),2)
    walker('f2','Proud_FW',inside('ryan',1)+[(D['ryan']+1.4,A),(D['deuces']-1.4,A)]+IN('deuces',-1),10.0,1.05,(.12,.30,.26),0)
    walker('m4','Proud_FW',inside('ryan',-1)+[(D['ryan']-.8,B),(1.0,B)],1.0,.9,(.14,.13,.12),1)
    for j in range(3): walker('m6','Neutral_FW',[(48,A),(200,A)],0,.66,None,1,True)['j']=j
    for j in range(3): walker('f3','Proud_FW',[(98,B),(47.5,B),(47.4,YF+2)],0,1.1,None,0,True)['j']=j
    H,NE,AF,EL='HandsInPockets_ID','Neutral_ID','ArmsFolded_ID','Elated_ID'
    idl=[('m1',AF,2.9,15.7,.9,(.4,.33,.26),1),('f5',NE,3.6,16.0,-1.2,(.5,.14,.12),0),('m4',NE,4.45,15.75,-.3,None,0),
         ('m2',H,8.05,15.55,1.9,(.28,.24,.20),1),('f4',NE,8.82,15.46,-1.7,(.45,.30,.12),2),('m8',H,9.50,15.60,-.9,None,0),
         ('m3',H,10.98,15.58,-1.9,(.22,.2,.19),0),('m5',EL,10.25,15.42,1.3,(.36,.30,.24),3),
         ('m7',NE,16.35,15.85,.2,(.10,.09,.09),0),('m3',AF,19.4,15.55,1.2,(.30,.27,.23),2),('f2',NE,20.3,15.45,-1.3,(.6,.12,.10),1),('m6',H,20.0,16.2,-.4,(.2,.18,.16),3),
         ('m1',H,22.3,15.6,.5,(.16,.15,.17),2),('f3',NE,22.95,15.45,-1.1,(.5,.36,.2),1),('m8',AF,24.0,16.2,-.1,(.3,.24,.18),3),
         ('f4',NE,28.7,15.75,1.0,(.55,.12,.1),1),('m2',NE,28.1,15.5,.8,(.2,.18,.16),0),('m5',H,29.4,16.3,-.2,(.12,.11,.11),1),('m1',NE,32.4,15.5,1.4,None,2),('f1',NE,33.2,15.6,-1.5,(.12,.13,.22),0),
         ('m4',H,35.4,15.6,-.3,(.2,.2,.22),1),('f2',NE,36.1,15.5,-1.0,(.7,.5,.2),0),('m2',AF,42.4,15.7,.3,None,1),('f3',NE,46.6,15.6,-1.2,(.4,.1,.1),2),('m7',H,45.8,15.8,1.5,None,3)]
    import json
    if os.path.exists(HERE+'/t0.json'):
        for p,v in zip([p for p in PEOPLE if p['speed'] and 'chain' not in p],json.load(open(HERE+'/t0.json'))): p['t0']=v
    for i,(s,c,x,y,f,t,k) in enumerate(idl):
        rig=person(s,I(c,T,9+i*2.3),x,y,f,0,None,t,k,key=f'{s}_{c}_{9+i*2.3:g}'); p=PEOPLE[-1]; L=[]
        for q in range(0,p['clip'][3],15): Rw,P=mocap.fk(rig,p['rest'],p['clip'],q); L.append(min(v.z for v in mocap.soles(rig,p['rest'],Rw,P)))
        p['hz']=-float(np.median(L))
# ---------- traffic with mass: speed profiles integrated, body on a damped spring, wheels roll without slip
def simulate(v_of_t,x0,dt=1/120):
    n=int(T/dt)+1; x=x0; th=0; om=0; out=[]
    for i in range(n):
        t=i*dt; v=v_of_t(t); a=(v_of_t(t+dt)-v)/dt; acc=-46*(th+a*.0062)-5.2*om; om+=acc*dt; th+=om*dt; x+=v*dt; out.append((x,v,a,th))
    return out
def taxi_v(t):
    if t<3.6: return 5.2
    if t<7.6: u=(t-3.6)/4.0; return 5.2*(1-u*u*(3-2*u))
    if t<9.6: return 0
    u=min(1,(t-9.6)/7.5); return 11.5*(u*u*(3-2*u))
def cad_v(t): return 8.4-.9*math.sin(max(0,min(1,(t-1)/4))*math.pi)   # one-way street: it follows the taxi
CARS=[]
def split_wheels(o):
    me=o.data; n=len(me.vertices); co=np.empty(n*3,'f'); me.vertices.foreach_get('co',co); co=co.reshape(-1,3); low=co[co[:,2]<.05]
    f=low[low[:,0]>0][:,0]; b=low[low[:,0]<0][:,0]; cx=[float(f.min()+f.max())/2,float(b.min()+b.max())/2]
    # connected parts: only parts wholly inside the wheel disc turn, so no bodywork is dragged round
    par=np.arange(n); E=np.empty(len(me.edges)*2,'i'); me.edges.foreach_get('vertices',E); E=E.reshape(-1,2)
    key=np.unique(co.round(4),axis=0,return_inverse=True)[1].ravel()
    while True:
        a=par.copy(); m=np.minimum(par[E[:,0]],par[E[:,1]]); np.minimum.at(par,E[:,0],m); np.minimum.at(par,E[:,1],m)
        k=np.full(key.max()+1,n); np.minimum.at(k,key,par); par=k[key]; par=par[par]
        if (a==par).all(): break
    side=np.abs(co[:,1])>co[:,1].max()*.60; r=.0; W=[]
    for c in cx:
        near=co[side&(np.abs(co[:,0]-c)<.02)]; r=.365
        d=np.hypot(co[:,0]-c,co[:,2]-r); sel=side&(d<r+.02); bad=np.zeros(n,bool); bad[par[d>=r+.03]]=True; full=sel&~bad[par]; print('  whole-part verts',int(full.sum()),'of',int(sel.sum())); sel=full; poly=[p.index for p in me.polygons if all(sel[v] for v in p.vertices)]; W.append((c,r,poly))
    assert all(len(p)>100 for _,_,p in W),o.name; print('wheels',o.name,[(round(c,2),len(p)) for c,r,p in W]); parts=[]
    for c,r,poly in W:
        ps=set(poly); bm=bmesh.new(); bm.from_mesh(me); bm.faces.ensure_lookup_table(); bmesh.ops.delete(bm,geom=[f for f in bm.faces if f.index not in ps],context='FACES'); m2=bpy.data.meshes.new('wheel'); bm.to_mesh(m2); bm.free(); m2.transform(Matrix.Translation((-c,0,-r)))
        for m in me.materials: m2.materials.append(m)
        w=bpy.data.objects.new('wheel',m2); S.collection.objects.link(w); w['c']=c; w['r']=r; parts.append(w)
    al=set(sum((p for _,_,p in W),[])); bm=bmesh.new(); bm.from_mesh(me); bm.faces.ensure_lookup_table(); bmesh.ops.delete(bm,geom=[f for f in bm.faces if f.index in al],context='FACES'); bm.to_mesh(me); bm.free(); return parts
def traffic():
    for n,y,x0,v,t0 in(('taxi',9.6,-7,taxi_v,0),('cadillac',7.3,-7,cad_v,11.0)):
        o=CAR[n]; S.collection.objects.link(o); d=1 if x0<50 else -1; o.rotation_mode='XYZ'; wh=split_wheels(o)
        hd=emit('head_'+n,(1,.80,.52),120); tl=emit('tail_'+n,(1,.03,.01),10); M=Mesh('lamps_'+n); L=o.dimensions.x/2
        for s in(-1,1): M.lathe((L-.17,s*.68,.72),[(0,-.085),(.085,0),(0,.085)],hd,10); M.lathe((-L+.13,s*.72,.74),[(0,-.07),(.05,0),(0,.07)],tl,8)
        m=M.done(); m.parent=o; br=[]
        for s in(-1,1): l=point((L+.1,s*.65,.72),(1,.80,.52),420,.07,spot=math.radians(62),to=(L+12,s*.65,-.5)); l.parent=o
        l=area((-L-.15,0,.7),1.3,(1,.03,.01),5,(0,math.radians(-90),0),.2); l.parent=o; br.append(l)
        if n=='taxi': r=Mesh('dome'); r.box(-.02,-.16,1.53,.12,.16,1.66,emit('dome',(1,.62,.22),7)); r=r.done(.02,2); r.parent=o
        CARS.append(dict(o=o,y=y,d=d,t0=t0,sim=simulate(v,x0),wh=wh,x0=x0,tl=tl,br=l,n=n))
def setframe(t): setpeople(t); setcars(t)
def setpeople(t):
    for p in PEOPLE:
        r=p['rig']; clip=p['clip']; fps=clip[4]
        if p['speed']:
            g=p['g']; N=g['N']; vis=True
            if 'chain' in p: f=p['rate']*fps*t; base=p['j']*p['chain']
            else: f=p['rate']*fps*((t-p['t0'])%T); base=0
            c=int(f//N); s=base+c*g['D']+mocap.at(g['X'],f,N); lat=mocap.at(g['Y'],f,N)
            pos,yaw=p['path'].at(s); vis=0<s<p['path'].L-.05; n=Vector((-math.sin(yaw),math.cos(yaw)))*lat
            r.location=(pos.x+n.x,pos.y+n.y,p['z']+mocap.at(g['hz'],f,N)); r.rotation_euler=(0,0,yaw+math.pi/2)
            for o in p['objs']: o.hide_render=not vis
            if not vis: r.location.z=-30; continue
        else: f=t*fps; r.location=(p['x'],p['y'],p['z']+p['hz']); r.rotation_euler=(0,0,p['face'])
        mocap.pose(r,p['rest'],clip,f,p.get('dl'))
        if 'L' in p: drape(p,f)
def setcars(t):
    for c in CARS:
        u=t-c['t0']; vis=u>=0; q=c['sim'][min(len(c['sim'])-1,int(max(u,0)*120))]; X=q[0]; vis=vis and -8<=X<=104.1; o=c['o']
        zw=[roadz(min(max(X+c['d']*w['c'],X0+.1),X1-2.1),c['y']) for w in c['wh']]; zc=sum(zw)/2; wb=c['wh'][0]['c']-c['wh'][1]['c']
        o.location=(X if vis else -80,c['y'],zc); o.rotation_euler=(0,-q[3]*c['d']-(zw[0]-zw[1])/wb,0 if c['d']>0 else math.pi)
        brake=q[2]*c['d']<-.25 or abs(q[1])<.05
        for e in c['tl'].node_tree.nodes:
            if e.type=='EMISSION': e.inputs[1].default_value=42 if brake else 9
        c['br'].data.energy=22 if brake else 5
        for w,zz in zip(c['wh'],zw): w.location=(X+c['d']*w['c'] if vis else -80,c['y'],zz+w['r']); w.rotation_mode='ZYX'; w.rotation_euler=(0,abs(X-c['x0'])/w['r'],0 if c['d']>0 else math.pi)
        for k in [o]+list(o.children)+c['wh']: k.hide_render=not vis
def camera():
    c=bpy.data.cameras.new('cam'); o=bpy.data.objects.new('cam',c); S.collection.objects.link(o); S.camera=o; o.location=(.02,-.27,CAMZ)
    yaw=math.radians(49.5); pit=math.radians(-9.6); d=Vector((math.sin(yaw)*math.cos(pit),math.cos(yaw)*math.cos(pit),math.sin(pit))); o.rotation_euler=(d.to_track_quat('-Z','Y').to_matrix()@Matrix.Rotation(math.radians(-.7),3,'Z')).to_euler()
    c.lens=30.5; c.dof.use_dof=True; c.dof.focus_distance=19; c.dof.aperture_fstop=3.2; c.dof.aperture_blades=7; c.clip_start=.02; c.clip_end=600; return o
SKY=1.2
def world():
    w=bpy.data.worlds.new('w'); S.world=w; w.use_nodes=True; nt=w.node_tree; b=nt.nodes['Background']   # photographed overcast dusk; its bright gap in the cloud falls at the end of the street
    c=nt.nodes.new('ShaderNodeTexCoord').outputs['Generated']; e=nt.nodes.new('ShaderNodeTexEnvironment'); e.image=bpy.data.images.load(DL+'aarfontein_dusk.hdr',check_existing=True); nt.links.new(c,e.inputs[0]); z=nt.nodes.new('ShaderNodeSeparateXYZ'); nt.links.new(c,z.inputs[0]); m=nt.nodes.new('ShaderNodeMapRange'); nt.links.new(z.outputs[2],m.inputs[0]); m.inputs[1].default_value=-.02; m.inputs[2].default_value=.03; m.inputs[3].default_value=.12
    q=nt.nodes.new('ShaderNodeMix'); q.data_type='RGBA'; q.blend_type='MULTIPLY'; q.inputs[0].default_value=1; nt.links.new(e.outputs[0],q.inputs[6]); q.inputs[7].default_value=(.50,.74,1.18,1); nt.links.new(q.outputs[2],b.inputs[0]); k=nt.nodes.new('ShaderNodeMath'); k.operation='MULTIPLY'; k.name='sky'; nt.links.new(m.outputs[0],k.inputs[0]); k.inputs[1].default_value=SKY; nt.links.new(k.outputs[0],b.inputs[1]); w.cycles.sampling_method='MANUAL'; w.cycles.sample_map_resolution=512; w.mist_settings.start=8; w.mist_settings.depth=260; w.mist_settings.falloff='LINEAR'
def settings(w,h,spp,noise=.02,b=(4,1,3,5,8)):
    r=S.render; r.engine='CYCLES'; c=S.cycles; r.resolution_x=w; r.resolution_y=h; r.resolution_percentage=100; c.samples=spp; c.use_adaptive_sampling=True; c.adaptive_threshold=noise; c.adaptive_min_samples=min(12,spp)
    c.use_denoising=True; c.denoiser='OPENIMAGEDENOISE'; c.denoising_input_passes='RGB_ALBEDO_NORMAL'; c.denoising_prefilter='ACCURATE'
    c.max_bounces,c.diffuse_bounces,c.glossy_bounces,c.transmission_bounces,c.transparent_max_bounces=b; c.sample_clamp_indirect=3; c.caustics_reflective=False; c.caustics_refractive=False; c.blur_glossy=.6; c.use_light_tree=True
    r.use_persistent_data=True; S.view_layers[0].use_pass_mist=True; S.view_layers[0].use_pass_object_index=True; r.image_settings.media_type='MULTI_LAYER_IMAGE'; r.image_settings.file_format='OPEN_EXR_MULTILAYER'; r.image_settings.color_depth='16'; r.image_settings.exr_codec='DWAA'; S.view_settings.view_transform='Raw'
def blur_frame(t,fps,shutter=.5):
    """180-degree shutter: key each car part at shutter open/close so Cycles smears it in true 3D"""
    P=[k for c in CARS for k in [c['o']]+c['wh']]; h=shutter/fps/2; r=S.render; r.use_motion_blur=True; r.motion_blur_shutter=shutter; r.motion_blur_position='CENTER'
    for k in P: k.animation_data_clear()
    for f,u in((10-shutter/2,t-h),(10+shutter/2,t+h)):
        setcars(u)
        for k in P: k.keyframe_insert('location',frame=f); k.keyframe_insert('rotation_euler',frame=f)
    for k in P:
        a=k.animation_data.action; L=getattr(a,'fcurves',None) or [q for y in a.layers for z in y.strips for b in z.channelbags for q in b.fcurves]
        for q in L:
            for z in q.keyframe_points: z.interpolation='LINEAR'
    setframe(t); S.frame_set(10)
def masks():
    """camera-only black cards over parts of the picture where nothing ever moves: those rays stop at once"""
    bpy.context.view_layer.update(); c=S.camera; f=c.data.lens/36; m=emit('card',(0,0,0),0); K=Mesh('cards')
    for dist,P in((11.5,[(-20,100),(1300,100),(1300,235),(1165,240),(950,290),(800,315),(600,355),(300,440),(0,520),(-20,525)]),(.42,[(1085,505),(1165,455),(1300,455),(1300,740),(1085,740)]),(.42,[(775,740),(890,665),(890,740)])):
        K.poly([tuple(c.matrix_world@Vector(((x/1280-.5)/f*dist,(.5-y/720)*(720/1280)/f*dist,-dist))) for x,y in P],m)
    o=K.done(); o.visible_diffuse=o.visible_glossy=o.visible_transmission=o.visible_shadow=o.visible_volume_scatter=False; return o
