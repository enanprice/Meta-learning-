import bpy,sys,math,os
from mathutils import Vector,Matrix
bpy.ops.wm.read_factory_settings(use_empty=True)
# uid prefix, name, real length m, extra yaw
C=[('0d997050','roadmaster',5.47),('1a6d42ef','special',5.2),('2935f8fa','cadillac',5.99),('2c60afeb','skylark',5.27),('3fa89e6b','saratoga',5.5),('60375ad6','packard',5.3),('728cdb2e','pontiac',5.15),('8eebf01f','wagon',5.3),('9e8f92a2','taxi',5.05),('c7578ec0','studebaker',5.0)]
import glob
for i,(u,n,L) in enumerate(C):
    f=glob.glob(f'../dl/glb/{u}*.glb')[0]; before=set(bpy.data.objects); mb=set(bpy.data.materials)
    bpy.ops.import_scene.gltf(filepath=f); new=set(bpy.data.objects)-before
    bpy.context.view_layer.update()
    ms=[o for o in new if o.type=='MESH']; W={o:o.matrix_world.copy() for o in ms}
    size=lambda o:[max(p[k] for p in P)-min(p[k] for p in P) for P in [[W[o]@Vector(c) for c in o.bound_box]] for k in range(3)]
    keep=[]
    for o in ms:
        s=size(o)
        c=sum((W[o]@Vector(c) for c in o.bound_box),Vector())/8
        ground=(u=='728cdb2e' and any(m and m.name=='Material_128' for m in o.data.materials)) or (u=='c7578ec0' and any(m and m.name.split('.')[0] in('Floor','Bulb','pasted__Light','Sticker') for m in o.data.materials)) or (s[2]<.03*max(s) and min(s[0],s[1])>.25*max(s) and u in('728cdb2e','c7578ec0')) 
        if u in('c7578ec0','728cdb2e'): print(n,o.name,[round(x,2) for x in s],[m.name for m in o.data.materials if m],'GROUND' if ground else '') if max(s)>3 and (s[0]>4 or s[1]>4) else 0
        if not ground: keep.append(o)
    ctr=lambda o:sum((W[o]@Vector(c) for c in o.bound_box),Vector())/8
    big=max(keep,key=lambda o:size(o)[0]*size(o)[1]*max(size(o)[2],1e-6)); bc=ctr(big); bs=size(big)
    drop=[o for o in keep if n=='special' and any(abs(ctr(o)[k]-bc[k])>.62*bs[k] for k in(0,1))]; print('drop',n,[o.name for o in drop]); keep=[o for o in keep if o not in drop]
    for o in keep:
        if o.data.users>1: o.data=o.data.copy()
        o.modifiers.clear(); o.parent=None; o.matrix_world=W[o]; 
        o.data.transform(W[o]); o.matrix_world=Matrix()
    bpy.ops.object.select_all(action='DESELECT')
    for o in keep: o.select_set(True)
    bpy.context.view_layer.objects.active=keep[0]

    if len(keep)>1: bpy.ops.object.join()
    o=bpy.context.view_layer.objects.active; o.name='CAR_'+n; o.animation_data_clear()
    for x in new:
        try:
            if x!=o: bpy.data.objects.remove(x)
        except ReferenceError: pass
    v=o.data.vertices; X=[[q.co[k] for q in v] for k in range(3)]; lo=[min(a) for a in X]; hi=[max(a) for a in X]
    if hi[1]-lo[1]>hi[0]-lo[0]: R=Matrix.Rotation(math.pi/2,4,'Z')
    else: R=Matrix()
    if n in('roadmaster','packard','pontiac','wagon','taxi'): R=Matrix.Rotation(math.pi,4,'Z')@R
    o.data.transform(R@Matrix.Translation(-Vector(((lo[0]+hi[0])/2,(lo[1]+hi[1])/2,lo[2])))); 
    k=L/max(hi[0]-lo[0],hi[1]-lo[1]); o.data.transform(Matrix.Scale(k,4)); o.data.update()
    o.location=((i%5)*7,-(i//5)*4,0)
    print('==',n,len(o.data.polygons),[round(x,2) for x in o.dimensions],[m.name for m in o.data.materials])
bpy.ops.wm.save_as_mainfile(filepath=os.path.abspath('cars.blend'))
s=bpy.context.scene; cam=bpy.data.objects.new('c',bpy.data.cameras.new('c')); s.collection.objects.link(cam); s.camera=cam
cam.data.type='ORTHO'; cam.data.ortho_scale=37; cam.location=(14-8,-22,16); cam.rotation_euler=(Vector((14,-2,0))-cam.location).to_track_quat('-Z','Y').to_euler()
w=bpy.data.worlds.new('w'); s.world=w; w.node_tree.nodes['Background'].inputs[0].default_value=(.6,.65,.7,1)
s.render.engine='CYCLES'; s.cycles.samples=12; s.cycles.use_denoising=True; s.render.resolution_x=2000; s.render.resolution_y=620; s.render.filepath='//cars.png'; bpy.ops.render.render(write_still=True)
