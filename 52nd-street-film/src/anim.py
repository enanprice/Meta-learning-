# renders mover frames: python anim.py W H SPP FPS start step out_dir [max_frames]   (resumable)
import sys,time; from cast import *
W,H,spp,fps,st,step=map(int,sys.argv[1:7]); out=sys.argv[7]; mx=int(sys.argv[8]) if len(sys.argv)>8 else 10**9
cast(); traffic(); camera(); world(); settings(W,H,spp,.03,(3,1,2,3,6)); masks(); r=S.render; os.makedirs(out,exist_ok=True)
S.view_layers[0].use_pass_object_index=True; S.cycles.seed=7; S.cycles.use_animated_seed=False if hasattr(S.cycles,'use_animated_seed') else None
for p in PEOPLE:
    for o in p['objs']: o.pass_index=1
for c in CARS:
    for o in [c['o']]+list(c['o'].children)+c['wh']: o.pass_index=1
r.use_border=True; r.use_crop_to_border=False; r.border_min_x,r.border_max_x,r.border_min_y,r.border_max_y=0,.925,0,.70
n=0
if st<0:  # empty street, same seed: reference for the difference
    for p in PEOPLE:
        for o in p['objs']: o.hide_render=True
    for c in CARS:
        for o in [c['o']]+list(c['o'].children)+c['wh']: o.hide_render=True
    r.filepath=os.path.abspath(out+'/empty.exr'); bpy.ops.render.render(write_still=True); sys.exit()
for f in range(st,int(T*fps),step):
    fn=os.path.abspath(f'{out}/{f:04d}.exr')
    if os.path.exists(fn): continue
    t=time.time(); blur_frame(f/fps,fps); r.filepath=fn[:-4]+'.tmp.exr'; bpy.ops.render.render(write_still=True); os.rename(fn[:-4]+'.tmp.exr',fn); n+=1; print('FRAME',f,'%.1f'%(time.time()-t),flush=True)
    if n>=mx: break
