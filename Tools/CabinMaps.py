"""Import the small repeatable detail maps separately to avoid invalidating the other scans."""
from pathlib import Path
import unreal as u
root=Path(u.Paths.convert_relative_path_to_full(u.Paths.project_dir()))/'Local'/'References'
files={}
for label,folder in [('Hide','brown_leather'),('CarobBark','bark_brown_02'),('Flint','rock_boulder_cracked')]:
 for ext,t in [('', 'Diffuse'),('_N','nor_dx'),('_R','Rough')]:
  f=root/folder/(folder+'_'+t+'.jpg')
  assert f.exists(),str(f)
  files[label+ext]=f
A=u.EditorAssetLibrary
dest='/Game/Drive/Textures'
tasks=[]
for k,f in files.items():
 if A.does_asset_exist(dest+'/'+k):continue
 a=u.AssetImportTask()
 for prop,v in dict(automated=True,replace_existing=False,save=True,filename=f.as_posix(),destination_path=dest,destination_name=k).items():a.set_editor_property(prop,v)
 tasks.append(a)
if tasks:u.AssetToolsHelpers.get_asset_tools().import_asset_tasks(tasks)
for k in files:
 tex=A.load_asset(dest+'/'+k)
 assert tex,k
 normal=k.endswith('_N')
 tex.set_editor_property('compression_settings',u.TextureCompressionSettings.TC_NORMALMAP if normal else u.TextureCompressionSettings.TC_DEFAULT)
 tex.set_editor_property('srgb',not normal)
 if normal:tex.set_editor_property('flip_green_channel',False)
 for prop in ['address_x','address_y']:tex.set_editor_property(prop,u.TextureAddress.TA_WRAP)
 A.save_loaded_asset(tex,False)
u.log_warning('RIVIERA DONE '+str(len(tasks))+' detail maps')

