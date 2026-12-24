import bpy,bmesh,math,random,os
import numpy as np
from mathutils import Vector,Matrix
HERE=os.path.dirname(os.path.abspath(__file__)); DL=HERE+'/../dl/'
SZ=dict(asphalt_02=3,worn_asphalt=2,concrete_pavement=1.8,concrete_floor_worn_001=3,red_brick_03=1,dark_brick_wall=1.05,brick_wall_006=3,factory_brick=1.5,painted_brick=1.8,large_sandstone_blocks_01=3,plastered_wall_04=3.2,painted_concrete=2,rusty_painted_metal=2.2,wood_table_worn=.55,wood_peeling_paint_weathered=.76,velour_velvet=.28,brown_brick_02=1,yellow_brick=2,rusty_metal_02=1,worn_brick_wall=2,concrete_slab_wall=2.3)
MATS={}
class N:
    def __init__(s,name):
        s.m=bpy.data.materials.new(name); s.m.use_nodes=True; s.t=s.m.node_tree; s.t.nodes.clear(); s.o=s.a('ShaderNodeOutputMaterial'); MATS[name]=s.m
    def a(s,t,**k):
        n=s.t.nodes.new(t)
        for a,b in k.items(): setattr(n,a,b)
        return n
    def l(s,a,b): s.t.links.new(a,b)
    def mul(s,a,col):
        n=s.a('ShaderNodeMix',data_type='RGBA',blend_type='MULTIPLY'); n.inputs[0].default_value=1; s.l(a,n.inputs[6])
        if isinstance(col,tuple): n.inputs[7].default_value=(*col,1)
        else: s.l(col,n.inputs[7])
        return n.outputs[2]
    def math(s,op,a,b=None,c=None):
        n=s.a('ShaderNodeMath',operation=op)
        for i,x in enumerate((a,b,c)):
            if x is None: continue
            if isinstance(x,(int,float)): n.inputs[i].default_value=x
            else: s.l(x,n.inputs[i])
        return n.outputs[0]
    def ramp(s,f,p):
        n=s.a('ShaderNodeValToRGB'); s.l(f,n.inputs[0]); e=n.color_ramp.elements
        while len(e)<len(p): e.new(.5)
        for i,(x,c) in enumerate(p): e[i].position=x; e[i].color=(*c,1) if isinstance(c,tuple) else (c,c,c,1)
        return n.outputs[0]
    def noise(s,v,scale,detail=4,rough=.5):
        n=s.a('ShaderNodeTexNoise'); n.inputs['Scale'].default_value=scale; n.inputs['Detail'].default_value=detail; n.inputs['Roughness'].default_value=rough
        if v: s.l(v,n.inputs['Vector'])
        return n.outputs[0]
