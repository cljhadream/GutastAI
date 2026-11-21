from PIL import Image, ImageDraw, ImageFont
from pathlib import Path
import subprocess, math, wave, struct
out=Path(__file__).parent
root=out.parents[2]
shots=[
("想清 Claude 缓存？","怕把对话\n一起删了？","先生成只读清单：\n哪些缓存可清，哪些会话要留，一眼看清。","cleanup-claude   /   免费开源",3),
("看一眼实际路径","都是 .claude，\n用途差很多。","缓存目录    ~/.claude/cache/\n会话目录    ~/.claude/projects/","macOS 仓库测试用例 · 路径示意",5),
("先在项目目录运行","一条命令，\n先看清单。","Windows   py -3 scripts/local_cleanup.py audit\nmacOS      python3 scripts/local_cleanup.py audit","需要 Python 3.10+   /   audit 只读",6),
("清单出来以后","你确认范围，\n工具才清理。","核对目标路径、受影响的数据和恢复位置。\n留着还要继续的项目和 CLI 会话。","Windows  /  macOS",4),
("免费开源 · GitHub","下载工具，\n查你的清单。","github.com/cljhadream/cleanup-claude\n打开 README → 下载技能 ZIP → 按说明检查","GitHub 搜索   cljhadream/cleanup-claude",6)]
fontpath='C:/Windows/Fonts/msyh.ttc'
def font(n): return ImageFont.truetype(fontpath,n)
logo=Image.open(root/'public/UI/logo/72_72.webp').convert('RGBA').resize((54,54))
def write(im,xy,t,n,color): ImageDraw.Draw(im).multiline_text(xy,t,font=font(n),fill=color,spacing=15)
for i,(ey,title,body,tag,duration) in enumerate(shots):
 im=Image.new('RGB',(720,1280),'#101923');d=ImageDraw.Draw(im)
 im.paste(logo,(56,70),logo);write(im,(124,74),'Gutast AI',29,'white')
 d.line((56,166,664,166),fill='#4b5964',width=2)
 write(im,(56,221),ey,32,'#ffaf76');write(im,(50,310),title,72,'white')
 d.rounded_rectangle((42,625,678,842),radius=22,fill='#20313d')
 write(im,(65,672),body,22 if i==2 else 26,'#f3f5f6')
 if i==1:
  write(im,(56,956),'cache/     →   候选',36,'#ffaf76')
  write(im,(56,1030),'projects/  →   保留',36,'#91c9be')
 elif i==4:
  d.rounded_rectangle((56,956,664,1054),radius=18,fill='#91c9be')
  write(im,(82,979),'在 GitHub 打开 cleanup-claude',32,'#101923')
 else: write(im,(56,1010),'cleanup-claude',39,'#91c9be')
 write(im,(56,1180),tag,24,'#c0cbd2')
 im.save(out/f'shot-{i+1}.png')
(out/'中文分镜.md').write_text('# Claude 清理工具 · 24 秒竖屏短片\n\n'+'\n\n'.join(f'{a}（{d} 秒）\n\n{b}。{c}' for a,b,c,_,d in shots),encoding='utf-8')
cmd=['ffmpeg','-hide_banner','-loglevel','error','-y','-f','rawvideo','-pix_fmt','rgb24','-s','720x1280','-r','24','-i','-','-f','lavfi','-i','aevalsrc=0.033*sin(2*PI*220*t)+0.02*sin(2*PI*330*t)+0.012*sin(2*PI*440*t)*(0.5+0.5*cos(2*PI*t/3)):s=44100:d=24','-af','afade=t=in:d=1,afade=t=out:st=22:d=2','-c:a','aac','-c:v','libx264','-preset','veryfast','-pix_fmt','yuv420p','-movflags','+faststart',str(out/'cleanup-opensource.mp4')]
p=subprocess.Popen(cmd,stdin=subprocess.PIPE)
for i,(*_,dur) in enumerate(shots):
 im=Image.open(out/f'shot-{i+1}.png')
 for j in range(dur*24):
  frame=im.copy();ImageDraw.Draw(frame).rectangle((56,1240,56+int(608*(j+1)/(dur*24)),1244),fill='#ffaf76')
  if i>0 and j<6: frame=Image.blend(Image.new('RGB',frame.size,'#101923'),frame,.5+j/12)
  p.stdin.write(frame.tobytes())
p.stdin.close();assert p.wait()==0
