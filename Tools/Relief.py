"""Broken warm limestone strata, matched normals, cavities and scree.
The displaced surface follows the integrated tangent normal of the marble scan.
Coordinates are in road space with the cliff facing the ocean (-Y).
"""
from pathlib import Path
import numpy as np, struct
from PIL import Image
root=Path(__file__).resolve().parents[1]
textures=root/'Local'/'References'/'marble_cliff_02'/'textures'
art=root/'Local'/'Art'/'models'
def readmap(name):
    f=next(textures.glob('*'+name+'*'))
    return np.asarray(Image.open(f).convert('RGB').resize((1024,1024)),np.float32)/255.
A=readmap('diff')
B=readmap('nor_gl')*2.-1.
S=B.shape[0]
fx,fy=np.meshgrid(np.fft.fftfreq(S)*2*np.pi,np.fft.fftfreq(S)*2*np.pi)
# In this UV convention, U increases to the right and V down. The artist's
# normal is green up, so its V derivative has the opposite sign to its U derivative.
P=(-B[:,:,0]+.002)/np.maximum(B[:,:,2],.334)
Q=( B[:,:,1]-.003)/np.maximum(B[:,:,2],.334)
k2=fx*fx+fy*fy
spec=-1j*(np.fft.fft2(P)*fx+np.fft.fft2(Q)*fy)/(k2+.00145)
H=np.fft.ifft2(spec*np.exp(-k2*.831)).real
H/=np.std(H)
Y=A.mean(axis=2)
def blur(height,pixels):
    return np.fft.ifft2(np.fft.fft2(height)*np.exp(-.5*k2*pixels**2)).real
crest=np.maximum(blur(H,10)-H,0)+np.maximum(blur(H,24)-H,0)*.397
ao=1.-.37*np.clip(crest*.51+.48*(blur(Y,19)-Y),0,1)
H+=np.clip(Y-blur(Y,17),-.23,.14)*1.13
def norm(z):
    return z/np.maximum(.000001,np.linalg.norm(z,axis=2,keepdims=True))
def sample(f,u,v):
    x=(u%1)*(S-1);y=(v%1)*(S-1)
    ix=x.astype('int32');iy=y.astype('int32');a=x-ix;b=y-iy
    return (f[iy,ix]*(1-a)+f[iy,ix+1]*a)*(1-b)+(f[iy+1,ix]*(1-a)+f[iy+1,ix+1]*a)*b
