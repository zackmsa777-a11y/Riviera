"""Render route and control traces from the game track and the reproducible test drives."""
from pathlib import Path
import csv
import struct

base = Path(__file__).resolve().parents[1]
samples = list(struct.iter_unpack('<7f', (base / 'Content/Data/Terrain.bin').read_bytes()))
road = [(x/100, y/100) for x, y, *_ in samples]
xs, ys = zip(*road)
factor = min(248/(max(xs)-min(xs)), 248/(max(ys)-min(ys)))
navy, muted, dim = '#102231', '#5e7081', '#d5dee4'
teal, orange, red = '#007e82', '#be570a', '#bc2947'
def position(station):
    x, y = road[int(round(station)) % 1600]
    return 39+(x-min(xs))*factor, 88+(y-min(ys))*factor

def chart(name, title):
    with (base / 'Docs/Tests' / (name+'.csv')).open(encoding='utf-8-sig') as f:
        rows = [{k:float(v) for k,v in r.items()} for r in csv.DictReader(f)]
    width, left = 700, 362
    def t(i):
        return left+width*i/len(rows)
    svg = [f'<svg xmlns="http://www.w3.org/2000/svg" width="1100" height="418" viewBox="0 0 1100 418" role="img" aria-label="{title} telemetry">',
           '<rect width="1100" height="418" fill="#f8fafb"/>',
           '<g font-family="Segoe UI,Arial,sans-serif" font-size="14">']
    def text(x,y,a,c=muted,size=14,weight=400,anchor='start'):
        svg.append(f'<text x="{x}" y="{y}" fill="{c}" font-size="{size}" font-weight="{weight}" text-anchor="{anchor}">{a}</text>')
    def path(data,color,w):
        points=' '.join(f'{x:.2f},{y:.2f}' for x,y in data)
        svg.append(f'<polyline points="{points}" stroke="{color}" stroke-width="{w}" fill="none" stroke-linejoin="round" stroke-linecap="round"/>')
    def dot(where,fill,radius=5):
        x,y=where
        svg.append(f'<circle cx="{x:.1f}" cy="{y:.1f}" r="{radius}" fill="{fill}" stroke="#fff" stroke-width="2"/>')
    text(32,42,title,navy,24,700)
    text(32,66,'LA CORNICHE    /    1.6 KM',muted,12,600)
    path([position(i) for i in range(0,1601,4)],dim,13)
    path([position(i['s']) for i in rows[::2]],teal,7)
    dot(position(rows[0]['s']),navy,7)
    dot(position(rows[-1]['s']),teal,7)
    dot((46,380),navy,7)
    text(60,385,'Start')
    dot((129,380),teal,7)
    text(143,385,'Finish')
    for i,text1,c in [(0,'Speed  /  km/h',teal),(174,'Throttle',navy),(293,'Brake',red),(404,'Handbrake',orange)]:
        path([(left+i,36),(left+i+15,36)],c,4)
        text(left+i+23,41,text1,c,14,600)
    for j in range(0,len(rows)//60+1,5):
        x=t(j*60)
        path([(x,75),(x,355)],dim,1)
        text(x,386,str(j)+' s',anchor='middle')
    def speed(v):return 246-v*.66
    for v in [0,100,200]:
        path([(left,speed(v)),(left+width,speed(v))],dim,1)
        text(left-12,speed(v)+5,str(v),anchor='end')
    for y,label in [(284,'100%'),(355,'0%')]:
        path([(left,y),(left+width,y)],dim,1)
        text(left-12,y+5,label,anchor='end')
    path([(t(i),speed(row['speed'])) for i,row in enumerate(rows)],teal,3)
    for key,c in [('brake',red),('gas',navy),('hand',orange)]:
        pts=[]
        for i,r in enumerate(rows):
            if r[key] or (i and rows[i-1][key]) or (i+1<len(rows) and rows[i+1][key]):
                pts.append((t(i),355-r[key]*71))
            elif pts:
                path(pts,c,2.3)
                pts=[]
        if pts:path(pts,c,2.3)
    peak=max(rows,key=lambda row:row['speed'])
    px=t(peak['n'])
    py=speed(peak['speed'])
    dot((px,py),teal)
    text(px,py-13,f"{peak['speed']:.1f}",teal,15,700,'middle')
    for i,row in enumerate(rows):
        if i and row['hits']>rows[i-1]['hits']:
            dot((t(i),speed(row['speed'])),red,6)
            dot(position(row['s']),red,6)
    if rows[-1]['hits']:
        dot((220,380),red,7)
        text(234,385,'Impact',red)
    svg.append('</g></svg>')
    (base/'Docs/Images'/(name+'.svg')).write_text('\n'.join(svg),encoding='utf-8')

for data,label in [('Tunnel','Tunnel Run'),('Impact','Crash Test'),('Movie','Coast Run')]:
    chart(data,label)
