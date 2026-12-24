# 52nd Street, about 1956, one in the morning. Everything in metres. +x = down the block, +y = across the street.
import sys,os; sys.path.insert(0,os.path.dirname(os.path.abspath(__file__)))
from lib import *
import mocap
R=random.Random(52)
bpy.ops.wm.read_factory_settings(use_empty=True); S=bpy.context.scene
YF=17.2; CURB_N=3.4; CURB_F=13.2; KH=.15
WARM=(1,.62,.30); TUNG=(1,.70,.40); RED=(1,.055,.02); AMB=(1,.30,.045); ROSE=(1,.10,.12); TEAL=(.10,.85,.75); GOLD=(1,.52,.14); GRN=(.12,1,.28); MINT=(.20,1,.48); WHT=(1,.80,.62)
# ---------- materials
road=pbr('road','asphalt_02',(.72,.69,.66),.9,.9,.35,wet=1.75,dark=.105); walk=pbr('walk','concrete_floor_worn_001',(.62,.58,.53),1,.8,.45,wet=1.0,dark=.36); kerb=pbr('kerb','concrete_slab_wall',(.55,.53,.50),.8,.6,.5)
brown=[pbr('stone%d'%i,'plastered_wall_04',c,.95,.9,.55) for i,c in enumerate([(.25,.15,.105),(.29,.19,.13),(.21,.145,.11)])]
bricks=[pbr('brA','red_brick_03',(.80,.62,.55),1,1.2,.55),pbr('brB','brown_brick_02',(.80,.68,.58),1,1.2,.5),pbr('brC','dark_brick_wall',(.95,.72,.62),1,1.2,.5),pbr('brD','factory_brick',(.72,.60,.52),1,1.2,.55),pbr('brE','yellow_brick',(.62,.52,.42),1,1.1,.6),pbr('brF','painted_brick',(.62,.52,.42),1,1.1,.6)]
lime=pbr('lime','large_sandstone_blocks_01',(.44,.39,.32),1,.9,.62); trim=pbr('trim','painted_concrete',(.34,.29,.23),.9,.7,.62)
brown[1]=pbr('stone1b','large_sandstone_blocks_01',(.27,.175,.125),.95,.75,.62,scale=1.15,sat=.35,flatten=.72)
soggy=flat('soggy',(.17,.15,.12),.35,noise=.5); iron=flat('iron',(.018,.017,.016),.45,.2,bump=.1); chrome=flat('chrome',(.75,.75,.74),.12,1,.1); brass=flat('brass',(.62,.42,.16),.22,1,.3)
wdark=flat('wdark',(.035,.018,.010),.28,coat=.4,bump=.05); wgreen=flat('wgreen',(.012,.035,.024),.30,coat=.4); wred=flat('wred',(.12,.012,.008),.55,coat=.1); wcream=flat('wcream',(.42,.35,.25),.45,noise=.4,bump=.1); black=flat('black',(.012,.011,.010),.35)
enamel=flat('enamel',(.030,.012,.010),.66,.0,.4,spec=.3); enamelb=flat('enamelb',(.012,.018,.030),.66,.0,.4,spec=.3); tin=pbr('tin','rusty_painted_metal',(.35,.33,.30),.8,.8,.5)
dk=flat('dark',(.006,.005,.005),.8); cream=flat('creampaint',(.55,.46,.30),.5,noise=.35)
PANE=pane(); vest=flat('vest',(.20,.045,.028),.6)
def cloth(name,a,b=None,trans=.25,stripe=.25):
    canvas=name.startswith(('canv','strip')); n=N(name); p=n.a('ShaderNodeBsdfPrincipled'); t=n.a('ShaderNodeBsdfTranslucent'); m=n.a('ShaderNodeMixShader'); m.inputs[0].default_value=trans; p.inputs['Roughness'].default_value=.42 if canvas else .9; p.inputs['Specular IOR Level'].default_value=.45 if canvas else .15; p.inputs['Sheen Weight'].default_value=0 if canvas else .2
    uv=n.a('ShaderNodeUVMap').outputs[0]; geo=n.a('ShaderNodeNewGeometry').outputs['Position']; g=n.ramp(n.noise(geo,2.5,5),[(.3,.5),(.7,1.)])
    if b:
        x=n.a('ShaderNodeSeparateXYZ'); n.l(uv,x.inputs[0]); k=n.math('GREATER_THAN',n.math('PINGPONG',x.outputs[0],stripe),stripe/2); mx=n.a('ShaderNodeMix',data_type='RGBA'); n.l(k,mx.inputs[0]); mx.inputs[6].default_value=(*a,1); mx.inputs[7].default_value=(*b,1); c=n.mul(mx.outputs[2],g)
    else: c=n.mul(g,a)
    if canvas:
        q=n.a('ShaderNodeMapping'); q.inputs['Scale'].default_value=(6,1.2,1.2); n.l(geo,q.inputs[0]); c=n.mul(c,n.ramp(n.noise(q.outputs[0],1.6,6,.7),[(.36,.40),(.50,1.)])); c=n.mul(c,n.ramp(n.noise(geo,.8,6,.7),[(.35,.55),(.62,1.15)]))
        w=n.a('ShaderNodeTexWave',bands_direction='Y'); w.inputs['Scale'].default_value=.35; w.inputs['Distortion'].default_value=6; w.inputs['Detail'].default_value=3; n.l(geo,w.inputs['Vector']); h=n.math('MULTIPLY_ADD',w.outputs[1],.5,n.math('MULTIPLY',n.noise(geo,2.2,5,.6),1.6)); bp=n.a('ShaderNodeBump'); bp.inputs['Strength'].default_value=.75; bp.inputs['Distance'].default_value=.05; n.l(h,bp.inputs['Height']); n.l(bp.outputs[0],p.inputs['Normal'])
    n.l(c,p.inputs['Base Color']); n.l(c,t.inputs[0]); n.l(p.outputs[0],m.inputs[1]); n.l(t.outputs[0],m.inputs[2]); n.l(m.outputs[0],n.o.inputs[0]); return n.m
curtA=cloth('curtA',(.62,.50,.34),trans=.5); curtB=cloth('curtB',(.45,.12,.07),trans=.45); curtC=cloth('curtC',(.70,.66,.56),trans=.6); shade=cloth('shade',(.60,.47,.28),trans=.55)
canv_r=cloth('canv_r',(.20,.018,.014),trans=.12); canv_g=cloth('canv_g',(.02,.07,.04),trans=.12); canv_b=cloth('canv_b',(.02,.025,.05),trans=.12); strip=cloth('strip',(.55,.47,.35),(.07,.14,.08),.2,.3); strip2=cloth('strip2',(.55,.45,.33),(.25,.03,.02),.2,.3)
def room(name,col,st):
    """window interior: lit wall with falloff, picture-frame blotches"""
    n=N(name); uv=n.a('ShaderNodeUVMap').outputs[0]; x=n.a('ShaderNodeSeparateXYZ'); n.l(uv,x.inputs[0]); e=n.a('ShaderNodeEmission')
    geo=n.a('ShaderNodeNewGeometry').outputs['Position']; b=n.noise(geo,.9,3); sp=n.a('ShaderNodeSeparateXYZ'); n.l(geo,sp.inputs[0]); w=n.math('SINE',n.math('MULTIPLY',sp.outputs[0],42)); g=n.math('MULTIPLY_ADD',b,.9,n.math('MULTIPLY',w,.05)); k=n.ramp(g,[(.18,.30),(.75,1.)]); c=n.mul(k,col); n.l(c,e.inputs[0]); e.inputs[1].default_value=st; n.l(e.outputs[0],n.o.inputs[0]); n.m.cycles.emission_sampling='NONE'; return n.m
rooms=[room('rm%d'%i,c,s) for i,(c,s) in enumerate([((1,.46,.15),.95),((1,.52,.20),.6),((1,.42,.12),1.3),((.95,.58,.28),.45),((1,.34,.10),.4),((.6,.75,.6),.16)])]
lampsh=emit('lampsh',(1,.50,.18),4.5); dim=room('rmdim',(1,.5,.25),.018)
bulb=emit('bulb',(1,.66,.34),60); globe=emit('globe',(1,.68,.38),26,refl=5)
def neon(name,col,st=16): return emit('neon_'+name,col,st,refl=9)
nR=neon('red',RED,11); nA=neon('amb',AMB,8); nP=neon('rose',ROSE,9); nT=neon('teal',TEAL,6); nG=neon('gold',GOLD,4); nGr=neon('green',GRN,6); nF=neon('flick',RED,12); nM=neon('mint',MINT,6); nW=neon('white',WHT,7)
paintcream=flat('sgncream',(.75,.62,.40),.5); paintgold=flat('sgngold',(.55,.34,.08),.35,.6); paintred=flat('sgnred',(.45,.03,.02),.4)
# ---------- street
st=Mesh('street'); X0,X1=-14,150
def grid(x0,x1,y0,y1,z,mat,crown=0):
    nx=max(1,int((x1-x0)/2)); ny=max(1,int((y1-y0)/.7)); P=lambda i,j:(x0+(x1-x0)*i/nx,y0+(y1-y0)*j/ny,z+crown*(1-(2*j/ny-1)**2)+.012*math.sin(i*1.7+j*2.3))
    for i in range(nx):
        for j in range(ny): st.poly([P(i,j),P(i+1,j),P(i+1,j+1),P(i,j+1)],mat,None,True)
grid(X0,X1,CURB_N,CURB_F,0,road,.09)
def roadz(x,y):   # same surface as grid(), so tyres and ironwork sit on it
    nx=int((X1-X0)/2); ny=int((CURB_F-CURB_N)/.7); u=(x-X0)/(X1-X0)*nx; v=(y-CURB_N)/(CURB_F-CURB_N)*ny; i,j=int(u),int(v); a,b=u-i,v-j
    P=lambda i,j:.09*(1-(2*j/ny-1)**2)+.012*math.sin(i*1.7+j*2.3)
    return (P(i,j)*(1-a)+P(i+1,j)*a)*(1-b)+(P(i,j+1)*(1-a)+P(i+1,j+1)*a)*b
