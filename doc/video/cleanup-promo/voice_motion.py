from pathlib import Path
import math,subprocess,wave
from PIL import Image,ImageDraw
p=Path(__file__).parent
fps=24
counts=[]
parts=[]
for i in range(5):
 src=p/f'voice-{i}.wav'
 with wave.open(str(src)) as w: seconds=w.getnframes()/w.getframerate()
 count=math.ceil((seconds+.5)*fps);counts.append(count)
 parts+=['-i',str(src)]
filters=';'.join(f'[{i}:a]aresample=48000,apad,atrim=duration={n/fps:.6f}[a{i}]' for i,n in enumerate(counts))+';'+''.join(f'[a{i}]' for i in range(5))+'concat=n=5:v=0:a=1,loudnorm=I=-16:TP=-1.5:LRA=7[voice]'
subprocess.run(['ffmpeg','-loglevel','error','-y',*parts,'-filter_complex',filters,'-map','[voice]',str(p/'中文旁白.m4a')],check=True)
proc=subprocess.Popen(['ffmpeg','-loglevel','error','-y','-f','rawvideo','-pix_fmt','rgb24','-s','720x1280','-r',str(fps),'-i','-','-i',str(p/'中文旁白.m4a'),'-c:a','copy','-c:v','libx264','-preset','veryfast','-pix_fmt','yuv420p','-movflags','+faststart',str(p/'cleanup-voice-motion.mp4')],stdin=subprocess.PIPE)
for i,n in enumerate(counts):
 im=Image.open(p/f'shot-{i+1}.png').convert('RGB')
 for j in range(n):
  t=j/fps
  f=im.copy();d=ImageDraw.Draw(f)
  for box,delay in [((40,300,685,590),0),((38,620,684,850),.25),((40,910,682,1020),.65),((40,1020,682,1110),1.15)]:
   x,y,r,b=box
   u=min(1,max(0,(t-delay)/.45));off=round(80*(1-u)**3)
   d.rectangle(box,fill='#101923')
   if u:f.paste(im.crop(box),(x+off,y))
  if i in (1,2):
   yy=(691,733) if i==2 else (985,1060)
   for y,start in zip(yy,(1,n/fps*.51)):
    u=min(1,max(0,(t-start)/.55))
    if u:d.line((62,y+26,62+int(590*u),y+26),fill='#91c9be',width=3)
  if i==4 and t>1:
   x=int(650-70*min(1,(t-1)/.7));y=int(1130-92*min(1,(t-1)/.7))
   d.polygon([(x,y),(x+9,y+35),(x+17,y+23),(x+31,y+21)],fill='white',outline='#101923')
  proc.stdin.write(f.tobytes())
proc.stdin.close();assert proc.wait()==0
