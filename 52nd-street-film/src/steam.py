# 2-D smoke solver (semi-Lagrangian + FFT projection) for the manhole steam; the cars drive through it.  -> steam.npz, 480 looping density frames
import numpy as np,cv2,json
W,H,dx,fps,T=256,224,.03,24,20.; dt=1/fps
def run(events,seed):
    r=np.random.default_rng(seed); u=np.zeros((H,W),'f'); w=u.copy(); d=u.copy(); X,Z=np.meshgrid(np.arange(W,dtype='f'),np.arange(H,dtype='f')); kx=np.fft.fftfreq(W)[None]*2*np.pi; kz=np.fft.fftfreq(2*H)[:,None]*2*np.pi; k2=kx**2+kz**2; k2[0,0]=1; out=[]
    xm,zm=(X-W*.42)*dx,Z*dx; ph=r.uniform(0,6.28,8); damp=np.clip((H-Z)/40,0,1)*np.clip(X/16,0,1)*np.clip((W-X)/16,0,1)
    for n in range(int(-14*fps),int(T*fps)):
        t=n*dt; tau=2*np.pi*t/T; puff=.75+.35*np.sin(3*tau+ph[0])+.25*np.sin(7*tau+ph[1])+.2*np.sin(17*tau+ph[2])
        src=np.exp(-((xm-.12*np.sin(5*tau+ph[5]))/.30)**2-((zm-.05)/.14)**2); d+=src*max(puff,.1)*dt*7.5; w+=src*dt*30*max(puff,.2)
        gust=.38+.22*np.sin(tau+ph[3])+.16*np.sin(3*tau+ph[4]); w+=dt*2.6*np.minimum(d,1.2)*np.exp(-zm/4); u+=dt*(gust*np.clip(zm/1.2,.15,1)-u)*.9   # hot wet air rises and cools; wind stronger off the ground
        for te,v,y in events:
            a=(t-te)%T; s=v*.65
            if a<.75: b=np.exp(-((xm-s*(a-.35))/1.5)**2)*(zm<1.75); u+=b*(s*.55-u)*min(1,dt*9); w+=b*dt*6*np.sin(xm*5+a*20); d*=1-b*dt*2.2
        f=cv2.GaussianBlur(r.standard_normal((H,W)).astype('f'),(0,0),7)*7; u+=cv2.Sobel(f,5,0,1)*dt*6*(d>.01); w-=cv2.Sobel(f,5,1,0)*dt*6*(d>.01)
        c=cv2.Sobel(w,5,1,0)/8-cv2.Sobel(u,5,0,1)/8; m=np.abs(c); gx,gz=cv2.Sobel(m,5,1,0),cv2.Sobel(m,5,0,1); g=np.hypot(gx,gz)+1e-5; u+=dt*1.6*gz/g*c; w-=dt*1.6*gx/g*c
        U=np.fft.fft2(np.vstack([u,u[::-1]])); V=np.fft.fft2(np.vstack([w,-w[::-1]])); p=(kx*U+kz*V)/k2; u=np.fft.ifft2(U-kx*p).real[:H].astype('f'); w=np.fft.ifft2(V-kz*p).real[:H].astype('f'); w[0]=np.maximum(w[0],0)
        q=lambda a:cv2.remap(a,X-u*dt/dx,Z-w*dt/dx,cv2.INTER_LINEAR,borderMode=cv2.BORDER_REPLICATE); u,w=q(u)*.995*damp,q(w)*.99*damp; d=cv2.remap(d,X-u*dt/dx,Z-w*dt/dx,cv2.INTER_CUBIC,borderMode=cv2.BORDER_CONSTANT); d=cv2.GaussianBlur(np.clip(d,0,4),(0,0),.75)*(1-dt*.30)*(.9+.1*damp)
        out.append(d.astype('f2'))
    o=np.stack(out); pre,L=o[:14*fps],o[14*fps:]; k=int(2.5*fps); a=np.linspace(0,1,k,dtype='f')[:,None,None]; L[-k:]=L[-k:]*(1-a)+pre[-k:]*a; return L   # tail melts into the run-up so the loop has no seam
warp=lambda L,g:np.stack([cv2.warpAffine(x.astype('f'),np.float32([[g,0,(1-g)*W*.42],[0,g,0]]),(W,H)) for x in L])   # independent slices, nearer ones larger: stands in for depth
E=json.load(open('evt.json')); S=np.stack([sum(warp(run(e,10*i+k),g) for k,g in enumerate((.86,.95,1.,1.08,1.2)))/5 for i,e in enumerate(E)]).astype('f2'); assert np.isfinite(S).all() and S.max()>.2
j=np.abs(S[0][0].astype('f')-S[0][-1]).mean()/np.abs(np.diff(S[0].astype('f'),axis=0)).mean((1,2)).mean(); print('peak',S.max(),'seam/normal step %.2f'%j); assert j<3
np.savez_compressed('steam.npz',s=S); cv2.imwrite('st.png',np.vstack([np.hstack([(np.clip(1-np.exp(-2.2*S[k][i][::-1].astype('f')),0,1)*255).astype('u1') for i in range(0,480,60)]) for k in(0,1)]))