def pbr(name,tex,tint=(1,1,1),rough=1.0,nrm=1.0,grime=.5,scale=1,wet=0,sat=1,dark=.3,flatten=0):
    n=N(name); uv=n.a('ShaderNodeUVMap'); mp=n.a('ShaderNodeMapping'); k=scale/SZ[tex]; mp.inputs['Scale'].default_value=(k,k,k); n.l(uv.outputs[0],mp.inputs[0])
    def im(s,c):
        i=n.a('ShaderNodeTexImage'); i.image=bpy.data.images.load(f'{DL}tex/{tex}_{s}.jpg',check_existing=True)
        if not c: i.image.colorspace_settings.name='Non-Color'
        n.l(mp.outputs[0],i.inputs[0]); return i.outputs[0]
    geo=n.a('ShaderNodeNewGeometry').outputs['Position']
    c=im('d',1); c=n.mul(c,im('ao',0))
    if sat!=1: h=n.a('ShaderNodeHueSaturation'); h.inputs['Saturation'].default_value=sat; n.l(c,h.inputs['Color']); c=h.outputs[0]
    if flatten: x=n.a('ShaderNodeMix',data_type='RGBA'); x.inputs[0].default_value=flatten; n.l(c,x.inputs[6]); x.inputs[7].default_value=(.42,.40,.37,1); c=x.outputs[2]  # calm a contrasty scan
    c=n.mul(c,tint)
    crack=None
    if grime:   # sixty years of coal smoke: soot blotches, rain streaks, a splashed dark base, repairs in off-colour mortar, hairline cracks
        g=n.noise(geo,.45,6,.6); sm=n.a('ShaderNodeMapping'); sm.inputs['Scale'].default_value=(2.2,2.2,.18); n.l(geo,sm.inputs[0]); st=n.noise(sm.outputs[0],1.6,5,.6)
        f=n.math('MULTIPLY',g,st); r=n.ramp(f,[(.10,max(.06,1-grime*1.35)),(.36,1.0)]); c=n.mul(c,r)
        s2=n.a('ShaderNodeMapping'); s2.inputs['Scale'].default_value=(3.4,3.4,.34); n.l(geo,s2.inputs[0]); c=n.mul(c,n.ramp(n.noise(s2.outputs[0],1.1,4,.7),[(.33,1-.38*grime),(.55,1.0)]))
        ge=n.a('ShaderNodeNewGeometry'); up=n.a('ShaderNodeSeparateXYZ'); n.l(ge.outputs['True Normal'],up.inputs[0]); z=n.a('ShaderNodeSeparateXYZ'); n.l(geo,z.inputs[0])
        if not wet:
            c=n.mul(c,n.ramp(up.outputs[2],[(.3,1.),(.8,1-.7*grime)]))                                              # soot lies on ledges
            c=n.mul(c,n.ramp(n.math('MULTIPLY_ADD',n.noise(geo,1.3,5,.7),.65,n.math('MULTIPLY',z.outputs[2],.275)),[(.29,.38),(.53,1.0)]))   # splash zone
        pn=n.a('ShaderNodeTexVoronoi',distance='CHEBYCHEV'); pn.inputs['Scale'].default_value=.42; pn.inputs['Randomness'].default_value=1; dv=n.a('ShaderNodeVectorMath',operation='ADD'); n.l(geo,dv.inputs[0]); nz=n.a('ShaderNodeTexNoise'); nz.inputs['Scale'].default_value=2.4; nz.inputs['Detail'].default_value=5; n.l(geo,nz.inputs['Vector']); sc=n.a('ShaderNodeVectorMath',operation='SCALE'); sc.inputs['Scale'].default_value=.35; n.l(nz.outputs['Color'],sc.inputs[0]); n.l(sc.outputs[0],dv.inputs[1]); n.l(dv.outputs[0],pn.inputs['Vector'])
        h=n.a('ShaderNodeSeparateColor'); n.l(pn.outputs['Color'],h.inputs[0]); c=n.mul(c,n.ramp(h.outputs[0],[(.10,(.72,.70,.68)),(.16,(1.,1.,1.)),(.80,(1.,1.,1.)),(.88,(1.18,1.14,1.06))]))
        cv=n.a('ShaderNodeTexVoronoi',feature='DISTANCE_TO_EDGE'); cv.inputs['Scale'].default_value=.55; n.l(dv.outputs[0],cv.inputs['Vector']); mk=n.ramp(n.noise(geo,.7,3),[(.50,0.),(.60,1.)]); crack=n.math('MULTIPLY',n.ramp(cv.outputs['Distance'],[(.0,1.),(.007,0.)]),mk); c=n.mul(c,n.ramp(crack,[(0,1.),(1,.25)]))
    if name=='walk':  # every flag its own pour, trodden chewing gum, damp joints
        x=n.a('ShaderNodeSeparateXYZ'); n.l(geo,x.inputs[0]); cb=n.a('ShaderNodeCombineXYZ'); n.l(n.math('FLOOR',n.math('DIVIDE',n.math('ADD',x.outputs[0],14.),1.5)),cb.inputs[0]); n.l(n.math('FLOOR',n.math('DIVIDE',n.math('ADD',x.outputs[1],-13.38),1.91)),cb.inputs[1]); w_=n.a('ShaderNodeTexWhiteNoise'); n.l(cb.outputs[0],w_.inputs['Vector']); c=n.mul(c,n.ramp(w_.outputs[0],[(0,(.62,.60,.58)),(.5,(.95,.93,.90)),(1,(1.22,1.18,1.10))]))
        gv=n.a('ShaderNodeTexVoronoi'); gv.inputs['Scale'].default_value=3.1; n.l(geo,gv.inputs['Vector']); gs=n.a('ShaderNodeSeparateColor'); n.l(gv.outputs['Color'],gs.inputs[0]); gum=n.math('LESS_THAN',gv.outputs['Distance'],n.math('MULTIPLY',n.math('MAXIMUM',n.math('SUBTRACT',gs.outputs[1],.45),0),.16)); c=n.mul(c,n.ramp(gum,[(0,1.),(1,.40)]))
    if name=='road':  # oil down the middle of each lane, polished wheel tracks, utility cuts filled with fresher tar
        x=n.a('ShaderNodeSeparateXYZ'); n.l(geo,x.inputs[0]); wob=n.math('MULTIPLY_ADD',n.noise(geo,.5,4),.7,x.outputs[1]); c=n.mul(c,n.ramp(n.math('PINGPONG',n.math('ADD',wob,-1.75),1.45),[(.0,.55),(.40,1.),(1.,1.1)]))
        tv=n.a('ShaderNodeTexVoronoi',distance='CHEBYCHEV'); tv.inputs['Scale'].default_value=.21; tv.inputs['Randomness'].default_value=.9; n.l(geo,tv.inputs['Vector']); ts=n.a('ShaderNodeSeparateColor'); n.l(tv.outputs['Color'],ts.inputs[0]); c=n.mul(c,n.ramp(ts.outputs[0],[(.22,.45),(.24,1.),(.78,1.),(.80,1.5)]))
    p=n.a('ShaderNodeBsdfPrincipled'); r=n.math('MULTIPLY',im('r',0),rough)
    nm=n.a('ShaderNodeNormalMap'); nm.inputs[0].default_value=nrm; n.l(im('n',0),nm.inputs[1]); no=nm.outputs[0]; hb=n.a('ShaderNodeBump'); hb.inputs['Strength'].default_value=.7; hb.inputs['Distance'].default_value=.02; n.l(im('h',0),hb.inputs['Height']); n.l(no,hb.inputs['Normal']); no=hb.outputs[0]
    b0=n.a('ShaderNodeBump'); b0.inputs['Strength'].default_value=.5; b0.inputs['Distance'].default_value=.05; hh=n.math('MULTIPLY_ADD',n.noise(geo,3.5,8,.62),.6,n.math('MULTIPLY',n.noise(geo,.8,3),1.2)); hh=n.math('SUBTRACT',hh,n.math('MULTIPLY',crack,.4)) if crack else hh; n.l(hh,b0.inputs['Height']); n.l(no,b0.inputs['Normal']); no=b0.outputs[0]   # nothing hand-built is flat
    if name.startswith(('stone','lime','trim','kerb','walk')):   # arrises knocked off by a century of barrels, boots and frost
        ge=n.a('ShaderNodeNewGeometry').outputs['True Normal']; bv=n.a('ShaderNodeBevel',samples=4); bv.inputs[0].default_value=.030; d=n.a('ShaderNodeVectorMath',operation='DOT_PRODUCT'); n.l(bv.outputs[0],d.inputs[0]); n.l(ge,d.inputs[1]); ed=n.math('SUBTRACT',1.,d.outputs['Value']); chp=n.math('MULTIPLY',n.ramp(ed,[(.01,0.),(.10,1.)]),n.ramp(n.noise(geo,9,6,.75),[(.46,0.),(.53,1.)]))
        x=n.a('ShaderNodeMix',data_type='RGBA'); n.l(n.math('MULTIPLY',chp,.75),x.inputs[0]); n.l(c,x.inputs[6]); x.inputs[7].default_value=(*[min(1,q*1.35+.015) for q in tint],1); c=x.outputs[2]; b2=n.a('ShaderNodeBump'); b2.inputs['Strength'].default_value=.9; b2.inputs['Distance'].default_value=.022; n.l(n.math('MULTIPLY',chp,n.math('MULTIPLY_ADD',n.noise(geo,30,5,.7),-.8,-.4)),b2.inputs['Height']); n.l(no,b2.inputs['Normal']); no=b2.outputs[0]
    ed0=ed if name=='walk' else None
    if wet:   # rain water: a clear film (coat) over soaked, darkened stone; film smooths out into standing puddles
        w=n.ramp(n.noise(geo,.30,6,.62),[(.43-.09*wet,0.),(.56,1.)]); w2=n.ramp(n.noise(geo,2.1,5,.62),[(.32,0.),(.68,1.)])
        c=n.mul(c,(dark,dark,dark*1.04)); film=n.math('MULTIPLY_ADD',w,-.10,.125); film=n.math('MAXIMUM',n.math('MULTIPLY_ADD',w2,.07,n.math('ADD',film,-.035)),.02)
        cw=n.math('MULTIPLY_ADD',n.math('MULTIPLY',w,.35),1.,.62*min(1,wet+.15)); dirt=n.ramp(ed0,[(.0,1.),(.03,0.)]) if ed0 else None; cw=n.math('MULTIPLY',cw,dirt) if dirt else cw; c=n.mul(c,n.ramp(dirt,[(0,.30),(1,1.)])) if dirt else c; n.l(cw,p.inputs['Coat Weight']); p.inputs['Specular IOR Level'].default_value=.5   # silt in the joints: no film of water on the arris; n.l(film,p.inputs['Coat Roughness']); p.inputs['Coat IOR'].default_value=1.36
        cn=n.a('ShaderNodeNormalMap'); n.l(im('n',0),cn.inputs[1]); n.l(n.math('MULTIPLY_ADD',w,-.30,.32),cn.inputs[0])
        bb=n.a('ShaderNodeBump'); bb.inputs['Strength'].default_value=.10; bb.inputs['Distance'].default_value=.02; n.l(n.noise(geo,1.6,3),bb.inputs['Height']); n.l(cn.outputs[0],bb.inputs['Normal']); n.l(bb.outputs[0],p.inputs['Coat Normal'])
    n.l(c,p.inputs['Base Color']); n.l(r,p.inputs['Roughness']); n.l(no,p.inputs['Normal']); n.l(p.outputs[0],n.o.inputs[0]); return n.m
