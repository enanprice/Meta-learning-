from cast import *   # static street at full quality; second pass with the ONYX sign dead, for the flicker
cast(); traffic(); camera(); world(); setframe(0)
for p in PEOPLE:
    for o in p['objs']: o.hide_render=True
for c in CARS:
    for o in [c['o']]+list(c['o'].children)+c['wh']: o.hide_render=True
import sys
if 'signs' in sys.argv:   # sign boards get weathered, matt enamel so tubes stop printing a second copy of the lettering
    for k in ('enamel','enamelb'):
        for q in MATS[k].node_tree.nodes:
            if q.type=='BSDF_PRINCIPLED':
                for n in ('Roughness','Coat Weight'):
                    for l in list(q.inputs[n].links): MATS[k].node_tree.links.remove(l)
                q.inputs['Roughness'].default_value=.62; q.inputs['Coat Weight'].default_value=0
    F=[o for o in bpy.data.objects if o.type=='FONT']; h=[o for o in F if len(o.data.body)>1 and not o.data.bevel_depth and any(q.data.bevel_depth and q.data.body==o.data.body and (q.matrix_world.translation-o.matrix_world.translation).length<.15 for q in F)]; print('HIDE',[(o.name,o.type,round(o.location.x,1)) for o in h],flush=True); assert h
    for o in h: o.hide_render=True
    S.render.use_border=True; S.render.use_crop_to_border=False; S.render.border_min_x,S.render.border_max_x,S.render.border_min_y,S.render.border_max_y=0,1,.42,1
sfx='_s' if 'signs' in sys.argv else ''
if 'dry' in sys.argv: sys.exit()
settings(1920,1080,160,.012,(6,2,4,6,8)); S.render.filepath=HERE+'/plate%s.exr'%sfx; bpy.ops.render.render(write_still=True)
settings(1920,1080,64,.02,(6,2,4,6,8)); n=0
for o in bpy.data.objects:
    if o.name.startswith('FLICK'): o.hide_render=True; n+=1
for q in MATS['neon_flick'].node_tree.nodes:
    if q.type=='EMISSION':
        for l in list(q.inputs[1].links): MATS['neon_flick'].node_tree.links.remove(l)
        q.inputs[1].default_value=.02; n+=1
assert n>=2,n; S.render.filepath=HERE+'/plate_off%s.exr'%sfx; bpy.ops.render.render(write_still=True)
