from coll import *
rng=np.random.default_rng(1); M=int(T*10); I=[i for i,p in enumerate(PEOPLE) if p['speed'] and 'chain' not in p]; O=[i for i,p in enumerate(PEOPLE) if i not in I]
tr={}
for i in I:
    p=PEOPLE[i]; t0=p['t0']; a=np.full((M,2),np.nan)
    for k in range(M):
        q=[z for z in P((t0+k/10)%T) if z[0]==i]
        if q: a[k]=q[0][1:]
    tr[i]=a
ot={i:np.array([next(([x,y] for j,x,y in P(k/10) if j==i),[np.nan]*2) for k in range(M)]) for i in O if PEOPLE[i]['speed']}
def bad(i,A,j,B):
    d=np.hypot(*(A-B).T); d=np.where((A[:,1]>YF)&(B[:,1]>YF),9,d); d=d[~np.isnan(d)]; return np.maximum(0,.56-d).sum() if len(d) else 0
names=[nm(i) for i in I]; print(names); ix={n:k for k,n in enumerate(names)}
cp=[('m8.001w','f5.001w')]
def cost(s):
    X=[np.roll(tr[i],int(s[k]),0) for k,i in enumerate(I)]; c=sum(bad(i,X[a],j,X[b]) for a,i in enumerate(I) for b,j in enumerate(I) if a<b); return c+sum(bad(i,X[a],j,ot[j]) for a,i in enumerate(I) for j in ot)
s=np.array([int(PEOPLE[i]['t0']*10) for i in I]); best=cost(s); print(best); import time; t9=time.time()
S0,B0=s,best
while B0>1e-6 and time.time()-t9<70:
    z=s.copy(); r=rng.random()
    if r<.5: a,b=cp[rng.integers(len(cp))]; o=rng.integers(0,M); z[ix[a]]=o; z[ix[b]]=(o+rng.integers(-16,17))%M
    else:
        k=rng.integers(len(I)); 
        if any(names[k] in c for c in cp): z[k]=(z[k]+rng.integers(-5,6))%M
        else: z[k]=rng.integers(0,M)
    c=cost(z)
    if c<=best or rng.random()<math.exp((best-c)/.05): s,best=(z,c)
    if best<B0: S0,B0=s.copy(),best
s,best=S0,B0
print('BEST',best,{n:int(v)/10 for n,v in zip(names,s)})