sw=Mesh('walks')
for y0,y1 in((-.0,CURB_N-.18),(CURB_F+.18,YF)):   # individually laid flags, slightly out of level
    x=X0
    while x<X1:
        w=1.5; ny=3 if y1-y0>3.5 else 2; dy=(y1-y0)/ny
        for k in range(ny): dz=R.uniform(-.006,.006); sw.box(x+.006,y0+k*dy+.006,-.1,x+w-.006,y0+(k+1)*dy-.006,KH+dz,walk,'b')
        x+=w
for y in(CURB_N-.18,CURB_F):
    x=X0
    while x<X1: L=R.uniform(1.8,2.4); sw.box(x+.004,y,-.1,x+L-.004,y+.18,KH+R.uniform(-.008,.004),kerb,'b'); x+=L
sw.done(.008,1); st.box(X0,-1,-.3,X1,YF+2,-.11,dk); st.done()
# ---------- facades
F=Mesh('facades'); G=Mesh('glassobj'); C=Mesh('curtains'); FI=Mesh('fine')
def window(x,z,w,h,y=YF,lit=None,head='lintel',stone=None,frame=None,depth=.2,sill=True,air=False):
    fr=frame or R.choice([wcream,wdark,wgreen,wcream]); yb=y+depth; stn=stone
    if head=='lintel': F.box(x-.14,y-.05,z+h,x+w+.14,y+.1,z+h+.24,stn)
    elif head=='hood': F.box(x-.18,y-.09,z+h,x+w+.18,y+.1,z+h+.17,stn); F.box(x-.24,y-.17,z+h+.17,x+w+.24,y+.1,z+h+.27,stn); [F.box(xx-.06,y-.13,z+h-.18,xx+.06,y+.05,z+h+.17,stn) for xx in(x-.12,x+w+.12)]
    if sill: F.box(x-.10,y-.10,z-.12,x+w+.10,y+depth,z,stn)
    t=.055
    for a in((x,z,x+t,z+h),(x+w-t,z,x+w,z+h),(x,z+h-t,x+w,z+h),(x,z,x+w,z+t)): FI.box(a[0],yb-.05,a[1],a[2],yb+.05,a[3],fr)
    op=R.choice([0,0,0,.25,.5,.12])*h*.5; mid=z+h/2
    for (a,b,yy) in((mid-.02,z+h-t,yb-.0),(z+t+op,mid+.02+op,yb+.045)):
        for q in((x+t,a,x+t+.045,b),(x+w-t-.045,a,x+w-t,b),(x+t,a,x+w-t,a+.045),(x+t,b-.045,x+w-t,b)): FI.box(q[0],yy-.02,q[1],q[2],yy+.02,q[3],fr)
        tl=R.uniform(-.006,.006); G.poly([(x+t,yy+tl,a),(x+w-t,yy-tl,a),(x+w-t,yy-tl*.4,b),(x+t,yy+tl*.4,b)],PANE)
    if lit is None: lit=R.random()<.42
    rm=R.choice(rooms) if lit else dim; yr=yb+R.uniform(.9,1.8)
    G.poly([(x-1.1,yr,z-.6),(x+w+1.1,yr,z-.6),(x+w+1.1,yr,z+h+.5),(x-1.1,yr,z+h+.5)],rm)
    if lit:
        for _ in range(R.choice([1,1,2])): pw=R.uniform(.25,.5); ph=R.uniform(.3,.55); px=R.uniform(x-.5,x+w); pz=z+R.uniform(.7,1.1); C.box(px,yr-.03,pz,px+pw,yr-.005,pz+ph,wdark); C.box(px+.04,yr-.035,pz+.04,px+pw-.04,yr-.03,pz+ph-.04,R.choice([cream,wgreen,wred]))
        if R.random()<.5: dx=R.choice([x-.8,x+w-.1]); C.box(dx,yr-.05,z-.6,dx+.85,yr-.005,z+1.45,wcream)
        if R.random()<.5: lx=x+R.uniform(.1,w-.1); C.tube((lx,yr-.3,z+.35),(lx,yr-.3,z+.62),.17,lampsh,14,.09); C.tube((lx,yr-.3,z-.4),(lx,yr-.3,z+.35),.02,black); C.box(lx-.3,yr-.5,z-.4,lx+.3,yr-.1,z-.05,wdark)
    k=R.random()
    if False: # lamp / furniture silhouettes
        xx=x+R.uniform(.15,w-.15); C.tube((xx,yr-.25,z-.3),(xx,yr-.25,z+.55),.02,black); C.tube((xx,yr-.25,z+.5),(xx,yr-.25,z+.78),.20,shade,12,.11)
    if k<.55 or not lit: # roller shade at a random height
        d=h*R.choice([.25,.35,.5,.5,.62,.8,.95]); C.poly([(x+t,yb+.10,z+h-d),(x+w-t,yb+.10,z+h-d),(x+w-t,yb+.09,z+h),(x+t,yb+.09,z+h)],shade); C.box(x+t,yb+.09,z+h-d-.02,x+w-t,yb+.11,z+h-d+.01,wcream)
    if k>.35: # side drapes
        cm=R.choice([curtA,curtB,curtC,curtC]); cover=R.uniform(.2,.48)
        for sgn in(0,1):
            m=14; P=[]
            for i in range(m+1):
                u=i/m*cover*w; xx=x+t+u if sgn==0 else x+w-t-u; P.append((xx,yb+.17+.035*math.sin(i*1.9+z)))
            for a,b in zip(P,P[1:]): C.poly([(a[0],a[1],z),(b[0],b[1],z),(b[0]*.97+(x+w*sgn)*.03,b[1],z+h),(a[0]*.97+(x+w*sgn)*.03,a[1],z+h)],cm,None,True)
def wall(x0,x1,z0,z1,holes,mat,y=YF,th=.35):
    """masonry around window holes: rows of piers + spandrels"""
    zs=sorted({z0,z1}|{h[1] for h in holes}|{h[1]+h[3] for h in holes})
    for a,b in zip(zs,zs[1:]):
        hs=sorted([h for h in holes if h[1]<=a+1e-6 and h[1]+h[3]>=b-1e-6]); x=x0
        for h in hs:
            if h[0]>x: F.box(x,y,a,h[0],y+th,b,mat,'bt')
            x=h[0]+h[2]
        F.box(x,y,a,x1,y+th,b,mat,'bt')
    for h in holes:  # reveals
        F.poly([(h[0],y,h[1]),(h[0],y+th,h[1]),(h[0],y+th,h[1]+h[3]),(h[0],y,h[1]+h[3])],mat); F.poly([(h[0]+h[2],y+th,h[1]),(h[0]+h[2],y,h[1]),(h[0]+h[2],y,h[1]+h[3]),(h[0]+h[2],y+th,h[1]+h[3])],mat)
        F.poly([(h[0],y,h[1]+h[3]),(h[0],y+th,h[1]+h[3]),(h[0]+h[2],y+th,h[1]+h[3]),(h[0]+h[2],y,h[1]+h[3])],mat)
def cornice(x0,x1,z,mat,y=YF,big=1):
    F.box(x0,y-.10,z,x1,y+.3,z+.22,mat); F.box(x0-.03,y-.42*big,z+.52,x1+.03,y+.3,z+.62,mat); F.box(x0-.05,y-.52*big,z+.62,x1+.05,y+.3,z+.74,mat); F.box(x0,y-.06,z+.22,x1,y+.3,z+.52,mat)
    n=int((x1-x0)/.62)
    for i in range(n+1): xx=x0+.12+(x1-x0-.24)*i/n; F.box(xx-.06,y-.36*big,z+.26,xx+.06,y,z+.52,mat)
def building(x0,x1,floors,mat,stone,z0=3.5,fh=3.15,n=3,ww=1.02,wh=1.85,head='lintel',base=None,y=YF,lit=None):
    W=x1-x0; holes=[]; sp=W/n
    for f in range(floors):
        for i in range(n): holes.append((x0+sp*(i+.5)-ww/2,z0+.75+f*fh,ww,wh-(.12*f if f>1 else 0)))
    top=z0+floors*fh+.4; wall(x0,x1,z0,top,holes,mat,y); F.box(x0,y-.08,z0-.02,x1,y+.1,z0+.2,stone)
    for h in holes: window(*h,y=y,head=head,stone=stone,lit=lit)
    if R.random()<.6: F.box(x0,y-.05,z0+fh+.1,x1,y+.1,z0+fh+.24,stone)
    cornice(x0,x1,top,R.choice([trim,stone,tin]),y,R.uniform(.8,1.2)); F.box(x0,y+2.5,z0,x1,y+9,top+.5,dk,'f'); F.box(x0,y+.3,z0,x0+.05,y+9,top+.7,mat); return top
def poster(x,z,w=.62,h=.92,y=YF-.10,seed=0,lit=1.0):
    F.box(x-.05,y,z-.05,x+w+.05,y+.10,z+h+.05,brass); F.poly([(x,y-.004,z),(x+w,y-.004,z),(x+w,y-.004,z+h),(x,y-.004,z+h)],[paintcream,cream,paintgold][seed%3])
    q=[paintred,enamelb,black][seed%3]; F.poly([(x+.06,y-.008,z+.30),(x+w-.06,y-.008,z+.30),(x+w-.06,y-.008,z+h-.22),(x+.06,y-.008,z+h-.22)],q)
    for i,t in enumerate(R.sample(['TONITE','3 SHOWS','TRIO','QUINTET','NO COVER','JAM SESSION','TENOR SAX','ALL STARS'],3)): text(t,'Bebas',[.17,.09,.10][i],[black,paintred,black][i],(x+w/2,y-.012,[z+h-.11,z+.22,z+.10][i]),extrude=.001)
