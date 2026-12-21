# Makes the narration, sound effects and music, and writes timeline.json, which the pictures follow.
# Needs kokoro-v1.0.onnx and voices-v1.0.bin (Apache 2.0) in $VOICE_DIR. To use your own voice, put 0.wav..N.wav in ./my-voice.
import json, os, numpy as np, soundfile as sf
from math import gcd
from scipy.signal import butter, sosfilt, fftconvolve, resample_poly
SR = 48000; rng = np.random.default_rng(3)
D = os.environ.get("VOICE_DIR", "."); VOICE = "bm_george"
# id, words spoken, caption (| = new caption), speed, silence before it
L = [
 ("three","Three A.M.","3 a.m.",.95,.12),
 ("stirs","Something stirs.","Something stirs.",.9,.25),
 ("idea","The human... is having an idea.","The human|is having an idea.",1.0,.7),
 ("writes","It writes it down.","It writes it down.",1.02,.8),
 ("elab","It does not elaborate.","It does not elaborate.",1.0,.65),
 ("again","Emboldened, it strikes again.","Emboldened,|it strikes again.",1.02,.75),
 ("magn","Magnificent.","Magnificent.",.88,1.5),
 ("herd","By morning, the idea has left the herd.","By morning,|the idea has left the herd.",1.02,.5),
 ("consult","It consults its notes.","It consults its notes.",1.0,.3),
 ("bread","Bread.","Bread.",.85,.9),
 ("sci","Scientists are baffled.","Scientists are baffled.",1.0,1.1),
 ("so","So is the human.","So is the human.",.98,.35),
 ("yet","And yet, tonight, at precisely","And yet, tonight,|at precisely…",1.0,.6),
]
os.makedirs("build", exist_ok=True); k = None; clips = []; t = 0; tl = []
for i,(id,say,cap,sp,gap) in enumerate(L):
    own = f"my-voice/{i}.wav"
    if os.path.exists(own):
        a, r = sf.read(own); a = a if a.ndim == 1 else a.mean(1)
    else:
        if k is None:
            from kokoro_onnx import Kokoro
            k = Kokoro(f"{D}/kokoro-v1.0.onnx", f"{D}/voices-v1.0.bin")
        a, r = k.create(say, voice=VOICE, speed=sp, lang="en-gb")
    g = gcd(SR, r); a = resample_poly(a, SR//g, r//g)
    on = np.where(np.abs(a) > .012)[0]; a = a[max(0,on[0]-600):on[-1]+2400]; a[-1200:] *= np.linspace(1,0,1200)
    a = a / np.sqrt(np.mean(a[np.abs(a)>.02]**2)) * .16
    t += gap; tl.append(dict(id=id, cap=cap, a=round(t,3), b=round(t+len(a)/SR,3))); clips.append(a); t += len(a)/SR
T = np.ceil((t+.12)*12)/12; N = int(T*SR)
T0 = {x["id"]: x for x in tl}
json.dump(dict(dur=T, lines=tl), open("timeline.json","w"), indent=1, ensure_ascii=False)
def bp(x,lo,hi): return sosfilt(butter(2,[lo,hi],"band",fs=SR,output="sos"),x)
def lp(x,f): return sosfilt(butter(2,f,"low",fs=SR,output="sos"),x)
vo, fx, amb, mus = (np.zeros(N) for _ in range(4))
def put(b,a,at,g=1.):
    i = int(at*SR); 
    if i >= N: return
    n = min(len(a), N-i); b[i:i+n] += a[:n]*g
for x,a in zip(tl,clips): put(vo,a,x["a"])
sec = lambda d: np.arange(int(d*SR))/SR
def cricket(p=4300):
    o = np.zeros(int(.34*SR)); s = sec(.045)
    for j in range(4): put_(o, np.sin(2*np.pi*p*s)*np.sin(np.pi*s/.045)**2, j*.075)
    return o
def put_(b,a,at): i=int(at*SR); b[i:i+len(a)] += a[:len(b)-i]
def tick(): 
    s=sec(.05); return (bp(rng.normal(size=len(s)),900,3800)*np.exp(-s*130) + .35*np.sin(2*np.pi*rng.uniform(170,230)*s)*np.exp(-s*90))
def pop(f=300,g=900,d=.11): 
    s=sec(d); return np.sin(2*np.pi*np.cumsum(np.linspace(f,g,len(s)))/SR)*np.exp(-s*26)
def boing(f=170): 
    s=sec(.55); return np.sin(2*np.pi*np.cumsum(f*(1+.25*np.sin(2*np.pi*13*s)*np.exp(-s*5)))/SR)*np.exp(-s*7)
def rustle(d=.5): 
    s=sec(d); return bp(rng.normal(size=len(s)),500,5000)*np.sin(np.pi*s/d)**2*(.5+.5*lp(rng.normal(size=len(s)),12)*30)
def chirp(): 
    d=rng.uniform(.07,.14); s=sec(d); f=rng.uniform(2600,3900); return np.sin(2*np.pi*np.cumsum(f+rng.uniform(-900,1100)*s/d+250*np.sin(2*np.pi*35*s))/SR)*np.sin(np.pi*s/d)**2
def thud(): s=sec(.4); return np.sin(2*np.pi*np.cumsum(95*np.exp(-s*9)+42)/SR)*np.exp(-s*9)
# scene cuts, shared with the pictures
C = dict(phone1=T0["writes"]["a"]-.45, frenzy=T0["again"]["a"]-.35, phone2=T0["again"]["b"]+.1, morning=T0["herd"]["a"]-.3,
         phone3=T0["consult"]["b"]-.35, stare=T0["sci"]["a"]-.4, night=T0["yet"]["a"]-.35)
eye1=T0["stirs"]["b"]-.75; sit=T0["stirs"]["b"]+.2
def typed(text,at,cps):
    o=[]; q=at
    for ch in text: o.append(round(q,3)); q+=rng.uniform(.6,1.4)/cps
    return o
keys = [dict(text="app but for soup", at=typed("app but for soup",C["phone1"]+.3,11)),
        dict(text="THIS IS IT\nuber but the\ndog drives", at=typed("THIS IS IT\nuber but the\ndog drives",C["phone2"]+.05,24))]
for q in keys:
    for a in q["at"]: put(fx,tick(),a,.3)
put(fx,pop(),eye1,.16); put(fx,pop(380,1200),eye1+.42,.16); put(fx,rustle(.45),sit-.05,.25); put(fx,boing(),sit+.05,.13)
a=C["frenzy"]
while a<C["phone2"]: put(fx,tick(),a,.18); a+=rng.uniform(.05,.1)
put(fx,thud(),T0["magn"]["a"]-.12,.35)
put(fx,rustle(.4),C["morning"]+.1,.12)
tap=C["phone3"]+.5; put(fx,pop(240,420,.09),tap,.2); put(fx,thud(),T0["bread"]["a"]-.05,.5)
for j in range(2): put(fx,pop(500,260,.08),T0["so"]["b"]+.12+j*.22,.08)
put(fx,rustle(.6),C["night"]+.35,.2)
nite=lambda s:(s<C["morning"]) or (s>C["night"]+.5)
for q in np.arange(.3,T-.4,.92):
    if nite(q): put(amb,cricket(),q+rng.uniform(-.05,.05),.030)
put(amb,cricket(),T0["elab"]["b"]+.12,.12); put(amb,cricket(),T0["elab"]["b"]+.45,.09)
put(amb,cricket(4000),T0["bread"]["b"]+.3,.10); put(amb,cricket(4000),T0["bread"]["b"]+.68,.07)
q=C["morning"]
while q<C["phone3"]: put(amb,chirp(),q,rng.uniform(.03,.07)); q+=rng.uniform(.1,.42)
air=lp(rng.normal(size=N+SR),380)[SR:]; amb+=air*.05
# music: soft plucked notes over a low string pad, in D minor at night and F major in the morning
def pad(ns,d):
    s=sec(d); o=0
    for n in ns:
        f=440*2**((n-69)/12)
        for det in(-.12,.1): o=o+sum(np.sin(2*np.pi*f*(1+det/100)*h*s+h*det*9)/h**1.9 for h in range(1,7))
    e=np.minimum(1,np.minimum(s/.7,(d-s)/.7)); return o*e/len(ns)
def pluck(n,d=1.3):
    s=sec(d); f=440*2**((n-69)/12); return sum(np.sin(2*np.pi*f*h*s)*np.exp(-s*(3+h*2.4))/h for h in range(1,6))*np.minimum(1,s/.004)
def section(a,b,chords,arp,gp=.03,ga=.05):
    n=max(1,round((b-a)/2.6)); d=(b-a)/n
    for i in range(n):
        ch=chords[i%len(chords)]; put(mus,pad(ch,d+.7),a+i*d-.0,gp)
        for j in range(4): put(mus,pluck(ch[arp[j]%len(ch)]+12),a+i*d+j*d/4,ga)
night=[(38,50,57,65),(34,50,58,65),(36,52,55,64),(38,53,57,62)]
section(0,C["morning"],night,[1,2,3,2]); section(C["morning"],T0["bread"]["a"]-.9,[(41,53,60,69),(43,55,62,70)],[1,3,2,3],.028,.07)
section(C["stare"]+.2,T,[(34,50,58,65),(33,49,57,64),(38,50,57,65)],[1,2,3,2])
mus[int((T0["magn"]["a"]-.15)*SR):][:int(1.3*SR)] *= 1.5
ir=rng.normal(size=int(1.1*SR))*np.exp(-np.arange(int(1.1*SR))/SR*6.5); ir=lp(ir,3800); ir/=np.sqrt((ir**2).sum())
wet=lambda x,m:x+m*fftconvolve(x,ir)[:N]
env=lp(np.abs(vo),5); duck=1-.45*np.clip(env/.07,0,1)
mix=wet(vo,.10)+wet(fx,.12)+amb+wet(mus,.35)*duck
f=int(.02*SR); mix[:f]*=np.linspace(0,1,f); mix[-f:]*=np.linspace(1,0,f)
mix=np.tanh(mix*1.5)/1.5; mix*=.89/np.abs(mix).max()
sf.write("build/sound.wav",mix,SR); sf.write("build/voice-only.wav",vo,SR)
d=json.load(open("timeline.json")); d.update(cuts={k:round(float(v),3) for k,v in C.items()},eye1=eye1,sit=sit,keys=keys,tap=tap)
json.dump(d,open("timeline.json","w"),indent=1,ensure_ascii=False)
print("length",T); [print(x["id"],x["a"],x["b"]) for x in tl]; print(d["cuts"], eye1, sit, tap)