def flat(name,col,rough=.5,metal=0,noise=.25,spec=.5,coat=0,bump=0):
    """painted or bare small stuff: mottled, streaked, chipped to the undercoat, never one roughness"""
    n=N(name); p=n.a('ShaderNodeBsdfPrincipled'); geo=n.a('ShaderNodeNewGeometry').outputs['Position']
    f=n.noise(geo,6,6,.65); c=n.ramp(f,[(.25,tuple(x*(1-noise) for x in col)),(.75,tuple(min(1,x*(1+noise*.5)) for x in col))])
    s=n.a('ShaderNodeMapping'); s.inputs['Scale'].default_value=(7,7,.5); n.l(geo,s.inputs[0]); st=n.noise(s.outputs[0],1.7,5,.65); c=n.mul(c,n.ramp(st,[(.34,.50),(.52,1.)])); c=n.mul(c,n.ramp(n.noise(geo,.9,4),[(.35,.70),(.6,1.05)]))
    chip=n.ramp(n.noise(geo,23,6,.75),[(.655,0.),(.672,1.)])
    if name[0]=='w' or 'enamel' in name: x=n.a('ShaderNodeMix',data_type='RGBA'); n.l(chip,x.inputs[0]); n.l(c,x.inputs[6]); x.inputs[7].default_value=(.17,.14,.11,1) if name[0]=='w' else (.10,.035,.015,1); c=x.outputs[2]
    n.l(c,p.inputs['Base Color']); n.l(n.math('ADD',n.math('MULTIPLY_ADD',f,rough*.9,rough*.65),n.math('MULTIPLY',n.math('SUBTRACT',1.,st),.16)),p.inputs['Roughness']); p.inputs['Metallic'].default_value=metal; p.inputs['Anisotropic'].default_value=.6 if metal==1 else 0; p.inputs['Specular IOR Level'].default_value=spec
    p.inputs['Coat Weight'].default_value=coat*.55; n.l(n.math('MULTIPLY_ADD',st,.35,.05),p.inputs['Coat Roughness'])
    b=n.a('ShaderNodeBump'); b.inputs['Strength'].default_value=max(bump,.22); b.inputs['Distance'].default_value=.008; n.l(n.math('SUBTRACT',n.math('MULTIPLY_ADD',n.noise(geo,40,4),.5,n.noise(geo,7,4)),n.math('MULTIPLY',chip,.3)),b.inputs['Height']); n.l(b.outputs[0],p.inputs['Normal'])
    n.l(p.outputs[0],n.o.inputs[0]); return n.m