def canopy(x0,x1,z,mat,name,font,side,tubecol=None,y0=CURB_F+.35,num=''):
    """barrel canopy from door to kerb with lettered valance"""
    n=12;cx=(x0+x1)/2;r=(x1-x0)/2; A=[(cx-r*math.cos(math.pi*i/n),z+.42*math.sin(math.pi*i/n)) for i in range(n+1)]; m=16
    for a,b in zip(A,A[1:]):
        for j in range(m):
            ya=YF+(y0-YF)*j/m; yb=YF+(y0-YF)*(j+1)/m; s=lambda v,yy:v-.025*math.sin(math.pi*((yy-y0)/(YF-y0)*4%1))
            C.poly([(a[0],yb,s(a[1],yb)),(b[0],yb,s(b[1],yb)),(b[0],ya,s(b[1],ya)),(a[0],ya,s(a[1],ya))],mat,None,True)
    for i in range(n): C.poly([(A[i][0],y0,z-.02),(A[i+1][0],y0,z-.02),(A[i+1][0],y0,A[i+1][1]),(A[i][0],y0,A[i][1])],mat)
    for xx in(x0,x1): C.poly([(xx,y0,z-.30),(xx,YF,z-.30),(xx,YF,z),(xx,y0,z)],mat)
    C.poly([(x0,y0,z-.30),(x1,y0,z-.30),(x1,y0,z),(x0,y0,z)],mat)
    for xx in(x0+.04,x1-.04):
        for yy in(y0+.06,(y0+YF)/2): FI.tube((xx,yy,KH),(xx,yy,z),.025,brass,10); FI.tube((xx,yy,KH),(xx,yy,KH+.05),.07,brass,10)
        FI.tube((xx,y0,z),(xx,YF,z),.018,brass,6)
    text(name,font,.27,paintcream,(cx,y0-.012,z-.15),extrude=.002); text(name,font,.29,paintcream,(x0-.012,(y0+YF)/2,z-.15),(math.pi/2,0,-math.pi/2),extrude=.002); text(num,'Limelight',.30,paintcream,(cx,y0-.012,z+.16),extrude=.002)
    for yy in(y0+.8,y0+2.2): bb=FI; FI.tube((cx,yy,z+.30),(cx,yy,z+.24),.05,brass); FI.lathe((cx,yy,z+.16),[(0,-.06),(.05,-.035),(.06,0),(.05,.05),(.02,.08)],globe,10); point((cx,yy,z+.02),TUNG,75,.08)
def door(x,z0,w=1.05,h=2.2,mat=wdark,y=YF,lit=True,round=True,open=False):
    if open:
        a=x-.0; b=x+w; F.box(x-.16,y-.06,z0,x,y+.1,z0+h+.5,mat); F.box(b,y-.06,z0,b+.16,y+.1,z0+h+.5,mat); F.box(x-.16,y-.06,z0+h+.0,b+.16,y+.1,z0+h+.62,mat)
        for q in((a-.05,y+.1,a,y+1.2),(b,y+.1,b+.05,y+1.2),(a-1.6,y+2.3,b+1.6,y+2.35),(a-1.6,y+1.15,a,y+1.2),(b,y+1.15,b+1.6,y+1.2)): F.box(q[0],q[1],0,q[2],q[3],3.0,vest)
        F.box(a-1.6,y-.0,KH-.12,b+1.6,y+2.3,KH+.004,vest); F.box(a-1.6,y+.1,2.85,b+1.6,y+2.3,2.9,vest); FI.box(b-.055,y+.12,KH+.01,b-.005,y+1.05,z0+h-.02,mat); point(((a+b)/2,y+.75,2.6),TUNG,60,.08); return
    yb=y+.45; F.box(x-.16,y-.06,z0,x,y+.1,z0+h+.5,mat); F.box(x+w,y-.06,z0,x+w+.16,y+.1,z0+h+.5,mat); F.box(x-.16,y-.06,z0+h+.42,x+w+.16,y+.1,z0+h+.62,mat)
    FI.box(x,yb,z0,x+w,yb+.06,z0+h,mat); FI.box(x+.12,yb-.02,z0+.15,x+w-.12,yb,z0+.75,mat)
    if round:
        cx=x+w/2; cz=z0+1.5; P=[(cx+.24*math.cos(a*math.pi/12),yb-.012,cz+.30*math.sin(a*math.pi/12)) for a in range(24)]; G.poly(P,rooms[0])
        for a,b in zip(P,P[1:]+P[:1]): FI.tube(a,b,.022,brass,6)
    FI.tube((x+w-.14,yb-.06,z0+.85),(x+w-.14,yb-.06,z0+1.25),.018,brass); G.poly([(x,yb,z0+h),(x+w,yb,z0+h),(x+w,yb,z0+h+.42),(x,yb,z0+h+.42)],rooms[2] if lit else dim)
    F.box(x-.05,YF-.35,KH,x+w+.05,yb,KH+.12 if z0>.2 else KH+.02,kerb)
def shop(x0,x1,mat,sign,font,sz,scol,z1=3.5,goods=True,litroom=2,aw=None,neonm=None,dx=None):
    """glazed shopfront with fascia"""
    w=x1-x0; dx=dx if dx is not None else x0+w*.62; F.box(x0,YF-.05,KH,x0+.25,YF+.3,z1,mat); F.box(x1-.25,YF-.05,KH,x1,YF+.3,z1,mat)
    F.box(x0+.0,YF-.12,z1-.75,x1,YF+.3,z1-.05,mat); F.box(x0-.02,YF-.2,z1-.08,x1+.02,YF+.3,z1+.02,mat)
    door(dx,KH,.95,2.15,mat,lit=True,round=False,open=sign=='CHOP SUEY')
    for a,b in((x0+.25,dx-.16),(dx+1.11,x1-.25)):
        if b-a<.3: continue
        F.box(a,YF-.03,KH,b,YF+.25,.70,mat); FI.box(a,YF,.70,b,YF+.06,.76,brass); FI.box(a,YF,z1-.80,b,YF+.06,z1-.75,brass); G.poly([(a,YF+.03,.76),(b,YF+.03,.76),(b,YF+.03,z1-.8),(a,YF+.03,z1-.8)],PANE)
        k=int((b-a)/1.4)
        for i in range(1,k+1): xx=a+(b-a)*i/(k+1); FI.box(xx-.02,YF,.76,xx+.02,YF+.05,z1-.8,brass)
        G.poly([(a-.6,YF+1.9,.3),(b+.6,YF+1.9,.3),(b+.6,YF+1.9,z1),(a-.6,YF+1.9,z1)],rooms[litroom] if litroom is not None else dim); F.box(a,YF+.1,.5,b,YF+1.0,.72,wdark)
        if goods:
            xx=a+.1
            while xx<b-.15: hh=R.uniform(.12,.5); ww=R.uniform(.06,.22); yy=YF+R.uniform(.25,.8); (F.box(xx,yy,.72,xx+ww,yy+ww,.72+hh,R.choice([wred,wcream,wgreen,cream,black])) if R.random()<.5 else C.tube((xx+ww/2,yy,.72),(xx+ww/2,yy,.72+hh),ww/2.4,R.choice([wgreen,brass,wdark,wred]),10,ww/6)); xx+=ww+R.uniform(.03,.25)
            area(((a+b)/2,YF+.9,z1-.9),b-a,TUNG,60*(b-a),(0,0,0),.4) if litroom is not None else 0
    if sign:
        if neonm: text(sign,font,sz,neonm,((x0+x1)/2,YF-.17,z1-.41),tube=.011); text(sign,font,sz,paintcream,((x0+x1)/2,YF-.125,z1-.41),extrude=.003)
        else: text(sign,font,sz,scol,((x0+x1)/2,YF-.125,z1-.41),extrude=.004)
    if aw:
        d=1.35; m=10
        for i in range(m):
            a=x0+.1+(w-.2)*i/m; b=x0+.1+(w-.2)*(i+1)/m; sg=.03*math.sin(i*2.1)
            C.poly([(a,YF-d,2.35+sg),(b,YF-d,2.35-sg),(b,YF-.1,2.95),(a,YF-.1,2.95)],aw,[(a,0),(b,0),(b,1),(a,1)]); C.poly([(a,YF-d,2.13+sg),(b,YF-d,2.13-sg),(b,YF-d,2.35-sg),(a,YF-d,2.35+sg)],aw,[(a,0),(b,0),(b,1),(a,1)])
def rail(pts,z0,mat=iron,h=.9):
    FI.path([(p[0],p[1],p[2]+h) for p in pts],.022,mat,8)
    for a,b in zip(pts,pts[1:]):
        a,b=Vector(a),Vector(b); n=max(1,int((b-a).length/.13))
        for i in range(n+1): p=a.lerp(b,i/n); FI.tube(p,p+Vector((0,0,h)),.009 if i%8 else .02,mat,6)
def stoop(x,w=1.5,n=8,mat=None,z1=1.45,d=2.1):
    for i in range(n): F.box(x,YF-d+i*d/n*.88,KH if i==0 else KH+(i)*(z1-KH)/n-.02,x+w,YF+.3,KH+(i+1)*(z1-KH)/n,mat)
    for xx in(x-.02,x+w+.02): F.box(xx-.1,YF-d+.1,KH,xx+.1,YF-d+.36,KH+1.15,mat); F.box(xx-.14,YF-d+.06,KH+1.15,xx+.14,YF-d+.4,KH+1.25,mat); rail([(xx,YF-d+.3,KH+.1),(xx,YF-.3,z1)],0)
