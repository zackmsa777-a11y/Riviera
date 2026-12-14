import requests as req, hashlib, json, pathlib as pl, sys, time, concurrent.futures as cf
root=pl.Path(__file__).resolve().parent
ua={'User-Agent':'Riviera-Game/1.0 (personal art project)'}
def get(url,file,cmd5=None):
 if file.exists() and (not cmd5 or hashlib.md5(file.read_bytes()).hexdigest()==cmd5):return file
 for k in range(2):
  try:
   r=req.get(url,headers=ua,timeout=37)
   r.raise_for_status()
   if cmd5 and hashlib.md5(r.content).hexdigest()!=cmd5:raise ValueError("Invalid checksum "+file.name)
   file.parent.mkdir(exist_ok=True,parents=True);file.write_bytes(r.content);return file
  except Exception as e:
   if k:print(str(e)[:190],flush=True);return None
   time.sleep(.7)
def info(id):
 f=get('https://api.polyhaven.com/files/'+id,root/(id+'.json'))
 if not f:return
 data=json.loads(f.read_text(encoding="utf-8-sig"))
 if 'gltf' in data and 'gltf' in data['gltf'].get('1k',{}):
  d=data['gltf']['1k']['gltf']
  glb=d.get('include',{})
  out=' '.join(k.split('/')[-1].replace(id,'')+':'+str(int(z['size']/1024)) for k,z in glb.items() if 'diff' in k or k.endswith('.bin') or 'alpha' in k)
  print(id,out,flush=True)
 else:print(id,' '.join(data.keys()),flush=True)
def fetch(pair):
 filename,data=pair
 if get(data['url'],filename,data['md5']):print('OK',filename.name,flush=True)
def main(argv):
 mode,*ls=argv
 with cf.ThreadPoolExecutor(max_workers=4) as ex:
  if mode=='info':
   list(ex.map(info,ls))
  elif mode=='model':
   res=ls.pop(0)
   jobs={}
   for id in ls:
    d=json.loads((root/(id+'.json')).read_text(encoding="utf-8-sig"))['gltf'][res]['gltf']
    jobs[root/id/(id+'.gltf')]=d
    for k,v in d.get('include',{}).items():
     if not k.startswith('textures/') and not k.endswith('.bin'):continue
     if 'diff' in k or 'alpha' in k or k.endswith('.bin') or (('cliff' in id or 'rock' in id or 'boulder' in id) and 'nor_gl' in k):
      out=(root/id/k).resolve()
      if out.is_relative_to(root):jobs[out]=v
   list(ex.map(fetch,jobs.items()))
  elif mode=='texture':
   res=ls.pop(0)
   jobs={}
   for id in ls:
    data=json.loads((root/(id+'.json')).read_text(encoding="utf-8-sig"))
    for k in ['Diffuse','nor_dx','Rough','arm','AO']:
     if k in data and 'jpg' in data[k][res]:
      val=data[k][res]['jpg']
      jobs[root/id/(id+'_'+k+'.jpg')]=val
   list(ex.map(fetch,jobs.items()))
  elif mode=='preview':
   list(ex.map(lambda x:get('https://cdn.polyhaven.com/asset_img/thumbs/'+x+'.png?width=256&height=256',root/'previews'/(x+'.png')),ls))
if __name__=='__main__':main(sys.argv[1:])
