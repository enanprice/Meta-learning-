# linear EXR -> film look: halation/bloom, haze, filmic curve, warm grade, vignette
import numpy as np,sys,os
os.environ['OPENCV_IO_ENABLE_OPENEXR']='1'; import cv2
def bloom(x,s=1.0):
    h,w=x.shape[:2]; k=w/1920; o=np.zeros_like(x); y=np.minimum(x,60)
    for sig,a,c in((3,.10,(1,1,1)),(11,.085,(1,.55,.34)),(42,.052,(1,.52,.32)),(150,.036,(1,.66,.46))):
        d=max(1,int(sig*k/3)); q=cv2.resize(y,(max(2,w//d),max(2,h//d)),interpolation=cv2.INTER_AREA); q=cv2.GaussianBlur(q,(0,0),sig*k/d,borderType=cv2.BORDER_REFLECT); o+=a*s*cv2.resize(q,(w,h),interpolation=cv2.INTER_LINEAR)*np.array(c,'f')
    return x*(1-.12*s)+o
def curve(x):   # print-film style: long toe, soft shoulder
    a,b,c,d,e=2.51,.03,2.43,.59,.14; y=x*.70; return np.clip((y*(a*y+b))/(y*(c*y+d)+e),0,1)
def grade(x,exposure=1.0,mist=None):
    h,w=x.shape[:2]; x=np.maximum(x,0).astype('f')
    if mist is not None:   # damp night air: loses contrast with distance and carries the local light colour
        k=w/1920; q=cv2.resize(np.minimum(x,6),(w//8,h//8),interpolation=cv2.INTER_AREA); q=cv2.GaussianBlur(q,(0,0),110*k/8); q=cv2.resize(q,(w,h)); m=np.clip(mist,0,1)[...,None]; f=1-np.exp(-(m*1.9+.045)); x=x*(1-f*.70)+(q*1.0+np.array((.0085,.0095,.0110),'f'))*f
    x=bloom(x)*exposure; x=x*np.array((1.0,1.0,1.02),'f')
    mx=x.max(2,keepdims=True); L=(x@np.array((.2126,.7152,.0722),'f'))[...,None]; over=np.clip((mx-1.6)/12,0,.7); x=x*(1-over)+(L*.45+mx*.55)*np.array((1,.82,.56),'f')*over
    y=curve(x)**(1/2.2); l=y@np.array((.3,.59,.11),'f'); l=l[...,None]
    y=l+(y-l)*(.98-.16*(1-l)**3)                    # shadows lose saturation, as film and eyes do
    y=y+np.array((-.004,.012,.020),'f')*(1-l)**3+np.array((.030,.012,-.030),'f')*np.clip(l-.25,0,1)*(1-l)*2+.012*(1-l)**4   # cool, slightly milky blacks against warm lights: the pushed-negative look
    yy,xx=np.mgrid[0:h,0:w].astype('f'); r=((xx/w-.5)**2*1.1+(yy/h-.5)**2*.9); y=y*(1-.50*r)[...,None]
    return np.clip(y,0,1)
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
