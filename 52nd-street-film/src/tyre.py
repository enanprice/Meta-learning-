# traffic loudness for the page, from the same speed curves that drive the cars (80 values, one per quarter second)
import re,math,numpy as np,sys; src=open(sys.argv[1] if len(sys.argv)>1 else 'cast.py').read(); T=20.
exec(''.join(re.findall(r'def (?:simulate|taxi_v|cad_v)\(.*?(?=\ndef |\nCARS)',src,re.S)).replace('return outdef','return out\ndef').replace('def taxi','\ndef taxi').replace('def cad','\ndef cad'))
cars=eval(re.search(r"for n,y,x0,v,t0 in(\(\(.*?\)\)):",src).group(1)); e=np.zeros(80)
for n,y,x0,v,t0 in cars:
    s=simulate(v,x0)
    for k in range(80):
        u=k/4-t0
        if u<0: continue
        x,vel=s[int(u*120)][:2]; f=1 if -8<=x<=104.1 else 0; e[k]=max(e[k],0)+f*abs(vel)/(x*x+y*y+5.5**2)**.5
for k in range(80): e[k]=max(e[k],0)
e=(e+np.roll(e,1)+np.roll(e,-1))/3; e/=e.max(); print('['+','.join(f'{q:.2f}'.replace('0.','.') for q in e)+']')