def rusty(name,paint,amt=.5):
    """painted iron gone to rust from the joints out: scanned rust under flaking paint, dull where it has eaten through"""
    n=N(name); geo=n.a('ShaderNodeNewGeometry').outputs['Position']; mp=n.a('ShaderNodeMapping'); mp.inputs['Scale'].default_value=(1.6,)*3; n.l(geo,mp.inputs[0]); p=n.a('ShaderNodeBsdfPrincipled')
    def im(s,c=0): i=n.a('ShaderNodeTexImage'); i.image=bpy.data.images.load(f'{DL}tex/rusty_metal_04_{s}.jpg',check_existing=True); i.image.colorspace_settings.name='sRGB' if c else 'Non-Color'; i.projection='BOX'; i.projection_blend=.3; n.l(mp.outputs[0],i.inputs[0]); return i.outputs[0]
    k=n.ramp(n.math('ADD',n.math('MULTIPLY',n.noise(geo,5,7,.72),.7),n.math('MULTIPLY',n.noise(geo,1.1,3),.4)),[(.62-.16*amt,0.),(.66-.16*amt,1.)]); x=n.a('ShaderNodeMix',data_type='RGBA'); n.l(k,x.inputs[0]); x.inputs[6].default_value=(*paint,1); n.l(n.mul(im('d',1),(.85,.62,.48)),x.inputs[7]); n.l(x.outputs[2],p.inputs['Base Color'])
    n.l(n.math('MULTIPLY_ADD',k,.52,n.math('MULTIPLY_ADD',n.noise(geo,12,4),.18,.20)),p.inputs['Roughness']); b=n.a('ShaderNodeBump'); b.inputs['Strength'].default_value=.7; b.inputs['Distance'].default_value=.006; n.l(n.math('MULTIPLY',k,n.math('MULTIPLY_ADD',im('h'),1.,.3)),b.inputs['Height']); n.l(b.outputs[0],p.inputs['Normal']); n.l(p.outputs[0],n.o.inputs[0]); return n.m
