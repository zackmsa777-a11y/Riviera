"""Bake three periodic directional height derivatives for distant water. No input images."""
from pathlib import Path
import struct, numpy as np
base=Path(__file__).resolve().parents[1]
N=1024
y,x=np.meshgrid(np.fft.fftfreq(N)*N,np.fft.fftfreq(N)*N,indexing='ij')
rng=np.random.default_rng(9115)
def fourier(spread,freq,angle,cap):
    u=x*np.cos(angle)+y*np.sin(angle);v=-x*np.sin(angle)+y*np.cos(angle)
    k=np.sqrt((v/spread)**2+u**2)
    band=(k/freq)**1.5*np.exp(-k/(freq*1.6))*(1.-np.exp(-(k*.11)**2))
    amp=rng.normal(size=(N,N))+1j*rng.normal(size=(N,N))
    # Band-limit before the 2x2 mip filters take over.
    inv=np.fft.ifft2(band*amp/np.sqrt(1.+(k/cap)**6)).real
    return inv/np.std(inv)
a=fourier(.14,13.,.2,119.)
b=fourier(.31,20.,-.12,122.)
c=fourier(.191,6.,.023,80.)
rgb=np.clip(np.stack([a,b,c],axis=2)*34.+127.,0.,255.).astype(np.uint8)
with (base/'Local/Art/textures/SeaState.tga').open('wb') as f:
 f.write(struct.pack('<BBB5sHHHHBB',0,0,2,b'\0'*5,0,0,N,N,24,32))
 f.write(rgb[:,:,::-1].tobytes())
print('SeaState',rgb.shape,np.mean(rgb),np.std(rgb))

