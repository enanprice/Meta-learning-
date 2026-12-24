import json,urllib.request,os,concurrent.futures as cf
H={'User-Agent':'asset-fetch/1.0'}
def get(u): return urllib.request.urlopen(urllib.request.Request(u,headers=H),timeout=90).read()
T="asphalt_02 worn_asphalt concrete_pavement concrete_floor_worn_001 red_brick_03 dark_brick_wall brick_wall_006 factory_brick painted_brick large_sandstone_blocks_01 plastered_wall_04 painted_concrete rusty_painted_metal wood_table_worn wood_peeling_paint_weathered velour_velvet brown_brick_02 yellow_brick rusty_metal_02 worn_brick_wall concrete_slab_wall".split()
M="fire_hydrant metal_trash_can water_manhole_cover exterior_aircon_unit modular_fire_escape street_lamp_01 cigarette_pack cigarette_case vintage_lighter wine_bottles_01 cardboard_box_01 wooden_crate_01 trashbag".split()
def tex(t):
    f=json.loads(get('https://api.polyhaven.com/files/'+t)); o=[]
    for k,n in(('Diffuse','d'),('nor_gl','n'),('Rough','r')):
        if k in f:
            p=f'tex/{t}_{n}.jpg'
            if not os.path.exists(p): open(p,'wb').write(get(f[k]['2k']['jpg']['url']))
            o.append(n)
    return t,o
def mod(m):
    f=json.loads(get('https://api.polyhaven.com/files/'+m)); g=f['gltf']['1k']['gltf']; d=f'phm/{m}/'; os.makedirs(d,exist_ok=True)
    open(d+m+'.gltf','wb').write(get(g['url']))
    for k,v in g['include'].items():
        os.makedirs(os.path.dirname(d+k),exist_ok=True); open(d+k,'wb').write(get(v['url']))
    return m
with cf.ThreadPoolExecutor(8) as e:
    for r in [e.submit(tex,t) for t in T]+[e.submit(mod,m) for m in M]:
        try: print(r.result(),end=' ')
        except Exception as x: print('ERR',x)
a=json.load(open('pht.json')); print({t:a[t].get('dimensions') for t in T})
