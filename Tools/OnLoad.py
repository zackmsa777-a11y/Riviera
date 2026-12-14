"""Crank-synchronous loops derived from a CC0 dynamometer recording.
Each 200-sample period spans an engine order, its positive real peak at 0.
This preserves the changing resonance and harmonics while we sweep the revs.
"""
from pathlib import Path
import subprocess, numpy as np, struct
root=Path(__file__).resolve().parents[1]
files=root/'Local/References/Impact'
def read(name):
 data=subprocess.check_output(['ffmpeg','-nostdin','-v','error','-i',str(files/(name+('.ogg' if name.startswith('impact') else '.mp3'))),'-ac','1','-ar','48000','-f','f32le','-'])
 return np.frombuffer(data,np.float32).astype(np.float64)
def window(x,lo=43,hi=16800):
 f=np.maximum(.001,np.fft.rfftfreq(len(x),1./48000.))
 k=1/np.sqrt((1.+(lo/f)**6)*(1.+(f/hi)**10))
 return np.fft.irfft(np.fft.rfft(x)*k,n=len(x))
def envelope(x,start=0.,end=12.,lo=43,hi=15800,attack=.009,release=.076):
 x=window(x[int(start*48000):int(end*48000)],lo,hi)
 n=int(attack*48000);x[:n]*=np.sin(np.linspace(0,np.pi/2,n))**2
 n=min(int(release*48000),len(x)//2);x[-n:]*=np.cos(np.linspace(0,np.pi/2,n))**2
 return x*(.918/np.max(abs(x)))
dyno=read('editboy23496171')
def stable(ts,freq):
 t0=ts[0];t1=ts[-1];x=dyno[round(t0*48000):round(t1*48000)]
 n=len(x);length=1<<int(np.ceil(np.log2(n+2048)))
 lines=np.arange(n)
 phi=np.cumsum(np.interp(lines/48000+t0,ts,freq)/48000.)
 base=np.fft.fft(x*np.exp(-2.j*np.pi*phi),n=length)
 # Smooth out higher orders in the rotating frame, then follow the measured phase.
 z=np.fft.fftfreq(length,1./48000.)
 carrier=np.fft.ifft(base/(1+(np.abs(z)/13.5)**8))[:n]
 angle=phi+np.unwrap(np.angle(carrier))/(2*np.pi)
 # Regions where a beat masks the fundamental can otherwise jump out of order.
 delta=np.diff(angle);ref=np.diff(phi)
 angle=angle[0]+np.r_[0.,np.cumsum(np.clip(delta,.83*ref,1.164*ref))]
 print(f'{t0:.2f} to {t1:.2f} s, {angle[-1]-angle[0]:.1f} cycles, mean tracking error {np.std((delta/ref-1)*100):.2f}%')
 first=int(np.ceil(angle[0]+7.));last=int(angle[-1]-7.)
 order=np.arange((last-first)*200)/200+first
 frozen=np.interp(order,angle,x)
 # Lower the narrow fundamental to bring out the mechanical / intake harmonics.
 f=np.fft.rfftfreq(len(frozen),1./48000.)
 balance=.78+.55*(1+np.tanh((f-1500.)/522.))-.29*np.exp(-((f-240.)/20.)**2)
 wave=window(np.fft.irfft(np.fft.rfft(frozen)*balance,n=len(frozen)),65.,12020.)
 measured=np.clip(np.mean(wave.reshape((-1,200))**2,axis=-1),.002,1.)
 shape=np.convolve(np.pad(measured,9,mode='reflect'),np.ones(19)/19,'valid')
 wave*=.211/np.sqrt(np.interp(np.arange(len(wave))/200,np.arange(len(shape)),shape))
 span=32*200
 tail=wave[span:].copy()
 tail[-span:]+=np.sin(np.linspace(0,np.pi/2,span))**2*(wave[:span]-tail[-span:])
 assert np.isfinite(tail).all() and len(tail)%200==0
 return np.clip(tail,-.98,.98)
add=[
 envelope(read('magnuswaker530075'),.012,1.16,83,9330),
 envelope(read('Rvgerxini488901'),.024,1.932,42,7580),
 stable([12.16,13.8,15.,16.6],[162,167.5,172,176]),
 stable([16.6,17.5,18.3,19.75],[176,179,181,196]),
 stable([18.95,19.76,20.5,21.62],[186,196,210,238]),
 stable([21.26,21.75,22.25,22.75,23.405],[228,242,262,283,326]),
 stable([23.1,23.5,24.,24.5,24.8,25.45],[307,336,360,386,395,415]),
 envelope(dyno,25.41,26.14,2910,14660,.026,.176),
 envelope(read('impactPlate_heavy_003'),0.,.596,61,7651,.0034,.093),
 envelope(read('impactMetal_heavy_004'),0.,.36,70,7344,.0015,.069)
]
path=root/'Content/Data/Motor.rpm'
old=path.read_bytes();offset=20+sum(struct.unpack_from('<5i',old))*2
assert old[offset:offset+4]==b'RV3S'
offset+=4
for i in range(14):offset+=4+2*struct.unpack_from('<i',old,offset)[0]
out=bytearray(old[:offset])+b'RV4S'
for a in add:
 out+=struct.pack('<i',len(a))
 out+=np.rint(a*32766.).astype('<i2').tobytes()
print(len(out),'bytes',[len(q) for q in add])
path.write_bytes(out)

