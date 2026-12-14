"""Plot the unfiltered, distance-binned frame times from the published test laps."""
from pathlib import Path
import csv, statistics
base = Path(__file__).resolve().parents[1] / 'Docs'
series = [('NativeRelease', '#1dccc8', 'Chase'), ('CabinRelease', '#ffb769', 'Cockpit')]
svg = ['<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1100 424" width="1100" height="424" role="img" aria-label="Mean frame time and internal resolution by 25 metre section">',
       '<rect width="1100" height="424" fill="#0d1623"/>',
       '<rect x="554" width="474" y="60" height="310" fill="#17263a"/>',
       '<g font-family="Segoe UI,Arial,sans-serif" font-size="15" fill="#aec2d8">']
def label(x,y,s,col='#aec2d8',anchor='start',size=15):
    svg.append(f'<text x="{x}" y="{y}" font-size="{size}" fill="{col}" text-anchor="{anchor}">{s}</text>')
def path(x1,y1,x2,y2,col='#30435a',dash='none'):
    svg.append(f'<path d="M{x1} {y1}L{x2} {y2}" stroke="{col}" stroke-dasharray="{dash}"/>')
label(80,33,'RIVIERA   /   FRAME TIME BY ROAD SECTION','#ffffff',size=17)
for i,(_,color,title) in enumerate(series):
    x=801+116*i
    path(x,27,x+24,27,color)
    label(x+29,32,title,color)
label(96,81,'DAY','#e9d5a8')
label(569,81,'NIGHT','#b4ccfb')
for i in range(9):
    x=80+118.5*i
    path(x,92,x,370)
    label(x,396,str(i*200),anchor='middle')
label(1058,396,'m')
def ft(t):return 250-(t-9)*12
def scale(t):return 370-(t-60)*2
for t in [10,13,16,19,22]:
    path(80,ft(t),1028,ft(t))
    label(67,ft(t)+5,f'{t} ms',anchor='end')
for t in [60,80,100]:
    path(80,scale(t),1028,scale(t))
    label(67,scale(t)+5,f'{t}%',anchor='end')
path(80,ft(1000/60),1028,ft(1000/60),'#9aaabf','4,5')
label(1034,ft(1000/60)+4,'60 fps',size=13)
label(80,276,'INTERNAL RESOLUTION','#ffffff',size=13)
for name,color,_ in series:
    with (base/'Tests'/(name+'.csv')).open(encoding='utf-8-sig') as f:
        rows=list(csv.DictReader(f))
    bins=[[] for i in range(64)]
    for row in rows:
        if int(row['lap'])==0:bins[min(63,int(float(row['s'])/25))].append(row)
    for key,fn in [('ms',ft),('scale',scale)]:
        points=' '.join(f'{80+948*(i+.5)/64:.1f},{fn(statistics.mean(float(r[key]) for r in group)):.1f}' for i,group in enumerate(bins))
        svg.append(f'<polyline points="{points}" fill="none" stroke="{color}" stroke-linejoin="round" stroke-width="2.8"/>')
svg.append('</g></svg>')
(base/'Images'/'frame-time.svg').write_text('\n'.join(svg),encoding='utf-8')
