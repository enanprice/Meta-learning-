import os; src=open('ph.py').read().split('with cf.')[0]; exec(src)
F="caban poly_wool_herringbone wool_boucle terlenka stretch_poplin velour_velvet rusty_metal_04 cracked_concrete".split()
def maps(t):
    f=json.loads(get('https://api.polyhaven.com/files/'+t)); o=[]
    for k,n in(('Diffuse','d'),('nor_gl','n'),('Rough','r'),('AO','ao'),('Displacement','h')):
        if k in f:
            p=f'tex/{t}_{n}.jpg'
            if not os.path.exists(p): open(p,'wb').write(get(f[k]['2k']['jpg']['url']))
            o.append(n)
    return t,o
def sky(n): f=json.loads(get('https://api.polyhaven.com/files/'+n)); open(n+'.hdr','wb').write(get(f['hdri']['2k']['hdr']['url'])); return n
with cf.ThreadPoolExecutor(8) as e:
    for r in [e.submit(maps,t) for t in T+F]+[e.submit(sky,n) for n in('qwantani_dusk_2_puresky','aarfontein_dusk','rooftop_night')]:
        try: print(r.result(),end=' ')
        except Exception as x: print('ERR',x)
a=json.loads(get('https://api.polyhaven.com/assets?t=textures')); print({t:a[t].get('dimensions') for t in F})