def blade(x,z0,z1,txt,font,size,nm,box=enamel,d=.95,proj=.35,bulbs=True,side=1):
    """vertical double-faced sign hung off the wall"""
    ya=YF-proj-d; yb=YF-proj; F.box(x-.13,ya,z0,x+.13,yb,z1,box)
    for zz in(z0+.4,z1-.4): FI.tube((x,yb,zz),(x,YF+.05,zz),.03,iron); FI.tube((x,yb-.2,z1),(x,YF,z1+.8),.012,iron)
    n=len(txt); H=z1-z0-.3
    for i,ch in enumerate(txt):
        z=z1-.15-H*(i+.5)/n
        for sg,rz in((-1,-math.pi/2),(1,math.pi/2)):
            text(ch,font,size,paintcream,(x+sg*.132,(ya+yb)/2,z),(math.pi/2,0,rz),extrude=.002); text(ch,font,size,nm,(x+sg*.16,(ya+yb)/2,z),(math.pi/2,0,rz),tube=.013)
    for sg in(-1,1):
        q=.06; P=[(x+sg*.15,ya+q,z0+q),(x+sg*.15,yb-q,z0+q),(x+sg*.15,yb-q,z1-q),(x+sg*.15,ya+q,z1-q)]; FI.path(P+P[:1],.011,nG,6)
def sconce(x,z,p=20,y=YF-.12): FI.tube((x,y+.12,z-.1),(x,y,z-.1),.015,brass); FI.lathe((x,y,z),[(0,-.09),(.06,-.07),(.085,0),(.06,.07),(0,.09)],globe,12); point((x,y-.12,z),TUNG,p*2.6,.09)
BO=R
# --- lot 0  2..8.6  JIMMY RYAN'S  (brownstone over club)
building(1.5,8.2,4,bricks[0],brown[0],head='hood',fh=3.3)
wall(1.5,8.2,KH,3.5,[(5.5,KH,1.05,2.62),(2.1,1.0,1.9,1.55)],brown[0]); door(5.5,KH,mat=wred,open=True); window(2.1,1.0,1.9,1.55,lit=True,head='lintel',stone=brown[0],frame=wred)
canopy(4.95,7.1,2.72,canv_r,"JIMMY RYAN'S",'Limelight',0,num='53'); poster(4.15,1.15,seed=0); poster(7.32,1.15,seed=1); sconce(4.5,2.45,24); sconce(7.62,2.45,24)
F.box(2.0,YF-.24,3.62,7.7,YF-.05,4.42,enamel); text("Jimmy Ryan's",'Yellowtail',.80,nM,(4.85,YF-.30,4.04),tube=.015); text("Jimmy Ryan's",'Yellowtail',.80,paintcream,(4.85,YF-.245,4.04))
area((4.85,YF-.5,4.0),5.2,MINT,20,(math.radians(-75),0,0),.6)
# --- lot 1  8.2..14.4 residential brownstone, high stoop
building(8.2,14.4,4,brown[1],brown[1],head='hood',fh=3.25)
wall(8.2,14.4,KH,3.5,[(8.95,.55,1.0,1.2),(12.6,1.45,1.15,2.05),(10.4,.55,1.0,1.2)],brown[1]); [window(xx,.55,1.0,1.2,lit=l,head='',stone=brown[1]) for xx,l in((8.95,1),(10.4,0))]; door(12.6,1.45,1.15,1.62,mat=wgreen,round=False)
stoop(12.4,1.55,8,brown[1]); rail([(8.3,YF-1.15,KH),(12.2,YF-1.15,KH)],0); rail([(8.3,YF-1.15,KH),(8.3,YF-.1,KH)],0); sconce(12.38,3.1,14); sconce(13.95,3.1,14)
# --- lot 2  14.4..21 THREE DEUCES
building(14.4,21,4,bricks[2],lime,head='lintel',n=3)
wall(14.4,21,KH,3.5,[(17.2,KH,1.05,2.62),(15.0,1.0,1.4,1.5)],lime); door(17.2,KH,mat=wdark,open=True); window(15.0,1.0,1.4,1.5,lit=True,head='',stone=lime,frame=wdark)
canopy(16.7,18.8,2.72,canv_g,'THE THREE DEUCES','Oswald',0,num='72'); poster(19.15,1.15,seed=2); poster(20.05,1.15,seed=0); sconce(19.75,2.5,22); sconce(16.45,2.45,18)
F.box(15.0,YF-.24,3.6,20.6,YF-.05,4.35,enamelb); text('THREE DEUCES','Limelight',.62,nR,(17.8,YF-.30,3.97),tube=.013,spacing=1.05); text('THREE DEUCES','Limelight',.62,paintcream,(17.8,YF-.245,3.97),spacing=1.05); area((17.8,YF-.5,3.9),5,RED,40,(math.radians(-75),0,0),.6)
blade(15.1,4.7,9.0,'JAZZ','Limelight',.92,nR); area((14.7,YF-.8,6.8),.8,RED,26,(0,math.radians(90),0),4); area((15.5,YF-.8,6.8),.8,RED,20,(0,math.radians(-90),0),4)
# --- lot 3  21..27.5 chop suey + walk-up with fire escape
building(21,27.5,5,bricks[3],trim,head='lintel',n=4,ww=.92)
shop(21,27.5,wred,'CHOP SUEY','Rye',.46,paintgold,neonm=nG,litroom=0,dx=24.9); area((24.2,YF-.5,3.1),5,GOLD,22,(math.radians(-70),0,0),.5)
# --- lot 4  27.5..34 ONYX
building(27.5,34,3,bricks[1],brown[2],head='hood',n=3)
wall(27.5,34,KH,3.5,[(30.2,KH,1.05,2.62),(28.1,1.0,1.4,1.5),(32.1,1.0,1.4,1.5)],brown[2]); door(30.2,KH,mat=black,open=True); [window(xx,1.0,1.4,1.5,lit=True,head='',stone=brown[2],frame=black) for xx in(28.1,32.1)]
canopy(29.7,31.8,2.72,canv_b,'ONYX CLUB','Limelight',0,num='57'); sconce(29.4,2.45,20); sconce(32.0,2.45,20)
blade(28.6,4.4,9.6,'ONYX','Limelight',1.05,nF,enamelb,1.05); FL=[area((28.2,YF-.9,7.0),.9,RED,34,(0,math.radians(90),0),4.6,name='FLICK1'),area((29.0,YF-.9,7.0),.9,RED,28,(0,math.radians(-90),0),4.6,name='FLICK2')]
# --- lot 5.. onward
building(34,41,6,bricks[4],lime,head='lintel',n=4,ww=.95); shop(34,41,wgreen,'LIQUORS','Bebas',.55,paintcream,neonm=nT,litroom=2,aw=strip); area((37.5,YF-.5,3.1),5,TEAL,16,(math.radians(-70),0,0),.5)
building(41,47.5,4,brown[0],brown[0],head='hood'); wall(41,47.5,KH,3.5,[(43.6,KH,1.05,2.62)],brown[0]); door(43.6,KH,mat=wred,open=True); canopy(43.1,45.2,2.72,canv_r,'FAMOUS DOOR','Limelight',0,num='66'); F.box(41.6,YF-.24,3.6,47.0,YF-.05,4.35,enamel); text('Famous Door','Lobster',.7,nG,(44.3,YF-.3,3.97),tube=.013); area((44.3,YF-.5,3.9),5,GOLD,42,(math.radians(-75),0,0),.6)
building(47.5,54,5,bricks[0],trim,n=3); shop(47.5,54,wdark,'STEAKS & CHOPS','Bebas',.5,paintcream,neonm=nR,litroom=1,aw=strip2)
building(54,66,8,bricks[5],lime,n=6,ww=1.05); shop(54,66,wdark,'HOTEL','Limelight',.5,paintgold,litroom=0); blade(54.8,5,13.5,'HOTEL','Bebas',1.5,nA,enamel,1.3); area((54.2,YF-1,9),1.2,AMB,60,(0,math.radians(90),0),8)
building(66,73,4,bricks[1],brown[1]); shop(66,73,wgreen,'BAR','Bebas',.55,paintcream,neonm=nGr,litroom=1); blade(67,4.4,7.6,'BAR','Bebas',1.0,nR,enamel,1.0); area((66.4,YF-.8,6),.8,RED,28,(0,math.radians(90),0),3)
building(73,80,5,bricks[2],lime); shop(73,80,wred,'CIGARS','Bebas',.5,paintcream,neonm=nP,litroom=2,aw=strip); building(80,92,7,bricks[3],trim,n=6); shop(80,92,wdark,'DELICATESSEN','Bebas',.5,paintcream,neonm=nG,litroom=0); building(92,104,9,bricks[4],lime,n=6); shop(92,104,wdark,'','Bebas',.5,paintcream,litroom=2)
building(-6,1.5,5,bricks[1],trim); shop(-6,1.5,wgreen,'TAILOR','Limelight',.5,paintgold,litroom=None)
# near side further down (seen past the window jamb), reflected light and silhouettes
F.box(3.2,-9,0,104,-.40,16,bricks[3]); F.box(-6,-9,0,3.2,-.40,5.6,bricks[3])
# ---------- far cross street + towers
def tower(name,x,y,w,d,h,tint,lit,st=1.0,fh=3.6,ws=2.2):
    n=N(name); p=n.a('ShaderNodeBsdfDiffuse'); p.inputs[0].default_value=(*[.10*t for t in tint],1); e=n.a('ShaderNodeEmission'); uv=n.a('ShaderNodeUVMap').outputs[0]; x_=n.a('ShaderNodeSeparateXYZ'); n.l(uv,x_.inputs[0])
    u=n.math('DIVIDE',x_.outputs[0],ws); v=n.math('DIVIDE',x_.outputs[1],fh); c=n.a('ShaderNodeCombineXYZ'); n.l(n.math('FLOOR',u),c.inputs[0]); n.l(n.math('FLOOR',v),c.inputs[1]); wn=n.a('ShaderNodeTexWhiteNoise',noise_dimensions='2D'); n.l(c.outputs[0],wn.inputs['Vector'])
    fu=n.math('FRACT',u); fv=n.math('FRACT',v); i=n.math('MULTIPLY',n.math('MULTIPLY',n.math('GREATER_THAN',fu,.3),n.math('LESS_THAN',fu,.72)),n.math('MULTIPLY',n.math('GREATER_THAN',fv,.25),n.math('LESS_THAN',fv,.75)))
    on=n.math('LESS_THAN',wn.outputs[0],lit); br=n.a('ShaderNodeSeparateColor'); n.l(wn.outputs[1],br.inputs[0]); s=n.math('MULTIPLY',n.math('MULTIPLY',i,on),n.math('MULTIPLY_ADD',br.outputs[1],st,st*.25)); n.l(s,e.inputs[1]); n.l(n.ramp(br.outputs[2],[(0,(1,.50,.20)),(.7,(1,.66,.36)),(1,(.85,.9,.8))]),e.inputs[0])
    a=n.a('ShaderNodeAddShader'); n.l(p.outputs[0],a.inputs[0]); n.l(e.outputs[0],a.inputs[1]); n.l(a.outputs[0],n.o.inputs[0]); n.m.cycles.emission_sampling='NONE'
    T.box(x,y,0,x+w,y+d,h,n.m)
