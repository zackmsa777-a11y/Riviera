"""Extract selected frames from an encoded Unreal take, with a compact QA contact sheet."""
from pathlib import Path
from PIL import Image, ImageDraw, ImageFont
import sys,subprocess
p=Path(__file__).resolve().parents[1]
g=p/'Gallery'
out=p/'Local'/'History'/sys.argv[1]
out.mkdir(exist_ok=True,parents=True)
line=[0,18,64,72,76,81,93,153,212,252,270,282,298,311,319,328,337,348,354,382,408,437,459,493,516,543,582,608,638,678,702,703,705,708,712,719,740,787,822,873,915,967,992,1012,1038,1067,1093,1127,1132,1147,1174,1224,1301,1361,1413,1460,1475,1487,1498,1506,1525,1552,1583,1612,1643,1690,1724,1799]
impact=[0,76,135,164,171,172,175,178,182,193,213,266,318,386,508,629,647,673,746,777,797,815,831,837,840,841,842,845,849,852,857,862,873,880,890,899,900,906,915,926,938,949,958,982,994,996,1009,1031,1059,1101,1138,1166,1190,1199]
sun=[0,18,45,82,120,158,195,227,265,302,339,360,374,386,397,409,437,457,468,480,493,498,502,505,508,514,523,533,547,575,601,621,645,662,685,723,741,763,777,791,800,819,831,866,921,1028,1131,1260,1375,1425,1542,1639,1734,1799]
for name,tag,indices in [(sys.argv[2],'LineCheck',line),(sys.argv[3],'ImpactCheck',impact),(sys.argv[4] if len(sys.argv)>4 else '-','TunnelCheck',sun)]:
 if name=='-':continue
 expr='+'.join('eq(n\\,%d)'%i for i in indices)
 subprocess.run(['ffmpeg','-nostdin','-y','-v','error','-threads','4','-i',str(g/(name+'.mp4')),'-vf','select='+expr,'-fps_mode','passthrough','-compression_level','2','-threads','4','-start_number','0',str(out/('tmp'+tag+'%03d.png'))],check=True)
 count,cols,w,h=18,3,480,270
 for j,i in enumerate(indices):
  dst=out/(tag+'_%04d.png'%i)
  (out/('tmp'+tag+'%03d.png'%j)).replace(dst)
  if not j%count:sheet=Image.new('RGB',(cols*w,(h+20)*((min(len(indices)-j,count)+cols-1)//cols)),(14,14,15))
  x,y=(j%cols)*w,((j%count)//cols)*(h+20)
  with Image.open(dst) as im:sheet.paste(im.resize((w,h),Image.Resampling.LANCZOS),(x,y))
  ImageDraw.Draw(sheet).text((x+6,y+h+2),'%04d     %.3fs'%(i,i/60),fill=(237,238,239),font=ImageFont.truetype("consola.ttf",14))
  if (j+1)%count==0 or j+1==len(indices):sheet.save(out/(tag+'_Board%d.jpg'%(j//count+1)),quality=94)
 print(len(indices),name,'frames to',out)
