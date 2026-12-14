import unreal as u
from pathlib import Path
base=Path(u.Paths.convert_relative_path_to_full(u.Paths.project_dir()))
root=base/'Local'/'Art'
A=u.EditorAssetLibrary
dest='/Game/Drive/Textures'
for k in ['Sidewall']:
 a=u.AssetImportTask()
 for prop,v in dict(automated=True,replace_existing=True,save=True,filename=(root/(k+'.png')).as_posix(),destination_path=dest,destination_name=k).items(): a.set_editor_property(prop,v)
 u.AssetToolsHelpers.get_asset_tools().import_asset_tasks([a])
 tex=A.load_asset(dest+'/'+k)
 assert tex
 tex.set_editor_property('srgb',True)
 tex.set_editor_property('never_stream',True)
 tex.set_editor_property('compression_settings',u.TextureCompressionSettings.TC_DEFAULT)
 tex.set_editor_property('address_x',u.TextureAddress.TA_WRAP)
 tex.set_editor_property('address_y',u.TextureAddress.TA_CLAMP)
 A.save_loaded_asset(tex,False)
u.log_warning('RIVIERA DONE sidewall relief')