def emit(name,col,st,sample='NONE',refl=1):
    n=N(name); e=n.a('ShaderNodeEmission'); e.inputs[0].default_value=(*col,1); e.inputs[1].default_value=st
    if refl!=1: lp=n.a('ShaderNodeLightPath'); n.l(n.math('MULTIPLY',n.math('ADD',lp.outputs['Is Camera Ray'],n.math('MULTIPLY',lp.outputs['Is Glossy Ray'],refl)),st),e.inputs[1])  # true tube luminance in reflections; exposure-limited when seen directly
    n.l(e.outputs[0],n.o.inputs[0]); n.m.cycles.emission_sampling=sample; return n.m
def pane(name='pane',tint=.84,dirt=.13):
    n=N(name); t=n.a('ShaderNodeBsdfTransparent'); t.inputs[0].default_value=(tint,tint*.99,tint*.96,1); g=n.a('ShaderNodeBsdfGlossy'); g.inputs['Roughness'].default_value=.02
    f=n.a('ShaderNodeFresnel'); f.inputs[0].default_value=1.85; geo=n.a('ShaderNodeNewGeometry').outputs['Position']
    b=n.a('ShaderNodeBump'); b.inputs['Strength'].default_value=.12; b.inputs['Distance'].default_value=.02; n.l(n.noise(geo,1.4,2),b.inputs['Height']); n.l(b.outputs[0],g.inputs['Normal'])
    m=n.a('ShaderNodeMixShader'); n.l(f.outputs[0],m.inputs[0]); n.l(t.outputs[0],m.inputs[1]); n.l(g.outputs[0],m.inputs[2])
    d=n.a('ShaderNodeBsdfDiffuse'); d.inputs[0].default_value=(.3,.27,.22,1); m2=n.a('ShaderNodeMixShader'); n.l(n.math('MULTIPLY',n.noise(geo,3,6),dirt*2),m2.inputs[0]); n.l(m.outputs[0],m2.inputs[1]); n.l(d.outputs[0],m2.inputs[2]); n.l(m2.outputs[0],n.o.inputs[0]); return n.m
