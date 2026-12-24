#!/bin/bash
# step.sh name spp exposure grain : run inside a stage folder -> ../work/steps/name.png
N=$1; O=../work/steps; python3 crops.py ${W:-1920} ${H:-1080} $2 3.2 $O/$N:0,1,0,1 > $O/$N.log 2>&1; python3 - $N $3 $4 <<'P'
import sys; from grade import *
n,e,g=sys.argv[1],float(sys.argv[2]),float(sys.argv[3]); p='../work/steps/'+n; x,m=rd(p+'.exr',('Combined','Mist')); y=grade(x,e,m); y=film(y,1,g) if g else y; cv2.imwrite(p+'.png',(y[...,::-1]*255).astype('u1')); print(n,'ok')
P