T=Mesh('towers')
tower('t1',122,14,26,30,46,(1,.8,.65),.28,1.6); tower('t2',160,-6,30,24,96,(1,.85,.7),.30,1.5); tower('t2b',166,-1,18,14,135,(1,.85,.7),.24,1.4); tower('t3',124,-34,26,34,60,(.9,.7,.6),.25,1.4); tower('t4',150,40,40,30,75,(.9,.75,.65),.26,1.4); tower('t5',44,34,30,26,52,(1,.75,.6),.22,1.0); tower('t6',14,40,22,20,44,(1,.75,.6),.2,.8); tower('t7',86,36,24,26,70,(1,.8,.65),.24,1.2)
T.done()
for i in range(16): # avenue traffic glow
    y=R.uniform(-12,40); c=(1,.75,.45) if i%2 else (1,.05,.02); FI.lathe((R.uniform(108,119),y,R.uniform(.6,.9)),[(0,-.12),(.12,0),(0,.12)],emit('av%d'%i,c,30),8)
area((114,8,9),16,(1,.6,.3),900,(0,math.radians(75),0),30)
# ---------- street lamps, hydrant, boxes
LP=[(9.6,CURB_F+.55),(36.4,CURB_F+.55),(63,CURB_F+.55),(23.5,CURB_N-.6),(50,CURB_N-.6),(78,CURB_N-.6),(90,CURB_F+.55)]
for x,y in LP:
    s=-1 if y>8 else 1; FI.lathe((x,y,KH),[(.20,0),(.20,.10),(.13,.22),(.12,.75),(.075,.9),(.055,3.0),(.045,6.6)],iron,14); P=[]
    for i in range(15):  # bishop's crook
        a=math.pi*i/14; P.append((x,y+s*(.62-.62*math.cos(a)),KH+6.6+.72*math.sin(a)))
    FI.path(P,.032,iron,8); FI.path([(x,y+s*.05,KH+6.2),(x,y+s*.35,KH+6.55),(x,y+s*.6,KH+6.95)],.014,iron,6); e=Vector(P[-1]); FI.tube(e,e-Vector((0,0,.22)),.03,iron); FI.lathe(e-Vector((0,0,.46)),[(.30,-.02),(.24,.10),(.09,.22),(.05,.28)],iron,20); FI.lathe(e-Vector((0,0,.60)),[(0,-.13),(.10,-.09),(.15,.0),(.13,.12)],globe,16)
    l=point(e-Vector((0,0,.86)),TUNG,3300,.14,spot=math.radians(150),to=(e.x,e.y,0)); point(e-Vector((0,0,.90)),TUNG,150,.14)
def model(f,name,loc,h=None,rot=0,axis='z',filt=None,L=None):
    b=set(bpy.data.objects); bpy.ops.import_scene.gltf(filepath=f); new=[o for o in set(bpy.data.objects)-b]; bpy.context.view_layer.update(); ms=[o for o in new if o.type=='MESH' and (not filt or filt(o))]
    P=[o.matrix_world@Vector(c) for o in ms for c in o.bound_box]; lo=Vector([min(p[i] for p in P) for i in range(3)]); hi=Vector([max(p[i] for p in P) for i in range(3)]); k=(h/(hi.z-lo.z)) if h else (L/max(hi.x-lo.x,hi.y-lo.y) if L else 1)
    M=Matrix.Translation(loc)@Matrix.Rotation(rot,4,'Z')@Matrix.Scale(k,4)@Matrix.Translation(-Vector(((lo.x+hi.x)/2,(lo.y+hi.y)/2,lo.z)))
    for o in ms: w=o.matrix_world.copy(); o.parent=None; o.matrix_world=M@w; o.name=name
    for o in new:
        if o not in ms: bpy.data.objects.remove(o)
    return ms
import glob
g=lambda u:glob.glob(DL+'glb/'+u+'*.glb')[0]
hy=lambda o:(sum((o.matrix_world@Vector(c)).x for c in o.bound_box)>0)
model(g('d021f42e'),'hydrant',(11.4,CURB_F+.55,KH),.82,.4,filt=None if False else hy); _b=set(bpy.data.materials); model(g('e4fc2f46'),'mailbox',(27.0,CURB_F+.38,KH),1.25,math.pi)
for m in set(bpy.data.materials)-_b:   # Post Office olive drab, the pre-1955 colour most boxes still wore
    for q in (m.node_tree.nodes if m.use_nodes else []):
        if q.type=='BSDF_PRINCIPLED':
            k=q.inputs['Base Color']
            for l in list(k.links): m.node_tree.links.remove(l)
            k.default_value=(.045,.055,.025,1)
fe=model(g('8b33ab96'),'fireesc',(22.7,YF-.62,3.95),13.2,0)
for x,y in((21.4,YF-.4),(33.6,YF-.45),(13.95,YF-.4)): model(DL+'phm/metal_trash_can/metal_trash_can.gltf','can',(x,y,KH),.78,x)
model(DL+'phm/trashbag/trashbag.gltf','bag',(33.0,YF-.4,KH),.5,1); model(DL+'phm/cardboard_box_01/cardboard_box_01.gltf','cbox',(21.9,YF-.45,KH),.35,.5); model(DL+'phm/wooden_crate_01/wooden_crate_01.gltf','crate',(27.9,YF-.4,KH),.4,.2)
model(DL+'phm/water_manhole_cover/water_manhole_cover.gltf','man',(12.6,8.9,roadz(12.6,8.9)-.043),None,.3,L=.8); model(DL+'phm/water_manhole_cover/water_manhole_cover.gltf','man',(30,7.2,roadz(30,7.2)-.043),None,1.3,L=.8)
for x in(8.2,14.42,20.95,27.45,34.05,41,47.5,54):
    FI.tube((x,YF-.09,KH),(x,YF-.09,13.5),.045,iron,10)
    for zz in range(1,7): FI.tube((x,YF-.09,zz*2.1),(x,YF-.09,zz*2.1+.07),.06,iron,10)
for x,z in((3.6,7.4),(10.9,10.4),(16.2,7.2),(19.9,10.3),(31.6,7.3)): F.box(x,YF-.03,z,x+.3,YF,z+.22,tin)
for _ in range(26): p=(R.uniform(3,45),R.choice([R.uniform(CURB_F+.05,YF-.2),R.uniform(12.6,13.15)])); a=R.uniform(0,3); q=R.uniform(.04,.11); zz=(KH if p[1]>CURB_F else .02)+.012; F.poly([(p[0]+q*math.cos(a+i*1.57),p[1]+q*.7*math.sin(a+i*1.57),zz+R.uniform(0,.02)) for i in range(4)],R.choice([soggy,soggy,black]))
for o in [o for o in bpy.data.objects if o.type=='FONT' and len(o.data.body)>1 and not o.data.bevel_depth]:   # no painted copy of the lettering behind glass tubes
    if any(q.type=='FONT' and q.data.bevel_depth and q.data.body==o.data.body and (q.location-o.location).length<.15 for q in bpy.data.objects): bpy.data.objects.remove(o)
R2=random.Random(1957); board=N('board'); _e=board.a('ShaderNodeEmission'); _g=board.a('ShaderNodeNewGeometry').outputs['Position']; board.l(board.mul(board.ramp(board.noise(_g,1.9,5,.6),[(.3,.45),(.65,1.)]),(1,.80,.52)),_e.inputs[0]); _e.inputs[1].default_value=1.15; board.l(_e.outputs[0],board.o.inputs[0]); board=board.m; board.cycles.emission_sampling='NONE'
def marquee(x0,x1,z,y,acts,h=.62):
    """opal-glass board over the canopy with changeable black letters: the acts on tonight"""
    F.box(x0-.05,y,z-.05,x1+.05,y+.16,z+h+.05,black); F.poly([(x0,y-.006,z),(x1,y-.006,z),(x1,y-.006,z+h),(x0,y-.006,z+h)],board); w=(x1-x0)/len(acts)
    for i,(a,b) in enumerate(acts):
        cx=x0+w*(i+.5); text(a,'Bebas',.17,black,(cx+R2.uniform(-.02,.02),y-.012,z+h*.75),extrude=.001); text(b,'Bebas',.29,black,(cx,y-.012,z+h*.31),extrude=.001)
        if i: FI.box(x0+w*i-.012,y-.012,z,x0+w*i+.012,y,z+h,black)
    area(((x0+x1)/2,y-.25,z+h/2),x1-x0,(1,.78,.50),9,(math.radians(-90),0,0),.4)
marquee(16.35,19.15,2.80,CURB_F+.30,[('ERROLL','GARNER'),('J.C.','HEARD'),('OSCAR','PETTIFORD')],.66); marquee(1.9,4.7,2.86,YF-.30,[('WILBUR','DE PARIS')],.55); marquee(41.7,43.0,2.9,YF-.3,[('ART','TATUM')],.6)
ow=flat('signwhite',(.36,.33,.26),.45,noise=.5)
def plate(x,y,z,w,h,rows,mat=ow,ink=black):
    F.box(x-w/2,y-.012,z,x+w/2,y+.012,z+h,mat)
    for k,(t,sz) in enumerate(rows): text(t,'Bebas',sz,ink,(x,y-.016,z+h-(k+.5)*h/len(rows)),extrude=.001)
