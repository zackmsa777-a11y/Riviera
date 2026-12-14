"""Verify Unreal fixed-step footage against the same drive's numerical inputs."""
from pathlib import Path
import sys,csv,json,subprocess
import numpy as np
p=Path(__file__).resolve().parents[1]
work=p/'Testing'
name=sys.argv[1]
media=p/'Gallery'/((sys.argv[2] if len(sys.argv)>2 else name)+'.mp4')
def read(cmd):
 return subprocess.check_output(cmd,stderr=subprocess.PIPE)
def rows(file):
 with open(work/(file+'.csv'),encoding='utf-8-sig') as f:return [{k:float(v) for k,v in r.items()} for r in csv.DictReader(f)]
game=rows(name)
n=len(game)
assert n in [1200,1800]
impact=n==1200
tunnel=game[0]['s']>1200. and n==1800
target=rows('Impact' if impact else 'Tunnel' if tunnel else 'Movie')
assert len(target)==n
delta={}
for i,(a,b) in enumerate(zip(game,target)):
 assert a['videoFrame']==i and a['gameFrame']==game[0]['gameFrame']+i
 for one,two in [('speed','speed'),('gear','gear'),('s','s'),('throttle','gas'),('steering','turn'),('offset','lane'),('rpm','rpm'),('hand','hand'),('slip','slip'),('damage','damage'),('angle','camera'),('night','night')]:
  delta[one]=max(delta.get(one,0.),abs(a[one]-b[two]))
print('Game state and independent 180 Hz simulation | maximum delta', {k:round(v,5) for k,v in delta.items()})
assert delta['gear']==0. and delta['s']<.03 and delta['speed']<.02 and delta['rpm']<1.1
assert delta['throttle']<.006 and delta['steering']<.00061 and delta['hand']==0. and delta['slip']<.01 and delta['offset']<.008
assert delta['damage']<.002 and delta['angle']==0 and delta['night']==0
print('Travelled %.1f m, peak %.2f km/h, contacts %d, longest drift %.2f m, maximum slip %.2f deg'%((game[-1]['s']-game[0]['s'])%1600.,max(r['speed'] for r in game),target[-1]['hits'],max(k['drift'] for k in target),max(abs(a['slip']) for a in game)))
assert (target[-1]['hits']>1 and max(a['damage'] for a in game)>.3) if impact else (target[-1]['hits']==0 and max(a['damage'] for a in game)==0.)
# Verify stream duration, frame cadence and matching packet timestamps.
file=json.loads(read(['ffprobe','-v','error','-show_streams','-show_format','-of','json',str(media)]))
video,audio=[next(t for t in file['streams'] if t['codec_type']==k) for k in ('video','audio')]
print('File',media.name,video['codec_name'],video['width'],video['height'],video['avg_frame_rate'],video['nb_frames'],audio['codec_name'],audio['channels'],audio['sample_rate'],file['format']['duration'])
assert abs(float(file['format']['duration'])-n/60)<.001
assert int(video['nb_frames'])==n and video['avg_frame_rate']=='60/1'
assert int(audio['channels'])==2 and int(audio['sample_rate'])==48000
for t in [video,audio]: assert abs(float(t['duration'])-n/60)<.002 and abs(float(t['start_time']))<.0001
packets=read(['ffprobe','-v','error','-select_streams','v:0','-show_entries','packet=pts_time','-of','csv=p=0',str(media)])
pts=np.sort(np.array(packets.splitlines(),float))
assert len(pts)==n and np.max(abs(pts-np.arange(n)/60))<1.e-5
base=['ffmpeg','-nostdin','-v','error','-xerror','-i',str(media)]
pcm=np.frombuffer(read(base+['-vn','-ac','2','-ar','48000','-f','s16le','-']),np.int16).reshape(-1,2)
ref=np.fromfile(work/(name+'.pcm'),dtype=np.int16).reshape(-1,2)
assert len(pcm)>=len(ref)==n*800
pcm=pcm[:len(ref)]
levels=pcm.astype(float)/32768.
rms=20*np.log10(np.sqrt(np.mean(levels**2)))
gain=20*np.log10(abs(levels).max())
blocks=levels.reshape(-1,4800,2)
floor=20*np.log10(np.sqrt(np.mean(blocks**2,axis=(1,2))).min()+1.e-9)
corr=np.corrcoef(pcm.reshape(-1),ref.reshape(-1))[0,1]
print('Audio peak %.2f dBFS | RMS %.2f dBFS | quietest 100 ms %.2f dBFS | zero-lag correlation to direct stereo %.5f'%(gain,rms,floor,corr))
assert corr>.955 and floor>-70. and rms>-35 and gain<0.
pixels=read(base+['-an','-vf','scale=144:81:flags=bilinear,format=gray','-f','rawvideo','-'])
video=np.frombuffer(pixels,np.uint8).reshape(-1,81*144)
assert len(video)==n
jumps=np.mean(abs(np.diff(video.astype('int16'),axis=0)),axis=1)
brightness=np.mean(video,axis=1)
print('Decoded %d frames, 0 timing gaps | mean image level %.1f to %.1f | exact repeated thumbnails %d | largest change before %d'%(len(video),brightness.min(),brightness.max(),sum(jumps==0),jumps.argmax()+1))
assert brightness.min()>4. and brightness.max()<244. and not np.any(jumps==0)
print('PASS')

