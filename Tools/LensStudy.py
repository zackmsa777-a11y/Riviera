from pathlib import Path
import numpy as np, math, itertools
p=Path(__file__).resolve().parents[1]
model=p/'Local/Art/models'
parts=[]
for l in (p/'Content/Data/Assembly.txt').read_text().splitlines():
 name,group,surface,*pts=l.split('\t')
 if group not in ['Shell','Outer','Hub2','Hub3','Interior'] or surface in ['glass','lens']:continue
 data=np.fromfile(model/(name+'.rvm'),dtype='u4',count=1)[0]
 pts3=np.fromfile(model/(name+'.rvm'),dtype='f',offset=8,count=9*data).reshape(-1,9)[:,:3].astype(float)
 pts3+=np.array(pts[:3],float)
 parts.append(pts3*.01)
a=np.concatenate(parts)
def compact(m):
 x,y,z=m.T
 inds=[]
 for g in [x+y*4,x-y*4,x-2*z,x+3*z,x+2*abs(y),x-abs(y),-z,x,z]:
  inds.extend(np.argsort(g)[:5900:8])
 return m[np.unique(inds)]
a=compact(a)
x,y,z=a.T
def project(rad,h,a,fov,flat=1.,shift=0.):
 f=960/math.tan(fov*math.pi/360)
 c=math.cos(a);s=math.sin(a)
 def yp(x,z):
  z=z*flat+shift
  w=(x+rad)*c+(h-z)*s
  return 540+f*((h-z)*c-(x+rad)*s)/w
 w=(x+rad)*c+(h-z*flat-shift)*s
 yy=yp(x,z)
 return np.array([np.max(abs(y/w))*f,yy.min(),yy.max(),yp(-2.18,.65),540-f*math.tan(a),yp(7.7,.898),yp(7.7,.22)])
for pars in [(4.851,1.459,math.atan(.139),78.18),(5.81,1.508,math.atan(.122),62.15)]:
 print(pars,np.round(project(*pars),1))
target=np.array([386,473,935,722,379,500,600])
weight=np.array([.87,1.,1.,1.,.84,.12,.11])
def minimize(theta,axes):
 for loops in range(12):
  f=project(*theta)
  grad=[]
  for k in axes:
   tmp=theta.copy();tmp[k]+=.00001
   grad.append((project(*tmp)-f)*1.e5)
  diff=target-f
  arr=np.array(grad).T
  d=np.linalg.lstsq(arr*weight[:,None],diff*weight,rcond=.0001)[0]
  for k,v in zip(axes,d):theta[k]+=.723*v
  theta=np.clip(theta,[4.12,1.05,.061,57.,.868,-.02],[6.22,1.84,.192,86.,1.0,.04])
 print(np.round(theta,5),np.round(project(*theta),1))
for span in [[0,1,2,3],[0,1,2,3,4],[1,2,3],[1,2,3,4]]:
 minimize(np.array([4.851,1.459,math.atan(.139),78.18,1.,0.]),span)