def glass(name,col=(1,1,1),ior=1.5,rough=0):
    n=N(name); g=n.a('ShaderNodeBsdfGlass'); g.inputs[0].default_value=(*col,1); g.inputs['IOR'].default_value=ior; g.inputs['Roughness'].default_value=rough
    lp=n.a('ShaderNodeLightPath'); t=n.a('ShaderNodeBsdfTransparent'); t.inputs[0].default_value=(*[c*.92 for c in col],1); m=n.a('ShaderNodeMixShader'); n.l(lp.outputs['Is Shadow Ray'],m.inputs[0]); n.l(g.outputs[0],m.inputs[1]); n.l(t.outputs[0],m.inputs[2]); n.l(m.outputs[0],n.o.inputs[0]); return n.m
class Mesh:
    """accumulates geometry with metre UVs, then becomes one bevelled object"""
    def __init__(s,name): s.n=name; s.v=[]; s.f=[]; s.uv=[]; s.mi=[]; s.mats=[]; s.smooth=[]
    def _m(s,m):
        if m not in s.mats: s.mats.append(m)
        return s.mats.index(m)
    def poly(s,pts,mat,uv=None,smooth=False):
        b=len(s.v); s.v+= [tuple(p) for p in pts]; s.f.append(tuple(range(b,b+len(pts)))); s.mi.append(s._m(mat)); s.smooth.append(smooth)
        if uv is None:
            a=Vector(pts[1])-Vector(pts[0]); n=a.cross(Vector(pts[2])-Vector(pts[0])); ax=max(range(3),key=lambda i:abs(n[i]))
            uv=[((p[1],p[2]),(p[0],p[2]),(p[0],p[1]))[ax] for p in pts]
        s.uv+=list(uv)
    def box(s,x0,y0,z0,x1,y1,z1,mat,skip=''):
        if x1<x0:x0,x1=x1,x0
        if y1<y0:y0,y1=y1,y0
        if z1<z0:z0,z1=z1,z0
        P=[(x0,y0,z0),(x1,y0,z0),(x1,y1,z0),(x0,y1,z0),(x0,y0,z1),(x1,y0,z1),(x1,y1,z1),(x0,y1,z1)]
        b=len(s.v); s.v+=P; i=s._m(mat)
        for k,f,ax in(('b',(3,2,1,0),2),('t',(4,5,6,7),2),('f',(0,1,5,4),1),('k',(2,3,7,6),1),('l',(3,0,4,7),0),('r',(1,2,6,5),0)):
            if k in skip: continue
            s.f.append(tuple(b+j for j in f)); s.mi.append(i); s.smooth.append(False)
            s.uv+=[((P[j][1],P[j][2]),(P[j][0],P[j][2]),(P[j][0],P[j][1]))[ax] for j in f]
    def tube(s,a,b,r,mat,seg=8,r2=None):
        a,b=Vector(a),Vector(b); d=(b-a); q=d.to_track_quat('Z','Y'); r2=r if r2 is None else r2; L=d.length
        c=[(math.cos(2*math.pi*i/seg),math.sin(2*math.pi*i/seg)) for i in range(seg)]
        A=[a+q@Vector((x*r,y*r,0)) for x,y in c]; B=[b+q@Vector((x*r2,y*r2,0)) for x,y in c]
        for i in range(seg): j=(i+1)%seg; s.poly([A[i],A[j],B[j],B[i]],mat,[(i*r,0),(j*r,0),(j*r,L),(i*r,L)],True)
        s.poly(B,mat); s.poly(A[::-1],mat)
    def path(s,pts,r,mat,seg=8):
        for a,b in zip(pts,pts[1:]): s.tube(a,b,r,mat,seg)
    def lathe(s,c,prof,mat,seg=24):
        c=Vector(c); R=[[c+Vector((r*math.cos(2*math.pi*i/seg),r*math.sin(2*math.pi*i/seg),z)) for i in range(seg)] for r,z in prof]
        for a,b in zip(R,R[1:]):
            for i in range(seg): j=(i+1)%seg; s.poly([a[i],a[j],b[j],b[i]],mat,None,True)
    def done(s,bevel=0,seg=2,coll=None):
        me=bpy.data.meshes.new(s.n); me.from_pydata(s.v,[],s.f)
        for m in s.mats: me.materials.append(m)
        me.polygons.foreach_set('material_index',s.mi); me.polygons.foreach_set('use_smooth',s.smooth)
        u=me.uv_layers.new(name='UVMap'); u.data.foreach_set('uv',np.array(s.uv,dtype='f').ravel())
        o=bpy.data.objects.new(s.n,me); (coll or bpy.context.scene.collection).objects.link(o)
        if bevel: b=o.modifiers.new('Bevel','BEVEL'); b.width=bevel; b.segments=seg; b.limit_method='ANGLE'; b.angle_limit=.9; b.harden_normals=False; b.use_clamp_overlap=True
        me.validate(); return o
