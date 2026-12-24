# 6 fps preview of the quarter-rate frames: python3 seq6.py  -> p6/NNN.jpg
import sys; sys.argv=['c','mv','24','x','1920','1080','18']
from comp import *; os.makedirs('p6',exist_ok=True)
def go(i): cv2.imwrite(f'p6/{i//4:03d}.png',np.frombuffer(frame(i),'u1').reshape(1080,1920,3)[...,::-1])
with ThreadPoolExecutor(4) as ex: list(ex.map(go,range(0,480,4)))
