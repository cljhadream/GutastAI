import time, subprocess
import numpy as np
from PIL import Image, ImageDraw

start = time.perf_counter()
w,h = 1280,720
rng = np.random.default_rng(117)
y,x = np.mgrid[:h,:w].astype('f')
x -= 640
y -= 360
sky = np.exp(-((y-0.31*x+55)/160)**2)
bg = np.array([3,6,15]) + sky[...,None]*[6,11,19]
for i in range(2200):
    u,v = rng.integers(4,w-4),rng.integers(4,h-4)
    r = rng.random()**5
    bg[v-3:v+4,u-3:u+4] += np.exp(-np.sum(np.mgrid[-3:4,-3:4]**2,axis=0)/(.38+r))[:,:,None]*[170*r+24,190*r+28,220*r+36]
bg=bg.astype('f')
pipe=subprocess.Popen(['ffmpeg','-loglevel','error','-f','rawvideo','-pix_fmt','rgb24','-s','1280x720','-r','24','-i','-','-c:v','libx264','-preset','veryfast','-crf','16','-pix_fmt','yuv420p','-movflags','+faststart','Orbit-14.mp4'],stdin=subprocess.PIPE)
previews=[]
for frame in range(240):
    t=frame/239
    ease=t*t*(3-2*t)
    scale=350-168*ease
    a=.29-.13*ease
    u=((x+125*(1-ease))*np.cos(a)-y*np.sin(a))/scale
    v=((x+125*(1-ease))*np.sin(a)+y*np.cos(a))/scale
    radius=np.hypot(u,v)
    img=bg.copy()
    glow=np.exp(-abs(radius-1)*21)*np.clip(.4-.55*u-.43*v,0,1)
    img+=glow[...,None]*[34,87,136]
    mask=radius<1
    X,Y=u[mask],v[mask]
    Z=np.sqrt(1-radius[mask]**2)
    tilt=.23+.13*ease
    c=np.sqrt(1-tilt**2)
    lat=Y*c-Z*tilt
    lon=np.arctan2(X,Z*c+Y*tilt)+t*1.8
    waves=lat+.016*np.sin(7*lon+13*lat)+.008*np.cos(13*lon-27*lat)+.003*np.sin(40*lon+70*lat)
    bands=.49+.24*np.cos(23*waves)+.12*np.sin(71*waves)+.075*np.cos(165*waves)+.035*np.sin(320*waves)
    light=np.clip(-.8*X-.49*Y+.34*Z,0,1)**.67
    color=[30,84,122]+bands[:,None]*[143,131,103]
    img[mask]=color*(.083+.95*light[:,None])+(1-Z[:,None])**4*[29,72,100]
    r=np.hypot(u,v/tilt)
    ring=(r>1.27)&(r<2.68)&((v>0)|~mask)
    R=r[ring]
    az=u[ring]*.8+v[ring]*.49
    shadow=(az>0)&(R**2-(az-.34*v[ring]*c/tilt)**2<1)
    opacity=(.48+.17*np.sin(23*R)+.13*np.sin(91*R)+.08*np.sin(340*R)+.06*np.sin(575*R))
    opacity*=np.where((R>2.08)&(R<2.17),.055,1)*np.clip((R-1.27)*3,0,1)*np.clip((2.68-R)*4,0,1)
    img[ring]=img[ring]*(1-opacity[:,None])+opacity[:,None]*[255,211,154]*np.where(shadow,.17,1)[:,None]
    moon_x=640+int(540*np.sin((t-.5)*2.3))
    moon_y=360+int(135*np.cos(t*2.7))
    mx,my=(x+640-moon_x)/35,(y+360-moon_y)/35
    moon=mx**2+my**2<1
    z=np.sqrt(1-mx[moon]**2-my[moon]**2)
    img[moon]=[9,10,17]+np.clip(-.8*mx[moon]-.49*my[moon]+.34*z,0,1)[:,None]*[211,186,148]
    picture=Image.fromarray(img.clip(0,255).astype('uint8'))
    pipe.stdin.write(picture.tobytes())
    if frame in (0,120,239):
        previews.append(picture.resize((400,225)))
pipe.stdin.close()
assert pipe.wait()==0
sheet=Image.new('RGB',(1200,225))
for i,pic in enumerate(previews):
    sheet.paste(pic,(400*i,0))
sheet.save('Orbit-14-preview.jpg',quality=93)
print('seconds',time.perf_counter()-start)
