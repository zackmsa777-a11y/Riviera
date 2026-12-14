"""Create latitude-longitude HDR lighting sources from rendered six-face survey data."""
import math
from pathlib import Path
import numpy as np
base=Path(__file__).resolve().parents[1]
folder=base/'Local/Art/textures'
def hdr(path,rgb):
    # RGBE, with flat scanlines. Unreal's importer reads both RGBE and adaptive RLE.
    low,exp=np.frexp(np.maximum(rgb.max(axis=2),1.e-7))
    v=np.floor(rgb*np.exp2(8.-exp.astype(float))[:,:,None])
    rgbe=np.dstack([np.minimum(255.,v),128.+exp]).astype(np.uint8)
    H,W=rgbe.shape[:2]
    with open(path,'wb') as f:
        f.write(('#?RADIANCE\nFORMAT=32-bit_rle_rgbe\n\n-Y %d +X %d\n'%(H,W)).encode('ascii'))
        for row in rgbe:
            f.write(bytes([2,2,W>>8,W&255]))
            for c in range(4):
                for k in range(0,W,127):
                    packet=row[k:k+127,c].tobytes();f.write(bytes([len(packet)])+packet)
def decode(f,idx):
    n=round(math.sqrt(f.stat().st_size/(200*6*4)))
    raster=np.memmap(f,mode='r',shape=(200,n*2,n*3,4),dtype=np.uint8)[idx].astype(np.float32)/255.
    if f.suffix=='.light':
        hdr=np.exp2(raster[:,:,[2,1,0]]*10.)/32.-1./32.
    else:
        srgb=raster[:,:,[2,1,0]]
        hdr=np.where(srgb<.04045,srgb/12.92,((srgb+.055)/1.055)**2.4)*raster[:,:,3:]*18.
    return hdr
def cubemap(f):
    # Use three captures at the front of the lap, with the first lighting the visible face.
    atlas=decode(f,0)*.72+decode(f,2)*.175+decode(f,5)*.105
    n=atlas.shape[0]//2
    az,po=np.meshgrid(((np.arange(1024)+.5)/512.-1.)*np.pi,(np.arange(512)+.5)/512.*np.pi)
    x,y,z=np.sin(az)*np.sin(po),-np.cos(az)*np.sin(po),np.cos(po)
    axis=np.argmax(np.abs(np.stack([x,y,z])),axis=0)
    face=axis*2+(np.choose(axis,[x,y,z])<0)
    u=np.choose(axis,[y*np.sign(x),-x*np.sign(y),y])
    v=np.choose(axis,[-z,-z,x*np.sign(z)])
    m=np.max(np.abs(np.stack([x,y,z])),axis=0)
    a=(u/m*.48158+.5+face%3)*n-.5;b=(v/m*.48158+.5+face//3)*n-.5
    i=a.astype(int);j=b.astype(int)
    u=(a-i)[...,None];v=(b-j)[...,None]
    return (atlas[j,i]*(1.-u)+atlas[j,i+1]*u)*(1.-v)+(atlas[j+1,i]*(1.-u)+atlas[j+1,i+1]*u)*v
for src,dest in [('Sole','Ciel'),('Luna','Minuit')]:
    folder1=base/'Content/Data'
    path=folder1/(src+'.light')
    if not path.is_file():path=folder1/(src+'.rgbm')
    a=cubemap(path)
    # Solve the ambient field with a fixed irradiance budget. Without
    # this step the sky captured on one bake brightens the following bake.
    # Limit tiny lamp peaks separately from the broad diffuse component.
    target=np.array([.186,.185,.221] if src=='Sole' else [.0169,.0181,.0254])
    mask=np.sin((np.arange(a.shape[0])+.5)/a.shape[0]*math.pi)[:,None,None]
    measure=np.mean(a*mask,axis=(0,1))/mask.mean()
    proper=target/np.maximum(.00001,measure)
    a=np.maximum(.0,a*proper)
    if src=='Luna':
        # Smoothly recover the individual white glints of the luminaires.
        spikes=np.clip(np.max(a,axis=2,keepdims=True)-.374,0.,1.)
        a+=spikes*spikes*np.array([1.46,1.097,.796])
    print(path.name,dest,'radiance',measure,'correction',proper,'mean',np.mean(a,axis=(0,1)),'peak',a.max())
    hdr(folder/(dest+'.hdr'),a)