for x,y in LP[:3]: plate(x+.02,y-.09,KH+2.62,.74,.20,[('ONE WAY',.185)]); F.poly([(x+.39,y-.102,KH+2.58),(x+.58,y-.102,KH+2.72),(x+.39,y-.102,KH+2.86)],ow); plate(x,y-.09,KH+1.95,.34,.46,[('NO',.14),('PARKING',.095),('8 AM-6 PM',.075)],ow,paintred)
for _ in range(170):   # trodden paper, butts, bottle caps, drifted into the gutter
    gut=R2.random()<.55; p=(R2.uniform(1,46),R2.uniform(12.75,13.17) if gut else R2.choice([R2.uniform(CURB_F+.1,YF-.15),R2.uniform(5,12.6)])); q=R2.choice([.012,.018,.018,.03,.045,.07]); a=R2.uniform(0,6.3); zz=(KH+.013 if p[1]>CURB_F else max(roadz(p[0],p[1]),0)+.012); m=R2.choice([ow,ow,wdark,black,paintgold,paintred]) if q<.06 else soggy
    F.poly([(p[0]+q*R2.uniform(.6,1.2)*math.cos(a+i*1.05),p[1]+q*R2.uniform(.4,.9)*math.sin(a+i*1.05),zz+R2.uniform(0,q*.25)) for i in range(6)],m)
F.done(.014,2); G.done(); C.done(); FI.done()
# ---------- cars
with bpy.data.libraries.load(HERE+'/cars.blend') as (a,b): b.objects=[n for n in a.objects if n.startswith('CAR_')]
CAR={o.name[4:]:o for o in b.objects}
def tintmat(o,hint,mul,rough=None):
    for m in o.data.materials:
        if m and any(h==m.name.split('.')[0] or h==m.name for h in hint):
            for p in [q for q in m.node_tree.nodes if q.type=='BSDF_PRINCIPLED']:
                i=p.inputs['Base Color']
                if i.is_linked:
                    x=m.node_tree.nodes.new('ShaderNodeMix'); x.data_type='RGBA'; x.blend_type='MULTIPLY'; x.inputs[0].default_value=1; x.inputs[7].default_value=(*mul,1); s=i.links[0].from_socket; m.node_tree.links.new(s,x.inputs[6]); m.node_tree.links.new(x.outputs[2],i)
                else: i.default_value=(*mul,1)
                p.inputs['Coat Weight'].default_value=.8; p.inputs['Coat Roughness'].default_value=.05
                if rough and not p.inputs['Roughness'].is_linked: p.inputs['Roughness'].default_value=rough
print({k:[m.name for m in o.data.materials][:4] for k,o in CAR.items()})
tintmat(CAR['skylark'],['material_1'],(.05,.008,.010),.3); tintmat(CAR['special'],['paint'],(.035,.032,.030),.3); tintmat(CAR['packard'],['Material__78522'],(.03,.045,.035),.3); tintmat(CAR['saratoga'],['Body'],(.75,.42,.42)); [tintmat(CAR['packard'],[m.name],(.022,.034,.028),.25) for m in CAR['packard'].data.materials for q in m.node_tree.nodes if q.type=='BSDF_PRINCIPLED' and q.inputs['Base Color'].default_value[0]>2.2*q.inputs['Base Color'].default_value[1]]; tintmat(CAR['studebaker'],['aiStandardSurface17'],(.045,.05,.075),.3); tintmat(CAR['wagon'],['Material_Principal'],(.05,.045,.035),.35); tintmat(CAR['cadillac'],['Body'],(1,1,1))
def rained(o):
    """beads of rain and road film over whatever paint the model came with"""
    for m in o.data.materials:
        if not m or m.get('rained') or not m.use_nodes: continue
        m['rained']=1; nt=m.node_tree
        for p in [q for q in nt.nodes if q.type=='BSDF_PRINCIPLED' and q.inputs['Transmission Weight'].default_value<.5]:
            c=nt.nodes.new('ShaderNodeTexCoord').outputs['Object']; new=lambda t:nt.nodes.new(t); lk=nt.links.new
            v=new('ShaderNodeTexVoronoi'); v.inputs['Scale'].default_value=42; lk(c,v.inputs['Vector']); sc=new('ShaderNodeSeparateColor'); lk(v.outputs['Color'],sc.inputs[0])
            r=new('ShaderNodeMath'); r.operation='MULTIPLY_ADD'; lk(sc.outputs[0],r.inputs[0]); r.inputs[1].default_value=.42; r.inputs[2].default_value=.02; d=new('ShaderNodeMath'); d.operation='SUBTRACT'; lk(r.outputs[0],d.inputs[0]); lk(v.outputs['Distance'],d.inputs[1]); h=new('ShaderNodeMath'); h.operation='MAXIMUM'; lk(d.outputs[0],h.inputs[0]); h.inputs[1].default_value=0
            b=new('ShaderNodeBump'); b.inputs['Strength'].default_value=.55; b.inputs['Distance'].default_value=.012; lk(h.outputs[0],b.inputs['Height'])
            if p.inputs['Normal'].is_linked: lk(p.inputs['Normal'].links[0].from_socket,b.inputs['Normal'])
            lk(b.outputs[0],p.inputs['Normal']); lk(b.outputs[0],p.inputs['Coat Normal'])
            z=new('ShaderNodeSeparateXYZ'); lk(c,z.inputs[0]); nz=new('ShaderNodeTexNoise'); nz.inputs['Scale'].default_value=3; nz.inputs['Detail'].default_value=7; lk(c,nz.inputs['Vector']); f=new('ShaderNodeMath'); f.operation='MULTIPLY_ADD'; lk(nz.outputs[0],f.inputs[0]); f.inputs[1].default_value=.9; f.inputs[2].default_value=-.02; g=new('ShaderNodeMath'); g.operation='SUBTRACT'; g.use_clamp=True; lk(f.outputs[0],g.inputs[0]); lk(z.outputs[2],g.inputs[1])
            i=p.inputs['Base Color']; x=new('ShaderNodeMix'); x.data_type='RGBA'; lk(g.outputs[0],x.inputs[0]); x.inputs[7].default_value=(.045,.036,.028,1)
            if i.is_linked: lk(i.links[0].from_socket,x.inputs[6])
            else: x.inputs[6].default_value=i.default_value
            lk(x.outputs[2],i)
            if not p.inputs['Roughness'].is_linked: k=new('ShaderNodeMath'); k.operation='MULTIPLY_ADD'; k.use_clamp=True; lk(nz.outputs[0],k.inputs[0]); k.inputs[1].default_value=.22; k.inputs[2].default_value=p.inputs['Roughness'].default_value-.05; lk(k.outputs[0],p.inputs['Roughness'])
for _o in CAR.values():
    for m in _o.data.materials:
        for p in [q for q in (m.node_tree.nodes if m and m.use_nodes else []) if q.type=='BSDF_PRINCIPLED']:
            if m.name.startswith('Glass_Car'): [m.node_tree.links.remove(l) for n_ in('Base Color','Roughness','Emission Color','Alpha') for l in list(p.inputs[n_].links)]; p.inputs['Emission Strength'].default_value=0; p.inputs['Alpha'].default_value=1; p.inputs['Base Color'].default_value=(.012,.013,.013,1); p.inputs['Roughness'].default_value=.06; p.inputs['Specular IOR Level'].default_value=.6
            if m.name.startswith('WhiteWall'): [m.node_tree.links.remove(l) for l in list(p.inputs['Base Color'].links)]; p.inputs['Base Color'].default_value=(.20,.18,.15,1)
    rained(_o)
def park(n,x,y,rz=0,dup=True):
    o=CAR[n].copy(); S.collection.objects.link(o); R.uniform(0,.01); o.location=(x,y,(roadz(x+1.5,y)+roadz(x-1.5,y))/2); o.rotation_euler=(0,0,rz+R.uniform(-.018,.018)); return o
fy=12.05; ny=4.55; pi=math.pi
for n,x in(('cadillac',2.3),('roadmaster',12.6),('packard',22.4),('studebaker',28.3),('special',35.6),('pontiac',41.3),('skylark',48.0),('pontiac',54.4),('wagon',60.6),('packard',66.8),('roadmaster',73),('special',79.5),('pontiac',86)): park(n,x+R.uniform(-.15,.15),fy+R.uniform(-.08,.1),pi)
for n,x in(('studebaker',14.4),('cadillac',21.0),('pontiac',27.6),('skylark',33.6),('wagon',39.8),('packard',46.2),('special',52.5),('packard',58.7),('cadillac',65.6),('roadmaster',72),('studebaker',78.5)): park(n,x+R.uniform(-.15,.15),ny+R.uniform(-.1,.08),pi)
# ---------- the room you're sitting in: sill, jambs, drape, a glass of rye, an ashtray
CAMZ=6.75; I=Mesh('interior'); wsill=pbr('wsill','wood_table_worn',(.62,.45,.34),.62,1,.0); wpaint=pbr('wpaint','painted_concrete',(.50,.38,.26),.7,.4,.15)
sz=CAMZ-.262; I.box(-.75,-.34,sz-.05,2.6,.015,sz,wsill); I.box(-.75,.015,sz-.09,2.6,.065,sz-.03,brown[2]); JX=1.72
I.box(JX,-.10,sz-.2,JX+.09,.06,CAMZ+1.3,wpaint); I.box(JX-.03,-.045,sz,JX,-.02,CAMZ+1.3,wpaint); I.box(JX+.09,-.2,sz-1,JX+.6,.2,CAMZ+2,wpaint); I.box(-.75,-.12,sz-.2,-.66,.06,CAMZ+1.3,wpaint)
I.box(-.7,-.03,CAMZ+.415,JX,.015,CAMZ+.47,wpaint); I.poly([(-.7,-.005,CAMZ+.47),(JX,-.005,CAMZ+.47),(JX,-.005,CAMZ+1.3),(-.7,-.005,CAMZ+1.3)],PANE); I.done(.004,2)
lace=cloth('lace',(.42,.30,.18),trans=.45); D=Mesh('drape'); m=70; H=22
for i in range(m):
    for j in range(H):
        def q(i,j):
            u=i/m; v=j/H; a=.018+.012*v; x=JX+.1-.80*u*(1-.10*math.sin(math.pi*v)**2); y=-.055+a*.8*math.sin(u*38+v*1.4); return (x,y,sz-.25+v*1.5)
        D.poly([q(i,j),q(i+1,j),q(i+1,j+1),q(i,j+1)],lace,None,True)
