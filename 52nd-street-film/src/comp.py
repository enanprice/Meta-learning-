# plate (static, high quality) + movers (every frame) -> graded frames piped to ffmpeg.  comp.py frames_dir fps out.mp4 [W H crf]
import sys,subprocess,os,cv2,numpy as np; from grade import *; from air import steam
from concurrent.futures import ThreadPoolExecutor
D,fps,out=sys.argv[1],int(sys.argv[2]),sys.argv[3]; W,H,crf=(int(sys.argv[4]),int(sys.argv[5]),sys.argv[6]) if len(sys.argv)>6 else (1920,1080,'19'); cv2.setNumThreads(1)
up=lambda x,i=cv2.INTER_CUBIC: cv2.resize(x,(W,H),interpolation=i)
plate,mist=rd('plate.exr',('Combined','Mist')); plate,mist=up(plate,cv2.INTER_AREA),up(mist,cv2.INTER_AREA); dark=up(rd('plate_off.exr'),cv2.INTER_AREA)
sign=np.maximum(plate-dark,0)
calm=lambda m:cv2.medianBlur(cv2.medianBlur(m,5),5)   # depth through glass and beside blurred edges is one noisy sample
mist=calm(mist)
bx=np.s_[int(H*.62):int(H*.80),int(W*.35):int(W*.55)]; mist[bx]=cv2.morphologyEx(mist[bx],cv2.MORPH_CLOSE,np.ones((13,13)))   # mirror on the parked Buick pokes through the steam as a black dot
E0=rd(D+'/empty.exr'); h0,w0=E0.shape[:2]; EXP=2.0
def flick(t):   # tired transformer: mostly steady, two short stutters a loop
    f=0
    for a,n in((5.2,(0,.10,.16,.22,.42)),(15.6,(0,.07,.30,.36))):
        for i in range(0,len(n)-1,2): f=max(f,1.0*(a+n[i]<=t<a+n[i+1]))
    return f*.85+.02*math.sin(t*2*math.pi*7)
import math
def frame(i):
    x,ix,mz=rd(f'{D}/{i:04d}.exr',('Combined','Object Index','Mist')); d=x-E0; mz=calm(mz); ix=calm(ix)
    a=(ix>.5).astype('f'); a=cv2.erode(a,np.ones((2,2)))
    rel=np.abs(cv2.GaussianBlur(d,(0,0),1.6)).max(2)/(E0.max(2)*.9+.012); m=np.clip((rel-.035)/.07,0,1); m=cv2.GaussianBlur(cv2.dilate(m,np.ones((5,5))),(0,0),2.2)
    A=up(a,cv2.INTER_LINEAR)[...,None]; A=np.clip(A,0,1)
    # light added by movers adds; light they block scales (so it can never go below black); big changes take the frame itself
    ratio=np.clip((x+.004)/(E0+.004),0,1); ratio=1-(1-cv2.GaussianBlur(ratio,(0,0),1.0))*m[...,None]
    big=cv2.GaussianBlur(cv2.dilate(np.clip((np.abs(cv2.GaussianBlur(d,(0,0),2)).max(2)-.05)/.10,0,1),np.ones((5,5))),(0,0),2); A=np.maximum(A,up(big,cv2.INTER_LINEAR)[...,None])
    y=(1-A)*((plate-flick(i/fps)*sign)*up(ratio,cv2.INTER_LINEAR)+np.maximum(up(np.maximum(d,0)*m[...,None]),0))+A*up(x)
    mv=up((ix>.5).astype('f'),cv2.INTER_NEAREST)>.5; ms=np.where(mv,up(mz,cv2.INTER_NEAREST),mist); y=steam(np.maximum(y,0),8+260*ms,i*24/fps)
    y=film(grade(y,EXP,ms),i,.6); r=np.random.default_rng(i); return ((y*255+r.random(y.shape,'f')).clip(0,255)).astype('u1').tobytes()  # dither against banding
if __name__=='__main__':
    n=20*fps; p=subprocess.Popen(['ffmpeg','-v','error','-y','-f','rawvideo','-pix_fmt','rgb24','-s',f'{W}x{H}','-r',str(fps),'-i','-','-c:v','libx264','-preset','slow','-crf',crf,'-pix_fmt','yuv420p','-colorspace','bt709','-color_primaries','bt709','-color_trc','bt709','-vf','scale=out_color_matrix=bt709:out_range=tv','-movflags','+faststart','-g','48',out],stdin=subprocess.PIPE)
    with ThreadPoolExecutor(3) as ex:
        for k in range(0,n,6):
            for b in ex.map(frame,range(k,min(n,k+6))): p.stdin.write(b)
    p.stdin.close(); assert p.wait()==0