FONTS={}
def text(s,font,size,mat,loc,rot=(math.pi/2,0,0),extrude=.004,tube=None,align='CENTER',spacing=1,shear=0,offset=0):
    c=bpy.data.curves.new('txt','FONT'); c.body=s
    if font not in FONTS: FONTS[font]=bpy.data.fonts.load(f'{DL}fonts/{font}.ttf')
    c.font=FONTS[font]; c.size=size; c.align_x=align; c.align_y='CENTER'; c.space_character=spacing; c.shear=shear; c.offset=offset
    if tube: c.fill_mode='NONE'; c.bevel_depth=tube; c.bevel_resolution=2; c.resolution_u=5
    else: c.extrude=extrude; c.resolution_u=5
    c.materials.append(mat); o=bpy.data.objects.new('txt_'+s,c); o.location=loc; o.rotation_euler=rot; bpy.context.scene.collection.objects.link(o); return o
def area(loc,size,col,power,rot,size_y=None,name='A',spread=None,cam=False):
    l=bpy.data.lights.new(name,'AREA'); l.energy=power; l.color=col; l.size=size
    if size_y: l.shape='RECTANGLE'; l.size_y=size_y
    if spread: l.spread=spread
    o=bpy.data.objects.new(name,l); o.location=loc; o.rotation_euler=rot; o.visible_camera=cam; o.visible_glossy=False; bpy.context.scene.collection.objects.link(o); return o
def point(loc,col,power,r=.1,name='P',spot=None,to=None,glossy=False):
    l=bpy.data.lights.new(name,'SPOT' if spot else 'POINT'); l.energy=power; l.color=col; l.shadow_soft_size=r
    o=bpy.data.objects.new(name,l); o.location=loc; o.visible_camera=False; o.visible_glossy=glossy
    if spot: l.spot_size=spot; l.spot_blend=.6
    if to is not None: o.rotation_euler=(Vector(to)-Vector(loc)).to_track_quat('-Z','Y').to_euler()
    bpy.context.scene.collection.objects.link(o); return o
def imp(path,name,length=None,axis=None,up=0,parent_only=True):
    """import glb/gltf, wrap in an empty, normalise so longest horizontal = length and base at z=0"""
    b=set(bpy.data.objects); bpy.ops.import_scene.gltf(filepath=path); new=list(set(bpy.data.objects)-b)
    col=bpy.data.collections.new(name); return new,col