D.done()
gx,gy=.55,-.055; O=Mesh('tumbler'); gl=glass('tumbler',(.98,.98,.96)); rye=glass('rye',(.95,.42,.08),1.36); _n=rye.node_tree; _o=[q for q in _n.nodes if q.type=='OUTPUT_MATERIAL'][0]; _s=_o.inputs[0].links[0].from_socket; _d=_n.nodes.new('ShaderNodeEmission'); _d.inputs[0].default_value=(1,.33,.04,1); _d.inputs[1].default_value=.012; _a=_n.nodes.new('ShaderNodeAddShader'); _n.links.new(_s,_a.inputs[0]); _n.links.new(_d.outputs[0],_a.inputs[1]); _n.links.new(_a.outputs[0],_o.inputs[0]); ice=glass('ice',(.97,.98,1),1.31,.05)
O.lathe((gx,gy,sz+.001),[(0,0),(.034,0),(.037,.004),(.041,.095),(.0385,.095),(.035,.014),(0,.012)],gl,48); O.done(); O=Mesh('ryel'); O.lathe((gx,gy,sz+.0135),[(0,0),(.0345,.0005),(.0365,.034),(0,.034)],rye,48); O.done()
for k,(dx,dy,rz,dz) in enumerate(((-.012,.006,.4,.026),(.014,-.008,1.1,.030))):
    O=Mesh('ice%d'%k); O.box(-.011,-.011,-.011,.011,.011,.011,ice); o=O.done(.003,3); o.location=(gx+dx,gy+dy,sz+.0135+dz); o.rotation_euler=(.4+k,.3,rz)
ax,ay=.80,-.10; cer=flat('ceramic',(.10,.035,.02),.12,coat=.6); O=Mesh('ash'); O.lathe((ax,ay,sz),[(0,.006),(.045,.006),(.056,.022),(.060,.024),(.062,.020),(.055,0),(0,0)],cer,40); pap=flat('paper',(.75,.70,.62),.7); ashm=flat('ashm',(.25,.24,.23),.9,bump=.6); cork=flat('cork',(.45,.22,.07),.7)
a=Vector((ax-.075,ay-.02,sz+.030)); b=Vector((ax+.005,ay+.005,sz+.019)); O.tube(a,a.lerp(b,.28),.0039,cork,12); O.tube(a.lerp(b,.28),a.lerp(b,.84),.0039,pap,12); O.tube(a.lerp(b,.84),a.lerp(b,.87),.0040,emit('ember',(1,.16,.02),14),12); O.tube(a.lerp(b,.87),b,.0036,ashm,12)
for k in range(3): p=Vector((ax+R.uniform(-.03,.03),ay+R.uniform(-.03,.03),sz+.011)); O.tube(p,p+Vector((R.uniform(-.015,.015),R.uniform(-.015,.015),.004)),.004,R.choice([cork,pap]),10)
O.done()

area((.1,-1.3,CAMZ+.62),.30,(1,.60,.33),46,(math.radians(66),0,math.radians(-36)),name='roomlamp')
# ---------- people
with bpy.data.libraries.load(HERE+'/people.blend') as (a,b): b.collections=[n for n in a.collections if n.startswith('P_')]
SRC={c.name[2:]:c for c in b.collections}; leather=flat('leather',(.02,.012,.008),.22,coat=.5); stock=flat('stock',(.10,.055,.035),.5)
HAIR=[(.030,.018,.012),(.012,.009,.008),(.10,.045,.018),(.13,.075,.032)]; FELT=[(.10,.085,.07),(.06,.045,.032),(.16,.13,.10),(.035,.035,.038)]
def mean(img,_c={}):
    if img.name not in _c: a=np.empty(len(img.pixels),'f'); img.pixels.foreach_get(a); a=a.reshape(-1,4); _c[img.name]=a[a[:,3]>.5][:,:3].mean(0).tolist()
    return _c[img.name]
def retint(m,col,sat=.15,rough=None,cloth=False):
    m=m.copy(); p=[q for q in m.node_tree.nodes if q.type=='BSDF_PRINCIPLED']
    for p in p:
        i=p.inputs['Base Color']; nt=m.node_tree
        if i.is_linked:
            h=nt.nodes.new('ShaderNodeHueSaturation'); h.inputs['Saturation'].default_value=sat; src=i.links[0].from_socket
            if cloth and src.node.type=='TEX_IMAGE':   # painted-on seam lines -> half strength, real creases from relief
                f=nt.nodes.new('ShaderNodeMix'); f.data_type='RGBA'; f.inputs[0].default_value=.86; nt.links.new(src,f.inputs[6]); f.inputs[7].default_value=(*mean(src.node.image),1); src=f.outputs[2]
                uv=nt.nodes.new('ShaderNodeTexCoord'); z=nt.nodes.new('ShaderNodeTexNoise'); z.inputs['Scale'].default_value=13; z.inputs['Detail'].default_value=3; z.inputs['Distortion'].default_value=1.4; nt.links.new(uv.outputs['UV'],z.inputs['Vector']); bp=nt.nodes.new('ShaderNodeBump'); bp.inputs['Strength'].default_value=.55; bp.inputs['Distance'].default_value=.03; nt.links.new(z.outputs[0],bp.inputs['Height'])
                if p.inputs['Normal'].is_linked: nt.links.new(p.inputs['Normal'].links[0].from_socket,bp.inputs['Normal'])
                nt.links.new(bp.outputs[0],p.inputs['Normal']); p.inputs['Sheen Weight'].default_value=.12
            nt.links.new(src,h.inputs['Color']); x=nt.nodes.new('ShaderNodeMix'); x.data_type='RGBA'; x.blend_type='MULTIPLY'; x.inputs[0].default_value=1; x.inputs[7].default_value=(*col,1); nt.links.new(h.outputs[0],x.inputs[6]); nt.links.new(x.outputs[2],i)
        else: i.default_value=(*col,1)
        if rough and not p.inputs['Roughness'].is_linked: p.inputs['Roughness'].default_value=rough
        p.inputs['Specular IOR Level'].default_value=.3
    return m
def court(o,tone):
    """turn the stock sock+trainer into a 1950s court shoe: slimmer last, tapered toe, low topline cut in the shader, nylon above it"""
    for v in o.data.vertices:
        c=v.co; sx=1 if c.x>0 else -1; toe=max(0,min(1,(-c.y-.10)/.10)); k=.84-.16*toe if c.z<.09 else .80+.14*min(1,(c.z-.09)/.12); c.x=sx*(.172+(abs(c.x)-.172)*k)
        if c.z>.09: c.y*=k
        elif c.y<-.02: c.z=min(c.z,c.z*.80+.004)
    P=((-.205,.085),(-.137,.085),(-.118,.048),(-.060,.046),(-.015,.062),(.022,.078)); at=o.data.attributes.new('nylon','FLOAT','POINT')   # height above the topline, toe to heel
    at.data.foreach_set('value',[v.co.z-float(np.interp(v.co.y,*zip(*P))) for v in o.data.vertices])
    m=bpy.data.materials.new('court'); m.use_nodes=True; nt=m.node_tree; b=nt.nodes['Principled BSDF']; g=nt.nodes.new('ShaderNodeAttribute'); g.attribute_name='nylon'
    q=nt.nodes.new('ShaderNodeMath'); q.operation='GREATER_THAN'; nt.links.new(g.outputs['Fac'],q.inputs[0]); q.inputs[1].default_value=0
    for n,lo,hi in(('Base Color',(.014,.008,.007,1),(*tone,1)),('Roughness',(.2,)*3+(1,),(.42,)*3+(1,))):
        d=nt.nodes.new('ShaderNodeMix'); d.data_type='RGBA'; nt.links.new(q.outputs[0],d.inputs[0]); d.inputs[6].default_value=lo; d.inputs[7].default_value=hi; nt.links.new(d.outputs[2],b.inputs[n])
    o.data.materials.clear(); o.data.materials.append(m)
def trim(c):
    """hair stops at the hat band instead of poking through the brim"""
    hat=[o for o in c.objects if o.get('part')=='hat']; hair=[o for o in c.objects if o.type=='MESH' and any(h in o.name.lower() for h in('bob','short0','afro'))]
    if not(hat and hair): return
    import bmesh; from mathutils.kdtree import KDTree; H=[hat[0].matrix_world@v.co for v in hat[0].data.vertices]; kd=KDTree(len(H)); [kd.insert(p,i) for i,p in enumerate(H)]; kd.balance(); cx=sum(p.x for p in H)/len(H); cy=sum(p.y for p in H)/len(H)
    for o in hair:
        def under(v):   # height of the brim nearest in bearing to this strand
            p=o.matrix_world@v.co; a=math.atan2(p.y-cy,p.x-cx); q=kd.find(Vector((cx+.11*math.cos(a),cy+.14*math.sin(a),p.z)))[0]; return p.z>q.z-.004
        bm=bmesh.new(); bm.from_mesh(o.data); bmesh.ops.delete(bm,geom=[v for v in bm.verts if under(v)],context='VERTS'); bm.to_mesh(o.data); bm.free()
for c in SRC.values(): trim(c)
for o in SRC['m7'].objects:   # this cap ships without a material
    if o.get('part')=='hat' and not o.data.materials: o.data.materials.append(flat('tweed',(.05,.042,.034),.95,bump=.5))
