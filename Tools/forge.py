import unreal as u
from pathlib import Path
import json, os
base=Path(u.Paths.convert_relative_path_to_full(u.Paths.project_dir()))
art=base/'Local/Art'
model=json.loads((art/'model.json').read_text())
A=u.EditorAssetLibrary
def log(s):u.log_warning('RIVIERA '+str(s))
rebuild=os.getenv('RIVIERA_REBUILD','').split()
for idx,a in enumerate(model['groups']):
 group=a['group']
 folder='Chiron' if group not in ['Special','Road','Scenery'] else group
 name=a['name']
 filepath='/Game/Drive/'+folder+'/SM_'+name
 if A.does_asset_exist(filepath) and not any(r in [folder,name,'All'] for r in rebuild):continue
 material=A.load_asset('/Game/Drive/Surfaces/M_'+a['mat'])
 if not material:raise ValueError('missing surface '+a['mat'])
 log(str(idx)+' '+name)
 result=u.RivieraForge.forge_mesh((art/'models'/(name+'.rvm')).as_posix(),filepath,material)
 if not result:raise ValueError(name)
log('DONE geometry')

