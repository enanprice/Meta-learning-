import sys; sys.argv=['c',sys.argv[1],'24','x','1920','1080','18',sys.argv[2]]
from comp import *; i=int(sys.argv[7]); a=np.frombuffer(frame(i),'u1').reshape(1080,1920,3)[...,::-1]
cv2.imwrite('o1.png',a[380:680,680:1720].repeat(2,0).repeat(2,1)); cv2.imwrite('o2.png',a)