DARK=('m2','m4','m7','f2','f5')
for n,c in SRC.items():
    for o in c.objects:
        if o.type!='MESH': continue
        if n[0]=='f' and o.get('part')=='shoe': court(o,(.075,.035,.02) if n in DARK else (.30,.165,.10))
        if len(o.data.vertices)==19158 and n not in DARK:   # the scanned skins are lit for a studio; real skin reflects about 45%
            for s in o.material_slots:
                for p in [q for q in s.material.node_tree.nodes if q.type=='BSDF_PRINCIPLED' and q.inputs['Base Color'].is_linked]:
                    nt=s.material.node_tree; x=nt.nodes.new('ShaderNodeMix'); x.data_type='RGBA'; x.blend_type='MULTIPLY'; x.inputs[0].default_value=1; x.inputs[7].default_value=(.66,.56,.50,1); nt.links.new(p.inputs['Base Color'].links[0].from_socket,x.inputs[6]); nt.links.new(x.outputs[2],p.inputs['Base Color'])
def topcoat(c,col,dress=False):
    """knee-length wool overcoat: the jacket's own shell eased outward, plus a skirt hung from the hips and swinging with the thighs"""
    suit=[o for o in c.objects if o.get('part')=='suit'][0]; arm=[m for m in suit.modifiers if m.type=='ARMATURE'][0].object; B=arm.data.bones; hip=B['thigh_l'].head_local; knee=B['calf_l'].head_local
    import bmesh; body=[q for q in c.objects if q.type=='MESH' and len(q.data.vertices)==19158][0]
    if dress:   # a closed swing coat: cut from the figure's own fitting shell, so the summer dress underneath goes
        c.objects.unlink(suit); [body.modifiers.remove(m) for m in list(body.modifiers) if m.type=='MASK' and m.vertex_group.startswith('Delete.') and 'shoe' not in m.vertex_group]
    src=body if dress else suit; o=src.copy(); o.data=src.data.copy(); o.name='topcoat'; c.objects.link(o); zc=hip.z-.02; top=B['neck_01'].head_local.z-.035
    bm=bmesh.new(); bm.from_mesh(o.data)
    if dress:
        [o.modifiers.remove(m) for m in list(o.modifiers) if m.type=='MASK']; tg=body.vertex_groups['helper-tights'].index; lay=bm.verts.layers.deform.verify(); bmesh.ops.delete(bm,geom=[v for v in bm.verts if tg not in v[lay]],context='VERTS')
        for _ in range(3): bmesh.ops.smooth_vert(bm,verts=[v for v in bm.verts if not v.is_boundary],factor=.5,use_axis_x=True,use_axis_y=True,use_axis_z=True)
    bm.normal_update(); W=[v.co+v.normal*(.030+(.022*max(0,min(1,(v.co.z-top+.03)/.05)) if abs(v.co.x)<.12 else 0) if dress else .024) for v in bm.verts]   # the last term rolls the collar
    for v,p in zip(bm.verts,W): v.co=p
    bmesh.ops.delete(bm,geom=[f for f in bm.faces if any(v.co.z<zc or (not dress and v.co.z>top and abs(v.co.x)<.075 and v.co.y<-.02) for v in f.verts) and abs(f.calc_center_median().x)<.30],context='FACES'); bm.to_mesh(o.data); bm.free()
    P=[v.co for v in o.data.vertices if abs(v.co.z-(zc+.05))<.05 and abs(v.co.x)<.26]; cx=0; y0,y1=min(p.y for p in P),max(p.y for p in P); cy=(y0+y1)/2; ez=.004; rx=max(abs(p.x) for p in P)+ez; ry=(y1-y0)/2+ez
    A=[(math.atan2((p.y-cy)/ry,(p.x-cx)/rx),math.hypot((p.y-cy)/ry,(p.x-cx)/rx)) for p in P]; rho=lambda a:max([q for b,q in A if abs((b-a+math.pi)%(2*math.pi)-math.pi)<.22] or [1])   # skirt starts on the coat's own outline: no ledge at the hip
    n,m=56,16; z0=zc+.05; z1=knee.z-(.13 if dress else .05); V=[]; Fc=[]
    for j in range(m+1):
        u=j/m
        for i in range(n+1):
            a=math.pi*(-.5)+2*math.pi*i/n+(.05 if i==n else 0); fl=(1+(.62*u**1.25 if dress else .20*u))*(rho(a)*(1-min(1,u*2))+min(1,u*2)); fold=1+.035*u*math.sin(a*7+1.3)+.02*u*math.sin(a*11); V.append((cx+rx*fl*fold*math.cos(a),cy+ry*fl*fold*math.sin(a)-(.012 if i>n-3 else 0),z0+(z1-z0)*u))
    for j in range(m):
        for i in range(n): k=j*(n+1)+i; Fc.append((k,k+1,k+n+2,k+n+1))
    me=bpy.data.meshes.new('coatskirt'); me.from_pydata(V,[],Fc); [setattr(p,'use_smooth',True) for p in me.polygons]; uvl=me.uv_layers.new()
    for l_ in me.loops: uvl.data[l_.index].uv=((l_.vertex_index%(n+1))/n*2,(l_.vertex_index//(n+1))/m)
    k=bpy.data.objects.new('coatskirt',me); c.objects.link(k); k.parent=suit.parent; k.matrix_parent_inverse=suit.matrix_parent_inverse; gp,gl,gr=(k.vertex_groups.new(name=q) for q in('pelvis','thigh_l','thigh_r')); sg=1 if hip.x>0 else -1
    for i,(x,y,z) in enumerate(V):
        u=max(0,(hip.z-z)/(hip.z-z1)); t=.72*min(1,u*1.5); s_=.5+.5*max(-1,min(1,x*sg/(rx*.75))); gp.add([i],1-t,'REPLACE'); gl.add([i],t*s_,'REPLACE'); gr.add([i],t*(1-s_),'REPLACE')
    md=k.modifiers.new('Armature','ARMATURE'); md.object=arm; so=k.modifiers.new('so','SOLIDIFY'); so.thickness=.006
    n_=N('wool%s'%c.name); p=n_.a('ShaderNodeBsdfPrincipled'); uv=n_.a('ShaderNodeUVMap').outputs[0]; q=n_.mul(n_.ramp(n_.noise(uv,55,5,.7),[(.35,.62),(.65,1.12)]),col); n_.l(q,p.inputs['Base Color']); p.inputs['Roughness'].default_value=.92; p.inputs['Specular IOR Level'].default_value=.2; p.inputs['Sheen Weight'].default_value=.05; p.inputs['Sheen Roughness'].default_value=.5; b=n_.a('ShaderNodeBump'); b.inputs['Strength'].default_value=.5; b.inputs['Distance'].default_value=.02; n_.l(n_.noise(uv,9,5,.6),b.inputs['Height']); n_.l(b.outputs[0],p.inputs['Normal']); n_.l(p.outputs[0],n_.o.inputs[0])
    for q in(o,k): q.data.materials.clear(); q.data.materials.append(n_.m); q['part']='coat'
for n,col in(('m1',(.085,.060,.038)),('m3',(.030,.030,.034)),('m6',(.13,.105,.07)),('m2',(.055,.045,.034)),('m8',(.050,.054,.050)),('f3',(.12,.075,.040)),('f5',(.075,.012,.014))): topcoat(SRC[n],col)
for n,col in(('f1',(.075,.013,.014)),('f2',(.018,.036,.034)),('f4',(.125,.085,.045))): topcoat(SRC[n],col,True)
DYE=((1,1,1),(.50,.52,.60),(1.3,1.25,1.12),(.70,.72,.68))
PEOPLE=[]; SKINNED={o.name for c in SRC.values() for o in c.objects if o.type=='MESH' and len(o.data.vertices)==19158}
def person(src,clip,x,y,face,phase=0,speed=None,tint=None,k=0,z=KH,scale=1,path=None):
    """instance a cast member; walkers get speed>0 and wrap every loop"""
    c=SRC[src]; mp={}; objs=[]
    for o in c.objects:
        n=o.copy(); mp[o]=n; S.collection.objects.link(n); objs.append(n)
    for o,n in mp.items():
        if o.parent in mp: n.parent=mp[o.parent]; n.matrix_parent_inverse=o.matrix_parent_inverse
        for m in n.modifiers:
            if m.type=='ARMATURE' and m.object in mp: m.object=mp[m.object]
            if m.type=='SUBSURF': m.render_levels=1; m.levels=0
        if n.type=='MESH':
            nm=n.name.lower(); part=o.get('part'); sl=[s for s in n.material_slots]
            for i,s in enumerate(sl):
                if not s.material: continue
                s.link='OBJECT'
                if part=='coat': mt=retint(o.material_slots[i].material,DYE[(k+len(PEOPLE))%4],1,None)
                elif part=='shoe': mt=leather if src[0]=='m' else o.material_slots[i].material
                elif part=='hat' and o.material_slots[i].material.name.startswith('tweed'): mt=o.material_slots[i].material
                elif part=='hat': mt=retint(o.material_slots[i].material,tuple(v*2.4 for v in FELT[(k+len(src))%4]),.1,.85)
                elif part=='suit': mt=retint(o.material_slots[i].material,tuple(v*1.5 for v in (tint or o['tint'])),.22,.8,True)
                elif any(h in nm for h in('bob','short','afro')): mt=retint(o.material_slots[i].material,tuple(v*(.9 if 'bob02' in nm else 4) for v in HAIR[(k+len(nm))%4]),.3,.45)
                else:
                    mt=o.material_slots[i].material
                    if o.name in SKINNED: 
                        for q in mt.node_tree.nodes:
                            if q.type=='BSDF_PRINCIPLED': q.inputs['Subsurface Weight'].default_value=.12; q.inputs['Subsurface Radius'].default_value=(1,.35,.2); q.inputs['Subsurface Scale'].default_value=.008; q.inputs['Roughness'].default_value=.48
                s.material=mt
    rig=[n for n in objs if n.type=='ARMATURE'][0]; rig.scale=(scale,)*3
    PEOPLE.append(dict(rig=rig,rest=mocap.bind(rig),clip=clip,x=x,y=y,z=z,face=face,phase=phase,speed=speed,path=path,objs=objs)); return rig
LOOP=20.0
