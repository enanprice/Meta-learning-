from cast import *
import json
traffic(); H=[]
for x0,y in((12.6,8.9),(30,7.2)):
    e=[]
    for c in CARS:
        p=None
        for i in range(2000):
            t=i/100; u=t-c['t0']
            if u<0: p=None; continue
            q=c['sim'][min(len(c['sim'])-1,int(u*120))]
            if p is not None and (p-x0)*(q[0]-x0)<=0 and p!=q[0]: e.append((t,q[1]*1.0,c['y'])); 
            p=q[0]
    H.append(e)
print('EVT',H); json.dump(H,open('evt.json','w'))
