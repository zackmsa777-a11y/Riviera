"""Build optional high-load, induction and overrun stems from CC0 field recordings.
The existing five legacy loops stay byte-for-byte intact. Run with ffmpeg and numpy.
"""
from pathlib import Path
import subprocess, numpy as np, struct
root=Path(__file__).resolve().parents[1]
src=root/'Local/References/Performance-Sound.mp3'
proc=subprocess.run(['ffmpeg','-v','error','-nostdin','-i',str(src),'-ac','1','-ar','48000','-f','f32le','-'],capture_output=True,check=True)
audio=np.frombuffer(proc.stdout,np.float32).astype(np.float64)
fs=48000
def clip(a,b):
 return np.copy(audio[round(a*fs):round(b*fs)])
def bandpass(v,lo,hi,squeeze=0):
 # Smooth Butterworth-style magnitude response with zero phase.
 freq=np.maximum(.001,np.fft.rfftfreq(len(v),1/fs))
 k=(1.+(lo/freq)**6)**-.5*(1.+(freq/hi)**8)**-.5
 k*=1.+squeeze*.5*(1.+np.tanh((freq-730.)/405.))
 return np.fft.irfft(np.fft.rfft(v)*k,n=len(v))
def engine(t0,t1,startfreq,stopfreq,target,cut=30,treble=1.):
 # Take speed out of the rev and make it a function of simulated crank speed.
 # Dominant engine order is tracked inside a narrow moving window.
 step=.019
 ts=np.arange(t0-.038,t1+.049,step)
 f=np.interp(ts,[t0,t1],[startfreq,stopfreq])
 out=[]
 for t,hz in zip(ts,f):
  v=clip(t-.056,t+.056)
  x=np.abs(np.fft.rfft(v*np.hanning(len(v)),n=fs))
  a=round(hz)-13;b=round(hz)+14
  index=np.arange(a,b,dtype='float')
  y=x[a:b]**3*np.exp(-((index-hz)/14.)**2)
  out.append(np.sum(index*y)/np.sum(y))
 freq=np.convolve(np.pad(out,(2,2),mode='edge'),[.0625,.25,.375,.25,.0625],mode='valid')
 v=bandpass(clip(t0,t1),cut,9650,treble)
 # Slow amplitude response from the microphones should not follow the playback loop.
 scale=abs(v)
 kernel=np.ones(5688)/5688
 rms=(np.convolve(np.pad(scale,(2843,2844),mode='reflect')**2,kernel,'valid')+.001)**.44
 v/=rms
 tau=np.arange(len(v))
 pos=np.cumsum(np.interp(tau/fs+t0,ts,freq))/target
 return np.interp(np.arange(round(pos[-1])),pos,v)
def fade(v,sec,attack=.004):
 n=min(int(fs*sec),len(v)//2)
 a=int(fs*attack)
 v[-n:]*=np.cos(np.linspace(0,np.pi/2,n))**2
 v[:a]*=np.sin(np.linspace(0,np.pi/2,a))**2
 return v
def loop(x,seconds=.085,hunt=.03):
 n=round(fs*seconds)
 # Crossfade adjacent periods where the waveforms agree.
 a=x[:n]
 out=np.convolve(x[-n-round(fs*hunt):],a[::-1],'valid')
 i=len(x)-len(out)+1+np.argmax(out)
 t=np.linspace(0,1,n)
 b=x[n:i].copy();b[-n:]=b[-n:]*np.cos(t*np.pi/2)**2+a*np.sin(t*np.pi/2)**2
 return b
def level(x,rms):
 return x*(rms/(np.mean(x**2)**.5+.00001))
def pop(t,dur,lo,hi,tail):
 x=clip(t-.005,t+dur)
 x=bandpass(x,lo,hi,.015)
 x=fade(x,tail,.0032)
 return x*(.899/max(.001,np.abs(x).max()))
# Engine acceleration, induction, burring idle, valved exhaust transients and smaller ticks.
stems=[
 level(loop(engine(42.17,43.36,99,158,137,36,2.31),.188,.038),.26),
 level(loop(engine(45.06,46.10,111,140,135,94,1.23),.174,.045),.221),
 level(loop(bandpass(clip(.012,.997),41,8400,.413),.112),.23),
 pop(31.301,.23,132,7500,.148),
 pop(34.522,.162,187,8120,.115),
 pop(34.737,.162,152,7360,.122),
 pop(39.121,.21,92,4510,.112),
 pop(27.543,.156,66,6300,.083),
 pop(26.853,.146,99,5820,.063),
 pop(27.749,.205,109,5100,.088)]
# Crash transients are mixed by velocity, barrier material and impact direction.
def impact(stem,start,seconds,low,high,level1):
 path=root/'Local/References/Impact'/stem
 args=['ffmpeg','-nostdin','-v','error','-i',str(path),'-ac','1','-ar','48000','-f','f32le','-']
 signal=np.frombuffer(subprocess.check_output(args),np.float32).astype(np.float64)
 signal=signal[round(start*fs):round((start+seconds)*fs)]
 signal=fade(signal,min(.21,seconds*.3),.002)
 signal=bandpass(signal,low,high)
 peak=max(.001,float(np.abs(signal).max()))
 return signal*(level1/peak)
stems.extend([
 impact('impactPlate_heavy_001.ogg',0.,.348,36,4920.,.863),
 impact('impactMetal_medium_002.ogg',0.,.212,71,6940.,.83),
 impact('squareal237375.mp3',.421,1.987,46,11230.,.981),
 impact('magnuswaker592388.mp3',.007,1.459,105,10830.,.951)])
path=root/'Content/Data/Motor.rpm'
old=path.read_bytes()
size=20+sum(struct.unpack_from('<5i',old))*2
data=bytearray(old[:size])
data+=b'RV3S'
for v in stems:
 v=np.clip(v,-.997,.997)
 data+=struct.pack('<i',len(v))
 data+=np.int16(np.rint(v*32767.)).tobytes()
path.write_bytes(data)
print('Engine bank size',len(data),'samples per stem',[len(x) for x in stems])

