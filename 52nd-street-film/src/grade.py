# linear EXR -> film look: halation/bloom, haze, filmic curve, warm grade, vignette
import numpy as np,sys,os
os.environ['OPENCV_IO_ENABLE_OPENEXR']='1'; import cv2
def bloom(x,s=1.0):
    h,w=x.shape[:2]; k=w/1920; o=np.zeros_like(x); y=np.minimum(x,60)
    for sig,a,c in((3,.10,(1,1,1)),(11,.085,(1,.55,.34)),(42,.052,(1,.52,.32)),(150,.036,(1,.66,.46))):
        d=max(1,int(sig*k/3)); q=cv2.resize(y,(max(2,w//d),max(2,h//d)),interpolation=cv2.INTER_AREA); q=cv2.GaussianBlur(q,(0,0),sig*k/d,borderType=cv2.BORDER_REFLECT); o+=a*s*cv2.resize(q,(w,h),interpolation=cv2.INTER_LINEAR)*np.array(c,'f')
    return x*(1-.12*s)+o
AI=np.array(((.59719,.35458,.04823),(.07600,.90834,.01566),(.02840,.13383,.83777)),'f').T; AO=np.array(((1.60475,-.53108,-.07367),(-.10208,1.10813,-.00605),(-.00327,-.07276,1.07602)),'f').T
def curve(x):   # ACES reference + output transform (Hill fit): bright colours roll off towards white instead of clipping
    v=(x*1.05)@AI; v=(v*(v+.0245786)-.000090537)/(v*(.983729*v+.4329510)+.238081); return np.clip(v@AO,0,1)
def srgb(y): return np.where(y<=.0031308,y*12.92,1.055*np.maximum(y,1e-6)**(1/2.4)-.055).astype('f')
def kodachrome(y):
    """K-II as it has aged: dense blacks, brick reds and ochres kept, greens and blues pulled towards slate, cream highlights, colour muted overall"""
    l=(y@np.array((.3,.59,.11),'f'))[...,None]; r,g,b=y[...,0:1],y[...,1:2],y[...,2:3]; warm=np.clip((r-np.maximum(g,b))*3,0,1); cool=np.clip((np.maximum(g,b)-r)*3,0,1)
    y=l+(y-l)*(.80+.14*warm-.16*cool); y=y*y*(3-2*y)*.30+y*.70                               # S-curve
    y=y+np.array((.022,.008,-.022),'f')*np.clip(l*1.3,0,1)*(1-l*.4)+np.array((-.006,.002,.012),'f')*(1-l)**4; return np.clip(y*.985+.010,0,1)
def grade(x,exposure=1.0,mist=None):
    h,w=x.shape[:2]; x=np.maximum(x,0).astype('f')
    if mist is not None:   # damp night air: loses contrast with distance and carries the local light colour
        k=w/1920; q=cv2.resize(np.minimum(x,6),(w//8,h//8),interpolation=cv2.INTER_AREA); q=cv2.GaussianBlur(q,(0,0),110*k/8); q=cv2.resize(q,(w,h)); m=np.clip(mist,0,1)[...,None]; f=1-np.exp(-(m*1.9+.045)); x=x*(1-f*.70)+(q*1.0+np.array((.0085,.0095,.0110),'f'))*f
    x=bloom(x)*exposure; x=x*np.array((1.0,1.0,1.02),'f')
    mx=x.max(2,keepdims=True); L=(x@np.array((.2126,.7152,.0722),'f'))[...,None]; over=np.clip((mx-1.6)/12,0,.7); x=x*(1-over)+(L*.45+mx*.55)*np.array((1,.82,.56),'f')*over
    y=srgb(curve(x)); l=y@np.array((.3,.59,.11),'f'); l=l[...,None]
    y=l+(y-l)*(.98-.16*(1-l)**3)                    # shadows lose saturation, as film and eyes do
    y=y+0*np.array((.030,.012,-.030),'f')*np.clip(l-.25,0,1)*(1-l)*2+.012*(1-l)**4   # cool, slightly milky blacks against warm lights: the pushed-negative look
    yy,xx=np.mgrid[0:h,0:w].astype('f'); r=((xx/w-.5)**2*1.1+(yy/h-.5)**2*.9); y=y*(1-.50*r)[...,None]
    return kodachrome(np.clip(y,0,1))
def rd(p,want=('Combined',)):
    import OpenEXR
    out=[]
    with OpenEXR.File(p) as f:
        ch={(str(part.header.get('name') or '')+'|'+k):v.pixels for part in f.parts for k,v in part.channels.items()}
    for w in want:
        k=[n for n in ch if w in n]
        if any(ch[n].ndim==3 for n in k): out.append(ch[[n for n in k if ch[n].ndim==3][0]][...,:3].astype('f'))
        elif w=='Combined': out.append(np.stack([ch[[n for n in k if n.endswith(('.'+q,'|'+q))][0]] for q in 'RGB'],2).astype('f'))
        else: out.append(np.squeeze(ch[k[0]]).astype('f'))
    return out if len(out)>1 else out[0]
if __name__=='__main__':
    x,m=rd(sys.argv[1],('Combined','Mist')); y=grade(x,float(sys.argv[3]) if len(sys.argv)>3 else 1,m); cv2.imwrite(sys.argv[2],cv2.cvtColor((y*255+.5).astype('u1'),cv2.COLOR_RGB2BGR))

def film(y,i,amt=1.):   # 35 mm grain, strongest in the lower mids, plus the slight softness of a fast lens wide open
    h,w=y.shape[:2]; r=np.random.default_rng(int(i)); k=w/1920; y=y*.55+cv2.GaussianBlur(y,(0,0),.9*k)*.45
    g=r.standard_normal((h,w,3)).astype('f'); g=cv2.GaussianBlur(g,(0,0),.75*k)*2.0; g=g*.45+g.mean(2,keepdims=True)*.95; l=(y@np.array((.3,.59,.11),'f'))[...,None]
    return np.clip(y+g*amt*.030*np.sqrt(np.clip(l,.01,1))*(1.15-l),0,1)
