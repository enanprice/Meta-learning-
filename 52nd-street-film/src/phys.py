# audit: world-space drift of the planted foot for every visible walker
from cast import *
cast(); traffic(); dt=1/30; 
B=bpy.context.view_layer
for p in PEOPLE:
    if not p['speed'] or p.get('j',0): continue
    g=p['g']; fps=p['clip'][4]; r=p['rig']; N=g['N']; prev=None; sl=[]; z=[]; r.location=(0,0,0); r.rotation_euler=(0,0,0)
    for i in range(150):   # measured on the posed rig itself, not on the solver's own numbers
        f=p['rate']*fps*i*dt; mocap.pose(r,p['rest'],p['clip'],f,p['dl']); B.update(); Rw={b.name:b.matrix.to_3x3() for b in r.pose.bones}; P={b.name:b.head.copy() for b in r.pose.bones}
        X=(int(f//N))*g['D']+mocap.at(g['X'],f,N); s=mocap.soles(r,p['rest'],{k:v for k,v in Rw.items()},P); w=[Vector((q.x+mocap.at(g['Y'],f,N),q.y-X,q.z+mocap.at(g['hz'],f,N))) for q in s]; k=min(range(6),key=lambda j:w[j].z); z.append(w[k].z)
        if prev: sl.append((w[k].xy-prev[k].xy).length/dt)
        prev=w
    print('%-12s speed %.2f  planted-foot drift median %.3f  p90 %.3f m/s  sole %.1f..%.1f mm'%(r.name,g['v']*p['rate'],np.median(sl),np.percentile(sl,90),min(z)*1000,max(z)*1000))
for c in CARS: s=c['sim']; print(c['n'],'max accel %.2f brake %.2f m/s2, body pitch %.2f..%.2f deg'%(max(q[2]*c['d'] for q in s),min(q[2]*c['d'] for q in s),math.degrees(min(q[3] for q in s)),math.degrees(max(q[3] for q in s))),'x end',round(s[-1][0],1), 'at 14s',round(s[14*120][0],1))
