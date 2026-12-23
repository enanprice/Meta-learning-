from cast import *   # static street at full quality; second pass with the ONYX sign dead, for the flicker
cast(); traffic(); camera(); world(); setframe(0)
for p in PEOPLE:
    for o in p['objs']: o.hide_render=True
for c in CARS:
    for o in [c['o']]+list(c['o'].children)+c['wh']: o.hide_render=True
settings(1920,1080,160,.012,(6,2,4,6,8)); S.render.filepath=HERE+'/plate.exr'; bpy.ops.render.render(write_still=True)
settings(1920,1080,64,.02,(6,2,4,6,8)); n=0
for o in bpy.data.objects:
    if o.name.startswith('FLICK'): o.hide_render=True; n+=1
for q in MATS['neon_flick'].node_tree.nodes:
    if q.type=='EMISSION':
        for l in list(q.inputs[1].links): MATS['neon_flick'].node_tree.links.remove(l)
        q.inputs[1].default_value=.02; n+=1
assert n>=2,n; S.render.filepath=HERE+'/plate_off.exr'; bpy.ops.render.render(write_still=True)
