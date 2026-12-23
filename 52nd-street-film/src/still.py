import sys,time; t0=time.time()
from cast import *
W,H,spp,t,out=int(sys.argv[1]),int(sys.argv[2]),int(sys.argv[3]),float(sys.argv[4]),sys.argv[5]
cast(); traffic(); camera(); world(); settings(W,H,spp); setframe(t); print('BUILD %.1f'%(time.time()-t0),len(bpy.data.objects))
S.render.filepath=os.path.abspath(out); t1=time.time(); bpy.ops.render.render(write_still=True); print('RENDER %.1f'%(time.time()-t1))
