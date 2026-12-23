from cast import *
import json
traffic(); L=[]
for i in range(80):
    t=i/4; e=0
    for c in CARS:
        u=t-c['t0']
        if u>=0: q=c['sim'][min(len(c['sim'])-1,int(u*120))]; e+=(1.2+abs(q[1])**1.3)/((q[0]-1)**2+c['y']**2+40) if -8<=q[0]<=104 else 0
    L.append(e)
m=max(L); print('ENV',json.dumps([round(v/m,2) for v in L]))
from bpy_extras.object_utils import world_to_camera_view as w2c
camera(); S.render.resolution_x=1920; S.render.resolution_y=1080; bpy.context.view_layer.update()
for n,p in dict(man1=(12.6,8.9,.1),man2=(30,7.2,.1)).items(): print('UV',n,[round(v,4) for v in w2c(S,S.camera,Vector(p))])
for o in bpy.data.objects:
    if o.name.startswith(('ember','cig','ash')): print('UV',o.name,[round(v,4) for v in w2c(S,S.camera,o.matrix_world.translation)])
