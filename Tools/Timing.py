"""Inspect game-thread timing and the raw stereo stream rendered by Unreal's procedural sound callback."""
from pathlib import Path
import sys,csv,statistics
import numpy as np
data=Path(__file__).resolve().parents[1]/'Testing'
def report(name):
 with open(data/(name+'.csv'),encoding='utf-8-sig') as f:
  rows=[{k:float(v) for k,v in row.items()} for row in csv.DictReader(f)]
 print(name,'lap',rows[-1]['lapS'],'contacts',int(rows[-1]['hits']),'frames',len(rows))
 for label,items in [('total',rows),('day',[r for r in rows if not r['night']]),('night',[r for r in rows if r['night']])]:
  if not items:continue
  ms=sorted(r['ms'] for r in items)
  print('%s mean %.2f fps, p95 %.2f ms, p99 %.2f ms, max %.2f ms, >33ms %d, mean scale %.1f%%'%(label,1000/statistics.mean(ms),ms[int(len(ms)*.95)],ms[int(len(ms)*.99)],ms[-1],sum(v>33.3 for v in ms),statistics.mean(r['scale'] for r in items)))
 print('Slow frames',[(int(r['frame']),round(r['ms'],2),int(r['s'])) for r in sorted(rows,key=lambda r:r['ms'],reverse=True)[:4]])
 if 'mixFrames' not in rows[-1]:
  print('Frames with empty input queue',sum(r['audioBytes']==0 for r in rows));return
 first,last=rows[0],rows[-1]
 ns=int(last['mixFrames']-first['mixFrames'])
 elapsed=sum(z['ms'] for z in rows[1:])*.001
 assert ns>0,'No audio source callbacks'
 assert last['blockFrames']>0 and last['peakMixUs']>0
 print('Rendered stereo frames',ns,'in %.3fs. Observed %.1f Hz | %d frames per block | peak callback %.3f ms, %d blocks over budget'%(elapsed,ns/elapsed,last['blockFrames'],.001*last['peakMixUs'],last['overBudget']))
 samples=np.fromfile(data/(name+'.pcm'),dtype='<i2').reshape(-1,2)
 assert len(samples)>=int(last['mixFrames'])
 mix=samples[int(first['mixFrames']):int(last['mixFrames'])].astype(float)/32768.
 def db(x):return 20*np.log10(np.maximum(x,1.e-12))
 blocks=mix[:(len(mix)//480)*480].reshape(-1,480,2)
 levels=db(np.sqrt(np.mean(blocks**2,axis=(1,2))))
 print('Peak %.2f dBFS | RMS %.2f | quietest 10 ms %.2f | zero blocks %d'%(db(abs(mix).max()),db(np.sqrt(np.mean(mix**2))),levels.min(),sum(levels<-96)))
 if last['lapS']<1 and len(rows)==256:
  a,b=rows[271-160],rows[272-160]
  adj=samples[int(a['mixFrames']):int(b['mixFrames'])]
  print('Injected stall %.1f ms | audio advanced %.2f ms (%d stereo frames).'%(b['ms'],len(adj)/48,len(adj)))
  assert b['ms']>129 and len(adj)>4800
 assert abs(ns/elapsed/48000-1.)<.064 and np.min(levels)>-85. and abs(mix).max()<1.
if __name__=='__main__':
 for name in sys.argv[1:]:report(name)

