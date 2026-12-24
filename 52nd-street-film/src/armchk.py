# arms-out check on every walking loop: wrist must hang well below the shoulder in all frames
import sys,importlib,numpy as np,bpy
m=importlib.import_module(sys.argv[1])
for n in('Proud_FW','Neutral_FW','LeanBack_FW'):
    r,off,v,N,f=m.walk(n); J,W,P,_=m.load(n)
    d=[(P[S+'Shoulder']-P[S+'Wrist'])[:,1] for S in('Left','Right')]
    # loop's own drop from its rotations: upper arm + forearm, z axis
    L=[]
    for S,x in(('Left',1),('Right',-1)):
        o=np.array([1.,0,0])*x; L.append(-(r[S+'Shoulder']@o*.27+r[S+'Elbow']@o*.25)[:,2])
    print(n,N,'v%.2f'%v,'min drop in loop (m): L %.2f R %.2f'%tuple(x.min() for x in L),'| clip secs with arms out:',[round(float(t)/60,1) for t in np.flatnonzero(np.minimum(*d)<25)][::60])