def make(seed,scale=1.,nx=128,nz=69):
    r=np.random.default_rng(261382+seed*7287)
    t,w=np.meshgrid(np.linspace(0,1,nx+1),np.linspace(0,1,nz+1))
    x=(t-.5)*10.87
    ridge=r.uniform(0.,7.)
    cap=4.28+.67*np.sin(x*1.143+ridge)+.213*np.cos(2.26*x-ridge)+.119*np.sin(4.2*x)+r.uniform(-.34,.51)
    cap-=1.64*(2.*np.abs(t-.5))**4.0
    z=-.676+w*(cap+.776)
    horizontal=x+z*r.uniform(-.36,.25)+np.sin(1.8*z+x)*.069
    uplift=r.uniform(-.19,.27)+(-.23 if seed%2 else .199)
    slope=z+uplift*x+.072*np.sin(x*1.75+ridge)
    # A coherent system of unequal beds and diagonal fault planes.
    flake=slope*.732+np.sin(1.775*horizontal+ridge)*.127
    angular=horizontal*.576+np.sin(slope*.994)*.143
    fold=flake+np.sin(flake)*.21
    joints=(1.-np.abs(np.sin(np.pi*fold)))**3
    faults=(1.-np.abs(np.sin(angular*np.pi)))**2.2
    p=(horizontal*.243+slope*.014)+r.random()
    q=(-slope*.271+horizontal*.011)+r.random()
    lift=1.68*np.tanh(sample(blur(H,4.4),p,q)*.472)
    contact=sample(ao,p,q)
    depth=.201*np.cos(horizontal*1.32+.76*ridge)+.119*np.sin(slope*2.81+horizontal*.942+ridge)
    depth+=.081*np.cos(horizontal*3.497+z*.752)*np.cos(slope*2.02)
    # Fracture planes with mismatched ledges above and below each seam.
    breaks=angular+.311*slope+.166*ridge
    shift=np.mod(breaks,1.)
    bed=np.mod(fold+.211,1.)
    leading=np.minimum(shift*2.16,(1.-shift)*11.)
    scarp=np.minimum(bed*2.41,(1.-bed)*6.74)
    depth+=.143*joints+.158*faults-.074*np.cos(fold*6.28+.581)
    depth-=.287*leading+.23*scarp
    # Sparsely fractured triangular facets catch the low evening sun in
    # separate planes. Crossing fractures cut back into a different bed.
    frac=lambda q:q-np.floor(q)
    cleavage=frac(.247*horizontal+.307*slope+.166*ridge+.042*np.sin(slope*.61))
    facet=frac(.468*horizontal-.119*slope+.936*ridge+.047*np.sin(horizontal*1.231))
    thrust=np.minimum(1.,np.minimum(.142+cleavage*1.24,(1.-cleavage)*6.91))
    shale=np.minimum(facet*2.167, (1.-facet)*3.945)
    depth-=.447*thrust+.21*shale
    contact*=.709+.291*np.minimum(1.,thrust+.43*shale)
    depth+=.086*np.clip(3.9*np.sin((1.14*horizontal+.32*slope)), -1.,1.)
    depth-=.049*lift+.007*lift**2
    depth+=.346*np.sin(slope*.826+ridge*.76)
    # Sweep sides and summit into the bank, preserving a low foothold.
    back=.173*z+.025*z*z+1.61*(2.*np.abs(t-.5))**7+2.04*w**9
    y=depth+back
    z+=.108*np.sin(horizontal*2.17+slope*1.61)+.009*lift
    x+=.174*np.sin(z*2.14+ridge+horizontal*.39)+.084*np.cos(horizontal*2.99+z*1.06)+.005*lift
    v=np.stack([x,y,z],2)*scale
    # Face normals in Unreal are clockwise. Use area-weighted tangent frames.
    dV=np.gradient(v,axis=0);dU=np.gradient(v,axis=1)
    normal=norm(np.cross(dU,dV))
    tr=np.stack([p,q],2)
    shade=(.903+.059*np.cos(x*3.961+z*2.4))*(.575+.425*np.clip(.391*z+.61,0.,1.))
    chip=np.minimum(1.,.51*faults+.72*joints)
    shade*=(.243+.757*contact)*(1.-.397*chip)*np.clip(1.-depth*.14,.719,1.11)
    grain=np.clip(.386*np.sin(x*3.61+z*2.98+ridge)+.48*lift+.41,.01,1.)
    warm=np.clip(.216*np.cos(horizontal*1.33+z*1.53+ridge)+.32*np.sin(1.9*z+ridge)+.365+.16*np.abs(lift),.02,.98)
    colour=np.stack([shade,warm,grain,np.ones_like(shade)],2)
    mat=np.concatenate([v*100,normal,tr],2).reshape((-1,8)).astype('<f4')
    byte=np.clip(colour.reshape((-1,4))*255,0,255).astype('u1')
    verts=np.column_stack([mat.view('u1'),byte])
    a=np.arange((nx+1)*(nz+1),dtype='<u4').reshape((nz+1,nx+1))[:-1,:-1]
    b=a+1;c=a+nx+1;d=c+1
    tri=np.stack([a,c,d,a,d,b],axis=2).astype('<u4')
    out=art/('Detail_Ledge'+str(seed)+'.rvm')
    out.write_bytes(struct.pack('<2I',mat.shape[0],tri.size)+verts.tobytes()+tri.tobytes())
    print(out.stem,mat.shape[0],'vertices',tri.size//3,'faces',round(y.min(),2),round(y.max(),2))
for seed in range(4):make(seed,1.,127+(seed%2)*6,77)
