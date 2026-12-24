import sys; from cast import *   # several border crops from one scene build: crops.py W H spp t name:x0,x1,y0,y1 ...
W,H,spp,t=int(sys.argv[1]),int(sys.argv[2]),int(sys.argv[3]),float(sys.argv[4])
cast(); traffic(); camera(); world(); settings(W,H,spp); blur_frame(t,24); r=S.render; r.use_border=True; r.use_crop_to_border=True
for a in sys.argv[5:]:
    n,b=a.split(':'); x0,x1,y0,y1=map(float,b.split(',')); r.border_min_x,r.border_max_x,r.border_min_y,r.border_max_y=x0,x1,1-y1,1-y0; r.filepath=os.path.abspath(n+'.exr'); bpy.ops.render.render(write_still=True)
