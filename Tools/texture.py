import os, json, sys
import unreal as u
from pathlib import Path
base=Path(u.Paths.convert_relative_path_to_full(u.Paths.project_dir()))
art=base/'Local/Art'
assets=u.EditorAssetLibrary
factory=u.AssetToolsHelpers.get_asset_tools()
def msg(x):u.log_warning('RIVIERA '+str(x))
tasks=[]
for image in sorted((art/'textures').glob('*.png')):
 path='/Game/Drive/Textures/'+image.stem
 if assets.does_asset_exist(path):continue
 t=u.AssetImportTask()
 for k,v in dict(automated=True,replace_existing=True,save=True,filename=image.as_posix(),destination_path='/Game/Drive/Textures',destination_name=image.stem).items():t.set_editor_property(k,v)
 tasks.append(t)
if tasks:factory.import_asset_tasks(tasks)
for image in sorted((art/'textures').glob('*.png')):
 tex=assets.load_asset('/Game/Drive/Textures/'+image.stem)
 if not tex:raise RuntimeError(str(image))
 normal=image.stem.endswith('_N')
 tex.set_editor_property('compression_settings',u.TextureCompressionSettings.TC_NORMALMAP if normal else u.TextureCompressionSettings.TC_DEFAULT)
 tex.set_editor_property('srgb',not normal)
 if image.stem in ['Asphalt','Stone','Verges','Brick','Asphalt_N','Stone_N','Verges_N','Brick_N']:
  addr=u.TextureAddress.TA_MIRROR
 else:addr=u.TextureAddress.TA_CLAMP
 for k in ['address_x','address_y']:tex.set_editor_property(k,addr)
 if image.stem in ['SpeedDial','LCD','license','Badge','CaliperPrint','Switches','ButtonA','ButtonB','Centre','WheelCaps']:
  tex.set_editor_property('compression_settings',u.TextureCompressionSettings.TC_BC7)
 if 'Day' in image.stem or 'Night' in image.stem:tex.set_editor_property('never_stream',True)
 assets.save_loaded_asset(tex,False)
msg('DONE '+str(len(tasks))+' textures')
