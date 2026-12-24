from cast import *
cast(); OB=[(9.6,13.75,.2),(11.4,13.75,.18),(27.0,13.58,.26),(36.4,13.75,.2)]+[(a,y,.06) for a in(4.99,7.06,16.74,18.76,29.74,31.76,43.14,45.16) for y in(13.61,15.375)]; BX=[(12.2,15.05,14.15,17.2),(8.2,16.0,12.3,16.1)]
def P(t):
    o=[]
    for i,p in enumerate(PEOPLE):
        if p['speed']:
            g=p['g'];N=g['N'];fps=p['clip'][4]; f=p['rate']*fps*(t if 'chain' in p else (t-p['t0'])%T); s=(p['j']*p['chain'] if 'chain' in p else 0)+int(f//N)*g['D']+mocap.at(g['X'],f,N)
            if 0<s<p['path'].L-.05: q,_=p['path'].at(s); o.append((i,q.x,q.y))
        else: o.append((i,p['x'],p['y']))
    return o
nm=lambda i:f"{PEOPLE[i]['rig'].name[4:]}{'w' if PEOPLE[i]['speed'] else 'i'}"
B={}
for k in range(int(T*10)):
    q=P(k/10)
    for a in range(len(q)):
        i,x,y=q[a]
        if PEOPLE[i]['speed']:
            for X,Y,r in OB:
                d=math.hypot(x-X,y-Y)-r
                if d<.24: B.setdefault((nm(i),'post%.1f,%.1f'%(X,Y)),[9,k/10,x,y]); B[(nm(i),'post%.1f,%.1f'%(X,Y))][0]=min(d,B[(nm(i),'post%.1f,%.1f'%(X,Y))][0])
            for x0,y0,x1,y1 in BX:
                if x0-.2<x<x1+.2 and y0-.2<y<y1: B.setdefault((nm(i),'stoop'),[0,k/10,x,y])
        for b in range(a+1,len(q)):
            j,u,v=q[b]
            if not(PEOPLE[i]['speed'] or PEOPLE[j]['speed']) and k: continue
            if y>YF and v>YF: continue
            d=math.hypot(x-u,y-v)
            if d<.60: e=B.setdefault((nm(i),nm(j)),[9,k/10,x,y]); e[0]=min(d,e[0])
for k,v in B.items(): print('HIT',k,[round(float(z),2) for z in v])
print('collisions',len(B))

for i,p in enumerate(PEOPLE):   # people standing still against posts and the area railing
    if p['speed']: continue
    x,y=p['x'],p['y']; d=min([math.hypot(x-X,y-Y)-r for X,Y,r in OB]+[abs(y-(YF-1.15)) if 8.1<x<12.4 else 9]); print('STAND',nm(i),round(d,2),'HIT' if d<.33 else '')
