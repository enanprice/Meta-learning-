# what is in the air: manhole steam placed at its true distance, lit by whatever is burning around it
import numpy as np,cv2,math,os
_y,_p,_r=math.radians(49.5),math.radians(-9.6),math.radians(-.7); _f=np.array([math.sin(_y)*math.cos(_p),math.cos(_y)*math.cos(_p),math.sin(_p)]); _x=np.cross(_f,[0,0,1]); _x/=np.linalg.norm(_x); _u=np.cross(_x,_f)
_X,_U=_x*math.cos(_r)+_u*math.sin(_r),_u*math.cos(_r)-_x*math.sin(_r); CAM=np.array([.02,-.27,6.75])   # same camera as cast.py
def proj(P,W,H): d=np.asarray(P,float)-CAM; z=d@_f; k=30.5/36*W/z; return W/2+k*(d@_X),H/2-k*(d@_U),z,k
_S=np.load(os.path.join(os.path.dirname(os.path.abspath(__file__)),'steam.npz'))['s']; VENT=[(12.6,8.9,.08),(30,7.2,.08)]
def steam(x,dist,i,amount=1.):
    """x linear picture, dist metres from the lens per pixel, i frame 0..479"""
    H,W=x.shape[:2]; s=cv2.resize(np.minimum(x,9),(W//8,H//8),interpolation=cv2.INTER_AREA); q=lambda a:cv2.resize(cv2.GaussianBlur(s,(0,0),a*W/1920/8),(W,H),interpolation=cv2.INTER_LINEAR)
    lit=.55*q(38)+.60*q(120)+.35*q(300)   # light scattered forward out of the lamps, signs and headlights behind it
    for v,P in sorted(zip(range(2),VENT),key=lambda a:-a[1][0]):
        px,py,z,k=proj(P,W,H); n=_S[v][int(i)%480].astype('f'); h,w=n.shape; n[:9]*=np.linspace(.05,1,9,dtype='f')[:,None]; m=k*.03
        d=cv2.warpAffine(n[::-1],np.float32([[m,0,px-.42*w*m],[0,m,py-(h-1)*m]]),(W,H),flags=cv2.INTER_CUBIC); d=np.maximum(d,0)*np.clip((dist-z+.5)/1.1,0,1)*amount
        a=(1-np.exp(-2.4*d))[...,None]; shade=np.clip(1-.25*cv2.GaussianBlur(d,(0,0),6*W/1920),.6,1)[...,None]; x=x*(1-a*.80)+a*(lit*1.9+np.array((.085,.070,.054),'f'))*shade
    return x
if __name__=='__main__': print([tuple(round(float(q)) for q in proj(P,1280,720)[:3]) for P in VENT])
