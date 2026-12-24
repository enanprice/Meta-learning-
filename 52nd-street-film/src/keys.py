# which coats have to be simulated: replay the casting list without building the street
import re; s=open('cast.py').read(); C=set(re.search(r"for n in\((.*?)\): topcoat",open('scene.py').read()).group(1).replace("(","").split("'")[1::2]); K=[]
for a,b in re.findall(r"walker\('(\w+)','(\w+)'",s): K.append((a,b))
N=dict(re.findall(r"(\w+),(\w+),(\w+),(\w+)='(\w+)'",s) and zip('H NE AF EL'.split(),re.search(r"H,NE,AF,EL='(\w+)','(\w+)','(\w+)','(\w+)'",s).groups()))
b=s[s.index('idl=['):s.index('import json')]
for i,(a,c) in enumerate(re.findall(r"\('(\w+)',(H|NE|AF|EL),",b)): K.append((a,f'{N[c]}:{9+i*2.3:g}'))
D=[]; [D.append(k) for k in K if k[0] in C and k not in D]
import os
for a,c in D:
    if not os.path.exists(f'coats/{a}_{c.replace(":","_")}.npz'): print(a,c)
