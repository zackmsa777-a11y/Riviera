"""Rubber emboss masks for the tread shader, with taper and rim witness marks."""
from pathlib import Path
import numpy as np
from PIL import Image,ImageDraw,ImageFont,ImageFilter
from os import environ
root=Path(__file__).resolve().parents[1]
out=root/'Local'/'Art'/'Sidewall.png'
size=4096,128
fontFile=Path(environ['WINDIR'])/'Fonts'/'bahnschrift.ttf'
def mask(rear):
 ink=Image.new('L',size);g=ImageDraw.Draw(ink)
 def put(text,cx,cy,height,width,slant=0):
  f=ImageFont.truetype(str(fontFile),104)
  try:f.set_variation_by_name("Bold")
  except Exception:pass
  x,y,u,v=f.getbbox(text)
  body=Image.new('L',(u-x,v-y));ImageDraw.Draw(body).text((-x,-y),text,font=f,fill=255)
  body=body.resize((width,height),Image.Resampling.LANCZOS)
  if slant:
   body=body.transform((width+64,height),Image.Transform.AFFINE,(1,slant,-16,0,1,0),Image.Resampling.BICUBIC)
  ink.paste(body,(cx-body.width//2,cy-height//2))
 for x in [1024,3072]:
  put("R I V I E R A",x,62,57,582,.277)
  for s in [-1,1]:
   for j in range(3):
    a=x+s*(332+j*21)
    g.polygon([(a,38),(a+12,38),(a-1,89),(a-13,89)],fill=255)
 put("355/25 ZR 21    (107Y)" if rear else "285/30 ZR 20    (99Y)",2051,57,42,572)
 put("S P O R T",364,63,48,396,.275)
 put("PILOTE",3729,62,45,315,.195)
 for xx in [1574,2513,3959,88]:
  g.rounded_rectangle((xx-84,40,xx+89,87),10,outline=239,width=4)
  put('R 16',xx,64,27,118,.18)
 for j in [3,8,118,122]:g.line((0,j,4095,j),fill=128,width=2)
 for j in range(153):
  x=int(j*4096/153.)
  g.line((x+2,102,x+11,116),fill=169,width=2)
 for j in range(9):
  g.polygon([(2736+j*12,43),(2743+j*12,43),(2731+j*12,91),(2724+j*12,91)],fill=192)
 full=np.array(ink.filter(ImageFilter.GaussianBlur(1.44)),float)/255
 # Store height, top-left bevel and valley occlusion independently in sRGB.
 d=np.roll(full,(-3,-2),(0,1))-np.roll(full,(3,2),(0,1))
 return np.uint8(255*np.clip(np.stack([full,np.maximum(d,0),np.maximum(-d,0)],axis=2)**.455,0.,1.))
a=np.concatenate([mask(False),mask(True)])
Image.fromarray(a).save(out)
print(out)
