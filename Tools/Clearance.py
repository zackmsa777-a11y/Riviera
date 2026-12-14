"""Project every solid roadside mesh back onto the 3D route to audit the swept clearance.
Coordinates and rotations are read from exactly the art files submitted to the UE importer.
"""
import numpy as np, math,sys,json
from pathlib import Path
p=Path(__file__).resolve().parents[1]
files=p/'Local'/'Art'/'models'
terrain=np.fromfile(p/'Content/Data/Terrain.bin',dtype='<f4').reshape(-1,7).astype(float)
road=terrain[:1601,:2]*.01
def axis(s):
 return np.pi*s/800.-.17*np.sin(np.pi*s/100.)+.263*(1.-np.cos(np.pi*s/200.))+.076*(1.-np.cos(np.pi*s/50.))
def project(points,s):
 x,y,z=points.T
 for i in range(5):
    s=np.mod(s,1600.)
    j=s.astype('int32')
    f=s-j
    a=axis(s)
    c,d=np.cos(a),np.sin(a)
    ox=x-road[j,0]-(road[j+1,0]-road[j,0])*f
    oy=y-road[j,1]-(road[j+1,1]-road[j,1])*f
    gap=oy*c-ox*d
    if i==4:break
    s=s+(ox*c+oy*d)/(1.-gap*(axis(s+.5)-axis(s-.5))).clip(.52,1.67)
 h=z-.01*(terrain[j,4]*(1.-f)+terrain[j+1,4]*f)-gap*(terrain[j,6]*(1.-f)+terrain[j+1,6]*f)
 return s,gap,h
def query(xyz):
 n=np.argmin(np.sum((road[:1600:8]-xyz[:2])**2,axis=1))
 return n*8.
def rot(q):
 x,y,z,w=q
 return np.array([[1-2*y*y-2*z*z,2*x*y-2*z*w,2*x*z+2*y*w],[2*x*y+2*z*w,1-2*x*x-2*z*z,2*z*y-2*x*w],[2*x*z-2*y*w,2*y*z+2*x*w,1-2*x*x-2*y*y]])
def clear(group,all=False):
 src=files/('Detail_'+group+'.rvm')
 n=int(np.fromfile(src,dtype='<u4',count=1)[0])
 v=.01*np.fromfile(src,dtype='<f4',offset=8,count=n*9).reshape(-1,9)[:,:3].astype(float)
 a=np.fromfile(src.with_suffix('.rix'),dtype='<f4').reshape(-1,11).astype(float)
 result=[]
 for idx,row in enumerate(a):
    v0=row[:3]*.01
    guess=query(v0)
    at=v0+v*row[7:10]@rot(row[3:7]).T
    valid=np.where((at[:,2]>v0[2]-30)&(at[:,2]<v0[2]+27))[0]
    points=at[valid]
    s,gap,h=project(points,guess)
    ok=(h>.076)&(h<1.288)
    if ok.sum()==0:continue
    d=np.where(ok,np.abs(gap),128.)
    j=d.argmin()
    result.append((float(d[j]),idx,float(s[j]),float(gap[j]),float(h[j])))
 if result:
    checks=[q for q in result if q[0]<8.093]
    worst=min(result)
    print("%s   %d/%d   %.3fm   station %.1f  edge %+.3f  height %.2f "%(group,len(checks),len(a),worst[0],worst[2],worst[3],worst[4]))
    return result
 return []
if __name__=='__main__':
 default=['Ledge0','Ledge1','Ledge2','Ledge3','Ochre','Slabs','Shale','Lime','Scarp','Carob1','Carob2','ArchLamp','Trunk1','Trunk2','Sill','rock','cliff1','cliff2','cliff3','cliff4','cliff5','p0','p1','treeBase','rail','granite','brace']
 report={}
 for g in (sys.argv[1:] or default):
    if not (files/('Detail_'+g+'.rix')).exists():continue
    report[g]=clear(g)
 (p/'Testing'/'clearance.json').write_text(json.dumps(report))
